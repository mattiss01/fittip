import { skipSession } from "@/app/home/today/skip-session";
import { forAppUser, readBody, refuse } from "../../respond";
import { storesOf } from "../stores";

/** "Didn't do it" for one past session, exactly as the website's reminder. */
export async function POST(request: Request) {
  const body = await readBody(request);
  if (body === null) return refuse("invalid");
  return await forAppUser(request, async (user) =>
    Response.json(
      await skipSession(
        { sessionId: body.sessionId, plannedDate: body.date },
        storesOf(user),
      ),
    ),
  );
}
