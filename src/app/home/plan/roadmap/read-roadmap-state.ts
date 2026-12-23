import "server-only";

import { isoDateInTimezone } from "@/lib/date/local-date";
import { selectActiveGoalContext } from "@/server/goals/goal-records";
import { createGoalRepository } from "@/server/repositories/goal-repository";
import { createGoalSuggestions } from "@/server/repositories/goal-suggestion-repository";
import { createProfileRepository } from "@/server/repositories/profile-repository";
import { createRoadmapRepository } from "@/server/repositories/roadmap-repository";
import {
  defaultRoadmapEndDate,
  ROADMAP_MAX_REGENERATIONS,
  type RoadmapGoalSummary,
  type RoadmapScreenState,
} from "@/server/roadmap/roadmap-records";
import { roadmapReviewDue } from "@/server/roadmap/roadmap-reviews";

/**
 * One owner-scoped read pass.
 *
 * The first reads are independent and are issued together. The milestone
 * marks and review date wait on the roadmap in force. The completion read that
 * fed the safety notice went with the log's flags (owner, 17 Dec 2026).
 *
 * No read here needs a privilege the owner does not already have.
 * `roadmap_heads`, `roadmap_versions` and `roadmap_proposals` are read under
 * the owner `SELECT` policy, and every factory derives its own owner from the
 * verified session — none of them accepts an owner id, and this function has
 * none to give.
 */
export async function readRoadmapState(): Promise<RoadmapScreenState> {
  const [roadmaps, goalRepository, profiles] = await Promise.all([
    createRoadmapRepository(),
    createGoalRepository(),
    createProfileRepository(),
  ]);

  const [
    profile,
    goalCollection,
    head,
    versions,
    reviewProposals,
    memory,
    openGoalSuggestions,
  ] = await Promise.all([
    profiles.getCurrentProfile(),
    goalRepository.list(),
    roadmaps.getHead(),
    roadmaps.listVersions(),
    roadmaps.getReviewProposals(),
    roadmaps.listOpenMemorySuggestions(),
    createGoalSuggestions().then((suggestions) => suggestions.listOpen()),
  ]);

  // The owner's own calendar date where one is knowable. An unconfirmed zone
  // falls back to UTC rather than hiding the roadmap behind a zone prompt: a
  // roadmap spans months, so the fallback can shift a review date by a day at
  // most, and refusing to show an accepted roadmap over that would be the
  // larger error.
  const today =
    profile?.timezoneName == null
      ? new Date().toISOString().slice(0, 10)
      : isoDateInTimezone(new Date(), profile.timezoneName);

  const current = versions[0] ?? null;
  // Two reads wait on the first pass, and not on each other. The marks are
  // those of the roadmap in force, and of no other: an earlier version's stay
  // stored and are not shown, as the version itself is not.
  const [reached, reviewedThrough] = await Promise.all([
    current === null ? [] : roadmaps.listMilestoneMarks(current.id),
    current === null ? null : roadmaps.getReviewedThrough(current.id),
  ]);

  const goals: RoadmapGoalSummary[] = selectActiveGoalContext(
    goalCollection.goals,
  ).targetable.map((goal) => ({
    id: goal.id,
    title: goal.title,
    priorityTier: goal.priorityTier,
    targetDate: goal.targetDate,
  }));

  // ADR-032: a proposal naming one of these is accepted as it is, and says so.
  const otherGoalTitles = Object.fromEntries(
    goalCollection.goals
      .filter((goal) => goal.status !== "active")
      .map((goal) => [goal.id, goal.title]),
  );

  const { open: openProposal, declinedPredecessor } = reviewProposals;
  // While a proposal is open it is its own predecessor-in-waiting; once it is
  // declined it is the predecessor. The count a regeneration is offered against
  // is derived from the records rather than from whatever the browser
  // remembers; the database refuses a regeneration whose predecessor is not
  // owned, declined, and on the same horizon.
  const regenerationSource = openProposal ?? declinedPredecessor;

  return {
    today,
    head,
    current,
    reached,
    reviewedThrough,
    // A review is due from a phase's last day, by the owner's own calendar.
    reviewDue:
      current === null
        ? null
        : roadmapReviewDue(current.content.phases, today, reviewedThrough),
    openProposal,
    memory,
    // ADR-034: the roadmap's own goal suggestions; a plan's are on its review.
    suggestedGoals: {
      goalRevision: openGoalSuggestions.goalRevision,
      suggestions: openGoalSuggestions.suggestions.filter(
        (suggestion) => suggestion.source === "roadmap",
      ),
    },
    goals,
    otherGoalTitles,
    defaultEndDate: defaultRoadmapEndDate(today, goals),
    regenerationsRemaining: regenerationSource
      ? Math.max(
          0,
          ROADMAP_MAX_REGENERATIONS - regenerationSource.regenerationNumber,
        )
      : ROADMAP_MAX_REGENERATIONS,
  };
}
