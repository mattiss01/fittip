import "server-only";

import type { GoalView } from "@/components/goals/goal-manager";
import { isoDateInTimezone } from "@/lib/date/local-date";
import {
  createGoalSuggestions,
  type OpenGoalSuggestions,
} from "@/server/repositories/goal-suggestion-repository";
import {
  createGoalRepository,
  type Goal,
  type GoalStatusChange,
} from "@/server/repositories/goal-repository";
import { createProfileRepository } from "@/server/repositories/profile-repository";

/** What Goals shows, for the page and for the iPhone app. */
export async function readGoals(): Promise<{
  revision: number;
  today: string;
  goals: GoalView[];
  suggested: OpenGoalSuggestions;
}> {
  const [goals, profiles, suggestions] = await Promise.all([
    createGoalRepository(),
    createProfileRepository(),
    createGoalSuggestions(),
  ]);
  const [collection, changes, profile, suggested] = await Promise.all([
    goals.list(),
    goals.listStatusChanges(),
    profiles.getCurrentProfile(),
    suggestions.listOpen(),
  ]);
  // A day needs a zone. Without a stored one the log's own, UTC, is used.
  const timezoneName = profile?.timezoneName ?? "UTC";
  return {
    revision: collection.revision,
    today: isoDateInTimezone(new Date(), timezoneName),
    goals: collection.goals.map((goal) =>
      withStatusDate(goal, changes, timezoneName),
    ),
    suggested,
  };
}

function withStatusDate(
  goal: Goal,
  changes: readonly GoalStatusChange[],
  timezoneName: string,
): GoalView {
  const change = changes.find((candidate) => candidate.goalId === goal.id);
  const at =
    goal.status !== "active" && change?.status === goal.status
      ? change.changedAt
      : null;
  return {
    ...goal,
    statusDate:
      at === null ? null : isoDateInTimezone(new Date(at), timezoneName),
  };
}
