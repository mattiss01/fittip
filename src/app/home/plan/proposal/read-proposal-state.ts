import "server-only";

import {
  buildProposalTimeline,
  groupPlannedByDate,
  type PlannedSessionSummary,
} from "./proposal-timeline";

import {
  COACH_START_MAX_DAYS_AHEAD,
  isoDateInTimezone,
  shiftIsoDate,
} from "@/lib/date/local-date";
import { PLAN_PROPOSAL_MAX_DAYS } from "@/lib/plan/plan-proposal-copy";
import { isStagedDecision } from "@/lib/plan/plan-proposal-view";
import { uuidFromSeed } from "@/lib/plan/seeded-uuid";
import { toActivityValue } from "@/lib/training/activity-value";
import { selectActiveGoalContext } from "@/server/goals/goal-records";
import type { PlanProposalView } from "@/server/plan-proposal/plan-proposal-records";
import { createCompletionLog } from "@/server/repositories/completion-log-repository";
import { createGoalRepository } from "@/server/repositories/goal-repository";
import { createGoalSuggestions } from "@/server/repositories/goal-suggestion-repository";
import { createPlanProposalRepository } from "@/server/repositories/plan-proposal-repository";
import { createProfileRepository } from "@/server/repositories/profile-repository";
import { createRollingPlan } from "@/server/repositories/rolling-plan-repository";

/**
 * One owner-scoped read pass.
 *
 * The profile is read first because the owner's today comes from their
 * confirmed zone and every later bound is measured against it. Nothing after it
 * depends on anything but the proposal's own horizon, so the rest are issued
 * together.
 */
export async function readProposalState() {
  const profiles = await createProfileRepository();
  const timezoneName =
    (await profiles.getCurrentProfile())?.timezoneName ?? null;
  if (timezoneName === null) {
    return {
      timezoneName,
      today: "",
      composable: [],
      hasGoals: false,
      proposal: null,
      planChangedSinceComposed: false,
      planRevision: 0,
      finishKey: "",
      days: [],
      memory: { revision: 0, suggestions: [] },
      suggestedGoals: { goalRevision: 0, suggestions: [] },
    };
  }

  const today = isoDateInTimezone(new Date(), timezoneName);
  const [proposals, plan, goals] = await Promise.all([
    createPlanProposalRepository(),
    createRollingPlan(),
    createGoalRepository(),
  ]);

  // Read beside the proposal because it is independent of it: a suggestion
  // from an earlier planning note is still waiting whether or not this
  // proposal is open. Decided here since 19 Oct 2026 (owner).
  const [proposal, goalCollection, memory, openGoalSuggestions] =
    await Promise.all([
      proposals.getLatestProposal(),
      goals.list(),
      proposals.listOpenMemorySuggestions(),
      createGoalSuggestions().then((suggestions) => suggestions.listOpen()),
    ]);
  // ADR-034: the plan's own goal suggestions; a roadmap's are on the Roadmap.
  const suggestedGoals = {
    goalRevision: openGoalSuggestions.goalRevision,
    suggestions: openGoalSuggestions.suggestions.filter(
      (suggestion) => suggestion.source === "plan",
    ),
  };
  const targetable = selectActiveGoalContext(goalCollection.goals).targetable;
  const hasGoals = targetable.length > 0;

  // No proposal open means the compose form is shown, and it lists what is
  // already planned on the days it may ask about: the furthest first day plus
  // the longest horizon. A decided proposal is not shown at all.
  if (proposal === null || proposal.decision !== null) {
    const ahead = await plan.getPlanSlice(
      today,
      shiftIsoDate(
        today,
        COACH_START_MAX_DAYS_AHEAD + PLAN_PROPOSAL_MAX_DAYS - 1,
      ),
    );
    const loggedSessionIds = await readLoggedSessionIds(ahead.sessions);
    return {
      timezoneName,
      today,
      composable: ahead.sessions
        .filter(
          (session) =>
            session.status === "active" && !loggedSessionIds.has(session.id),
        )
        .map((session) => ({
          id: session.id,
          localDate: session.localDate,
          title: session.title,
          expectedDurationMinutes: session.expectedDurationMinutes ?? null,
        })),
      hasGoals,
      proposal,
      planChangedSinceComposed: false,
      planRevision: 0,
      finishKey: "",
      days: [],
      memory,
      suggestedGoals,
    };
  }

  // The plan is read over the proposal's own horizon, not the plan window, so
  // the review shows exactly the days it is asking about.
  const slice = await plan.getPlanSlice(proposal.startDate, proposal.endDate);
  const loggedSessionIds = await readLoggedSessionIds(slice.sessions);
  const planned = slice.sessions.map((session) => ({
    id: session.id,
    localDate: session.localDate,
    title: session.title,
    sport: session.sport,
    expectedDurationMinutes: session.expectedDurationMinutes ?? null,
    status: session.status,
    intent: session.intent ?? null,
    startTime: session.startTime ?? null,
    note: session.note ?? null,
    coachNote: session.coachNote ?? null,
    activities: session.activities.map(toActivityValue),
    seriesId: session.seriesId ?? null,
  })) satisfies (PlannedSessionSummary & { localDate: string })[];

  return {
    timezoneName,
    today,
    composable: [],
    hasGoals,
    proposal,
    // The plan moved after the coach saw it. Not a conflict and not a blocker:
    // the timeline below is read fresh on this very render, and the finish
    // revalidates under the lock regardless.
    planChangedSinceComposed:
      slice.revision !== proposal.composedAtPlanRevision,
    planRevision: slice.revision,
    finishKey: finishKeyFor(proposal, slice.revision),
    days: buildProposalTimeline({
      startDate: proposal.startDate,
      endDate: proposal.endDate,
      today,
      items: proposal.items,
      plannedSessions: planned,
      plannedByDate: groupPlannedByDate(planned),
      recoveryDates: slice.recoveryDates,
      loggedSessionIds,
    }),
    memory,
    suggestedGoals,
  };
}

/**
 * Which of these planned sessions have training logged against them. One that
 * has can be neither offered for replacement nor replaced (ADR-024). Asked by
 * session, so a session logged on another day than it was planned reads as
 * logged; only the ids are kept.
 */
async function readLoggedSessionIds(
  sessions: readonly { id: string }[],
): Promise<Set<string>> {
  const completions = await (
    await createCompletionLog()
  ).findByPlanSessions(sessions.map((session) => session.id));
  return new Set(
    completions
      .map((completion) => completion.planSessionId)
      .filter((id): id is string => id !== null),
  );
}

/**
 * The finish's idempotency key, derived rather than random.
 *
 * `apply_rolling_plan_change_set` refuses a reused key whose request differs, so
 * the key has to change when the request would: the staged set and the plan
 * revision both feed it. What it buys is that a retried or double-submitted
 * finish for an unchanged review replays the first one instead of being refused
 * as a key collision — and it is a UUID because the change function's parameter
 * is one.
 */
function finishKeyFor(
  proposal: PlanProposalView,
  planRevision: number,
): string {
  // Replace and Add beside are different requests about the same item, so
  // the key says which.
  const staged = proposal.items
    .filter((item) => isStagedDecision(item.decision))
    .map(
      (item) =>
        `${item.ordinal}${item.decision === "staged_beside" ? "b" : ""}`,
    )
    .join(",");
  return uuidFromSeed(`${proposal.id}:${planRevision}:${staged}`);
}
