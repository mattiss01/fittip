import "server-only";

import { hasAcceptedTerms } from "@/lib/auth/consent-decisions";
import {
  requireAllowedVerifiedUser,
  VerifiedUserAccessError,
} from "@/lib/auth/verified-user";
import { createAppUserClient } from "@/lib/supabase/app-user-client";
import { withAppClient } from "@/lib/supabase/server-user-client";
import { isRefusal } from "./session/session-answer";

/**
 * Every refusal the iPhone app is told apart, and nothing more: no message
 * from Auth or the database crosses (ADR-044).
 */
const REFUSALS = {
  /** The request itself cannot be read. */
  invalid: 400,
  /** A wrong email or password, or an account that is not admitted. */
  credentials: 401,
  /** No session, or one that ended: sign in again. */
  session: 401,
  /** The Terms and the health consent come first. */
  terms: 403,
  /** What was agreed to is not the text as it reads now. */
  version: 409,
  /** Nothing is known to be wrong with the request: try again. */
  unavailable: 503,
} as const;

export function refuse(error: keyof typeof REFUSALS): Response {
  return Response.json({ error }, { status: REFUSALS[error] });
}

/** Three dot-separated parts, as a signed token is; Auth judges the rest. */
const BEARER = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/;
const TOKEN_MAX_LENGTH = 8_000;

function readBearer(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  return header.length > TOKEN_MAX_LENGTH
    ? null
    : (BEARER.exec(header)?.[1] ?? null);
}

export type AppUser = {
  userId: string;
  accessToken: string;
  client: ReturnType<typeof createAppUserClient>;
};

/**
 * Runs `answer` for the person the app's token names, once they are
 * admitted, as every /home page checks. A page is not drawn before the Terms
 * and the health consent stand, so a read is refused here too, unless the
 * address is the one that asks for them.
 */
export async function forAppUser(
  request: Request,
  answer: (user: AppUser) => Promise<Response>,
  { beforeTerms = false }: { beforeTerms?: boolean } = {},
): Promise<Response> {
  const accessToken = readBearer(request);
  if (accessToken === null) return refuse("session");
  try {
    const client = createAppUserClient(accessToken);
    let userId: string;
    try {
      userId = await requireAllowedVerifiedUser(client);
    } catch (error) {
      if (!(error instanceof VerifiedUserAccessError)) throw error;
      return refuse(
        error.authError !== null && !isRefusal(error.authError)
          ? "unavailable"
          : "session",
      );
    }
    if (!beforeTerms && !(await hasAcceptedTerms(client, userId))) {
      return refuse("terms");
    }
    return await withAppClient(client, () =>
      answer({ userId, accessToken, client }),
    );
  } catch {
    return refuse("unavailable");
  }
}

const BODY_MAX_LENGTH = 10_000;

/** A JSON object within the limit, or null for anything else. */
export async function readBody(
  request: Request,
  maxLength = BODY_MAX_LENGTH,
): Promise<Record<string, unknown> | null> {
  try {
    const text = await request.text();
    if (text.length > maxLength) return null;
    const body: unknown = JSON.parse(text);
    return typeof body === "object" && body !== null && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}
