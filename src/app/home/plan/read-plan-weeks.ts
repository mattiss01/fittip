import "server-only";

import { readLibraryOptions } from "./activities/library-options";
import { readMeasurementHistory } from "./activities/measurement-history";
import type { PlanSessionLog, PlanUnplannedLog } from "./plan-manager";
import {
  readReplacedByCoach,
  redirectOnAuthError,
  toCardView,
} from "./plan-read";
import { planHistoryStart } from "./plan-weeks";
import { planWindowFor } from "./plan-window";
import { readSavedSessionOptions } from "./saved/session-options";
import { findUncoveredSeriesDates } from "./series-recurrence";
import { startTimeOf } from "../progress/start-time-of";

import type { LibraryActivityOption } from "@/components/training/activity-editor";
import type { SavedSessionOption } from "@/components/training/saved-session-picker";
import type { ModeBySport } from "@/lib/training/measurement-default";
import { createCompletionLog } from "@/server/repositories/completion-log-repository";
import { createRollingPlan } from "@/server/repositories/rolling-plan-repository";

/** Everything the Plan's weeks show, for its page and for the app. */
export async function readPlanWeeks(timezoneName: string) {
  const { today, lastDate, lastPlaceableDate } = planWindowFor(timezoneName);
  // A quarter of weeks before this one (owner, 2 Oct 2026). Every day before
  // today shows what was planned there and how it was logged, read-only.
  const firstDate = planHistoryStart(today);

  let slice;
  let series;
  let library: LibraryActivityOption[];
  let modes: ModeBySport;
  let savedSessions: SavedSessionOption[];
  const logged = new Map<string, PlanSessionLog>();
  let replacedByCoach = new Set<string>();
  let unplannedLogs: PlanUnplannedLog[] = [];
  try {
    const [plan, log] = await Promise.all([
      createRollingPlan(),
      createCompletionLog(),
    ]);
    [slice, series, library, modes, savedSessions] = await Promise.all([
      // Through the last date a single session may sit on (R3b-3). Recurring
      // sessions stop at `lastDate`, so the far weeks hold few rows. Only what
      // the week cards show (owner, 20 Oct 2026): a session's activities,
      // intent, note and open coach suggestion are read by its own page.
      plan.getPlanCards(firstDate, lastPlaceableDate),
      plan.listSeries(),
      readLibraryOptions(),
      readMeasurementHistory(),
      readSavedSessionOptions(),
    ]);
    // A logged session reads as logged where it was planned, whatever day
    // the log carries: a Thursday run done on Tuesday is not still ahead on
    // Thursday. A log's own date can be any day before its session's, so the
    // logs are found by session rather than by window, in one read.
    const sessionIds = slice.sessions.map((session) => session.id);
    const [found, replaced, loggedInWindow] = await Promise.all([
      log.findByPlanSessions(sessionIds),
      readReplacedByCoach(slice.sessions),
      log.list(firstDate, today),
    ]);
    replacedByCoach = replaced;
    // Training done without a plan sits on its day like a logged session
    // (owner, 22 Oct 2026), so a past week shows everything that happened.
    unplannedLogs = loggedInWindow
      .filter((completion) => completion.planSessionId === null)
      .map((completion) => ({ completion, start: startTimeOf(completion) }))
      .map(({ completion, start }) => ({
        completionId: completion.id,
        localDate: completion.actualLocalDate,
        title: completion.title ?? "Unplanned training",
        sport: completion.sport ?? "",
        ...(start === null ? {} : { startTime: start }),
        ...(completion.durationMinutes === undefined
          ? {}
          : { durationMinutes: completion.durationMinutes }),
      }));
    for (const completion of found) {
      if (completion.planSessionId) {
        logged.set(completion.planSessionId, {
          completionId: completion.id,
          outcome: completion.status,
          actualLocalDate: completion.actualLocalDate,
          ...(completion.durationMinutes === undefined
            ? {}
            : { durationMinutes: completion.durationMinutes }),
        });
      }
    }
  } catch (error) {
    redirectOnAuthError(error);
    throw error;
  }

  return {
    today,
    firstDate,
    lastPlaceableDate,
    repeatsThrough: lastDate,
    hasRepeats: series.some(
      (segment) => segment.endDate === undefined || segment.endDate >= today,
    ),
    expectedRevision: slice.revision,
    sessions: slice.sessions
      // A session the coach's replacement stands in for is not shown
      // beside it (owner, 19 Oct 2026; ADR-033); the replacement's page
      // brings it back. Trained anyway, it shows as logged.
      .filter(
        (session) => !replacedByCoach.has(session.id) || logged.has(session.id),
      )
      .map((session) => {
        const log = logged.get(session.id);
        return {
          ...toCardView(session),
          ...(log === undefined ? {} : { log }),
        };
      }),
    unplannedLogs,
    recoveryDates: slice.recoveryDates,
    savedSessions,
    uncoveredSeriesDates: findUncoveredSeriesDates(
      series,
      slice.sessions,
      today,
      lastDate,
    ),
    library,
    modes,
  };
}
