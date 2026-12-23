import {
  requireAllowedVerifiedUser,
  VerifiedUserAccessError,
} from "@/lib/auth/verified-user";
import { createAppAuthClient } from "@/lib/supabase/app-user-client";
import { readBody, refuse } from "../../respond";
import { isRefusal, sessionAnswer } from "../session-answer";

/**
 * Renews the app's session. Someone no longer admitted is not renewed, and
 * their session ends.
 */
export async function POST(request: Request) {
  const body = await readBody(request);
  if (typeof body?.refreshToken !== "string" || body.refreshToken === "") {
    return refuse("invalid");
  }
  try {
    const client = createAppAuthClient();
    const { data, error } = await client.auth.refreshSession({
      refresh_token: body.refreshToken,
    });
    if (error) return refuse(isRefusal(error) ? "session" : "unavailable");
    if (data.session === null) return refuse("session");
    try {
      await requireAllowedVerifiedUser(client);
    } catch (failure) {
      if (!(failure instanceof VerifiedUserAccessError)) throw failure;
      await client.auth.signOut({ scope: "local" });
      return refuse("session");
    }
    return sessionAnswer(data.session);
  } catch {
    return refuse("unavailable");
  }
}
