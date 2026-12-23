import "server-only";

import type { AuthError, Session } from "@supabase/supabase-js";

/** What the app keeps: its session, and whose it is. */
export function sessionAnswer(session: Session): Response {
  return Response.json({
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
    /** Seconds, so a phone whose clock is wrong still renews in time. */
    expiresIn: session.expires_in,
    userId: session.user.id,
    email: session.user.email ?? "",
  });
}

/**
 * Whether Auth refused, rather than being out of reach or limiting attempts.
 * Only a refusal may sign the app out or call a password wrong.
 */
export function isRefusal(error: AuthError): boolean {
  const status = error.status ?? 0;
  return status >= 400 && status < 500 && status !== 408 && status !== 429;
}
