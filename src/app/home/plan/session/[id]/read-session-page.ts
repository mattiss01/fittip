import "server-only";

import { planWindowFor } from "../../plan-window";
import { readLibraryOptions } from "../../activities/library-options";
import { readMeasurementHistory } from "../../activities/measurement-history";
import { toFillProposal } from "../../fill/open-proposals";
import { toSeriesView, toSessionView } from "../../plan-read";
import type { PlanSessionView } from "../../session-view";
import type {
  CoachCancellationView,
  SessionCancellationView,
  StandsInForView,
} from "./session-page";

import type { LibraryActivityOption } from "@/components/training/activity-editor";
import type { ModeBySport } from "@/lib/training/measurement-default";
import { createCoachCancellations } from "@/server/repositories/coach-cancellation-repository";
import { createCompletionLog } from "@/server/repositories/completion-log-repository";
import { createRollingPlan } from "@/server/repositories/rolling-plan-repository";
import { createSessionCancellations } from "@/server/repositories/session-cancellation-repository";
import type { RollingPlanSeries } from "@/server/rolling-plan/rolling-plan";
import { readOpenSessionActivityProposals } from "@/server/session-detail/open-session-activity-proposals";

/**
 * One session with everything its page shows and changes, read the same for
 * the website's page and the iPhone app (ADR-044). `session` is null when it
 * does not exist or is somebody else's; `requestedDate` finds one from before
 * today.
 */
export async function readSessionPage({
  id,
  requestedDate,
  timezoneName,
}: {
  id: string | null;
  requestedDate: string | null;
  timezoneName: string;
}) {
  const { today, lastDate, lastPlaceableDate } = planWindowFor(timezoneName);

  let session: PlanSessionView | null = null;
  let revision = 0;
  let series: RollingPlanSeries[] = [];
  let library: LibraryActivityOption[] = [];
  let modes: ModeBySport = {};
  let cancellation: SessionCancellationView | null = null;
  let coachCancellation: CoachCancellationView | null = null;
  let standsInFor: StandsInForView | null = null;
  const plan = await createRollingPlan();
  const [slice, allSeries, options, history] = await Promise.all([
    plan.getPlanSlice(today, lastPlaceableDate),
    plan.listSeries(),
    readLibraryOptions(),
    readMeasurementHistory(),
  ]);
  revision = slice.revision;
  series = allSeries;
  library = options;
  modes = history;
  let found = slice.sessions.find((candidate) => candidate.id === id);
  // Today can open a session from a day behind the window. That one is
  // history: it is read here to be shown and logged, and every plan verb
  // refuses it anyway, because replanning never reaches the past.
  if (found === undefined && id !== null && requestedDate !== null) {
    if (requestedDate < today) {
      const past = await plan.getPlanSlice(requestedDate, requestedDate);
      found = past.sessions.find((candidate) => candidate.id === id);
    }
  }
  if (found !== undefined) {
    const [logs, open] = await Promise.all([
      (await createCompletionLog()).findByPlanSessions([found.id]),
      readOpenSessionActivityProposals([found.id]),
    ]);
    const log = logs.find(
      (completion) => completion.planSessionId === found.id,
    );
    const fill = open.find((proposal) => proposal.sessionId === found.id);
    session = {
      ...toSessionView(found),
      ...(log === undefined
        ? {}
        : {
            log: {
              completionId: log.id,
              outcome: log.status,
              actualLocalDate: log.actualLocalDate,
            },
          }),
      ...(fill === undefined ? {} : { openFill: toFillProposal(fill) }),
    };
    // Why it was cancelled is read here and nowhere else, and only for a
    // session that is cancelled (owner, 29 Sep 2026). Since ADR-033 the
    // coach's proposal can be what cancelled it, which is said too.
    const coachCancellations = await createCoachCancellations();
    if (found.status === "cancelled") {
      const [reason, coach] = await Promise.all([
        (await createSessionCancellations()).get(found.id),
        coachCancellations.list([found]),
      ]);
      cancellation = reason;
      const made = coach.get(found.id);
      if (made !== undefined) {
        coachCancellation =
          made.replacedBySessionId === null
            ? { kind: "suggested" }
            : {
                kind: "replaced",
                replacementTitle:
                  slice.sessions.find(
                    (candidate) => candidate.id === made.replacedBySessionId,
                  )?.title ?? null,
              };
      }
    } else {
      // A replacement offers to bring back the session it stands in for,
      // while that one is still cancelled by it and still ahead.
      standsInFor = await coachCancellations.findStandingInFor(
        found.id,
        slice.sessions,
      );
    }
  }

  const segment =
    session?.seriesId == null
      ? undefined
      : series.find((candidate) => candidate.id === session.seriesId);

  return {
    session,
    series: segment === undefined ? undefined : toSeriesView(segment),
    library,
    modes,
    today,
    dateRange: { first: today, last: lastPlaceableDate },
    repeatsThrough: lastDate,
    expectedRevision: revision,
    cancellation,
    coachCancellation,
    standsInFor,
  };
}
