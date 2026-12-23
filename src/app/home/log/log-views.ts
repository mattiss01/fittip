import "server-only";

import type { LogPlannedActivityView } from "./actual-activities";
import type {
  LogExistingView,
  LogPlannedView,
  LogUnplannedOption,
} from "./log-form";

import { localTimeInTimezone, shiftIsoDate } from "@/lib/date/local-date";
import type {
  Completion,
  CompletionLog,
} from "@/server/completions/completion-log";
import type { RollingPlanSession } from "@/server/rolling-plan/rolling-plan";

/*
 * What the log steps start from, for the website's log page and the iPhone
 * app's (ADR-044).
 */

const SHORT_DAY = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

export function toExistingView(completion: Completion): LogExistingView {
  return {
    id: completion.id,
    revision: completion.revision,
    outcome: completion.status,
    actualLocalDate: completion.actualLocalDate,
    // Read in the zone the log was written in, as its date is.
    startTime:
      completion.actualStartedAt === undefined
        ? null
        : localTimeInTimezone(
            new Date(completion.actualStartedAt),
            completion.timezoneName,
          ),
    durationMinutes: completion.durationMinutes ?? null,
    perceivedEffort: completion.perceivedEffort ?? null,
    note: completion.note ?? null,
    replacementDescription: completion.replacementDescription ?? null,
    replacedById: completion.replacedBy?.completionId ?? null,
    title: completion.title ?? completion.plannedSnapshot?.title ?? null,
    sport: completion.sport ?? completion.plannedSnapshot?.sport ?? null,
    activities: completion.activities.map((activity) => ({
      plannedPosition: activity.plannedPosition ?? null,
      personalActivityId: activity.personalActivityId ?? null,
      name: activity.name,
      sport: activity.sport,
      measurementMode: activity.measurementMode,
      actual: activity.actualMeasurement ?? null,
    })),
  };
}

/**
 * A planned activity as the form offers it to be answered: one of the live
 * plan's on a create, one of the snapshot's on an edit. The two carry the
 * same fields, and `position` is the one an actual's `plannedPosition` names.
 */
export function toPlannedActivityView(activity: {
  position: number;
  personalActivityId?: string;
  name: string;
  sport: string;
  measurementMode: LogPlannedActivityView["measurementMode"];
  target?: LogPlannedActivityView["target"] | null;
}): LogPlannedActivityView {
  return {
    position: activity.position,
    personalActivityId: activity.personalActivityId ?? null,
    name: activity.name,
    sport: activity.sport,
    measurementMode: activity.measurementMode,
    target: activity.target ?? null,
  };
}

/**
 * The unplanned training a replaced log may point at: from a week before the
 * planned day to today, most recent first. A default, not a rule - the write
 * function accepts any unplanned log of this owner's - chosen because what
 * replaces a session is almost always logged within days of it.
 */
export async function unplannedOptions(
  log: CompletionLog,
  plannedDate: string,
  today: string,
  current: Completion["replacedBy"] = null,
): Promise<LogUnplannedOption[]> {
  const from = shiftIsoDate(plannedDate > today ? today : plannedDate, -7);
  const logs = await log.list(from, today);
  const options = logs
    .filter((log) => log.planSessionId === null)
    .map((log) =>
      option(log.id, log.actualLocalDate, log.title, log.sport ?? null),
    );
  // What a log already points at is always offered, wherever it falls: left
  // out, the form would default to logging a new one and quietly write a
  // second record of the same training.
  if (current !== null && !options.some((o) => o.id === current.completionId)) {
    options.unshift(
      option(
        current.completionId,
        current.localDate,
        current.title,
        current.sport,
      ),
    );
  }
  return options;
}

function option(
  id: string,
  localDate: string,
  title: string | null,
  sport: string | null,
): LogUnplannedOption {
  return {
    id,
    label: [
      SHORT_DAY.format(new Date(`${localDate}T00:00:00.000Z`)),
      title ?? "Unplanned training",
      sport,
    ]
      .filter(Boolean)
      .join(" · "),
  };
}

export function shortDay(date: string) {
  return SHORT_DAY.format(new Date(`${date}T00:00:00.000Z`));
}

/** A planned session as the log steps start from it, in plan order. */
export function toPlannedView(session: RollingPlanSession): LogPlannedView {
  return {
    id: session.id,
    localDate: session.localDate,
    dayLabel: shortDay(session.localDate),
    title: session.title,
    sport: session.sport,
    expectedDurationMinutes: session.expectedDurationMinutes ?? null,
    activities: session.activities
      .toSorted((left, right) => left.position - right.position)
      .map(toPlannedActivityView),
  };
}

/**
 * What a saved log was measured against, so each recorded actual is shown
 * beside its target again. Null for unplanned training.
 */
export function toSnapshotView(completion: Completion): LogPlannedView | null {
  const snapshot = completion.plannedSnapshot;
  if (snapshot === null || completion.planSessionId === null) return null;
  return {
    id: completion.planSessionId,
    localDate: snapshot.localDate,
    dayLabel: shortDay(snapshot.localDate),
    title: snapshot.title,
    sport: snapshot.sport,
    expectedDurationMinutes: snapshot.expectedDurationMinutes ?? null,
    activities: snapshot.activities.map(toPlannedActivityView),
  };
}
