import "server-only";

import { isRefusal } from "@/app/api/v1/session/session-answer";
import { createAppAuthClient } from "@/lib/supabase/app-user-client";

/**
 * Auth's own changes to an account, a new password among them, want a client
 * that holds a session and not only a token. This one holds the app's for the
 * one request: nothing is stored or renewed, so the refresh token is a
 * placeholder and the phone's own stays good. Null when Auth says the session
 * is over, also for an account that is already deleted.
 */
export async function signedInAuthClient(accessToken: string) {
  const client = createAppAuthClient();
  const { error } = await client.auth.setSession({
    access_token: accessToken,
    refresh_token: "never-used",
  });
  if (error && isRefusal(error)) return null;
  if (error) throw error;
  return client;
}
