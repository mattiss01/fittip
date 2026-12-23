import { readPlanWeeks } from "@/app/home/plan/read-plan-weeks";
import { createProfileRepository } from "@/server/repositories/profile-repository";
import { forAppUser } from "../respond";

/** The Plan's weeks, from a quarter back to the last day it can hold. */
export async function GET(request: Request) {
  return await forAppUser(request, async () => {
    const timezoneName =
      (await (await createProfileRepository()).getCurrentProfile())
        ?.timezoneName ?? null;
    if (timezoneName === null) return Response.json({ timezoneName });
    return Response.json({
      timezoneName,
      ...(await readPlanWeeks(timezoneName)),
      // The app reads its library on its own.
      library: undefined,
      modes: undefined,
      savedSessions: undefined,
    });
  });
}
