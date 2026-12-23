import { readSessionPage } from "@/app/home/plan/session/[id]/read-session-page";
import { isIsoDate } from "@/lib/date/local-date";
import { ProfileRepository } from "@/server/repositories/profile-repository";
import { forAppUser, refuse } from "../respond";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** One planned session's own page; `date` finds one from before today. */
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const id = query.get("id") ?? "";
  const date = query.get("date");
  if (!UUID.test(id) || (date !== null && !isIsoDate(date))) {
    return refuse("invalid");
  }
  return await forAppUser(request, async ({ client }) => {
    const profile = await new ProfileRepository(client).getCurrentProfile();
    if (profile?.timezoneName == null) {
      return Response.json({ timezoneName: null });
    }
    const read = await readSessionPage({
      id: id.toLowerCase(),
      requestedDate: date,
      timezoneName: profile.timezoneName,
    });
    return Response.json({ timezoneName: profile.timezoneName, ...read });
  });
}
