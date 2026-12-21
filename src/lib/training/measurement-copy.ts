/**
 * Every word the measurement surfaces print, in the one module a Client
 * Component may import — the arrangement `PLAN_PROPOSAL_COPY` uses and for the
 * same reason.
 *
 * The mode labels are the owner's words, not the database's. `sets_reps_load`
 * is what the column stores; "Sets" is what a person picking
 * one from a list needs to read. The hints below each say what the mode is
 * *for*, because the difference between "Duration and intensity" and "Time,
 * distance and pace" is not obvious from the names alone and picking the wrong
 * one means retyping the whole row.
 */

import type {
  DistanceUnit,
  Intensity,
  LoadUnit,
  PaceUnit,
  SpeedUnit,
  TrainingMeasurementMode,
} from "@/lib/training/measurement";

export const MEASUREMENT_MODE_COPY: Record<
  TrainingMeasurementMode,
  { label: string; hint: string }
> = {
  unmeasured: {
    label: "Nothing to count",
    hint: "A drill you just want on the list, with no numbers.",
  },
  sets_reps_load: {
    label: "Sets",
    hint: "Reps or a time per set, with a weight if there is one. One line per block.",
  },
  time_distance_pace: {
    label: "Time, distance and pace",
    hint: "Running, riding, swimming — any two of time, distance and pace or speed.",
  },
  duration_intensity: {
    label: "Duration and intensity",
    hint: "How long and how hard, by feel or in watts, with no distance to record.",
  },
  intervals: {
    label: "Intervals",
    hint: "Repeats of a distance or a time, with rest between. One line per block.",
  },
};

export const INTENSITY_COPY: Record<Intensity, string> = {
  easy: "Easy",
  moderate: "Moderate",
  hard: "Hard",
  very_hard: "Very hard",
};

export const LOAD_UNIT_COPY: Record<LoadUnit, string> = {
  kg: "kg",
  lb: "lb",
};

export const DISTANCE_UNIT_COPY: Record<DistanceUnit, string> = {
  m: "m",
  km: "km",
  mi: "mi",
  yd: "yd",
};

export const PACE_UNIT_COPY: Record<PaceUnit, string> = {
  "sec/km": "per km",
  "sec/mi": "per mile",
  "sec/100m": "per 100 m",
  "sec/100yd": "per 100 yd",
};

/** Riding reads in speed, not pace (owner, 19 Dec 2026). */
export const SPEED_UNIT_COPY: Record<SpeedUnit, string> = {
  "km/h": "km/h",
  mph: "mph",
};

/**
 * The third field's unit as its switch shows it, short enough to sit inside
 * the input (owner, 21 Dec 2026).
 */
export const THIRD_FIELD_UNIT_SHORT: Record<PaceUnit | SpeedUnit, string> = {
  "sec/km": "/km",
  "sec/mi": "/mi",
  "sec/100m": "/100 m",
  "sec/100yd": "/100 yd",
  "km/h": "km/h",
  mph: "mph",
};

export const ACTIVITY_COPY = {
  /**
   * The surface designs for thirty a session: ten, decided by the owner on
   * 24 Sep 2026, was raised on 19 Oct 2026. The contract's own bound is fifty
   * and stays there; this is the point at which the form stops offering to add
   * another, not a second rule about what a session may hold. It is said only
   * once reached: the running count was removed the same day (owner).
   */
  softLimit: 30,
  atLimit: "Thirty activities is as many as this form builds.",
  empty: "No activities yet. The session is just a heading until you add one.",
  add: "Add activity",
  addFromLibrary: "Add activity from library",
  libraryLabel: "Your activities",
  /* Narrows the library as it is typed (owner, 19 Oct 2026). */
  librarySearchLabel: "Search your activities",
  libraryNoMatch: "No activity matches.",
  saveToLibrary: "Save activity to library",
  /** For a row that came from the library and was changed since. */
  saveAsNewToLibrary: "Save as new library activity",
  updateInLibrary: (name: string) => `Update ${name} in library`,
  updatingInLibrary: "Updating…",
  savingToLibrary: "Saving…",
  saveToLibraryFailed: "It could not be saved. Try again.",
  nameTaken: (name: string) =>
    `${name} is already in your library. Rename this one to save it as a new activity.`,
  remove: "Remove",
  noTarget: "No target",
  sportHint: "Taken from the session. Change it if this one differs.",
  /** Under a pace or a speed worked out from the time and the distance. */
  derived: "Worked out from the time and the distance.",
  addGroup: "Add set group",
  removeGroup: "Remove set group",
  groupLimit: "Twenty set groups is the limit.",
} as const;
