import type { PlannedSnapshotView } from "./completion-record";
import { describeTarget } from "./planned-target";
import type { ProgressCompletionView } from "./progress-record";
import { startTimeOf } from "./start-time-of";

import {
  replacedByLabel,
  replacesLabels,
  type Completion,
} from "@/server/completions/completion-log";

/** Only what the surface renders crosses out of the server module. */
export function toCompletionView(
  completion: Completion,
): ProgressCompletionView {
  return {
    id: completion.id,
    outcome: completion.status,
    actualLocalDate: completion.actualLocalDate,
    title: completion.title ?? completion.plannedSnapshot?.title ?? null,
    sport: completion.sport ?? completion.plannedSnapshot?.sport ?? null,
    plannedLocalDate: completion.plannedSnapshot?.localDate ?? null,
    startTime: startTimeOf(completion),
    durationMinutes: completion.durationMinutes ?? null,
    perceivedEffort: completion.perceivedEffort ?? null,
    note: completion.note ?? null,
    replacementDescription: completion.replacementDescription ?? null,
    replacedBy: replacedByLabel(completion),
    replaces: replacesLabels(completion),
    activities: completion.activities.map((activity) => ({
      position: activity.position,
      name: activity.name,
      detail: describeTarget(activity.actualMeasurement ?? null),
    })),
  };
}

export function toPlannedView(
  completion: Completion,
): PlannedSnapshotView | null {
  const snapshot = completion.plannedSnapshot;
  if (snapshot === null) return null;
  return {
    localDate: snapshot.localDate,
    title: snapshot.title,
    sport: snapshot.sport,
    intent: snapshot.intent ?? null,
    expectedDurationMinutes: snapshot.expectedDurationMinutes ?? null,
    note: snapshot.note ?? null,
    status: snapshot.status,
    isRecurring: snapshot.seriesId !== null,
    activities: snapshot.activities.map((activity) => ({
      position: activity.position,
      name: activity.name,
      sport: activity.sport,
      instructions: activity.instructions ?? null,
      target: describeTarget(activity.target ?? null),
    })),
  };
}
