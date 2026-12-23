import { readLibraryOptions } from "@/app/home/plan/activities/library-options";
import { readMeasurementHistory } from "@/app/home/plan/activities/measurement-history";
import { planWindowFor } from "@/app/home/plan/plan-window";
import { toSavedSessionView } from "@/app/home/plan/saved/saved-session-view";
import { byTitle } from "@/app/home/plan/saved/session-options";
import { createProfileRepository } from "@/server/repositories/profile-repository";
import { createRollingPlan } from "@/server/repositories/rolling-plan-repository";
import { createSavedSessionLibrary } from "@/server/repositories/saved-session-repository";
import { forAppUser } from "../respond";

/**
 * The person's saved activities and sessions, how each sport was last
 * measured, and what adding a session to the plan needs. Without a time zone
 * there is no day to add one to, and `plan` is null.
 */
export async function GET(request: Request) {
  return await forAppUser(request, async () => {
    const [profile, saved, activities, modes] = await Promise.all([
      (await createProfileRepository()).getCurrentProfile(),
      (await createSavedSessionLibrary()).list(),
      readLibraryOptions(),
      readMeasurementHistory(),
    ]);
    const timezoneName = profile?.timezoneName ?? null;
    let plan = null;
    if (timezoneName !== null) {
      const { today, lastDate, lastPlaceableDate } =
        planWindowFor(timezoneName);
      const slice = await (
        await createRollingPlan()
      ).getPlanSlice(today, today);
      plan = {
        today,
        lastPlaceableDate,
        repeatsThrough: lastDate,
        expectedRevision: slice.revision,
      };
    }
    return Response.json({
      activities,
      modes,
      sessions: byTitle(saved).map(toSavedSessionView),
      plan,
    });
  });
}
