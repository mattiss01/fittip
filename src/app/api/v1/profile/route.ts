import { readSetup } from "@/app/home/you/onboarding/read-setup";
import { readCoachDecision } from "@/app/home/you/settings/coach-data/read-coach-decision";
import { isoDateInTimezone } from "@/lib/date/local-date";
import { createProfileRepository } from "@/server/repositories/profile-repository";
import { forAppUser, refuse } from "../respond";

/**
 * What guided setup and every settings page of the app read: the profile, the
 * goals setup goes on from, the weights, and the decision about the coach.
 */
export async function GET(request: Request) {
  return await forAppUser(request, async () => {
    const [{ profile, goals }, weights] = await Promise.all([
      readSetup(),
      createProfileRepository().then((profiles) =>
        profiles.listWeightEntries(),
      ),
    ]);
    // Signing in makes the profile, so without one nothing here can be read.
    if (profile === null) return refuse("session");
    return Response.json({
      profile,
      goals,
      weights,
      // The person's own day, so a weight for today is today where they are.
      today: isoDateInTimezone(new Date(), profile.timezoneName ?? "UTC"),
      coach: await readCoachDecision(profile.timezoneName),
    });
  });
}
