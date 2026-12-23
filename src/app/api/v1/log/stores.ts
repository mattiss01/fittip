import "server-only";

import type { LogStores } from "@/app/home/log/save-log";
import { CompletionLog } from "@/server/completions/completion-log";
import { PostgresCompletionLogAdapter } from "@/server/repositories/completion-log-repository";
import { LiveWorkoutRepository } from "@/server/repositories/live-workout-repository";
import { ProfileRepository } from "@/server/repositories/profile-repository";
import { PostgresRollingPlanAdapter } from "@/server/repositories/rolling-plan-repository";
import { RollingPlan } from "@/server/rolling-plan/rolling-plan";
import type { AppUser } from "../respond";

/** What the app's save of this id already wrote, or null. */
export async function findSave({ client }: AppUser, saveId: string) {
  return await new PostgresCompletionLogAdapter(client, saveId).findSave();
}

/** The app's person's own records, behind the seams the website writes to. */
export function storesOf({ client }: AppUser, saveId?: string): LogStores {
  return {
    completions: async () =>
      new CompletionLog(new PostgresCompletionLogAdapter(client, saveId)),
    plan: async () => new RollingPlan(new PostgresRollingPlanAdapter(client)),
    profile: async () => new ProfileRepository(client),
    liveWorkouts: async () => new LiveWorkoutRepository(client),
  };
}
