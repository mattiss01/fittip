import { AuthError } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TERMS_VERSION } from "@/lib/legal";

const USER = "00000000-0000-4000-8000-000000000001";

const mocks = vi.hoisted(() => ({
  createAppUserClient: vi.fn(),
  accepted: vi.fn(),
  acceptTerms: vi.fn(),
  prepare: vi.fn(),
  auth: {
    getClaims: vi.fn(),
    signInWithPassword: vi.fn(),
    refreshSession: vi.fn(),
    signOut: vi.fn(),
    admin: { signOut: vi.fn() },
  },
}));

vi.mock("@/lib/supabase/app-user-client", () => ({
  createAppUserClient: mocks.createAppUserClient,
  createAppAuthClient: () => ({ auth: mocks.auth }),
}));
vi.mock("@/lib/auth/consent-decisions", async (original) => ({
  ...(await original<typeof import("@/lib/auth/consent-decisions")>()),
  hasAcceptedTerms: mocks.accepted,
}));
vi.mock("@/server/account/prepare-signed-in-account", () => ({
  prepareSignedInAccount: mocks.prepare,
}));
vi.mock("@/server/repositories/consent-repository", () => ({
  Consents: class {
    termsAccepted = mocks.accepted;
    acceptTerms = mocks.acceptTerms;
  },
}));

import { requireAllowedVerifiedUser } from "@/lib/auth/verified-user";
import * as consent from "./consent/route";
import * as session from "./session/route";
import * as refresh from "./session/refresh/route";
import * as today from "./today/route";

const session1 = {
  access_token: "a.b.c",
  refresh_token: "r1",
  expires_in: 3600,
  user: { id: USER, email: "tom@example.com", phone: "secret" },
};

function request(
  path: string,
  {
    body,
    token = "a.b.c",
    method = body === undefined ? "GET" : "POST",
  }: { body?: unknown; token?: string | null; method?: string } = {},
) {
  return new Request(`https://fittip.example/api/v1/${path}`, {
    method,
    headers: token === null ? {} : { authorization: `Bearer ${token}` },
    ...(body === undefined
      ? {}
      : { body: typeof body === "string" ? body : JSON.stringify(body) }),
  });
}

async function expectRefusal(
  response: Response,
  status: number,
  error: string,
) {
  expect(response.status).toBe(status);
  expect(await response.json()).toEqual({ error });
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.unstubAllEnvs();
  mocks.auth.getClaims.mockResolvedValue({
    data: { claims: { sub: USER } },
    error: null,
  });
  mocks.auth.signInWithPassword.mockResolvedValue({
    data: { session: session1 },
    error: null,
  });
  mocks.auth.refreshSession.mockResolvedValue({
    data: { session: session1 },
    error: null,
  });
  mocks.auth.admin.signOut.mockResolvedValue({ error: null });
  mocks.createAppUserClient.mockReturnValue({ auth: mocks.auth });
  mocks.accepted.mockResolvedValue(true);
});

/** A hosted app that admits somebody else. */
function admitSomeoneElse() {
  vi.stubEnv("FITTIP_RUNTIME_MODE", "founder-staging");
  vi.stubEnv("FITTIP_ALLOWED_USER_IDS", "00000000-0000-4000-8000-00000000000f");
}

