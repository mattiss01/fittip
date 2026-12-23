import { readRuntimePolicy } from "@/lib/auth/runtime-policy";
import { validateSignUpCredentials } from "@/lib/auth/credentials";
import { createAppAuthClient } from "@/lib/supabase/app-user-client";
import { deleteOwnAccount } from "@/server/account/delete-account";
import { forAppUser, readBody, refuse } from "../respond";
import { signedInAuthClient } from "./signed-in-auth-client";

const canSignUp = () => readRuntimePolicy().mode === "local";

/** Whether an account can be made here, as the website's sign-in page asks. */
export function GET() {
  try {
    return Response.json({ signUp: canSignUp() });
  } catch {
    return refuse("unavailable");
  }
}

/**
 * Makes an account from the app. The mail's link opens the website, which
 * says the account is confirmed; signing in then happens in the app. An
 * address that has an account already is answered like a new one.
 */
export async function POST(request: Request) {
  const body = await readBody(request);
  if (
    typeof body?.email !== "string" ||
    body.email.trim() === "" ||
    typeof body.password !== "string" ||
    typeof body.confirmation !== "string"
  ) {
    return refuse("invalid");
  }
  try {
    if (!canSignUp()) return refuse("credentials");
    if (!validateSignUpCredentials(body.password, body.confirmation).valid) {
      return Response.json({ status: "validation" });
    }
    const { error } = await createAppAuthClient().auth.signUp({
      email: body.email.trim(),
      password: body.password,
      options: {
        emailRedirectTo: new URL("/?auth=confirmed", request.url).toString(),
      },
    });
    return Response.json({ status: error ? "refused" : "sent" });
  } catch {
    return refuse("unavailable");
  }
}

/** Deletes the account and everything in it (ADR-039). */
export async function DELETE(request: Request) {
  const body = await readBody(request);
  return await forAppUser(
    request,
    async ({ accessToken }) => {
      const client = await signedInAuthClient(accessToken);
      if (client === null) return refuse("session");
      const status = await deleteOwnAccount(client, body?.confirmation);
      return status === "session"
        ? refuse("session")
        : Response.json({ status });
    },
    { beforeTerms: true },
  );
}
