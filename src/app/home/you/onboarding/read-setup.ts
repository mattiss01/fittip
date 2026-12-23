import "server-only";

import type { ProfileDetailsView } from "@/lib/profile/profile-contract";
import type { SetupGoalView } from "@/lib/setup/setup-steps";
import { createGoalRepository } from "@/server/repositories/goal-repository";
import { createProfileRepository } from "@/server/repositories/profile-repository";

/** What guided setup goes on from, for the page and for the iPhone app. */
export async function readSetup(): Promise<{
  profile: ProfileDetailsView | null;
  goals: SetupGoalView[];
}> {
  const [goalRepository, profiles] = await Promise.all([
    createGoalRepository(),
    createProfileRepository(),
  ]);
  const [collection, details] = await Promise.all([
    goalRepository.list(),
    profiles.getDetails(),
  ]);
  // The goals in play, core first and each kind in its own order: the ones
  // setup's goals screen goes on from. Paused and finished goals are
  // Goals' to show.
  const goals = collection.goals
    .filter((goal) => goal.status === "active" && goal.activeRank !== null)
    .sort(
      (left, right) =>
        left.priorityTier.localeCompare(right.priorityTier) ||
        left.activeRank! - right.activeRank!,
    )
    .map((goal) => ({
      id: goal.id,
      title: goal.title,
      desiredOutcome: goal.desiredOutcome,
      sports: goal.sports,
      targetDate: goal.targetDate,
      priorityTier: goal.priorityTier,
    }));
  return { profile: details, goals };
}
