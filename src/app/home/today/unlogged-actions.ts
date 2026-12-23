"use server";

import { revalidatePath } from "next/cache";

import { skipSession } from "./skip-session";
import type { SkipSessionState } from "./unlogged-state";

import { createCompletionLog } from "@/server/repositories/completion-log-repository";
import { createProfileRepository } from "@/server/repositories/profile-repository";
import { createRollingPlan } from "@/server/repositories/rolling-plan-repository";

/** "Didn't do it" on the website's reminder (`skipSession`). */
export async function skipUnloggedSessionAction(
  previous: SkipSessionState,
  formData: FormData,
): Promise<SkipSessionState> {
  const answered = await skipSession(
    {
      sessionId: formData.get("plannedSessionId"),
      plannedDate: formData.get("plannedDate"),
    },
    {
      completions: createCompletionLog,
      plan: createRollingPlan,
      profile: createProfileRepository,
    },
  );
  // The reminder, the Today dot, and the Plan and Progress that show the
  // log all live under the home layout.
  if (answered.status === "saved") revalidatePath("/home", "layout");
  return { ...answered, submission: previous.submission + 1 };
}
