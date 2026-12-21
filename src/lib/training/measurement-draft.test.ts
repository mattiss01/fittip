import { describe, expect, it } from "vitest";

import { TRAINING_MEASUREMENT_MODES } from "@/lib/training/measurement";
import { describeMeasurement } from "@/lib/training/describe-measurement";
import {
  buildMeasurement,
  deriveSpeed,
  draftFromMeasurement,
  thirdFieldCycle,
  thirdFieldUnit,
  emptyDraft,
  type IntervalBlockDraft,
  type SetGroupDraft,
} from "@/lib/training/measurement-draft";
import { parseTrainingMeasurement } from "@/server/training/training-measurements";

type Mode = Parameters<typeof buildMeasurement>[0];

/** A draft as the editor would hold it, with only the named fields touched. */
function build(
  mode: Mode,
  fields: Record<string, string> = {},
  groups?: Partial<SetGroupDraft>[],
  blocks?: Partial<IntervalBlockDraft>[],
) {
  const draft = emptyDraft(mode);
  return buildMeasurement(mode, {
    fields: { ...draft.fields, ...fields },
    groups:
      groups === undefined
        ? draft.groups
        : groups.map((group) => ({
            sets: "",
            reps: "",
            time: "",
            load: "",
            by: "reps" as const,
            ...group,
          })),
    blocks:
      blocks === undefined
        ? draft.blocks
        : blocks.map((block) => ({
            repeats: "",
            distance: "",
            time: "",
            rest: "",
            ...block,
          })),
  });
}

describe("an untouched row", () => {
  it("is no target rather than an error, in every mode", () => {
    for (const mode of TRAINING_MEASUREMENT_MODES) {
      expect(buildMeasurement(mode, emptyDraft(mode))).toEqual({
        ok: true,
        measurement: null,
      });
    }
  });

  it("stays no target when only a defaulted unit is present", () => {
    // `emptyDraft` puts kg and km in the selects. A default nobody acted on
    // must not become a measurement of nothing.
    expect(build("sets_reps_load")).toEqual({ ok: true, measurement: null });
    expect(build("time_distance_pace")).toEqual({
      ok: true,
      measurement: null,
    });
  });
});

describe("an activity with nothing to count", () => {
  it("has no target whatever was left lying in the draft", () => {
    // The owner can pick a mode, type into it, and change their mind. What the
    // unmeasured mode means is "no target", not "whatever you typed first".
    expect(
      buildMeasurement("unmeasured", {
        fields: { duration_minutes: "40" },
        groups: [{ sets: "5", reps: "5", time: "", load: "80", by: "reps" }],
      }),
    ).toEqual({ ok: true, measurement: null });
  });

  it("is refused by the server if a target is somehow attached", () => {
    expect(() => parseTrainingMeasurement("unmeasured", {})).toThrow();
    expect(() =>
      parseTrainingMeasurement("unmeasured", { sets: 5, reps: 5 }),
    ).toThrow();
  });
});

describe("set groups", () => {
  it("makes the uniform case the one-group case", () => {
    expect(
      build("sets_reps_load", { load_unit: "kg" }, [
        { sets: "5", reps: "5", load: "82.5" },
      ]),
    ).toEqual({
      ok: true,
      measurement: {
        groups: [{ sets: 5, reps: 5, load: 82.5 }],
        load_unit: "kg",
      },
    });
  });

  it("holds a squat that ramps as one measurement", () => {
    expect(
      build("sets_reps_load", { load_unit: "kg" }, [
        { sets: "3", reps: "5", load: "60" },
        { sets: "1", reps: "3", load: "100" },
      ]),
    ).toEqual({
      ok: true,
      measurement: {
        groups: [
          { sets: 3, reps: 5, load: 60 },
          { sets: 1, reps: 3, load: 100 },
        ],
        load_unit: "kg",
      },
    });
  });

  it("takes sets with no reps, which the flat shape could not say", () => {
    expect(build("sets_reps_load", {}, [{ sets: "3" }])).toEqual({
      ok: true,
      measurement: { groups: [{ sets: 3 }] },
    });
  });

  it("leaves the unit off when no group carries a load", () => {
    const built = build("sets_reps_load", { load_unit: "kg" }, [
      { sets: "3", reps: "8" },
    ]);
    if (!built.ok || built.measurement === null) throw new Error("unreachable");
    expect(built.measurement).not.toHaveProperty("load_unit");
  });

  it("drops a blank row rather than refusing it", () => {
    // The editor always shows one row, so "no target" and "one blank row" are
    // the same intention.
    expect(build("sets_reps_load", {}, [{ sets: "3", reps: "5" }, {}])).toEqual(
      {
        ok: true,
        measurement: { groups: [{ sets: 3, reps: 5 }] },
      },
    );
  });

  it("names the field that is not a number", () => {
    expect(build("sets_reps_load", {}, [{ sets: "many" }])).toEqual({
      ok: false,
      message: "Sets is a whole number from 1 to 100.",
    });
  });
});

