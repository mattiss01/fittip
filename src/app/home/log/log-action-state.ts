/**
 * The completion vocabulary both surfaces speak. Today stamps a logged session
 * with exactly the word the log form wrote it with, so one outcome never has
 * two names anywhere in the flow.
 */
export type CompletionOutcome =
  | "completed"
  | "partially_completed"
  | "skipped"
  | "replaced"
  | "unplanned";

export type CompletionOutcomeChoice = {
  value: CompletionOutcome;
  label: string;
  hint: string;
};

/**
 * The outcomes an owner may choose for a session that was planned. `unplanned`
 * is deliberately absent: the write function refuses a completion that names a
 * planned session and calls itself unplanned, and the reverse, so the choice is
 * decided by which session the log was opened for rather than offered.
 *
 * `skipped` is one of these and nothing more. It records what happened; it
 * never touches the plan.
 */
export const PLANNED_OUTCOMES: readonly CompletionOutcomeChoice[] = [
  {
    value: "completed",
    label: "Completed",
    hint: "You did the session.",
  },
  {
    value: "partially_completed",
    label: "Partly completed",
    hint: "You started it and did some of it.",
  },
  {
    value: "skipped",
    label: "Skipped",
    hint: "You did not do it. The planned session stays on the plan.",
  },
  {
    value: "replaced",
    label: "Replaced",
    hint: "You trained, but did something else instead.",
  },
] as const;

export const UNPLANNED_OUTCOME: CompletionOutcomeChoice = {
  value: "unplanned",
  label: "Unplanned",
  hint: "Training that was not on the plan.",
};

/**
 * The planned outcomes that record training which happened. Done on another
 * day than planned, only these ask "instead of it, or extra?", and only these
 * make the planned day read as done: a skip or a replacement is about the
 * planned session whatever day it is written on.
 */
export const TRAINED_OUTCOMES: ReadonlySet<CompletionOutcome> = new Set([
  "completed",
  "partially_completed",
]);

/**
 * Whether a log records training that happened, which is what a saved
 * session can be made from. A skip or a replacement records none: the
 * replacement's own training is its own unplanned log.
 */
export function recordsTraining(outcome: CompletionOutcome): boolean {
  return TRAINED_OUTCOMES.has(outcome) || outcome === "unplanned";
}

export const COMPLETION_OUTCOME_LABELS: Record<CompletionOutcome, string> = {
  completed: "Completed",
  partially_completed: "Partly completed",
  skipped: "Skipped",
  replaced: "Replaced",
  unplanned: "Unplanned",
};

export type LogActionState = {
  status: "idle" | "saved" | "validation" | "conflict" | "session" | "error";
  message: string;
  /**
   * Increments once per submission, so two identical replies are still
   * distinguishable. The Plan surface keys a stall watchdog on its own
   * counter; this surface has no watchdog yet, so nothing reads this beyond
   * the tests. It is recorded as a known limitation rather than implied here.
   */
  submission: number;
  result?: "created" | "updated" | "deleted";
  /** The day the owner returns to on Today once the write landed. */
  returnDate?: string;
  /** The log the write landed on, so its receipt can save it to the library. */
  completionId?: string;
  /**
   * Whether the log records training that happened, which is what a saved
   * session can be made from. A skip or a replacement records none.
   */
  reusable?: boolean;
  conflict?: "stale" | "timezone" | "duplicate";
};

export const INITIAL_LOG_ACTION_STATE: LogActionState = {
  status: "idle",
  message: "",
  submission: 0,
};

/**
 * What a delete answers when it does not land (ADR-031). A delete that lands
 * answers nothing: it leaves for the day the log was on, which says so.
 */
export type DeleteLogState = {
  status: "idle" | "conflict" | "session" | "error";
  message: string;
  submission: number;
};

export const INITIAL_DELETE_LOG_STATE: DeleteLogState = {
  status: "idle",
  message: "",
  submission: 0,
};
