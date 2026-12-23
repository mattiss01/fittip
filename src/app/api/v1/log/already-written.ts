import "server-only";

import {
  CompletionValidationError,
  type Completion,
  type CompletionLog,
} from "@/server/completions/completion-log";

/** Longer than a request takes, so a write just before the answer counts. */
const SLACK_MS = 60_000;

/**
 * The log an earlier try of this same save already wrote, or null. A phone
 * loses its connection between sending and hearing back; the app then says
 * so on the next try (`triedSeconds` since the first), and a second identical
 * log is not written. Only a log written since that first try counts, so
 * training done twice alike is still two logs.
 */
export async function alreadyWritten(
  form: FormData,
  triedSeconds: number,
  log: CompletionLog,
  now = Date.now(),
): Promise<Completion | null> {
  const text = (key: string) => {
    const value = form.get(key);
    return typeof value === "string" ? value.trim() : "";
  };
  const since = now - triedSeconds * 1000 - SLACK_MS;
  const editing = text("operation") === "edit";
  const extra = text("dayChoice") === "extra";
  const planned = !editing && !extra && text("plannedSessionId") !== "";

  let candidates: (Completion | null)[];
  try {
    if (editing) {
      const found = await log.get(text("completionId"));
      candidates = [
        found?.revision === Number(text("expectedRevision")) + 1 ? found : null,
      ];
    } else if (planned) {
      candidates = [await log.findByPlanSession(text("plannedSessionId"))];
    } else {
      const date = text("actualLocalDate");
      candidates = (await log.list(date, date)).filter(
        (one) => one.planSessionId === null,
      );
    }
  } catch (error) {
    // Unreadable fields are the save's to refuse, in its own words.
    if (error instanceof CompletionValidationError) return null;
    throw error;
  }

  const number = (key: string) =>
    text(key) === "" ? undefined : Number(text(key));
  return (
    candidates.find(
      (one) =>
        one !== null &&
        Date.parse(one.updatedAt) >= since &&
        one.status === (extra ? "unplanned" : text("status")) &&
        one.actualLocalDate === text("actualLocalDate") &&
        one.title === text("title") &&
        one.sport === text("sport") &&
        one.durationMinutes === number("durationMinutes") &&
        one.perceivedEffort === number("perceivedEffort") &&
        (one.note ?? "") === text("note"),
    ) ?? null
  );
}
