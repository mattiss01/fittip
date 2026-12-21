import {
  act,
  cleanup,
  fireEvent,
  waitFor,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
  useActionStateMock,
  changePlanActionMock,
  changeSeriesActionMock,
  materializePlanSeriesActionMock,
} = vi.hoisted(() => ({
  useActionStateMock: vi.fn(),
  changePlanActionMock: vi.fn(),
  changeSeriesActionMock: vi.fn(),
  materializePlanSeriesActionMock: vi.fn(),
}));

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return { ...actual, useActionState: useActionStateMock };
});

vi.mock("./actions", () => ({ changePlanAction: changePlanActionMock }));
vi.mock("./series-actions", () => ({
  changeSeriesAction: changeSeriesActionMock,
  materializePlanSeriesAction: materializePlanSeriesActionMock,
}));

import {
  INITIAL_PLAN_ACTION_STATE,
  type PlanActionState,
} from "./action-state";
import { PlanManager, type PlanCardView } from "./plan-manager";

// A Wednesday, so the first week has two days before today.
const TODAY = "2026-08-19";
const DATES = Array.from({ length: 14 }, (_, offset) => {
  const date = new Date(`${TODAY}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
});
const LAST = DATES[13];

const action = vi.fn();

function manager(
  sessions: PlanCardView[] = [],
  extra: Partial<Parameters<typeof PlanManager>[0]> = {},
) {
  return (
    <PlanManager
      today={TODAY}
      lastPlaceableDate={LAST}
      repeatsThrough={LAST}
      expectedRevision={3}
      sessions={sessions}
      recoveryDates={[DATES[3]]}
      {...extra}
    />
  );
}

function renderManager(
  state: PlanActionState = INITIAL_PLAN_ACTION_STATE,
  sessions: PlanCardView[] = [],
  extra: Partial<Parameters<typeof PlanManager>[0]> = {},
) {
  useActionStateMock.mockReturnValue([state, action, false]);
  return render(manager(sessions, extra));
}

function day(date: string) {
  return document.querySelector<HTMLElement>(`[data-plan-date="${date}"]`)!;
}

function openNewSession(date: string) {
  fireEvent.click(within(day(date)).getByRole("button", { name: /^Add to / }));
  fireEvent.click(screen.getByRole("button", { name: "New session" }));
}

function createTitleInput() {
  return document.querySelector<HTMLInputElement>("#create-session-title")!;
}

function session(overrides: Partial<PlanCardView> = {}): PlanCardView {
  return {
    id: "7f000000-0000-4000-8000-000000000001",
    localDate: TODAY,
    position: 0,
    title: "Aerobic run",
    sport: "Running",
    expectedDurationMinutes: 60,
    startTime: null,
    status: "active",
    seriesId: null,
    ...overrides,
  };
}

describe("PlanManager", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    Reflect.deleteProperty(document, "elementFromPoint");
  });

  it("shows one week from Monday, with a + only from today on", () => {
    renderManager();
    const days = document.querySelectorAll("[data-plan-date]");

    expect(days).toHaveLength(7);
    expect(days[0].getAttribute("data-plan-date")).toBe("2026-08-17");
    expect(day(TODAY).getAttribute("data-today")).toBe("true");
    expect(day("2026-08-18").getAttribute("data-past")).toBe("true");
    expect(
      within(day("2026-08-18")).queryByRole("button", { name: /^Add to / }),
    ).toBeNull();
    expect(
      within(day(TODAY)).getByRole("button", { name: /^Add to / }),
    ).toBeVisible();
    expect(screen.getByRole("heading", { name: "This week" })).toBeVisible();
    expect(screen.queryByText("Create session")).toBeNull();
  });

  // Owner, 19 Oct 2026: a card dragged onto another open day moves there.
  it("moves a session dropped on another open day, and on no other", () => {
    renderManager(INITIAL_PLAN_ACTION_STATE, [session()]);
    const card = day(TODAY).querySelector<HTMLElement>("[data-draggable]")!;
    const pointAt = vi.fn();
    document.elementFromPoint = pointAt;

    // jsdom has no PointerEvent: a mouse event carries the coordinates.
    const pointer = (
      target: EventTarget,
      type: string,
      init: { clientX?: number; clientY?: number } = {},
    ) => {
      const event = new MouseEvent(type, {
        bubbles: true,
        button: 0,
        ...init,
      });
      Object.assign(event, {
        pointerId: 1,
        pointerType: "mouse",
        isPrimary: true,
      });
      fireEvent(target as Element, event);
    };
    const dragTo = (target: HTMLElement) => {
      pointAt.mockReturnValue(target);
      pointer(card, "pointerdown", { clientX: 200, clientY: 10 });
      pointer(document, "pointermove", { clientX: 200, clientY: 60 });
      pointer(document, "pointerup");
    };

    // A day before today takes nothing.
    dragTo(day("2026-08-18"));
    expect(action).not.toHaveBeenCalled();

    dragTo(day(DATES[2]));
    expect(action).toHaveBeenCalledOnce();
    const sent = action.mock.calls[0][0] as FormData;
    expect(Object.fromEntries(sent)).toEqual({
      operation: "move",
      sessionId: session().id,
      localDate: DATES[2],
      expectedRevision: "3",
    });
    Reflect.deleteProperty(document, "elementFromPoint");
  });

  // Owner, 4 Nov 2026: held on a week arrow, a session turns the week, and
  // drops onto a day there.
  it("turns the week under a session held on its arrow", () => {
    vi.useFakeTimers();
    renderManager(INITIAL_PLAN_ACTION_STATE, [session()]);
    const card = day(TODAY).querySelector<HTMLElement>("[data-draggable]")!;
    const next = screen.getByRole("button", { name: "Next week" });
    const pointAt = vi.fn().mockReturnValue(next);
    document.elementFromPoint = pointAt;
    const pointer = (target: EventTarget, type: string, clientY = 60) => {
      const event = new MouseEvent(type, {
        bubbles: true,
        button: 0,
        clientX: 200,
        clientY,
      });
      Object.assign(event, {
        pointerId: 1,
        pointerType: "mouse",
        isPrimary: true,
      });
      fireEvent(target as Element, event);
    };

    pointer(card, "pointerdown", 10);
    // A mouse lifts it on the first move, and aims it on the next.
    pointer(document, "pointermove");
    pointer(document, "pointermove", 62);
    expect(next).toHaveAttribute("data-aimed");
    act(() => vi.advanceTimersByTime(599));
    expect(screen.getByRole("heading", { name: "This week" })).toBeVisible();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByRole("heading", { name: "Next week" })).toBeVisible();

    pointAt.mockReturnValue(day(DATES[7]));
    pointer(document, "pointermove");
    expect(
      screen.getByRole("button", { name: "Previous week" }),
    ).not.toHaveAttribute("data-aimed");
    pointer(document, "pointerup");
    const sent = action.mock.calls[0][0] as FormData;
    expect(sent.get("localDate")).toBe(DATES[7]);
  });

  it("turns the week at the screen's side, forgetting the day it was over", () => {
    vi.useFakeTimers();
    renderManager(INITIAL_PLAN_ACTION_STATE, [session()]);
    const card = day(TODAY).querySelector<HTMLElement>("[data-draggable]")!;
    document.elementFromPoint = vi.fn().mockReturnValue(day(DATES[2]));
    const side = window.innerWidth - 5;
    const pointer = (target: EventTarget, type: string, clientX: number) => {
      const event = new MouseEvent(type, {
        bubbles: true,
        button: 0,
        clientX,
        clientY: 60,
      });
      Object.assign(event, {
        pointerId: 1,
        pointerType: "mouse",
        isPrimary: true,
      });
      fireEvent(target as Element, event);
    };

    pointer(card, "pointerdown", side - 40);
    pointer(document, "pointermove", side);
    pointer(document, "pointermove", side + 1);
    expect(screen.getByRole("button", { name: "Next week" })).toHaveAttribute(
      "data-aimed",
    );
    act(() => vi.advanceTimersByTime(600));
    expect(screen.getByRole("heading", { name: "Next week" })).toBeVisible();
    // Let go without moving: the day it was over is in the week now gone.
    pointer(document, "pointerup", side + 1);
    expect(action).not.toHaveBeenCalled();
  });

  // Owner, 19 Oct 2026: a card swiped left offers Cancel and Delete.
  it("swipes a card open to cancel it, or to delete it after asking", () => {
    renderManager(INITIAL_PLAN_ACTION_STATE, [session()]);
    const card = day(TODAY).querySelector<HTMLElement>("[data-session-card]")!;
    // At rest a card carries no verbs.
    expect(within(card).queryByRole("button")).toBeNull();

    const swipeLeft = () => {
      fireEvent.touchStart(card, { touches: [{ clientX: 300, clientY: 10 }] });
      fireEvent.touchMove(card, { touches: [{ clientX: 120, clientY: 14 }] });
      fireEvent.touchEnd(card, { touches: [] });
    };
    swipeLeft();
    expect(card.getAttribute("data-swiped")).toBe("true");
    fireEvent.click(within(card).getByRole("button", { name: "Cancel" }));
    expect(Object.fromEntries(action.mock.calls[0][0] as FormData)).toEqual({
      operation: "cancel",
      sessionId: session().id,
      expectedRevision: "3",
    });
    expect(card.getAttribute("data-swiped")).toBeNull();

    swipeLeft();
    fireEvent.click(within(card).getByRole("button", { name: "Delete" }));
    // Asked first: a delete keeps nothing.
    expect(action).toHaveBeenCalledOnce();
    const ask = screen.getByRole("dialog", { name: "Delete Aerobic run?" });
    fireEvent.click(within(ask).getByRole("button", { name: "Delete" }));
    expect(Object.fromEntries(action.mock.calls[1][0] as FormData)).toEqual({
      operation: "delete",
      sessionId: session().id,
      expectedRevision: "3",
    });
  });

  it("swipes a card right to its edit page", () => {
    renderManager(INITIAL_PLAN_ACTION_STATE, [session()]);
    const card = day(TODAY).querySelector<HTMLElement>("[data-session-card]")!;
    fireEvent.touchStart(card, { touches: [{ clientX: 100, clientY: 10 }] });
    fireEvent.touchMove(card, { touches: [{ clientX: 220, clientY: 12 }] });
    fireEvent.touchEnd(card, { touches: [] });
    expect(within(card).getByRole("link", { name: "Edit" })).toHaveAttribute(
      "href",
      `/home/plan/session/${session().id}/edit`,
    );
    expect(within(card).queryByRole("button", { name: "Delete" })).toBeNull();
  });

  it("offers no edit on a cancelled card", () => {
    renderManager(INITIAL_PLAN_ACTION_STATE, [
      session({ status: "cancelled" }),
    ]);
    const card = day(TODAY).querySelector<HTMLElement>("[data-cancelled]")!;
    fireEvent.touchStart(card, { touches: [{ clientX: 100, clientY: 10 }] });
    fireEvent.touchMove(card, { touches: [{ clientX: 220, clientY: 12 }] });
    fireEvent.touchEnd(card, { touches: [] });
    expect(within(card).queryByRole("link", { name: "Edit" })).toBeNull();
  });

  it("leaves a mostly vertical move to the scroll", () => {
    renderManager(INITIAL_PLAN_ACTION_STATE, [session()]);
    const card = day(TODAY).querySelector<HTMLElement>("[data-session-card]")!;
    fireEvent.touchStart(card, { touches: [{ clientX: 200, clientY: 10 }] });
    fireEvent.touchMove(card, { touches: [{ clientX: 170, clientY: 120 }] });
    fireEvent.touchEnd(card, { touches: [] });
    expect(card.getAttribute("data-swiped")).toBeNull();
    expect(within(card).queryByRole("button")).toBeNull();
  });

  it("offers no drag on a logged session", () => {
    renderManager(INITIAL_PLAN_ACTION_STATE, [
      session({
        log: {
          completionId: "c",
          outcome: "completed",
          actualLocalDate: TODAY,
        },
      }),
    ]);
    expect(day(TODAY).querySelector("[data-draggable]")).toBeNull();
  });

  it("pages between weeks with the arrows and the tiles", () => {
    renderManager(INITIAL_PLAN_ACTION_STATE, [
      session({ localDate: DATES[13], expectedDurationMinutes: 90 }),
    ]);
    expect(screen.queryByRole("button", { name: "Previous week" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Next week" }));
    expect(screen.getByRole("heading", { name: "Next week" })).toBeVisible();
    expect(day("2026-08-24")).not.toBeNull();

    // The last week ends past the window: its days are not open yet.
    fireEvent.click(screen.getByRole("button", { name: /Week of Mon 31 Aug/ }));
    expect(day(LAST).getAttribute("data-beyond")).toBe("false");
    expect(day("2026-09-02").getAttribute("data-beyond")).toBe("true");
    expect(day("2026-09-02").textContent).toContain("Not open yet");
    expect(
      within(day("2026-09-02")).queryByRole("button", { name: /^Add to / }),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: "Next week" })).toBeNull();
    // Totals say planned, never done.
    expect(screen.getByText(/1 session · 1 h 30 planned/)).toBeVisible();
  });

  it("keeps a day past the recurring window open for a single session only", () => {
    // Repeats are written through Friday of the first week; sessions may be placed
    // through the whole fortnight.
    renderManager(INITIAL_PLAN_ACTION_STATE, [], {
      repeatsThrough: DATES[2],
      hasRepeats: true,
    });

    // The week that straddles the bound says where repeats stop.
    expect(screen.getByText(/^Repeats are added through /)).toBeVisible();
    // A day inside the recurring window offers the repeat...
    fireEvent.click(
      within(day(DATES[2])).getByRole("button", { name: /^Add to / }),
    );
    fireEvent.click(screen.getByRole("button", { name: "New session" }));
    expect(screen.getByRole("radio", { name: "Doesn't repeat" })).toBeChecked();
    fireEvent.click(screen.getByText("Close"));

    // ...and one past it still has its "+", for a session without one.
    fireEvent.click(screen.getByRole("button", { name: "Next week" }));
    expect(day(DATES[8]).getAttribute("data-beyond")).toBe("false");
    fireEvent.click(
      within(day(DATES[8])).getByRole("button", { name: /^Add to / }),
    );
    fireEvent.click(screen.getByRole("button", { name: "New session" }));
    expect(screen.getByLabelText("Title")).toBeVisible();
    expect(screen.queryByRole("radio", { name: "Doesn't repeat" })).toBeNull();
  });

  it("says nothing about repeats to an owner who has none", () => {
    renderManager(INITIAL_PLAN_ACTION_STATE, [], { repeatsThrough: DATES[4] });
    expect(screen.queryByText(/^Repeats are added through /)).toBeNull();
  });

  it("goes to a day's week from the month calendar without opening its sheet", () => {
    renderManager();

    // Named after the week title it sits on, so the visible words are in it.
    fireEvent.click(
      screen.getByRole("button", { name: "This week, open calendar" }),
    );
    const calendar = screen.getByRole("dialog");
    expect(
      within(calendar).getByRole("heading", { name: "August 2026" }),
    ).toBeVisible();

    // DATES[8] is in next week.
    fireEvent.click(calendar.querySelector(`[data-month-date="${DATES[8]}"]`)!);

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("heading", { name: "Next week" })).toBeVisible();
    expect(day(DATES[8])).not.toBeNull();
  });

  it("opens on the week of the day it was sent back to", () => {
    renderManager(INITIAL_PLAN_ACTION_STATE, [], { initialDate: DATES[8] });
    expect(day(DATES[8])).not.toBeNull();
    expect(day(TODAY)).toBeNull();
  });

  it("opens on this week with the weeks before it behind, read-only", () => {
    // Two weeks of history: the Mondays of 3 and 10 August.
    renderManager(
      INITIAL_PLAN_ACTION_STATE,
      [
        session({
          id: "7f000000-0000-4000-8000-0000000000a1",
          localDate: "2026-08-12",
          title: "Tempo run",
          log: {
            completionId: "7f000000-0000-4000-8000-0000000000c9",
            outcome: "completed",
            actualLocalDate: "2026-08-12",
          },
        }),
        session({
          id: "7f000000-0000-4000-8000-0000000000a3",
          localDate: "2026-08-13",
          title: "Hill run",
          log: {
            completionId: "7f000000-0000-4000-8000-0000000000ca",
            outcome: "completed",
            actualLocalDate: "2026-08-13",
            durationMinutes: 55,
          },
        }),
        session({
          id: "7f000000-0000-4000-8000-0000000000a2",
          localDate: "2026-08-04",
          title: "Long ride",
        }),
      ],
      { firstDate: "2026-08-03" },
    );

    // History does not move where the Plan opens.
    expect(screen.getByRole("heading", { name: "This week" })).toBeVisible();
    expect(day(TODAY)).not.toBeNull();
    expect(
      document
        .querySelector('[aria-current="true"]')
        ?.getAttribute("data-week-start"),
    ).toBe("2026-08-17");
    expect(
      document.querySelector('[data-week-start="2026-08-17"]')?.textContent,
    ).toContain("This wk");

    fireEvent.click(screen.getByRole("button", { name: "Previous week" }));
    expect(screen.getByRole("heading", { name: "Last week" })).toBeVisible();
    // What was planned and how it was logged, opened by its day.
    const logged = day("2026-08-12");
    expect(logged.getAttribute("data-past")).toBe("true");
    // The planned minutes stay beside how it went.
    expect(logged.textContent).toContain("60 min planned · Completed");
    // A log that gives its minutes shows them instead.
    expect(day("2026-08-13").textContent).toContain("55 min · Completed");
    expect(day("2026-08-13").textContent).not.toContain("planned");
    expect(
      within(logged)
        .getByRole("link", { name: "Tempo run" })
        .getAttribute("href"),
    ).toBe(
      // A logged session opens its log's record (owner, 20 Oct 2026).
      "/home/progress/7f000000-0000-4000-8000-0000000000c9?from=plan&date=2026-08-12",
    );
    // No day of a past week can be added to.
    expect(screen.queryByRole("button", { name: /^Add to / })).toBeNull();

    // Further back a week is named by its dates, and the earliest is the end.
    fireEvent.click(screen.getByRole("button", { name: "Previous week" }));
    expect(
      screen.getByRole("heading", { name: "3 Aug – 9 Aug" }),
    ).toBeVisible();
    expect(within(day("2026-08-04")).getByText("Long ride")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Previous week" })).toBeNull();
  });

  it("reaches a past week from the month calendar", () => {
    renderManager(INITIAL_PLAN_ACTION_STATE, [], { firstDate: "2026-08-03" });

    fireEvent.click(
      screen.getByRole("button", { name: "This week, open calendar" }),
    );
    fireEvent.click(
      screen
        .getByRole("dialog")
        .querySelector('[data-month-date="2026-08-05"]')!,
    );

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(day("2026-08-05")).not.toBeNull();
  });

  it("reads an empty date as a dash and a labelled one as recovery", () => {
    renderManager();
    const plain = day(DATES[1]);
    const labelled = day(DATES[3]);

    expect(plain.getAttribute("data-recovery")).toBe("false");
    expect(plain.textContent).toContain("—");
    expect(labelled.getAttribute("data-recovery")).toBe("true");
    expect(labelled.textContent).toContain("Recovery day");
    // Nothing on an empty date may imply completion, a streak, or a judgment.
    expect(plain.textContent).not.toMatch(/rest|complete|done|streak|missed/i);
  });

  it("keeps a recovery day's sessions and its + in the same place", () => {
    renderManager(INITIAL_PLAN_ACTION_STATE, [
      session({ localDate: DATES[3] }),
    ]);
    expect(day(DATES[3]).textContent).toContain("Aerobic run");
    expect(day(DATES[3]).textContent).toContain("Recovery day");
    expect(
      within(day(DATES[3])).getByRole("button", { name: /^Add to / }),
    ).toBeVisible();
  });

  it("offers a new session, the library, and the recovery label from a day's +", async () => {
    renderManager(INITIAL_PLAN_ACTION_STATE, [], {
      savedSessions: [
        {
          id: "7f000000-0000-4000-8000-0000000000a1",
          title: "Hill reps",
          sport: "Running",
          expectedDurationMinutes: 50,
          intent: null,
          note: null,
          activities: [],
        },
      ],
    });
    fireEvent.click(
      within(day(DATES[3])).getByRole("button", { name: /^Add to / }),
    );
    const sheet = screen.getByRole("dialog");
    expect(
      within(sheet).getByRole("button", { name: "New session" }),
    ).toBeVisible();
    expect(
      within(sheet).getByRole("button", { name: "Remove recovery day" }),
    ).toBeVisible();

    fireEvent.click(
      within(sheet).getByRole("button", { name: "Use session from library" }),
    );
    fireEvent.click(screen.getByRole("button", { name: /Hill reps/ }));
    expect(createTitleInput()).toHaveValue("Hill reps");
    expect(
      document.querySelector<HTMLInputElement>("input[name='localDate']"),
    ).toHaveValue(DATES[3]);

    fireEvent.keyDown(document, { key: "Escape" });
    // The sheet slides away before it is gone (R4).
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("keeps the sheet over a refused recovery label and closes it on a saved one", () => {
    const { rerender } = renderManager();
    fireEvent.click(
      within(day(DATES[1])).getByRole("button", { name: /^Add to / }),
    );
    const rerenderWith = (state: PlanActionState) => {
      useActionStateMock.mockReturnValue([state, action, false]);
      rerender(manager());
    };

    rerenderWith({
      status: "conflict",
      message: "Your plan changed somewhere else.",
      submission: 1,
      operation: "set_recovery_day",
      conflict: "stale",
    });
    expect(
      within(screen.getByRole("dialog")).getByRole("alert"),
    ).toHaveTextContent("Your plan changed somewhere else.");

    rerenderWith({
      status: "saved",
      message: "Recovery day set.",
      submission: 2,
      operation: "set_recovery_day",
      localDate: DATES[1],
    });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("uses one editor for a single session or reviewed recurrence", () => {
    renderManager();
    openNewSession(DATES[2]);
    const form = document.querySelector<HTMLFormElement>(
      "[data-create-session]",
    )!;
    const operation = form.querySelector<HTMLInputElement>(
      "input[name='operation']",
    )!;

    expect(operation).toHaveValue("add");
    expect(
      form.querySelector<HTMLInputElement>("input[name='localDate']"),
    ).toHaveValue(DATES[2]);
    expect(
      screen.getByRole("button", { name: "Create session" }),
    ).toBeVisible();
    expect(screen.getByRole("radio", { name: "Doesn't repeat" })).toBeChecked();
    expect(screen.queryByText("Ends", { selector: "legend" })).toBeNull();

    // DATES[2] is a Friday, so the presets are built from it.
    fireEvent.click(screen.getByRole("radio", { name: "Every Friday" }));
    expect(operation).toHaveValue("add_series");
    expect(
      screen.getByRole("list", { name: "Next sessions" }),
    ).toHaveTextContent(/^Fri /);
    expect(
      screen.getByRole("button", { name: "Create recurring sessions" }),
    ).toBeVisible();

    fireEvent.click(screen.getByRole("radio", { name: "Custom" }));
    expect(screen.getByRole("checkbox", { name: "Friday" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Monday" })).not.toBeChecked();
    fireEvent.click(screen.getByRole("checkbox", { name: "Monday" }));

    // The next dates follow the rule as it is built, and the rule is sent
    // under the names the series action reads.
    const next = within(screen.getByRole("list", { name: "Next sessions" }));
    expect(next.getAllByRole("listitem")[0]).toHaveTextContent(/^Fri /);
    expect(next.getAllByRole("listitem")[1]).toHaveTextContent(/^Mon /);
    const sent = new FormData(form);
    expect(sent.get("frequency")).toBe("weekly");
    expect(sent.get("intervalCount")).toBe("1");
    expect(sent.getAll("weekdays").toSorted()).toEqual(["1", "5"]);
    expect(sent.get("noEnd")).toBe("true");

    fireEvent.click(screen.getByRole("radio", { name: "Doesn't repeat" }));
    expect(operation).toHaveValue("add");
    expect(new FormData(form).get("frequency")).toBeNull();
  });

  it("stops a repeat with no day before it reaches the action", () => {
    renderManager();
    openNewSession(DATES[2]);
    const form = document.querySelector<HTMLFormElement>(
      "[data-create-session]",
    )!;
    fireEvent.change(createTitleInput(), { target: { value: "Tempo" } });
    fireEvent.click(screen.getByRole("radio", { name: "Custom" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Friday" }));

    expect(screen.getByText("Choose at least one day.")).toBeVisible();
    const callsBefore = action.mock.calls.length;
    fireEvent.submit(form);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Choose at least one day.",
    );
    expect(action.mock.calls.length).toBe(callsBefore);
  });

  it("keeps a cancelled session on the record rather than hiding it", () => {
    renderManager(INITIAL_PLAN_ACTION_STATE, [
      session({ status: "cancelled" }),
    ]);

    expect(day(TODAY).querySelector("[data-cancelled]")?.textContent).toContain(
      "Cancelled",
    );
    // Reactivate and Delete are on the session's page, one tap away.
    expect(
      screen.getByRole("link", { name: "Aerobic run" }).getAttribute("href"),
    ).toBe(`/home/plan/session/${session().id}`);
    expect(screen.queryByRole("button", { name: "Reactivate" })).toBeNull();
  });

  it("keeps a draft open when a recovery label resolves meanwhile", () => {
    const { rerender } = renderManager();
    openNewSession(DATES[2]);
    fireEvent.change(createTitleInput(), {
      target: { value: "Half in progress" },
    });

    useActionStateMock.mockReturnValue([
      {
        status: "saved",
        message: "Recovery day set.",
        submission: 1,
        operation: "set_recovery_day",
        localDate: TODAY,
      } satisfies PlanActionState,
      action,
      false,
    ]);
    rerender(manager([], { recoveryDates: [DATES[3], TODAY] }));

    expect(createTitleInput()).toHaveValue("Half in progress");
    expect(screen.getByRole("dialog")).toBeVisible();
  });

  it("closes the sheet on a save that created a session and re-seeds a refused one", () => {
    const { rerender } = renderManager();
    const rerenderWith = (state: PlanActionState) => {
      useActionStateMock.mockReturnValue([state, action, false]);
      rerender(manager([session()]));
    };
    openNewSession(TODAY);

    rerenderWith({
      status: "rule",
      message: "A date holds at most ten sessions. Cancel or move one first.",
      submission: 1,
      operation: "add",
      localDate: TODAY,
      conflict: "daily-session-limit",
      draft: {
        title: "Eleventh",
        sport: "Running",
        intent: "",
        expectedDurationMinutes: "",
        startTime: "",
        note: "",
        coachNote: "",
      },
    });
    expect(screen.getByRole("dialog")).toBeVisible();
    expect(createTitleInput()).toHaveValue("Eleventh");
    expect(screen.getAllByRole("status")[0]).toHaveTextContent(
      /at most ten sessions/i,
    );

    rerenderWith({
      status: "saved",
      message: "Session added.",
      submission: 2,
      operation: "add",
      localDate: TODAY,
    });
    expect(screen.queryByRole("dialog")).toBeNull();

    // A new sheet starts empty rather than from the refusal before.
    openNewSession(TODAY);
    expect(createTitleInput()).toHaveValue("");
  });

  it("offers a reload only when the surface knows it is out of date", () => {
    const { rerender } = renderManager();
    expect(screen.queryByRole("link", { name: /Reload/ })).toBeNull();

    useActionStateMock.mockReturnValue([
      {
        status: "conflict",
        message: "Your plan changed somewhere else.",
        submission: 1,
        operation: "cancel",
        conflict: "stale",
      } satisfies PlanActionState,
      action,
      false,
    ]);
    rerender(manager([], { recoveryDates: [] }));

    expect(
      screen.getByRole("link", { name: "Reload the current plan" }),
    ).toHaveAttribute("href", "/home/plan");
  });

  // Owner, 18 Nov 2026: a save is said over the top of the screen and fades;
  // a refusal stays in the page beside its Reload link.
  it("floats a saved change and keeps a refusal in the page", () => {
    const { rerender } = renderManager({
      status: "saved",
      message: "Session added.",
      submission: 1,
      operation: "add",
      localDate: TODAY,
    });
    const toast = document.querySelector('[role="status"][data-toast]');
    expect(toast).toHaveTextContent("Session added.");
    expect(toast).toHaveAttribute("data-toast", "saved");

    useActionStateMock.mockReturnValue([
      {
        status: "conflict",
        message: "Your plan changed somewhere else.",
        submission: 2,
        operation: "cancel",
        conflict: "stale",
      } satisfies PlanActionState,
      action,
      false,
    ]);
    rerender(manager());
    expect(screen.getAllByRole("status")[0]).toHaveTextContent(
      "Your plan changed somewhere else.",
    );
    expect(document.querySelector("[data-toast]")).toBeNull();
  });

  it("floats nothing over an open sheet while it saves", () => {
    const { rerender } = renderManager();
    openNewSession(TODAY);
    useActionStateMock.mockReturnValue([
      INITIAL_PLAN_ACTION_STATE,
      action,
      true,
    ]);
    rerender(manager());

    expect(screen.getByRole("dialog")).toBeVisible();
    expect(document.querySelector("[data-toast]")).toBeNull();
  });

  it("opens a session from a compact card that carries no verbs", () => {
    renderManager(INITIAL_PLAN_ACTION_STATE, [
      session({ seriesId: "7f000000-0000-4000-8000-0000000000b1" }),
    ]);
    const card = document.querySelector<HTMLElement>("[data-session-card]")!;

    // Owner, 29 Sep 2026: every verb lives on the session's own page.
    expect(
      screen.getByRole("link", { name: "Aerobic run" }).getAttribute("href"),
    ).toBe(`/home/plan/session/${session().id}`);
    expect(card.querySelector("button, summary, form")).toBeNull();
    expect(card.textContent).toContain("60 min");
    expect(card.textContent).toContain("Recurring");
  });

  it("opens a session from before today by its day", () => {
    // The session's page reads the window from today on, so a card on one of
    // the week's past days has to say which day it is on to be found.
    renderManager(INITIAL_PLAN_ACTION_STATE, [
      session({ localDate: "2026-08-18" }),
    ]);

    expect(
      screen.getByRole("link", { name: "Aerobic run" }).getAttribute("href"),
    ).toBe(`/home/plan/session/${session().id}?date=2026-08-18`);
  });

  it("gives the same sport the same tone whatever its case", () => {
    renderManager(INITIAL_PLAN_ACTION_STATE, [
      session(),
      session({
        id: "7f000000-0000-4000-8000-000000000002",
        position: 1,
        sport: " running ",
      }),
    ]);
    const [first, second] = document.querySelectorAll("[data-session-card]");
    expect(first.getAttribute("data-tone")).toBe(
      second.getAttribute("data-tone"),
    );
  });

  it("reads a session logged on another day as done there, and opens it", () => {
    renderManager(INITIAL_PLAN_ACTION_STATE, [
      session({
        localDate: DATES[3],
        log: {
          completionId: "7f000000-0000-4000-8000-0000000000c2",
          outcome: "completed",
          actualLocalDate: TODAY,
        },
      }),
    ]);
    const planned = day(DATES[3]);

    // Logged early, it is not still ahead on the day it was planned for.
    expect(planned.querySelector("[data-logged]")?.textContent).toMatch(
      /Completed on \w{3} \d{1,2} \w{3}/,
    );
    expect(planned.querySelector("[data-logged] a")?.getAttribute("href")).toBe(
      `/home/progress/7f000000-0000-4000-8000-0000000000c2?from=plan&date=${DATES[3]}`,
    );
    expect(planned.querySelector("[data-session-card]")).toBeNull();
  });

  it("keeps the card for a skip written ahead, which is about the planned day", () => {
    renderManager(INITIAL_PLAN_ACTION_STATE, [
      session({
        localDate: DATES[3],
        log: {
          completionId: "7f000000-0000-4000-8000-0000000000c4",
          outcome: "skipped",
          actualLocalDate: TODAY,
        },
      }),
    ]);
    const planned = day(DATES[3]);

    expect(planned.querySelector("[data-logged]")).toBeNull();
    expect(planned.querySelector("[data-session-card]")?.textContent).toContain(
      "Skipped",
    );
  });

  it("puts a day's timed sessions first, by time, and shows the time", () => {
    renderManager(INITIAL_PLAN_ACTION_STATE, [
      session({ id: "7f000000-0000-4000-8000-0000000000e1", title: "Core" }),
      session({
        id: "7f000000-0000-4000-8000-0000000000e2",
        title: "Evening run",
        position: 1,
        startTime: "18:00",
      }),
      session({
        id: "7f000000-0000-4000-8000-0000000000e3",
        title: "Swim",
        position: 2,
        startTime: "06:30",
        expectedDurationMinutes: 45,
      }),
    ]);
    const cards = [...day(TODAY).querySelectorAll("[data-session-card]")];

    expect(cards.map((card) => card.querySelector("h3")?.textContent)).toEqual([
      "Swim",
      "Evening run",
      "Core",
    ]);
    expect(cards[0].textContent).toContain("06:30 · 45 min");
  });

  it("shows an unplanned log on its day as a logged card, opening its record", () => {
    renderManager(INITIAL_PLAN_ACTION_STATE, [session()], {
      unplannedLogs: [
        {
          completionId: "7f000000-0000-4000-8000-0000000000d1",
          localDate: TODAY,
          title: "Evening swim",
          sport: "Swimming",
          durationMinutes: 40,
        },
      ],
    });
    const card = day(TODAY).querySelector<HTMLElement>("[data-unplanned-log]")!;

    expect(card.textContent).toContain("Evening swim");
    expect(card.textContent).toContain("40 min · Unplanned");
    expect(card.querySelector("a")?.getAttribute("href")).toBe(
      `/home/progress/7f000000-0000-4000-8000-0000000000d1?from=plan&date=${TODAY}`,
    );
    // Nothing plans it: it is not a session card, and the planned one stays.
    expect(card.hasAttribute("data-session-card")).toBe(false);
    expect(day(TODAY).querySelectorAll("[data-session-card]")).toHaveLength(1);
  });

  // Owner, 21 Dec 2026: training done without a plan counts on the week tile.
  it("adds an unplanned log's minutes to its week tile", () => {
    renderManager(INITIAL_PLAN_ACTION_STATE, [session()], {
      unplannedLogs: [
        {
          completionId: "7f000000-0000-4000-8000-0000000000d1",
          localDate: TODAY,
          title: "Evening swim",
          sport: "Swimming",
          durationMinutes: 40,
        },
      ],
    });
    const tile = screen.getByRole("button", {
      name: "Week of Mon 17 Aug, 1 h planned, 40 min logged unplanned",
    });

    expect(tile.textContent).toContain("1 h 40");
  });

  it("places a timed unplanned log by its start, among the sessions", () => {
    renderManager(
      INITIAL_PLAN_ACTION_STATE,
      [
        session({ title: "Core" }),
        session({
          id: "7f000000-0000-4000-8000-0000000000e2",
          title: "Evening run",
          position: 1,
          startTime: "18:00",
        }),
      ],
      {
        unplannedLogs: [
          {
            completionId: "7f000000-0000-4000-8000-0000000000d2",
            localDate: TODAY,
            title: "Morning swim",
            sport: "Swimming",
            startTime: "06:15",
          },
        ],
      },
    );

    expect(
      [...day(TODAY).querySelectorAll("h3")].map((title) => title.textContent),
    ).toEqual(["Morning swim", "Evening run", "Core"]);
  });

  it("keeps the card for a session logged on its own day", () => {
    renderManager(INITIAL_PLAN_ACTION_STATE, [
      session({
        log: {
          completionId: "7f000000-0000-4000-8000-0000000000c3",
          outcome: "completed",
          actualLocalDate: TODAY,
        },
      }),
    ]);

    // Ending a series from today's logged occurrence starts from this card.
    expect(document.querySelector("[data-logged]")).toBeNull();
    expect(document.querySelector("[data-session-card]")).not.toBeNull();
  });

  it("reads a cancelled session trained anyway as logged", () => {
    renderManager(INITIAL_PLAN_ACTION_STATE, [
      session({
        status: "cancelled",
        log: {
          completionId: "7f000000-0000-4000-8000-0000000000c1",
          outcome: "completed",
          actualLocalDate: TODAY,
        },
      }),
    ]);
    const today = day(TODAY);

    // Logged on its own day, so no date is added.
    expect(today.querySelector("[data-logged]")?.textContent).toContain(
      "Completed",
    );
    expect(today.textContent).not.toMatch(/Completed on/);
    expect(today.textContent).not.toContain("Cancelled");
  });
});
