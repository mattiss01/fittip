import { beforeEach, describe, expect, it, vi } from "vitest";

const USER = "00000000-0000-4000-8000-000000000001";
const SESSION = "7e15b000-0000-4000-8000-000000000001";
const LOG = "7e15b000-0000-4000-8000-000000000002";
const SAVE = "7e15b000-0000-4000-8000-000000000003";
const DAY = "2026-08-30";

const mocks = vi.hoisted(() => ({
  accepted: vi.fn(),
  getClaims: vi.fn(),
  storesOf: vi.fn(),
  findSave: vi.fn(),
  log: {
    applyChange: vi.fn(),
    get: vi.fn(),
    list: vi.fn(),
    findByPlanSession: vi.fn(),
  },
  plan: { getPlanSlice: vi.fn(), getPlanCards: vi.fn() },
  profile: { getCurrentProfile: vi.fn(), keepSports: vi.fn() },
}));

vi.mock("@/lib/supabase/app-user-client", () => ({
  createAppUserClient: () => ({ auth: { getClaims: mocks.getClaims } }),
}));
vi.mock("@/lib/auth/consent-decisions", async (original) => ({
  ...(await original<typeof import("@/lib/auth/consent-decisions")>()),
  hasAcceptedTerms: mocks.accepted,
}));
vi.mock("./stores", () => ({
  storesOf: mocks.storesOf,
  findSave: mocks.findSave,
}));

import {
  CompletionDuplicateError,
  type Completion,
} from "@/server/completions/completion-log";
import { CompletionAuthenticationError } from "@/server/repositories/completion-log-repository";
import { GET, POST } from "./route";
import * as skip from "./skip/route";

const fields = {
  operation: "create",
  status: "completed",
  plannedSessionId: SESSION,
  plannedDate: DAY,
  actualLocalDate: DAY,
  title: "Easy run",
  sport: "Running",
  durationMinutes: "45",
  perceivedEffort: "",
  note: "",
  activities: "[]",
};

function written(change: Partial<Completion> = {}): Completion {
  return {
    id: LOG,
    planSessionId: SESSION,
    timezoneName: "Europe/Vienna",
    plannedSnapshot: null,
    status: "completed",
    actualLocalDate: DAY,
    title: "Easy run",
    sport: "Running",
    durationMinutes: 45,
    replacedBy: null,
    replaces: [],
    revision: 0,
    activities: [],
    updatedAt: new Date().toISOString(),
    ...change,
  };
}

