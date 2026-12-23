import { redirect } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";

const USER = "00000000-0000-4000-8000-000000000001";
const ID = "7e15b000-0000-4000-8000-000000000001";

const mocks = vi.hoisted(() => ({
  accepted: vi.fn(),
  getClaims: vi.fn(),
  client: { auth: {} as Record<string, unknown> },
  authClient: { signUp: vi.fn(), setSession: vi.fn(), reset: vi.fn() },
  changeGoal: vi.fn(),
  fill: vi.fn(),
  decideCoach: vi.fn(),
  readGoals: vi.fn(),
  readProposal: vi.fn(),
  readRoadmap: vi.fn(),
  deleteAccount: vi.fn(),
  after: vi.fn(),
  cookies: vi.fn(() => {
    throw new Error("an app request read a cookie");
  }),
}));

vi.mock("next/headers", () => ({ cookies: mocks.cookies }));
vi.mock("next/server", async (original) => ({
  ...(await original<typeof import("next/server")>()),
  after: mocks.after,
}));
vi.mock("@/lib/supabase/app-user-client", () => ({
  createAppUserClient: () => mocks.client,
  createAppAuthClient: () => ({
    auth: {
      signUp: mocks.authClient.signUp,
      setSession: mocks.authClient.setSession,
      resetPasswordForEmail: mocks.authClient.reset,
    },
  }),
}));
vi.mock("@/lib/auth/consent-decisions", async (original) => ({
  ...(await original<typeof import("@/lib/auth/consent-decisions")>()),
  hasAcceptedTerms: mocks.accepted,
}));
vi.mock("@/app/home/coach-consent-actions", () => ({
  decideCoachConsentAction: mocks.decideCoach,
}));
vi.mock("@/app/home/you/goals/actions", () => ({
  changeGoalAction: mocks.changeGoal,
}));
vi.mock("@/app/home/plan/fill/actions", () => ({
  fillSessionActivitiesAction: mocks.fill,
  dismissSessionActivitiesAction: vi.fn(),
}));
vi.mock("@/app/home/you/goals/read-goals", () => ({
  readGoals: mocks.readGoals,
}));
vi.mock("@/app/home/plan/proposal/read-proposal-state", () => ({
  readProposalState: mocks.readProposal,
}));
vi.mock("@/app/home/plan/roadmap/read-roadmap-state", () => ({
  readRoadmapState: mocks.readRoadmap,
}));
vi.mock("@/server/account/delete-account", async (original) => ({
  ...(await original<typeof import("@/server/account/delete-account")>()),
  deleteOwnAccount: mocks.deleteAccount,
}));

import { COACH_NOTICE_VERSION } from "@/lib/coach-notice";
import { createServerUserClient } from "@/lib/supabase/server-user-client";
import * as account from "./account/route";
import * as forgot from "./account/forgot/route";
import * as password from "./account/password/route";
import * as coachPlan from "./coach-plan/route";
import * as act from "./do/route";
import * as goals from "./goals/route";
import * as library from "./library/route";
import * as memory from "./memory/route";
import * as plan from "./plan/route";
import * as planSession from "./plan-session/route";
import * as profile from "./profile/route";
import * as progress from "./progress/route";
import * as record from "./record/route";
import * as roadmap from "./roadmap/route";
import * as shell from "./shell/route";
import * as zones from "./zones/route";

