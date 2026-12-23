import { readCoachConsent, readShell } from "@/app/home/read-shell";
import { forAppUser } from "../respond";

/**
 * What every screen of the app draws from, read as the website's layout reads
 * it: the person's sports, whether the coach may be asked, and what the tabs
 * mark. Whether "Later" was pressed is the phone's to remember.
 */
export async function GET(request: Request) {
  return await forAppUser(request, async () => {
    const [shell, coach] = await Promise.all([
      readShell(),
      readCoachConsent(async () => false),
    ]);
    // A workout tracked on the website is the website's to finish.
    const { liveWorkout, ...rest } = shell;
    return Response.json({
      ...rest,
      coach,
      websiteWorkout: liveWorkout !== null,
    });
  });
}
