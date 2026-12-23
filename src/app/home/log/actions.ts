"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import type { DeleteLogState, LogActionState } from "./log-action-state";
import { saveLog } from "./save-log";

import {
  CompletionConflictError,
  CompletionPersistenceError,
} from "@/server/completions/completion-log";
import {
  CompletionAuthenticationError,
  createCompletionLog,
} from "@/server/repositories/completion-log-repository";
import { createLiveWorkouts } from "@/server/repositories/live-workout-repository";
import { createProfileRepository } from "@/server/repositories/profile-repository";
import { createRollingPlan } from "@/server/repositories/rolling-plan-repository";

/**
 * The one write this surface makes. It reaches persistence only through
 * `createCompletionLog()`, which is M3-15A's accepted seam, and it never
 * composes a plan change: `skipped` is a fact about what happened, so it is
 * written as a completion status like any other and never reaches
 * `apply_rolling_plan_change_set`.
 *
 * A create names the planned session; an edit names the record and the
 * revision the owner read. Neither ever sends a planned snapshot - the write
 * function captures that from the plan row itself, so no caller can forge one.
 */
export async function logCompletionAction(
  previous: LogActionState,
  formData: FormData,
): Promise<LogActionState> {
  const saved = await saveLog(formData, {
    completions: createCompletionLog,
    plan: createRollingPlan,
    profile: createProfileRepository,
    liveWorkouts: createLiveWorkouts,
  });
  const state = { ...saved, submission: previous.submission + 1 };
  const fromWorkout = formText(formData, "liveWorkoutId") !== "";
  if (state.status === "saved") {
    // Today only. Revalidating this route would re-render the page the owner
    // is standing on, and the write they just made would turn it into the
    // "already logged" notice in place of their receipt.
    revalidatePath("/home/today");
    // A correction can be made from Progress, which lists this record.
    if (state.result === "updated") {
      revalidatePath("/home/progress", "layout");
    } else if (fromWorkout) {
      // The workout's clock leaves every page with it.
      revalidatePath("/home", "layout");
    }
  }
  // A workout logged live (ADR-037) is gone once its log is saved, and the
  // page it was logged from is about that workout: refreshed by this action,
  // it would show "not running" in place of the receipt. It ends on Today
  // instead, where the session now reads as logged.
  if (state.status === "saved" && fromWorkout) {
    redirect(`/home/today?date=${state.returnDate}`);
  }
  return state;
}

/**
 * Deletes a log for good (ADR-031): its activities, and any planned log
 * "Replaced" by it, go with it. It answers to the revision the owner read
 * before confirming, so a log changed or deleted elsewhere since is refused
 * rather than deleted unseen. On success it leaves for where the log was
 * opened from, which says it was deleted; there is nothing left here to show.
 */
export async function deleteLogAction(
  previous: DeleteLogState,
  formData: FormData,
): Promise<DeleteLogState> {
  const answer = (
    status: DeleteLogState["status"],
    message: string,
  ): DeleteLogState => ({
    status,
    message,
    submission: previous.submission + 1,
  });
  const leaveTo = deleteDestination(formData.get("leaveTo"));
  try {
    await (
      await createCompletionLog()
    ).applyChange({
      operation: "delete",
      completionId: formData.get("completionId"),
      expectedRevision: Number(
        formText(formData, "expectedRevision") || Number.NaN,
      ),
    });
  } catch (error) {
    if (error instanceof CompletionConflictError) {
      return answer(
        "conflict",
        "This log changed somewhere else, or is already gone. Reload to see it as it is now.",
      );
    }
    if (error instanceof CompletionAuthenticationError) {
      return answer(
        "session",
        "Your session ended. Sign in again before deleting a log.",
      );
    }
    if (error instanceof CompletionPersistenceError) {
      return answer(
        "error",
        "The delete could not be confirmed. Reload the day to see whether the log is still there.",
      );
    }
    return answer("error", "The log could not be deleted.");
  }
  revalidatePath("/home/today");
  revalidatePath("/home/plan", "layout");
  revalidatePath("/home/progress", "layout");
  redirect(`${leaveTo}${leaveTo.includes("?") ? "&" : "?"}log=deleted`);
}

const DELETE_DESTINATIONS = [
  /^\/home\/today\?date=\d{4}-\d{2}-\d{2}$/,
  /^\/home\/progress$/,
  /^\/home\/plan\/session\/[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
];

/**
 * Back where the log was opened from (owner, 16 Oct 2026), and only to one of
 * these three shapes: the day on Today, Progress, or a Plan session. Anything
 * else, or nothing, is Today.
 */
function deleteDestination(value: FormDataEntryValue | null): string {
  return typeof value === "string" &&
    DELETE_DESTINATIONS.some((shape) => shape.test(value))
    ? value
    : "/home/today";
}

function formText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}