function request(
  body?: unknown,
  {
    token = "a.b.c",
    query = "",
  }: { token?: string | null; query?: string } = {},
) {
  return new Request(`https://fittip.example/api/v1/x${query}`, {
    method: body === undefined ? "GET" : "POST",
    headers: token === null ? {} : { authorization: `Bearer ${token}` },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

/** A token as Auth signs one, with this long left. */
function tokenFor(seconds: number) {
  const claims = { sub: USER, exp: Math.floor(Date.now() / 1000) + seconds };
  return `a.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.c`;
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
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  mocks.accepted.mockReset().mockResolvedValue(true);
  mocks.getClaims.mockReset().mockResolvedValue({
    data: { claims: { sub: USER } },
    error: null,
  });
  mocks.client.auth = { getClaims: mocks.getClaims };
  mocks.authClient.setSession.mockResolvedValue({ error: null });
});

describe("the addresses behind the app's screens", () => {
  const reads: [string, () => Promise<Response>, () => Promise<Response>][] = [
    ["coach-plan", coachPlan.GET],
    ["goals", goals.GET],
    ["library", library.GET],
    ["memory", memory.GET],
    ["plan", plan.GET],
    ["plan-session", planSession.GET],
    ["profile", profile.GET],
    ["progress", progress.GET],
    ["record", record.GET],
    ["roadmap", roadmap.GET],
    ["shell", shell.GET],
    ["zones", zones.GET],
  ].map(([name, get]) => {
    const read = get as (request: Request) => Promise<Response>;
    const query = `?id=${ID}`;
    return [
      name as string,
      () => read(request(undefined, { token: null, query })),
      () => read(request(undefined, { query })),
    ];
  });

  it.each(reads)("%s answers nobody without a session", async (_, without) => {
    await expectRefusal(await without(), 401, "session");
  });

  it.each(reads)("%s waits for the Terms", async (_, _without, withToken) => {
    mocks.accepted.mockResolvedValue(false);
    await expectRefusal(await withToken(), 403, "terms");
  });

  it("reads as the person the token names, and no cookie", async () => {
    mocks.readGoals.mockImplementation(async () => {
      expect(await createServerUserClient()).toBe(mocks.client);
      return { goals: [] };
    });
    const response = await goals.GET(request());
    expect(await response.json()).toEqual({ goals: [] });
    expect(mocks.cookies).not.toHaveBeenCalled();
    // Outside an app request nothing of it is left.
    await expect(createServerUserClient()).rejects.toThrow("cookie");
  });

  it("refuses an id or a day that is none", async () => {
    await expectRefusal(
      await record.GET(request(undefined, { query: "?id=1" })),
      400,
      "invalid",
    );
    await expectRefusal(
      await planSession.GET(
        request(undefined, { query: `?id=${ID}&date=2026-02-30` }),
      ),
      400,
      "invalid",
    );
  });
});

describe("the website's actions, asked for by the app", () => {
  it("hands a form's fields on, a repeated one as a list", async () => {
    mocks.changeGoal.mockResolvedValue({ status: "saved", message: "Saved." });
    const response = await act.POST(
      request({
        action: "changeGoal",
        fields: { title: "Run 10 km", sports: ["Running", "Rowing"] },
      }),
    );
    expect(await response.json()).toEqual({
      status: "saved",
      message: "Saved.",
    });
    const form = mocks.changeGoal.mock.calls[0]![1] as FormData;
    expect(form.get("title")).toBe("Run 10 km");
    expect(form.getAll("sports")).toEqual(["Running", "Rowing"]);
  });

  it("hands values on as the types the action takes", async () => {
    mocks.fill.mockResolvedValue({ status: "proposal" });
    await act.POST(
      request(
        {
          action: "fillSession",
          args: { sessionId: ID, note: 3, idempotencyKey: "k", activities: [] },
        },
        { token: tokenFor(3600) },
      ),
    );
    expect(mocks.fill).toHaveBeenCalledWith({
      sessionId: ID,
      note: "",
      idempotencyKey: "k",
      activities: undefined,
      coachNote: undefined,
    });
  });

  it.each([
    { action: "deleteEverything", fields: {} },
    { action: "constructor", fields: {} },
    { action: "__proto__", args: {} },
    { action: "changeGoal" },
    { action: "changeGoal", fields: { title: 1 } },
    { action: "fillSession", args: [] },
    { fields: {} },
  ])("reaches nothing that is not named: %j", async (body) => {
    await expectRefusal(await act.POST(request(body)), 400, "invalid");
    expect(mocks.changeGoal).not.toHaveBeenCalled();
    expect(mocks.fill).not.toHaveBeenCalled();
  });

  it("answers nobody without a session or before the Terms", async () => {
    const body = { action: "changeGoal", fields: {} };
    await expectRefusal(
      await act.POST(request(body, { token: null })),
      401,
      "session",
    );
    mocks.accepted.mockResolvedValue(false);
    await expectRefusal(await act.POST(request(body)), 403, "terms");
    expect(mocks.changeGoal).not.toHaveBeenCalled();
  });

  it("tells a session that ended from an action that moves on", async () => {
    const body = { action: "changeGoal", fields: {} };
    mocks.changeGoal.mockResolvedValueOnce({ status: "session" });
    await expectRefusal(await act.POST(request(body)), 401, "session");
    mocks.changeGoal.mockImplementationOnce(async () => redirect("/"));
    await expectRefusal(await act.POST(request(body)), 401, "session");
    mocks.changeGoal.mockImplementationOnce(async () => redirect("/home/plan"));
    expect(await (await act.POST(request(body))).json()).toEqual({
      status: "done",
    });
  });

  it("asks no coach with a token that may end before the answer", async () => {
    const body = { action: "fillSession", args: { sessionId: ID } };
    for (const token of [tokenFor(200), "a.b.c"]) {
      await expectRefusal(
        await act.POST(request(body, { token })),
        401,
        "session",
      );
    }
    expect(mocks.fill).not.toHaveBeenCalled();
  });

  it("takes agreement to the coach only for the text as it reads now", async () => {
    mocks.decideCoach.mockResolvedValue({ status: "saved", message: null });
    const decide = async (fields: Record<string, string>) =>
      (
        await act.POST(request({ action: "decideCoachConsent", fields }))
      ).json();
    for (const version of ["", "2026-01-01"]) {
      expect(await decide({ decision: "agreed", version })).toMatchObject({
        status: "error",
      });
    }
    expect(mocks.decideCoach).not.toHaveBeenCalled();
    const version = COACH_NOTICE_VERSION;
    expect(await decide({ decision: "agreed", version })).toMatchObject({
      status: "saved",
    });
    expect(await decide({ decision: "declined" })).toMatchObject({
      status: "saved",
    });
  });

  it("says nothing of an error", async () => {
    mocks.changeGoal.mockRejectedValue(new Error("relation goals"));
    await expectRefusal(
      await act.POST(request({ action: "changeGoal", fields: {} })),
      503,
      "unavailable",
    );
  });
});

describe("the coach's proposals", () => {
  const suggestions = {
    memory: { revision: 1, suggestions: [] },
    suggestedGoals: { goalRevision: 1, suggestions: [] },
  };

  it("sends a plan proposal without its record", async () => {
    const proposal = {
      id: ID,
      decision: null,
      providerCode: "secret-provider",
      planningNote: "my private note",
      regenerationFeedback: null,
      content: { weekDescription: "An easy week." },
      items: [{ kind: "session", decision: "proposed" }],
    };
    mocks.readProposal.mockResolvedValue({
      ...suggestions,
      timezoneName: "Europe/Vienna",
      today: "2026-08-30",
      hasGoals: true,
      composable: [],
      planRevision: 4,
      finishKey: "key",
      days: [],
      planChangedSinceComposed: false,
      proposal,
    });
    const text = await (await coachPlan.GET(request())).text();
    expect(text).not.toMatch(/secret-provider|private note/);
    expect(JSON.parse(text).review).toMatchObject({
      proposalId: ID,
      weekDescription: "An easy week.",
      safetyConsiderations: [],
      unresolved: 1,
      planRevision: 4,
      isExample: false,
    });
  });

  it("sends no roadmap's planning note or provider", async () => {
    const content = {
      schemaVersion: "fittip.roadmap.v4",
      title: "To the race",
      startDate: "2026-08-01",
      endDate: "2026-12-01",
      phases: [
        {
          title: "Base",
          focus: "Easy",
          startDate: "2026-08-01",
          endDate: "2026-08-20",
          goalAttention: [],
          milestones: [],
        },
        {
          title: "Build",
          focus: "Harder",
          startDate: "2026-08-21",
          endDate: "2026-12-01",
          goalAttention: [],
          milestones: [],
        },
      ],
    };
    const row = {
      id: ID,
      content,
      startDate: "",
      endDate: "",
      providerCode: "secret-provider",
      planningNote: "my private note",
    };
    mocks.readRoadmap.mockResolvedValue({
      ...suggestions,
      today: "2026-08-30",
      goals: [{ id: "g", title: "10 km", desiredOutcome: "private outcome" }],
      otherGoalTitles: {},
      head: { revision: 2 },
      defaultEndDate: "2026-11-01",
      regenerationsRemaining: 3,
      reached: [],
      reviewedThrough: null,
      reviewDue: null,
      current: row,
      openProposal: row,
    });
    const text = await (await roadmap.GET(request())).text();
    expect(text).not.toMatch(/secret-provider|private/);
    expect(JSON.parse(text)).toMatchObject({
      headRevision: 2,
      goals: [{ id: "g", title: "10 km" }],
      current: { lockedPhases: 1, isExample: false },
      proposal: { startDate: "2026-08-01", inactiveGoals: null },
    });
  });
});

describe("an account, from the app", () => {
  const details = {
    email: " new@example.com ",
    password: "a long enough one 1",
    confirmation: "a long enough one 1",
  };

  it("is made only where the website makes one", async () => {
    mocks.authClient.signUp.mockResolvedValue({ error: null });
    expect(await account.GET().json()).toEqual({ signUp: true });
    expect(
      await (await account.POST(request(details, { token: null }))).json(),
    ).toEqual({ status: "sent" });
    expect(mocks.authClient.signUp.mock.calls[0]![0].email).toBe(
      "new@example.com",
    );

    vi.stubEnv("FITTIP_RUNTIME_MODE", "founder-staging");
    vi.stubEnv("FITTIP_ALLOWED_USER_IDS", USER);
    expect(await account.GET().json()).toEqual({ signUp: false });
    await expectRefusal(
      await account.POST(request(details, { token: null })),
      401,
      "credentials",
    );
    expect(mocks.authClient.signUp).toHaveBeenCalledTimes(1);
  });

  it("is not made with passwords that differ", async () => {
    const response = await account.POST(
      request({ ...details, confirmation: "another" }, { token: null }),
    );
    expect(await response.json()).toEqual({ status: "validation" });
    expect(mocks.authClient.signUp).not.toHaveBeenCalled();
  });

  it("answers a forgotten password before Auth is asked", async () => {
    const response = await forgot.POST(
      request({ email: "tom@example.com" }, { token: null }),
    );
    expect(response.status).toBe(204);
    expect(mocks.authClient.reset).not.toHaveBeenCalled();
    expect(mocks.after).toHaveBeenCalledTimes(1);
  });

  it("can be deleted before the Terms, by its own session only", async () => {
    mocks.accepted.mockResolvedValue(false);
    mocks.deleteAccount.mockResolvedValue("deleted");
    const body = { confirmation: "x" };
    await expectRefusal(
      await account.DELETE(request(body, { token: null })),
      401,
      "session",
    );
    expect(mocks.deleteAccount).not.toHaveBeenCalled();
    expect(await (await account.DELETE(request(body))).json()).toEqual({
      status: "deleted",
    });
    expect(mocks.authClient.setSession.mock.calls[0]![0].access_token).toBe(
      "a.b.c",
    );
  });

  it("says that a session is over, and not that FitTip is down", async () => {
    const body = { confirmation: "DELETE" };
    mocks.authClient.setSession.mockResolvedValue({
      error: { status: 403, code: "user_not_found" },
    });
    await expectRefusal(await account.DELETE(request(body)), 401, "session");
    await expectRefusal(await password.POST(request(body)), 401, "session");
    mocks.authClient.setSession.mockResolvedValue({ error: { status: 503 } });
    await expectRefusal(
      await account.DELETE(request(body)),
      503,
      "unavailable",
    );
    expect(mocks.deleteAccount).not.toHaveBeenCalled();
  });

  it("changes no password without a session", async () => {
    await expectRefusal(
      await password.POST(request(details, { token: null })),
      401,
      "session",
    );
    expect(mocks.authClient.setSession).not.toHaveBeenCalled();
  });
});
