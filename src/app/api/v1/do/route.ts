import { forAppUser, readBody, refuse } from "../respond";
import {
  COACH_ACTIONS,
  FORM_ACTIONS,
  VALUE_ACTIONS,
  type Fields,
} from "./actions";

/** Forty activities with their sets fit well within it. */
const MAX_LENGTH = 400_000;

/**
 * One of the website's own actions, asked for by the iPhone app (ADR-044).
 * The answer is what the website's form would be told, so the app shows the
 * same words; `{ status: "done" }` stands for an action that would have moved
 * the browser on. An action's own "session" answer is the session ending.
 */
export async function POST(request: Request) {
  const body = await readBody(request, MAX_LENGTH);
  if (body === null || typeof body.action !== "string") {
    return refuse("invalid");
  }
  const { action } = body;
  const run = readAction(action, body);
  if (run === null) return refuse("invalid");
  return await forAppUser(request, async ({ accessToken }) => {
    // Refused before anything is asked or spent; the app renews and sends it
    // again.
    if (COACH_ACTIONS.has(action) && !lastsForTheCoach(accessToken)) {
      return refuse("session");
    }
    try {
      const answer = await run();
      if (isObject(answer) && answer.status === "session") {
        return refuse("session");
      }
      return Response.json(answer ?? { status: "done" });
    } catch (error) {
      const destination = redirectOf(error);
      if (destination === null) throw error;
      // Where the website sends someone it no longer admits.
      return destination === "/" || destination.startsWith("/auth/")
        ? refuse("session")
        : Response.json({ status: "done" });
    }
  });
}

/** The coach has three minutes; its answer is stored with the same token. */
const COACH_TOKEN_SECONDS = 240;

/**
 * Whether the token, already verified, outlives an answer of the coach. The
 * app's client cannot renew one, so an answer that is paid for could
 * otherwise not be stored.
 */
function lastsForTheCoach(accessToken: string): boolean {
  try {
    const { exp } = JSON.parse(
      Buffer.from(accessToken.split(".")[1], "base64url").toString("utf8"),
    ) as { exp?: unknown };
    return (
      typeof exp === "number" && exp - Date.now() / 1000 > COACH_TOKEN_SECONDS
    );
  } catch {
    return false;
  }
}

function readAction(
  name: string,
  body: Record<string, unknown>,
): (() => Promise<unknown>) | null {
  if (Object.hasOwn(FORM_ACTIONS, name)) {
    const { fields } = body;
    if (!isFields(fields)) return null;
    return () => FORM_ACTIONS[name as keyof typeof FORM_ACTIONS](fields);
  }
  if (Object.hasOwn(VALUE_ACTIONS, name)) {
    const args = body.args ?? {};
    if (!isObject(args)) return null;
    return () => VALUE_ACTIONS[name as keyof typeof VALUE_ACTIONS](args);
  }
  return null;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFields(value: unknown): value is Fields {
  return (
    isObject(value) &&
    Object.values(value).every(
      (one) =>
        typeof one === "string" ||
        (Array.isArray(one) && one.every((each) => typeof each === "string")),
    )
  );
}

/** Where `redirect()` was going, or null when nothing redirected. */
function redirectOf(error: unknown): string | null {
  if (!isObject(error) || typeof error.digest !== "string") return null;
  const [kind, , ...rest] = error.digest.split(";");
  return kind === "NEXT_REDIRECT" ? rest.slice(0, -2).join(";") : null;
}
