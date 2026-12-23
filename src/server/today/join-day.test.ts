import { describe, expect, it } from "vitest";

import { joinDay } from "@/server/today/join-day";
import type { Completion } from "@/server/completions/completion-log";
import type { RollingPlanSession } from "@/server/rolling-plan/rolling-plan";

const session = (id: string, startTime?: string) =>
  ({ id, position: 0, startTime }) as RollingPlanSession;
const log = (id: string, planSessionId: string | null) =>
  ({ id, planSessionId }) as Completion;

describe("joinDay", () => {
  it("puts sessions in start order, each with its log from whatever day", () => {
    const day = joinDay({
      planned: [session("evening", "18:00"), session("morning", "07:00")],
      loggedForPlanned: [log("done-elsewhere", "evening")],
      loggedOnDay: [],
      replacedByCoach: new Set(),
    });
    expect(
      day.sessions.map((one) => [one.session.id, one.completion?.id]),
    ).toEqual([
      ["morning", undefined],
      ["evening", "done-elsewhere"],
    ]);
  });

  it("keeps a log no session on the day carries", () => {
    const day = joinDay({
      planned: [session("a")],
      loggedForPlanned: [],
      loggedOnDay: [log("mine", "a"), log("late", "b"), log("free", null)],
      replacedByCoach: new Set(),
    });
    expect(day.unattached.map(({ id }) => id)).toEqual(["late", "free"]);
  });

  it("leaves out what the coach replaced unless it was trained anyway", () => {
    const day = joinDay({
      planned: [session("replaced"), session("trained")],
      loggedForPlanned: [log("anyway", "trained")],
      loggedOnDay: [],
      replacedByCoach: new Set(["replaced", "trained"]),
    });
    expect(day.sessions.map((one) => one.session.id)).toEqual(["trained"]);
  });
});