function ask(body?: unknown, query = "") {
  return new Request(`https://fittip.example/api/v1/log${query}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { authorization: "Bearer a.b.c" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.getClaims.mockResolvedValue({
    data: { claims: { sub: USER } },
    error: null,
  });
  mocks.accepted.mockResolvedValue(true);
  mocks.findSave.mockResolvedValue(null);
  mocks.storesOf.mockReturnValue({
    completions: async () => mocks.log,
    plan: async () => mocks.plan,
    profile: async () => mocks.profile,
  });
  mocks.profile.getCurrentProfile.mockResolvedValue({
    timezoneName: "Europe/Vienna",
  });
  mocks.plan.getPlanSlice.mockResolvedValue({
    sessions: [{ id: SESSION, localDate: DAY, activities: [] }],
  });
  mocks.log.applyChange.mockResolvedValue({
    completionId: LOG,
    revision: 0,
    result: "created",
  });
  mocks.log.list.mockResolvedValue([]);
  mocks.log.findByPlanSession.mockResolvedValue(null);
});

describe("saving a log from the app", () => {
  it("writes what the website's form writes", async () => {
    const response = await POST(ask({ fields, saveId: SAVE }));
    expect(await response.json()).toMatchObject({
      status: "saved",
      message: "Log saved",
      completionId: LOG,
      returnDate: DAY,
    });
    expect(mocks.storesOf).toHaveBeenCalledWith(expect.anything(), SAVE);
    expect(mocks.log.applyChange).toHaveBeenCalledWith({
      operation: "create",
      completion: {
        status: "completed",
        actualLocalDate: DAY,
        planSessionId: SESSION,
        durationMinutes: 45,
        title: "Easy run",
        sport: "Running",
        activities: [],
      },
    });
  });

  it("answers a refused log with the words to show", async () => {
    mocks.log.applyChange.mockRejectedValue(new CompletionDuplicateError());
    const response = await POST(ask({ fields, saveId: SAVE }));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      status: "conflict",
      conflict: "duplicate",
    });
  });

  it("asks for a new sign-in when the session ended on the way", async () => {
    mocks.log.applyChange.mockRejectedValue(
      new CompletionAuthenticationError(),
    );
    const response = await POST(ask({ fields, saveId: SAVE }));
    expect(response.status).toBe(401);
  });

  it("writes nothing before the Terms, nor from a body it cannot read", async () => {
    mocks.accepted.mockResolvedValueOnce(false);
    expect((await POST(ask({ fields, saveId: SAVE }))).status).toBe(403);
    for (const body of [
      {},
      { fields },
      { fields, saveId: "1" },
      { fields: { status: 1 }, saveId: SAVE },
      { fields: { note: "x".repeat(200_000) }, saveId: SAVE },
    ]) {
      expect((await POST(ask(body))).status).toBe(400);
    }
    expect(mocks.log.applyChange).not.toHaveBeenCalled();
  });
});

describe("trying again after no answer", () => {
  it("answers with the log the first try wrote and writes no second", async () => {
    mocks.findSave.mockResolvedValue({
      completionId: LOG,
      revision: 0,
      result: "created",
    });
    // The session has moved since, which would refuse a new log.
    mocks.plan.getPlanSlice.mockResolvedValue({ sessions: [] });
    expect(await (await POST(ask({ fields, saveId: SAVE }))).json()).toEqual({
      status: "saved",
      message: "Log saved",
      result: "created",
      returnDate: DAY,
      completionId: LOG,
    });
    expect(mocks.findSave).toHaveBeenCalledWith(
      expect.objectContaining({ userId: USER }),
      SAVE,
    );
    expect(mocks.log.applyChange).not.toHaveBeenCalled();
  });

  it("does not write when it cannot look", async () => {
    mocks.findSave.mockRejectedValue(new Error("down"));
    const response = await POST(ask({ fields, saveId: SAVE }));
    expect(response.status).toBe(503);
    expect(mocks.log.applyChange).not.toHaveBeenCalled();
  });
});

describe("what the log steps start from", () => {
  it("names a session, its log if there is one, and a missing one", async () => {
    mocks.log.findByPlanSession.mockResolvedValue(written());
    expect(
      await (
        await GET(ask(undefined, `?session=${SESSION}&date=${DAY}`))
      ).json(),
    ).toMatchObject({
      planned: { id: SESSION, dayLabel: "Sun 30 Aug" },
      alreadyLogged: { id: LOG },
      missing: false,
    });
    expect(mocks.plan.getPlanSlice).toHaveBeenCalledWith(DAY, DAY);

    mocks.plan.getPlanSlice.mockResolvedValue({ sessions: [] });
    expect(
      await (await GET(ask(undefined, `?session=${SESSION}`))).json(),
    ).toMatchObject({ planned: null, missing: true });
    mocks.log.get.mockResolvedValue(null);
    expect(
      await (await GET(ask(undefined, `?completion=${LOG}`))).json(),
    ).toMatchObject({ existing: null, missing: true });
  });

  it("refuses an id or a date that is none", async () => {
    for (const query of ["?session=1", "?completion=x", "?date=2026-02-30"]) {
      expect((await GET(ask(undefined, query))).status).toBe(400);
    }
  });
});

it("logs a past session as skipped, named by the plan", async () => {
  mocks.plan.getPlanCards.mockResolvedValue({
    sessions: [
      { id: SESSION, status: "active", title: "Easy run", sport: "Running" },
    ],
  });
  const response = await skip.POST(ask({ sessionId: SESSION, date: DAY }));
  expect(await response.json()).toMatchObject({
    status: "saved",
    completionId: LOG,
  });
  expect(mocks.log.applyChange.mock.calls[0][0].completion).toMatchObject({
    status: "skipped",
    planSessionId: SESSION,
    title: "Easy run",
  });
});