describe("what the server would refuse, said in words first", () => {
  it("refuses minutes that are not a number", () => {
    expect(build("duration_intensity", { duration_minutes: "ages" })).toEqual({
      ok: false,
      message: "Minutes are needed for this mode.",
    });
  });

  it("reads a decimal comma as a dot, as a German phone keyboard types it", () => {
    expect(
      build("time_distance_pace", { distance: "8,5", distance_unit: "km" }),
    ).toEqual({
      ok: true,
      measurement: { distance: 8.5, distance_unit: "km" },
    });
    expect(build("sets_reps_load", {}, [{ sets: "3", load: "22,5" }])).toEqual({
      ok: true,
      measurement: { groups: [{ sets: 3, load: 22.5 }], load_unit: "kg" },
    });
  });

  it("refuses a number with two separators rather than guessing", () => {
    expect(
      build("time_distance_pace", { distance: "1,000.5", distance_unit: "km" }),
    ).toEqual({ ok: false, message: expect.any(String) });
  });

  it("takes minutes with no intensity", () => {
    // The owner asked on 25 Sep 2026 that intensity not be mandatory.
    expect(build("duration_intensity", { duration_minutes: "40" })).toEqual({
      ok: true,
      measurement: { duration_minutes: 40 },
    });
  });
});

describe("sets held for a time (ADR-038)", () => {
  it("builds seconds from a clock or a bare number, with a weight", () => {
    expect(
      build("sets_reps_load", { load_unit: "kg" }, [
        { sets: "3", time: "0:45", by: "time" },
        { sets: "2", time: "90", load: "10", by: "time" },
      ]),
    ).toEqual({
      ok: true,
      measurement: {
        groups: [
          { sets: 3, seconds: 45 },
          { sets: 2, seconds: 90, load: 10 },
        ],
        load_unit: "kg",
      },
    });
  });

  it("sends only the answer the row is set to", () => {
    expect(
      build("sets_reps_load", {}, [
        { sets: "3", reps: "8", time: "0:30", by: "time" },
      ]),
    ).toEqual({
      ok: true,
      measurement: { groups: [{ sets: 3, seconds: 30 }] },
    });
    expect(
      build("sets_reps_load", {}, [
        { sets: "3", reps: "8", time: "0:30", by: "reps" },
      ]),
    ).toEqual({ ok: true, measurement: { groups: [{ sets: 3, reps: 8 }] } });
  });

  it("refuses a time that does not read", () => {
    expect(
      build("sets_reps_load", {}, [{ sets: "3", time: "0:4", by: "time" }]).ok,
    ).toBe(false);
  });

  it("comes back as a time row", () => {
    expect(
      draftFromMeasurement("sets_reps_load", {
        groups: [{ sets: 3, seconds: 45 }],
      }).groups,
    ).toEqual([{ sets: "3", reps: "", time: "0:45", load: "", by: "time" }]);
  });
});

describe("intervals (ADR-038)", () => {
  it("builds blocks of distances with rest, and the unit once", () => {
    expect(
      build("intervals", { distance_unit: "m" }, undefined, [
        { repeats: "6", distance: "400", rest: "1:30" },
        { repeats: "4", distance: "200", time: "40", rest: "0" },
      ]),
    ).toEqual({
      ok: true,
      measurement: {
        blocks: [
          { repeats: 6, distance: 400, rest_seconds: 90 },
          { repeats: 4, distance: 200, seconds: 40, rest_seconds: 0 },
        ],
        distance_unit: "m",
      },
    });
  });

  it("builds timed repeats with no unit", () => {
    expect(
      build("intervals", {}, undefined, [
        { repeats: "5", time: "3:00", rest: "2:00" },
      ]),
    ).toEqual({
      ok: true,
      measurement: {
        blocks: [{ repeats: 5, seconds: 180, rest_seconds: 120 }],
      },
    });
  });

  it("refuses a block with neither a distance nor a time", () => {
    expect(
      build("intervals", {}, undefined, [{ repeats: "6", rest: "1:00" }]),
    ).toEqual({ ok: false, message: "Each block needs a distance or a time." });
  });

  it("refuses repeats that are not a count", () => {
    expect(
      build("intervals", {}, undefined, [{ repeats: "", distance: "400" }]).ok,
    ).toBe(false);
  });

  it("keeps a zero rest, typed or read back as 0:00", () => {
    const measurement = {
      blocks: [{ repeats: 4, seconds: 60, rest_seconds: 0 }],
    };
    const draft = draftFromMeasurement("intervals", measurement);
    expect(draft.blocks?.[0]?.rest).toBe("0:00");
    expect(buildMeasurement("intervals", draft)).toEqual({
      ok: true,
      measurement,
    });
  });

  it("round-trips through the form", () => {
    const measurement = {
      blocks: [{ repeats: 8, distance: 400, seconds: 90, rest_seconds: 60 }],
      distance_unit: "m" as const,
    };
    const draft = draftFromMeasurement("intervals", measurement);
    expect(buildMeasurement("intervals", draft)).toEqual({
      ok: true,
      measurement,
    });
  });
});

