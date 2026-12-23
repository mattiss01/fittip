import {
  recordsTraining,
  type CompletionOutcome,
} from "@/app/home/log/log-action-state";
import { dayLabel } from "@/app/home/log/day-label";
import {
  toExistingView,
  toPlannedView,
  toSnapshotView,
  unplannedOptions,
} from "@/app/home/log/log-views";
import { saveLog, type SavedLog } from "@/app/home/log/save-log";
import {
  isIsoDate,
  isoDateInTimezone,
  shiftIsoDate,
} from "@/lib/date/local-date";
import { forAppUser, readBody, refuse } from "../respond";
import { alreadyWritten } from "./already-written";
import { storesOf } from "./stores";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * What the app's log steps start from, as the website's log page reads it:
 * `completion` for a correction, `session` for a planned session (on `date`,
 * or for a tracked workout in the week up to today), neither for unplanned
 * training. `missing` says that what was asked for is not there.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const completionId = searchParams.get("completion");
  const sessionId = searchParams.get("session");
  const date = searchParams.get("date");
  if (
    (completionId !== null && !UUID.test(completionId)) ||
    (sessionId !== null && !UUID.test(sessionId)) ||
    (date !== null && !isIsoDate(date))
  ) {
    return refuse("invalid");
  }

  return await forAppUser(request, async (user) => {
    const stores = storesOf(user);
    const timezoneName =
      (await (await stores.profile()).getCurrentProfile())?.timezoneName ??
      null;
    const start = {
      timezoneName,
      today: null as string | null,
      planned: null as ReturnType<typeof toSnapshotView>,
      existing: null as ReturnType<typeof toExistingView> | null,
      alreadyLogged: null as { id: string; dayLabel: string } | null,
      unplannedOptions: [] as Awaited<ReturnType<typeof unplannedOptions>>,
      missing: false,
    };
    if (timezoneName === null) return Response.json(start);
    const today = isoDateInTimezone(new Date(), timezoneName);
    start.today = today;
    const log = await stores.completions();

    if (completionId !== null) {
      const completion = await log.get(completionId);
      if (completion === null) {
        return Response.json({ ...start, missing: true });
      }
      const planned = toSnapshotView(completion);
      return Response.json({
        ...start,
        planned,
        existing: toExistingView(completion),
        unplannedOptions:
          planned === null
            ? []
            : await unplannedOptions(
                log,
                planned.localDate,
                today,
                completion.replacedBy,
              ),
      });
    }

    if (sessionId === null) return Response.json(start);
    const slice = await (
      await stores.plan()
    ).getPlanSlice(date ?? shiftIsoDate(today, -7), date ?? today);
    const session = slice.sessions.find(
      (candidate) => candidate.id === sessionId.toLowerCase(),
    );
    if (session === undefined) {
      return Response.json({ ...start, missing: true });
    }
    const [logged, options] = await Promise.all([
      log.findByPlanSession(session.id),
      unplannedOptions(log, session.localDate, today),
    ]);
    return Response.json({
      ...start,
      planned: toPlannedView(session),
      alreadyLogged:
        logged === null
          ? null
          : { id: logged.id, dayLabel: dayLabel(logged.actualLocalDate) },
      unplannedOptions: options,
    });
  });
}

/** Fifty activities with their sets, and a long note. */
const LOG_MAX_LENGTH = 200_000;
/** A workout left unsaved for this long is still looked for. */
const TRIED_MAX_SECONDS = 30 * 86_400;

/**
 * Saves one log: `fields` is what the website's form sends, and the answer
 * what its form is told, so one save serves both. The log's own refusals are
 * answers, with the words to show; only a request that could not be judged is
 * an error. `triedSeconds` is there when an earlier try went unanswered.
 */
export async function POST(request: Request) {
  const body = await readBody(request, LOG_MAX_LENGTH);
  const fields = body?.fields;
  const tried = body?.triedSeconds ?? null;
  if (
    typeof fields !== "object" ||
    fields === null ||
    Object.values(fields).some((value) => typeof value !== "string") ||
    (tried !== null &&
      (typeof tried !== "number" ||
        !(tried >= 0 && tried <= TRIED_MAX_SECONDS)))
  ) {
    return refuse("invalid");
  }
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.set(key, value);

  return await forAppUser(request, async (user) => {
    const stores = storesOf(user);
    if (tried !== null) {
      const written = await alreadyWritten(
        form,
        tried,
        await stores.completions(),
      );
      if (written !== null) {
        const editing = form.get("operation") === "edit";
        return Response.json({
          status: "saved",
          message: editing ? "Log updated" : "Log saved",
          result: editing ? "updated" : "created",
          returnDate: written.actualLocalDate,
          completionId: written.id,
          reusable: recordsTraining(written.status as CompletionOutcome),
        } satisfies SavedLog);
      }
    }
    const saved = await saveLog(form, stores);
    return saved.status === "session"
      ? refuse("session")
      : Response.json(saved);
  });
}
