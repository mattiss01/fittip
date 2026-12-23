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
 * Only a refusal may call a password or a token wrong.
 */
export function isRefusal(error: AuthError): boolean {
  const status = error.status ?? 0;
  return status >= 400 && status < 500 && status !== 408 && status !== 429;
}

const ENDED: ReadonlySet<string | undefined> = new Set([
  // The token itself is malformed, which no waiting repairs.
  "validation_failed",
  "refresh_token_not_found",
  "refresh_token_already_used",
  "session_not_found",
  "session_expired",
  "user_not_found",
  "user_banned",
]);

/**
 * Whether Auth said that this session is over. The app forgets its session
 * on that answer, so it has to be named: any other refusal, such as a wrong
 * key on our side, would otherwise sign every phone out.
 */
export function isEnded(error: AuthError): boolean {
  return ENDED.has(error.code);
}
