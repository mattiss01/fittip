import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { readRuntimePolicy } from "@/lib/auth/runtime-policy";
import { requireAllowedVerifiedUser } from "@/lib/auth/verified-user";
import type { Database } from "@/lib/supabase/database.types";
import type { ServerUserClient } from "@/lib/supabase/server-user-client";
import { ProfileRepository } from "@/server/repositories/profile-repository";

/**
 * What follows a right password, on the website and in the iPhone app: the
 * person must be admitted, and has a profile from here on. Throws when either
 * fails, and the caller then ends the session it just made.
 */
export async function prepareSignedInAccount(
  client: SupabaseClient<Database> | ServerUserClient,
): Promise<{ userId: string; profiles: ProfileRepository }> {
  const profiles = new ProfileRepository(client);
  const userId = await requireAllowedVerifiedUser(client);
  // An account that signed up here was sent a confirmation mail, which
  // Auth records and the account cannot change. On the hosted app every
  // other account is a friend's, made by hand by the owner (ADR-043
  // decision 3), and is new to FitTip in the same way (owner, 20 Nov
  // 2026). Locally, one made another way (a test's, or the local
  // owner's) goes where signing in always went.
  const firstSignIn =
    (await profiles.getCurrentProfile()) === null &&
    (readRuntimePolicy().mode === "founder-staging" ||
      Boolean((await client.auth.getUser()).data.user?.confirmation_sent_at));
  await profiles.ensureCurrentProfile();

  // A confirmation link opened in another browser confirms the account
  // without reaching our callback, so nothing was begun for it; nor was
  // anything for a friend's account the owner made by hand. Either has no
  // profile until this sign-in makes one, and that is how it is told from
  // an older account that never ran setup: its setup is begun here instead.
  if (firstSignIn) {
    try {
      await profiles.startSetup();
    } catch {
      // Setup is optional and reached from You.
    }
  }
  return { userId, profiles };
}
