import { planWindowFor } from "@/app/home/plan/plan-window";
import { isIsoDate } from "@/lib/date/local-date";
import {
  CompletionLog,
  replacedByLabel,
  replacesLabels,
  type Completion,
} from "@/server/completions/completion-log";
import { readPlanWindowToppedUp } from "@/server/completions/plan-window-top-up";
import { readUnloggedSessions } from "@/server/completions/unlogged-sessions";
import { CoachCancellations } from "@/server/repositories/coach-cancellation-repository";
import { PostgresCompletionLogAdapter } from "@/server/repositories/completion-log-repository";
import { ProfileRepository } from "@/server/repositories/profile-repository";
import { PostgresRollingPlanAdapter } from "@/server/repositories/rolling-plan-repository";
import {
  RollingPlan,
  type RollingPlanSession,
} from "@/server/rolling-plan/rolling-plan";
import { joinDay } from "@/server/today/join-day";
import { forAppUser, refuse } from "../respond";

/**
 * One day for the iPhone app's Today, read as the website's Today reads it:
 * the person's own today unless `date` names another, the plan topped up
 * first (ADR-017), and past sessions with no log on today only. The plan
 * itself is never changed here.
 */
export async function GET(request: Request) {
  const requested = new URL(request.url).searchParams.get("date");
  if (requested !== null && !isIsoDate(requested)) return refuse("invalid");

  return await forAppUser(request, async ({ client }) => {
    const timezoneName =
      (await new ProfileRepository(client).getCurrentProfile())?.timezoneName ??
      null;
    // FitTip does not guess which calendar a day follows.
    if (timezoneName === null) {
      return Response.json({ timezoneName, today: null, day: null });
    }

    const { today, lastDate } = planWindowFor(timezoneName);
    const date = requested ?? today;
    const plan = new RollingPlan(new PostgresRollingPlanAdapter(client));
    const log = new CompletionLog(new PostgresCompletionLogAdapter(client));
    const [window, loggedOnDay, unlogged] = await Promise.all([
      readPlanWindowToppedUp(plan, date, date),
      log.list(date, date),
      date === today
        ? readUnloggedSessions(plan, log, today).catch(() => [])
        : [],
    ]);
    const planned = window.slice.sessions.filter(
      (session) => session.localDate === date,
    );
    const [loggedForPlanned, replacedByCoach] = await Promise.all([
      log.findByPlanSessions(planned.map((session) => session.id)),
      planned.some((session) => session.status === "cancelled")
        ? new CoachCancellations(client).listHiddenByReplacement(planned)
        : new Set<string>(),
    ]);
    const joined = joinDay({
      planned,
      loggedForPlanned,
      loggedOnDay,
      replacedByCoach,
    });

    return Response.json({
      timezoneName,
      today,
      day: {
        date,
        isRecoveryDay: window.slice.recoveryDates.includes(date),
        /** False when recurring sessions may be missing from this day. */
        complete: window.toppedUp,
        /** The last day recurring sessions are written through. */
        plannedThrough: lastDate,
        sessions: joined.sessions.map(({ session, completion }) =>
          toSession(session, completion),
        ),
        unattached: joined.unattached.map(toLog),
        unlogged: unlogged.map((session) => ({
          id: session.id,
          localDate: session.localDate,
          title: session.title,
          sport: session.sport,
          expectedDurationMinutes: session.expectedDurationMinutes ?? null,
          startTime: session.startTime ?? null,
        })),
      },
    });
  });
}

/** Only what the app draws or tracks leaves the server. */
function toSession(session: RollingPlanSession, completion: Completion | null) {
  return {
    id: session.id,
    localDate: session.localDate,
    title: session.title,
    sport: session.sport,
    intent: session.intent ?? null,
    expectedDurationMinutes: session.expectedDurationMinutes ?? null,
    startTime: session.startTime ?? null,
    note: session.note ?? null,
    status: session.status,
    isRecurring: session.seriesId !== null,
    activities: session.activities
      .toSorted((left, right) => left.position - right.position)
      .map((activity) => ({
        /** What a tracked activity's log names as the one it answers. */
        position: activity.position,
        personalActivityId: activity.personalActivityId ?? null,
        name: activity.name,
        sport: activity.sport,
        measurementMode: activity.measurementMode,
        target: activity.target ?? null,
        /** Shown on its card while it is trained. */
        instructions: activity.instructions ?? null,
      })),
    log: completion === null ? null : toLog(completion),
  };
}

function toLog(completion: Completion) {
  return {
    id: completion.id,
    outcome: completion.status,
    localDate: completion.actualLocalDate,
    title: completion.title ?? completion.plannedSnapshot?.title ?? null,
    sport: completion.sport ?? completion.plannedSnapshot?.sport ?? null,
    plannedLocalDate: completion.plannedSnapshot?.localDate ?? null,
    durationMinutes: completion.durationMinutes ?? null,
    perceivedEffort: completion.perceivedEffort ?? null,
    note: completion.note ?? null,
    replacedBy:
      replacedByLabel(completion)?.label ??
      completion.replacementDescription ??
      null,
    replaces: replacesLabels(completion).map(({ label }) => label),
    activities: completion.activities.map((activity) => ({
      name: activity.name,
      sport: activity.sport,
      measurementMode: activity.measurementMode,
      target: activity.actualMeasurement ?? null,
    })),
  };
}
