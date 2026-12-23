import {
  changeOwnPassword,
  createPasswordCheckClient,
} from "@/server/account/change-password";
import { forAppUser, readBody, refuse } from "../../respond";
import { signedInAuthClient } from "../signed-in-auth-client";

/**
 * A new password while signed in (ADR-042). The person's other devices are
 * signed out; this phone's session stands.
 */
export async function POST(request: Request) {
  const body = await readBody(request);
  if (body === null) return refuse("invalid");
  return await forAppUser(
    request,
    async ({ accessToken }) => {
      const status = await changeOwnPassword(
        await signedInAuthClient(accessToken),
        createPasswordCheckClient,
        {
          current: body.current,
          password: body.password,
          confirmation: body.confirmation,
        },
      );
      return status === "session"
        ? refuse("session")
        : Response.json({ status });
    },
    { beforeTerms: true },
  );
}
