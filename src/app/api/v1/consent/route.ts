import { TERMS_VERSION } from "@/lib/legal";
import { Consents } from "@/server/repositories/consent-repository";
import { forAppUser, readBody, refuse } from "../respond";

/** Whether the Terms and the health consent stand, and for which text. */
export async function GET(request: Request) {
  return await forAppUser(
    request,
    async ({ client }) =>
      Response.json({
        accepted: await new Consents(client).termsAccepted(),
        version: TERMS_VERSION,
      }),
    { beforeTerms: true },
  );
}

/**
 * Records both, each ticked on its own line in the app as on /welcome. The
 * version is the one the app was given with the question, so a text that
 * changed in between is asked about again rather than agreed to unread.
 */
export async function POST(request: Request) {
  return await forAppUser(
    request,
    async ({ client }) => {
      const body = await readBody(request);
      if (body?.terms !== true || body.health !== true) {
        return refuse("invalid");
      }
      if (body.version !== TERMS_VERSION) return refuse("version");
      await new Consents(client).acceptTerms();
      return new Response(null, { status: 204 });
    },
    { beforeTerms: true },
  );
}
