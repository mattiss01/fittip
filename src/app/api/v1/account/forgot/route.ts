import { after } from "next/server";

import { createAppAuthClient } from "@/lib/supabase/app-user-client";
import { readBody, refuse } from "../../respond";

/** Longer than any address; it only bounds what a request can hand to Auth. */
const EMAIL_MAX_LENGTH = 320;

/**
 * Asks Auth to send a reset mail (ADR-022). The mail's link opens the
 * website. One answer whatever happens, given before Auth is asked, so that
 * neither its words nor its delay say who has an account.
 */
export async function POST(request: Request) {
  const body = await readBody(request);
  if (typeof body?.email !== "string") return refuse("invalid");
  const email = body.email.trim();
  if (email !== "" && email.length <= EMAIL_MAX_LENGTH) {
    after(async () => {
      try {
        await createAppAuthClient().auth.resetPasswordForEmail(email);
      } catch {
        // The answer has been given, and is the same.
      }
    });
  }
  return new Response(null, { status: 204 });
}
