import { VerifiedUserAccessError } from "@/lib/auth/verified-user";
import { createAppAuthClient } from "@/lib/supabase/app-user-client";
import { prepareSignedInAccount } from "@/server/account/prepare-signed-in-account";
import { forAppUser, readBody, refuse } from "../respond";
import { isRefusal, sessionAnswer } from "./session-answer";

/**
 * Signs the iPhone app in (ADR-044). An account that is not admitted gets
 * the same answer as a wrong password, as on the website.
 */
export async function POST(request: Request) {
  const body = await readBody(request);
  if (typeof body?.email !== "string" || typeof body.password !== "string") {
    return refuse("invalid");
  }
  try {
    const client = createAppAuthClient();
    const { data, error } = await client.auth.signInWithPassword({
      email: body.email.trim(),
      password: body.password,
    });
    if (error) return refuse(isRefusal(error) ? "credentials" : "unavailable");
    try {
      await prepareSignedInAccount(client);
    } catch (failure) {
      await client.auth.signOut({ scope: "local" });
      return refuse(
        failure instanceof VerifiedUserAccessError &&
          failure.reason === "not-owner"
          ? "credentials"
          : "unavailable",
      );
    }
    return sessionAnswer(data.session);
  } catch {
    return refuse("unavailable");
  }
}

/** Ends this phone's session; the website stays signed in. */
export async function DELETE(request: Request) {
  return await forAppUser(
    request,
    async ({ client, accessToken }) => {
      const { error } = await client.auth.admin.signOut(accessToken, "local");
      return error
        ? refuse("unavailable")
        : new Response(null, { status: 204 });
    },
    { beforeTerms: true },
  );
}
