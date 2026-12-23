import "server-only";

import { createAppAuthClient } from "@/lib/supabase/app-user-client";

/**
 * Auth's own changes to an account, a new password among them, want a client
 * that holds a session and not only a token. This one holds the app's for the
 * one request: nothing is stored or renewed, so the refresh token is a
 * placeholder and the phone's own stays good.
 */
export async function signedInAuthClient(accessToken: string) {
  const client = createAppAuthClient();
  const { error } = await client.auth.setSession({
    access_token: accessToken,
    refresh_token: "never-used",
  });
  if (error) throw error;
  return client;
}
