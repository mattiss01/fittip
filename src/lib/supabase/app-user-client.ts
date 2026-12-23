import "server-only";

import { createClient } from "@supabase/supabase-js";

import { hasAcceptedTerms } from "@/lib/auth/consent-decisions";
import { requireAllowedVerifiedUser } from "@/lib/auth/verified-user";
import type { Database } from "@/lib/supabase/database.types";
import { readServerSupabaseEnvironment } from "@/lib/supabase/server-environment";
import { termsWriteGate } from "@/lib/supabase/terms-write-gate";

/** Nothing outlives the request: the iPhone app keeps its own session. */
const NOTHING_KEPT = {
  persistSession: false,
  autoRefreshToken: false,
  detectSessionInUrl: false,
} as const;

/**
 * The iPhone app's signed-in person (ADR-044): the client the website's
 * cookies make, made from the access token the app sends instead. The token
 * is checked on every use as a cookie's is, the database sees the same
 * person, and writes are refused until the Terms and the health consent stand.
 *
 * It is made only from a token handed to it, never from a cookie, so nothing
 * a browser sends by itself can act through the app's addresses.
 */
export function createAppUserClient(accessToken: string) {
  const environment = readServerSupabaseEnvironment();
  const client = createClient<Database>(
    environment.url,
    environment.publishableKey,
    {
      auth: NOTHING_KEPT,
      global: {
        headers: { Authorization: `Bearer ${accessToken}` },
        fetch: termsWriteGate(
          async (): Promise<boolean> =>
            hasAcceptedTerms(client, await requireAllowedVerifiedUser(client)),
        ),
      },
    },
  );
  // The repositories ask the client who is signed in. It holds no session,
  // so it answers from this token.
  const getClaims = client.auth.getClaims.bind(client.auth);
  client.auth.getClaims = ((jwt, options) =>
    getClaims(jwt ?? accessToken, options)) as typeof getClaims;
  return client;
}

/**
 * For the app's session and account routes only. Unchecked for
 * consent, as the website's auth routes are, since signing in makes the
 * profile before there is anywhere to accept anything
 * (`src/architecture/server-boundary.test.ts` keeps it to them).
 */
export function createAppAuthClient() {
  const environment = readServerSupabaseEnvironment();
  return createClient<Database>(environment.url, environment.publishableKey, {
    // A mail's link then carries a code and never a session.
    auth: { ...NOTHING_KEPT, flowType: "pkce" },
  });
}
