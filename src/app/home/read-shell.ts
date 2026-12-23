import "server-only";

import { isoDateInTimezone } from "@/lib/date/local-date";
import type { OwnedSport } from "@/lib/sports/sport-colours";
import { readUnloggedSessions } from "@/server/completions/unlogged-sessions";
import { readOpenDecisions } from "@/server/profile/open-decisions";
import { createCompletionLog } from "@/server/repositories/completion-log-repository";
import { createConsents } from "@/server/repositories/consent-repository";
import { createLiveWorkouts } from "@/server/repositories/live-workout-repository";
import { createProfileRepository } from "@/server/repositories/profile-repository";
import { createRollingPlan } from "@/server/repositories/rolling-plan-repository";
import {
  readRoadmapAttention,
  type RoadmapAttention,
} from "@/server/roadmap/roadmap-phases";

/**
 * The coach decision, for two things only (ADR-043 decision 5): whether to
 * ask about it, when no decision stands for the notice as it reads today and
 * ✕ was not pressed since the last sign-in (owner, 12 Nov 2026); and whether
 * its buttons are grey (owner, 15 Nov 2026). A failed read asks nothing and
 * leaves the buttons as they were: every coach call checks for itself.
 */
export async function readCoachConsent(
  postponed: () => Promise<boolean>,
): Promise<{ ask: boolean; agreed: boolean }> {
  try {
    const consent = await (await createConsents()).current("coach");
    return {
      ask: consent.status === "undecided" && !(await postponed()),
      agreed: consent.status === "agreed",
    };
  } catch {
    return { ask: false, agreed: true };
  }
}

/**
 * Whether guided setup is still to be done or a coach suggestion waits, which
 * the navigation marks on "You" (owner, 6 and 19 Oct 2026), whether the
 * roadmap wants attention, which it marks on "Plan", and the owner's sports, offered wherever a sport
 * is typed (owner, 8 Oct 2026). Only a mark and a shortcut: if they cannot be
 * read, for a visitor who is not signed in or a database that does not
 * answer, there is neither, and the page under this layout says what is
 * wrong.
 */
export async function readShell(): Promise<{
  setupOpen: boolean;
  decisionsOpen: boolean;
  /** Which of the two waits; the app marks them on You without a read. */
  decisions: { goals: boolean; memory: boolean };
  noGoal: boolean;
  roadmapAttention: RoadmapAttention;
  unloggedOpen: boolean;
  sports: OwnedSport[];
  liveWorkout: {
    title: string;
    startedAt: string;
    pausedAt: string | null;
    pausedSeconds: number;
  } | null;
}> {
  try {
    const shell = await (await createProfileRepository()).getHomeShell();
    // The owner's own day where one is knowable, UTC's otherwise, as the Plan
    // page reads it for the dot on its Roadmap chip.
    const today =
      shell.timezoneName === null
        ? new Date().toISOString().slice(0, 10)
        : isoDateInTimezone(new Date(), shell.timezoneName);
    // A suggestion left undecided marks You (owner, 19 Oct 2026), and a dot
    // on the Roadmap chip marks Plan.
    // A running workout's clock on every page (owner, 21 Oct 2026); like the
    // marks, only a shortcut, so a failed read shows none.
    // A past session with no log marks Today (owner, 5 Nov 2026), where the
    // reminder lists it. Without a confirmed zone there is no past to judge.
    const [decisions, roadmapAttention, liveWorkout, unlogged] =
      await Promise.all([
        readOpenDecisions(),
        readRoadmapAttention(today).catch(() => null),
        createLiveWorkouts()
          .then((workouts) => workouts.current())
          .catch(() => null),
        shell.timezoneName === null
          ? []
          : Promise.all([createRollingPlan(), createCompletionLog()])
              .then(([plan, log]) => readUnloggedSessions(plan, log, today))
              .catch(() => []),
      ]);
    return {
      setupOpen: shell.setupOpen,
      decisionsOpen: decisions.goals || decisions.memory,
      decisions: { goals: decisions.goals, memory: decisions.memory },
      noGoal: decisions.noGoal,
      roadmapAttention,
      unloggedOpen: unlogged.length > 0,
      sports: shell.sports,
      liveWorkout:
        liveWorkout === null
          ? null
          : {
              title: liveWorkout.title,
              startedAt: liveWorkout.startedAt,
              pausedAt: liveWorkout.pausedAt,
              pausedSeconds: liveWorkout.pausedSeconds,
            },
    };
  } catch {
    return {
      setupOpen: false,
      decisionsOpen: false,
      decisions: { goals: false, memory: false },
      noGoal: false,
      roadmapAttention: null,
      unloggedOpen: false,
      sports: [],
      liveWorkout: null,
    };
  }
}
