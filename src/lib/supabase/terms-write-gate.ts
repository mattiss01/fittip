import "server-only";

type Fetch = typeof fetch;

const REST_PATH = "/rest/v1/";

/**
 * What may be sent before the Terms and the health consent stand: the
 * decisions themselves, and the one function that only reads but, as every
 * function call, is a POST. Anything not named here is treated as a write, so
 * a new one is checked without anybody remembering to.
 */
const ALWAYS_ALLOWED = new Set([
  "consent_decisions",
  "rpc/get_rolling_plan_slice",
]);

/**
 * Refuses every database write until the person has accepted the Terms and
 * the health consent (ADR-043 decision 5). The /home layout already sends
 * them to /welcome, but a Server Action is a public endpoint that can be
 * posted to without rendering a page, and a log may hold notes about health.
 *
 * It sits in the client's own `fetch` so that no repository has to repeat it.
 * A refusal is answered as the database would answer one, so each repository
 * reports it as a save that failed. A yes is remembered for the client, which
 * lives for one request; a no, or a check that failed, is asked again.
 */
export function termsWriteGate(
  hasAccepted: () => Promise<boolean>,
  send: Fetch = fetch,
): Fetch {
  let accepted = false;
  return async (input, init) => {
    if (!accepted && isGatedWrite(input, init)) {
      try {
        accepted = await hasAccepted();
      } catch {
        // Consent that cannot be read is no consent.
      }
      if (!accepted) return refusal();
    }
    return send(input, init);
  };
}

function isGatedWrite(
  input: Parameters<Fetch>[0],
  init: Parameters<Fetch>[1],
): boolean {
  const request = input instanceof Request ? input : null;
  const method = (init?.method ?? request?.method ?? "GET").toUpperCase();
  if (method === "GET" || method === "HEAD") return false;
  const { pathname } = new URL(request?.url ?? String(input));
  // Auth is not the person's training data: signing out always works.
  if (!pathname.startsWith(REST_PATH)) return false;
  return !ALWAYS_ALLOWED.has(pathname.slice(REST_PATH.length));
}

function refusal(): Response {
  return Response.json(
    {
      // Not PT403, which `reserve_ai_spend` uses for the coach decision.
      code: "PT428",
      message: "The Terms and the health consent come first.",
      details: null,
      hint: null,
    },
    { status: 403 },
  );
}