describe("clock readings", () => {
  it("reads mm:ss and h:mm:ss", () => {
    expect(build("time_distance_pace", { duration: "7:30" })).toEqual({
      ok: true,
      measurement: { duration_seconds: 450 },
    });
    expect(build("time_distance_pace", { duration: "1:05:00" })).toEqual({
      ok: true,
      measurement: { duration_seconds: 3900 },
    });
  });

  it("refuses a single digit after a colon rather than guessing", () => {
    // 7:5 is ambiguous between 7:05 and 7:50, and picking one silently
    // changes what the owner wrote.
    expect(build("time_distance_pace", { duration: "7:5" }).ok).toBe(false);
  });

  it("refuses more than 59 in a minutes or seconds place", () => {
    expect(build("time_distance_pace", { duration: "7:61" }).ok).toBe(false);
  });
});

describe("pace is arithmetic", () => {
  it("works pace out from time and distance", () => {
    expect(
      build("time_distance_pace", {
        duration: "20:00",
        distance: "5",
        distance_unit: "km",
      }),
    ).toEqual({
      ok: true,
      measurement: {
        duration_seconds: 1200,
        distance: 5,
        distance_unit: "km",
        pace_seconds_per_unit: 240,
        pace_unit: "sec/km",
      },
    });
  });

  it("paces per hundred for metres, which is how swimming reads", () => {
    const built = build("time_distance_pace", {
      duration: "30:00",
      distance: "1500",
      distance_unit: "m",
    });
    if (!built.ok || built.measurement === null) throw new Error("unreachable");
    expect(built.measurement).toMatchObject({
      pace_seconds_per_unit: 120,
      pace_unit: "sec/100m",
    });
  });

  it("keeps a typed pace when there is no distance to work it out from", () => {
    expect(build("time_distance_pace", { pace: "4:45" })).toEqual({
      ok: true,
      measurement: { pace_seconds_per_unit: 285, pace_unit: "sec/km" },
    });
  });
});

describe("round trips", () => {
  it("brings a clock reading back as it was typed", () => {
    const built = build("time_distance_pace", { pace: "4:45" });
    if (!built.ok || built.measurement === null) throw new Error("unreachable");
    expect(
      draftFromMeasurement("time_distance_pace", built.measurement).fields.pace,
    ).toBe("4:45");
  });

  it("brings set groups back as rows", () => {
    const built = build("sets_reps_load", { load_unit: "kg" }, [
      { sets: "3", reps: "5", load: "60" },
      { sets: "1", reps: "3", load: "100" },
    ]);
    if (!built.ok || built.measurement === null) throw new Error("unreachable");
    expect(
      draftFromMeasurement("sets_reps_load", built.measurement).groups,
    ).toEqual([
      { sets: "3", reps: "5", time: "", load: "60", by: "reps" },
      { sets: "1", reps: "3", time: "", load: "100", by: "reps" },
    ]);
  });

  it("brings the flat shape back as a single row", () => {
    // Nothing writes the flat shape any more, but a measurement sealed into
    // history can still be read into a form.
    expect(
      draftFromMeasurement("sets_reps_load", {
        sets: 5,
        reps: 5,
        load: 82.5,
        load_unit: "kg",
      }).groups,
    ).toEqual([{ sets: "5", reps: "5", time: "", load: "82.5", by: "reps" }]);
  });
});

