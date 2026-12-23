import "server-only";

import { byStartTime } from "@/lib/training/start-time";
import type { Completion } from "@/server/completions/completion-log";
import type { RollingPlanSession } from "@/server/rolling-plan/rolling-plan";

export type JoinedDay = {
  /** The day's planned sessions in start order, each with its log, if any. */
  sessions: { session: RollingPlanSession; completion: Completion | null }[];
  /** Logs on this day that no planned session above carries. */
  unattached: Completion[];
};

/**
 * One day's plan beside its logs, for the website's Today and the iPhone
 * app's. A log is matched by its session and not by its date, so a session
 * done on another day than planned does not read as still open here.
 */
export function joinDay({
  planned,
  loggedForPlanned,
  loggedOnDay,
  replacedByCoach,
}: {
  planned: readonly RollingPlanSession[];
  loggedForPlanned: readonly Completion[];
  loggedOnDay: readonly Completion[];
  replacedByCoach: ReadonlySet<string>;
}): JoinedDay {
  const byPlanSession = new Map<string, Completion>();
  for (const completion of [...loggedForPlanned, ...loggedOnDay]) {
    if (completion.planSessionId !== null) {
      byPlanSession.set(completion.planSessionId, completion);
    }
  }
  const sessions = planned
    // A session the coach's replacement stands in for is not shown beside it
    // (ADR-033), unless it was trained anyway.
    .filter(
      (session) =>
        !replacedByCoach.has(session.id) || byPlanSession.has(session.id),
    )
    .toSorted(byStartTime)
    .map((session) => ({
      session,
      completion: byPlanSession.get(session.id) ?? null,
    }));
  const carried = new Set(sessions.map(({ completion }) => completion?.id));
  return {
    sessions,
    unattached: loggedOnDay.filter((completion) => !carried.has(completion.id)),
  };
}