describe("signing the app in", () => {
  const credentials = { email: " tom@example.com ", password: "right" };

  it("answers with the session and nothing else about the account", async () => {
    const response = await session.POST(
      request("session", { body: credentials, token: null }),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      accessToken: "a.b.c",
      refreshToken: "r1",
      expiresIn: 3600,
      userId: USER,
      email: "tom@example.com",
    });
    expect(response.headers.getSetCookie()).toEqual([]);
    expect(mocks.auth.signInWithPassword).toHaveBeenCalledWith({
      email: "tom@example.com",
      password: "right",
    });
  });

  it("gives a wrong password and an account not admitted one answer", async () => {
    mocks.auth.signInWithPassword.mockResolvedValueOnce({
      data: { session: null },
      error: new AuthError("Invalid login", 400, "invalid_credentials"),
    });
    await expectRefusal(
      await session.POST(request("session", { body: credentials })),
      401,
      "credentials",
    );

    admitSomeoneElse();
    mocks.prepare.mockImplementation(requireAllowedVerifiedUser);
    await expectRefusal(
      await session.POST(request("session", { body: credentials })),
      401,
      "credentials",
    );
    expect(mocks.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it.each([429, 500, undefined])(
    "does not call the password wrong when Auth answers %s",
    async (status) => {
      mocks.auth.signInWithPassword.mockResolvedValue({
        data: { session: null },
        error: new AuthError("no", status),
      });
      await expectRefusal(
        await session.POST(request("session", { body: credentials })),
        503,
        "unavailable",
      );
    },
  );

  it.each(["", "[]", "{}", { email: "a", password: 1 }])(
    "refuses a body it cannot read: %j",
    async (body) => {
      await expectRefusal(
        await session.POST(request("session", { body })),
        400,
        "invalid",
      );
      expect(mocks.auth.signInWithPassword).not.toHaveBeenCalled();
    },
  );

  it("signs out this phone's session only", async () => {
    const response = await session.DELETE(
      request("session", { method: "DELETE" }),
    );
    expect(response.status).toBe(204);
    expect(mocks.auth.admin.signOut).toHaveBeenCalledWith("a.b.c", "local");
  });
});

describe("renewing the app's session", () => {
  it("renews it", async () => {
    const response = await refresh.POST(
      request("session/refresh", { body: { refreshToken: "r0" }, token: null }),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ refreshToken: "r1" });
  });

  it("ends it only when Auth refuses, not when Auth is out of reach", async () => {
    mocks.auth.refreshSession.mockResolvedValueOnce({
      data: { session: null },
      error: new AuthError("used", 400, "refresh_token_already_used"),
    });
    const ask = () =>
      refresh.POST(request("session/refresh", { body: { refreshToken: "r" } }));
    await expectRefusal(await ask(), 401, "session");

    mocks.auth.refreshSession.mockResolvedValueOnce({
      data: { session: null },
      error: new AuthError("down", 502),
    });
    await expectRefusal(await ask(), 503, "unavailable");
  });

  it("keeps a session it renewed when Auth cannot then be asked", async () => {
    mocks.auth.getClaims.mockResolvedValue({
      data: null,
      error: new AuthError("down", 503),
    });
    await expectRefusal(
      await refresh.POST(
        request("session/refresh", { body: { refreshToken: "r" } }),
      ),
      503,
      "unavailable",
    );
    expect(mocks.auth.signOut).not.toHaveBeenCalled();
  });

  it("does not end a session over a refusal that is not about it", async () => {
    mocks.auth.refreshSession.mockResolvedValue({
      data: { session: null },
      error: new AuthError("Invalid API key", 401),
    });
    await expectRefusal(
      await refresh.POST(
        request("session/refresh", { body: { refreshToken: "r" } }),
      ),
      503,
      "unavailable",
    );
  });

  it("does not renew someone no longer admitted", async () => {
    admitSomeoneElse();
    await expectRefusal(
      await refresh.POST(
        request("session/refresh", { body: { refreshToken: "r" } }),
      ),
      401,
      "session",
    );
    expect(mocks.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  });
});

describe("the app's signed-in addresses", () => {
  it.each([null, "", "not-a-token", "a.b.c, Bearer d.e.f"])(
    "asks for a sign-in without a token: %s",
    async (token) => {
      for (const answer of [today.GET, consent.GET, session.DELETE]) {
        await expectRefusal(
          await answer(request("today", { token })),
          401,
          "session",
        );
      }
      expect(mocks.createAppUserClient).not.toHaveBeenCalled();
    },
  );

  it("refuses a token Auth does not accept, and a person not admitted", async () => {
    mocks.auth.getClaims.mockResolvedValueOnce({
      data: null,
      error: new AuthError("expired", 401),
    });
    await expectRefusal(await today.GET(request("today")), 401, "session");
    admitSomeoneElse();
    await expectRefusal(await today.GET(request("today")), 401, "session");
  });

  it.each([undefined, 0, 503])(
    "does not blame the token when Auth is out of reach: %s",
    async (status) => {
      mocks.auth.getClaims.mockResolvedValue({
        data: null,
        error: new AuthError("down", status),
      });
      await expectRefusal(
        await today.GET(request("today")),
        503,
        "unavailable",
      );
    },
  );

  it("shows no training before the Terms and the health consent", async () => {
    mocks.accepted.mockResolvedValue(false);
    await expectRefusal(await today.GET(request("today")), 403, "terms");
  });

  it("refuses a day the calendar does not have", async () => {
    await expectRefusal(
      await today.GET(request("today?date=2026-02-30")),
      400,
      "invalid",
    );
  });
});

describe("the Terms and the health consent in the app", () => {
  const both = { terms: true, health: true, version: TERMS_VERSION };

  it("says whether they stand and for which text", async () => {
    mocks.accepted.mockResolvedValue(false);
    const response = await consent.GET(request("consent"));
    expect(await response.json()).toEqual({
      accepted: false,
      version: TERMS_VERSION,
    });
  });

  it("records them together", async () => {
    const response = await consent.POST(request("consent", { body: both }));
    expect(response.status).toBe(204);
    expect(mocks.acceptTerms).toHaveBeenCalledOnce();
  });

  it.each([
    [{ ...both, health: false }, 400, "invalid"],
    [{ ...both, terms: "on" }, 400, "invalid"],
    [{ ...both, version: "2020-01-01" }, 409, "version"],
  ])("does not record %j", async (body, status, error) => {
    await expectRefusal(
      await consent.POST(request("consent", { body })),
      status,
      error,
    );
    expect(mocks.acceptTerms).not.toHaveBeenCalled();
  });
});