describe("the editor and the server agree", () => {
  // The claim `measurement-draft.ts` makes about itself: anything it calls
  // buildable, `parseTrainingMeasurement` accepts — and that function mirrors
  // `is_valid_training_measurement`, which is the authority. Where these skew,
  // the owner gets a generic "invalid measurement" from a form that said it
  // was fine.
  const cases: [Mode, Record<string, string>, Partial<SetGroupDraft>[]?][] = [
    ["sets_reps_load", {}, [{ sets: "4", reps: "8" }]],
    [
      "sets_reps_load",
      { load_unit: "kg" },
      [{ sets: "5", reps: "5", load: "82.5" }],
    ],
    [
      "sets_reps_load",
      { load_unit: "lb" },
      [{ sets: "3", reps: "10", load: "135" }],
    ],
    [
      "sets_reps_load",
      { load_unit: "kg" },
      [
        { sets: "3", reps: "5", load: "60" },
        { sets: "1", reps: "3", load: "100" },
      ],
    ],
    ["sets_reps_load", {}, [{ sets: "3" }]],
    ["sets_reps_load", {}, [{ reps: "8" }]],
    ["sets_reps_load", { load_unit: "kg" }, [{ load: "100" }]],
    ["time_distance_pace", { duration: "45:00" }],
    ["time_distance_pace", { distance: "10", distance_unit: "km" }],
    ["time_distance_pace", { pace: "4:45", pace_unit: "sec/km" }],
    [
      "time_distance_pace",
      { duration: "1:30:00", distance: "21.1", distance_unit: "km" },
    ],
    ["time_distance_pace", { distance: "400", distance_unit: "m" }],
    ["duration_intensity", { duration_minutes: "40" }],
    ["duration_intensity", { duration_minutes: "40", intensity: "easy" }],
    ["duration_intensity", { duration_minutes: "60", intensity: "very_hard" }],
  ];

  for (const [mode, fields, groups] of cases) {
    it(`${mode}: ${JSON.stringify({ ...fields, ...(groups ? { groups } : {}) })}`, () => {
      const built = build(mode, fields, groups);
      expect(built.ok).toBe(true);
      if (!built.ok || built.measurement === null) {
        throw new Error("expected a measurement");
      }
      expect(() =>
        parseTrainingMeasurement(mode, built.measurement),
      ).not.toThrow();
    });
  }

  it("intervals and timed sets agree with the server", () => {
    for (const built of [
      build("intervals", { distance_unit: "m" }, undefined, [
        { repeats: "6", distance: "400", rest: "1:30" },
      ]),
      build("sets_reps_load", {}, [{ sets: "3", time: "0:45", by: "time" }]),
    ]) {
      if (!built.ok || built.measurement === null) {
        throw new Error("expected a measurement");
      }
      const measurement = built.measurement;
      expect(() =>
        parseTrainingMeasurement(
          "blocks" in measurement ? "intervals" : "sets_reps_load",
          measurement,
        ),
      ).not.toThrow();
    }
  });
});

describe("the third field's unit follows the distance (owner, 21 Dec 2026)", () => {
  it("starts in the distance unit's own pace, and keeps a chosen unit", () => {
    expect(thirdFieldUnit(undefined, "km")).toBe("sec/km");
    expect(thirdFieldUnit("", "m")).toBe("sec/100m");
    expect(thirdFieldUnit("sec/km", "m")).toBe("sec/km");
    expect(thirdFieldUnit("mph", "km")).toBe("mph");
    expect(thirdFieldCycle(undefined, "km")).toEqual(["sec/km", "km/h"]);
    // A stored pairing the switch would not offer stays reachable.
    expect(thirdFieldCycle("mph", "km")).toEqual(["mph", "sec/km", "km/h"]);
  });

  // Review, 21 Dec 2026: the digits would stay and the meaning change.
  it("saves a stored speed again in its own unit, whatever the distance's", () => {
    const stored = {
      distance: 40,
      distance_unit: "km",
      speed: 25,
      speed_unit: "mph",
    } as const;
    expect(
      buildMeasurement(
        "time_distance_pace",
        draftFromMeasurement("time_distance_pace", stored),
      ),
    ).toEqual({ ok: true, measurement: stored });
  });

  it("works a track pace out per km from metres", () => {
    expect(
      build("time_distance_pace", {
        duration: "20:00",
        distance: "5000",
        distance_unit: "m",
        pace_unit: "sec/km",
      }),
    ).toMatchObject({
      ok: true,
      measurement: { pace_seconds_per_unit: 240, pace_unit: "sec/km" },
    });
  });

  it("brings a swim pace with no distance back per 100 m", () => {
    const draft = draftFromMeasurement("time_distance_pace", {
      pace_seconds_per_unit: 110,
      pace_unit: "sec/100m",
    });
    expect(draft.fields.distance_unit).toBe("m");
    expect(buildMeasurement("time_distance_pace", draft)).toEqual({
      ok: true,
      measurement: { pace_seconds_per_unit: 110, pace_unit: "sec/100m" },
    });
  });
});

describe("watts and speed (owner, 19 Dec 2026)", () => {
  it("works a ride out as km/h, not as a pace", () => {
    expect(
      build("time_distance_pace", {
        duration: "1:00:00",
        distance: "30",
        distance_unit: "km",
        pace_unit: "km/h",
      }),
    ).toEqual({
      ok: true,
      measurement: {
        duration_seconds: 3600,
        distance: 30,
        distance_unit: "km",
        speed: 30,
        speed_unit: "km/h",
      },
    });
  });

  it("converts the distance into the speed unit chosen", () => {
    expect(deriveSpeed(3600, 20, "mi", "km/h")).toBe(32.2);
    expect(deriveSpeed(1800, 15000, "m", "mph")).toBe(18.6);
    expect(deriveSpeed(undefined, 20, "km", "km/h")).toBeNull();
  });

  it("takes a typed speed with a decimal comma when there is no distance", () => {
    expect(
      build("time_distance_pace", {
        duration: "45:00",
        pace: "28,5",
        pace_unit: "km/h",
      }),
    ).toEqual({
      ok: true,
      measurement: { duration_seconds: 2700, speed: 28.5, speed_unit: "km/h" },
    });
  });

  it("keeps a pace for a run", () => {
    const built = build("time_distance_pace", {
      duration: "20:00",
      distance: "5",
      distance_unit: "km",
      pace_unit: "sec/km",
    });
    expect(built).toEqual({
      ok: true,
      measurement: {
        duration_seconds: 1200,
        distance: 5,
        distance_unit: "km",
        pace_seconds_per_unit: 240,
        pace_unit: "sec/km",
      },
    });
  });

  it("puts watts beside minutes, with or without an intensity", () => {
    expect(
      build("duration_intensity", { duration_minutes: "45", watts: "180" }),
    ).toEqual({ ok: true, measurement: { duration_minutes: 45, watts: 180 } });
  });

  it("refuses watts that are not whole", () => {
    expect(
      build("duration_intensity", { duration_minutes: "45", watts: "180,5" }),
    ).toEqual({
      ok: false,
      message: "Watts are a whole number from 1 to 3000.",
    });
  });

  // Owner, 21 Dec 2026: with a distance there is seldom a power meter.
  it("offers no watts on time and distance, and drops a stored one on edit", () => {
    expect(
      build("time_distance_pace", { duration: "45:00", watts: "200" }),
    ).toEqual({ ok: true, measurement: { duration_seconds: 2700 } });
    const draft = draftFromMeasurement("time_distance_pace", {
      duration_seconds: 2700,
      speed: 28.5,
      speed_unit: "km/h",
      watts: 210,
    });
    expect(draft.fields).toMatchObject({
      duration: "45:00",
      pace: "28.5",
      pace_unit: "km/h",
    });
    expect(draft.fields.watts).toBeUndefined();
  });

  it("agrees with the server, which refuses a pace beside a speed", () => {
    for (const [mode, fields] of [
      [
        "time_distance_pace",
        {
          duration: "1:00:00",
          distance: "30",
          distance_unit: "km",
          pace_unit: "mph",
        },
      ],
      ["duration_intensity", { duration_minutes: "45", watts: "180" }],
    ] as const) {
      const built = build(mode, fields);
      if (!built.ok || built.measurement === null) {
        throw new Error("expected a measurement");
      }
      expect(() =>
        parseTrainingMeasurement(mode, built.measurement),
      ).not.toThrow();
    }
    expect(() =>
      parseTrainingMeasurement("time_distance_pace", {
        duration_seconds: 3600,
        pace_seconds_per_unit: 126,
        pace_unit: "sec/km",
        speed: 28.5,
        speed_unit: "km/h",
      }),
    ).toThrow();
    expect(() =>
      parseTrainingMeasurement("time_distance_pace", { watts: 200 }),
    ).toThrow();
    expect(() =>
      parseTrainingMeasurement("duration_intensity", {
        duration_minutes: 45,
        watts: 3001,
      }),
    ).toThrow();
  });

  it("is described as a rider would say it", () => {
    expect(
      describeMeasurement({
        duration_seconds: 3600,
        distance: 30,
        distance_unit: "km",
        speed: 30,
        speed_unit: "km/h",
        watts: 200,
      }),
    ).toBe("1:00:00 · 30 km · 30 km/h · 200 W");
    expect(
      describeMeasurement({
        duration_minutes: 45,
        intensity: "hard",
        watts: 180,
      }),
    ).toBe("45 min · Hard · 180 W");
  });
});
