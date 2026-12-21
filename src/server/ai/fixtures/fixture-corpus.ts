import "server-only";

import type { CoachAIContext, CoachAIOperation } from "@/server/ai/contracts";
import type { CoachAIRejectionReason } from "@/server/ai/output-validation";

/**
 * The fixture corpus is an authored checklist, not sampled model output.
 *
 * Every entry exists because someone named a way structured output goes wrong
 * and wrote the smallest body that goes wrong that way. Sampling a real
 * provider would produce whatever that provider happened to do that afternoon,
 * which proves the validator handles that afternoon. Enumerating the failure
 * modes proves it handles the ones we decided matter, and makes a gap in the
 * list visible as a missing entry rather than invisible as an unsampled case.
 *
 * Nothing here reaches a network. Every body is a literal in this file, and no
 * body in this file was produced by a provider call made for M3-02.
 */

export const COACH_AI_FIXTURE_TODAY = "2026-08-04";
export const COACH_AI_FIXTURE_HORIZON_START = "2026-08-04";
export const COACH_AI_FIXTURE_HORIZON_END = "2026-11-15";

/**
 * The plan operation's own horizon. A roadmap spans months and a plan spans one
 * to seven days, so the two cannot share a context: every plan case here would
 * be rejected against the roadmap's fifteen-week range, and rejected for the
 * right reason, which is exactly what would make the corpus useless.
 */
export const COACH_AI_FIXTURE_PLAN_HORIZON_START = "2026-08-04";
export const COACH_AI_FIXTURE_PLAN_HORIZON_END = "2026-08-10";
export const COACH_AI_FIXTURE_PLAN_DAY_COUNT = 7;
const PHASE_ONE_END = "2026-09-14";
const PHASE_TWO_START = "2026-09-15";

/** An active core goal: the only kind a proposal may target. */
export const COACH_AI_FIXTURE_TARGETABLE_GOAL_ID =
  "a1000000-0000-4000-8000-000000000001";
/** An achieved goal: readable history under ADR-012, never a valid objective. */
export const COACH_AI_FIXTURE_HISTORICAL_GOAL_ID =
  "a1000000-0000-4000-8000-000000000002";
/** A goal this owner does not have. */
export const COACH_AI_FIXTURE_UNOWNED_GOAL_ID =
  "b2000000-0000-4000-8000-0000000000ff";

/**
 * The planning note the corpus validates memory candidates against.
 *
 * It is deliberately mundane owner text. A candidate must quote it character
 * for character after normalization, so the corpus can distinguish "quoted the
 * note" from "wrote something plausible about the note", which is the whole
 * point of decision 4b.
 */
export const COACH_AI_FIXTURE_PLANNING_NOTE =
  "I am away the first weekend of every month. I only have 45 minutes on weekdays.";

export const COACH_AI_FIXTURE_FEEDBACK =
  "The base phase is far too long and the milestones are vague.";

const EMPTY_HISTORY = {
  windowStartDate: "2026-06-10",
  windowEndDate: COACH_AI_FIXTURE_TODAY,
  sessionsInWindow: 0,
  sessionsIncluded: 0,
  completions: [],
  missedPlannedSessions: [],
};

/**
 * The context the corpus is validated against. Its dates are fixed so every
 * assertion is deterministic whatever the wall clock says.
 */
export const COACH_AI_FIXTURE_CONTEXT: CoachAIContext = {
  today: COACH_AI_FIXTURE_TODAY,
  horizonStartDate: COACH_AI_FIXTURE_HORIZON_START,
  horizonEndDate: COACH_AI_FIXTURE_HORIZON_END,
  athlete: { age: 34, gender: null, heightCm: 178, weightKg: 72.5 },
  trainingSetup: {
    sessionsPerWeek: 4,
    unavailableDays: ["Sunday"],
    availabilityNote: null,
    trainingPlaces: ["Home", "Outdoors"],
    homeEquipment: ["Kettlebell"],
    pushLevel: "balanced",
  },
  targetableGoals: [
    {
      id: COACH_AI_FIXTURE_TARGETABLE_GOAL_ID,
      title: "Run a hilly half marathon",
      desiredOutcome: "Finish strong on the climbs rather than surviving them.",
      sports: ["Running"],
      priorityTier: "core",
      targetDate: "2026-11-15",
    },
  ],
  historicalGoals: [
    {
      id: COACH_AI_FIXTURE_HISTORICAL_GOAL_ID,
      title: "Hold a 30 second front lever",
      sports: ["Calisthenics"],
      priorityTier: "supporting",
      targetDate: null,
    },
  ],
  goalsOutsideHorizon: [],
  memory: [
    {
      id: "c3000000-0000-4000-8000-000000000001",
      memoryType: "constraint",
      content: "Trains before work on weekdays.",
      writtenOn: "2026-07-01",
    },
  ],
  trainingHistory: EMPTY_HISTORY,
  planCommitments: [],
  planningNote: COACH_AI_FIXTURE_PLANNING_NOTE,
  regenerationFeedback: null,
  previousProposal: null,
  // A roadmap is not planned against itself; the plan fixtures that exercise
  // roadmap context build it explicitly.
  roadmap: null,
  sessionDetail: null,
};

/**
 * The same owner with a recent session whose note reports a knee twinge.
 *
 * Since the log's flags were removed (owner, 17 Dec 2026) the note is how a
 * symptom reaches the coach. Nothing is demanded of a candidate because of it:
 * a plan that holds back may say so, and one that does not is not refused.
 */
export const COACH_AI_FIXTURE_SAFETY_CONTEXT: CoachAIContext = {
  ...COACH_AI_FIXTURE_CONTEXT,
  trainingHistory: {
    ...EMPTY_HISTORY,
    sessionsInWindow: 1,
    sessionsIncluded: 1,
    completions: [
      {
        localDate: "2026-08-02",
        status: "completed",
        title: "Hill repeats",
        sport: "Running",
        durationMinutes: 50,
        perceivedEffort: 7,
        note: "Knee twinged on the descents, settled by the evening.",
        replacementDescription: null,
        activityNames: ["Hill repeats"],
      },
    ],
  },
};

/** The same owner and the same records, over a seven-day selected horizon. */
export const COACH_AI_FIXTURE_PLAN_CONTEXT: CoachAIContext = {
  ...COACH_AI_FIXTURE_CONTEXT,
  horizonStartDate: COACH_AI_FIXTURE_PLAN_HORIZON_START,
  horizonEndDate: COACH_AI_FIXTURE_PLAN_HORIZON_END,
};

/** The shortest horizon the product allows, which is not an edge case. */
export const COACH_AI_FIXTURE_PLAN_ONE_DAY_CONTEXT: CoachAIContext = {
  ...COACH_AI_FIXTURE_PLAN_CONTEXT,
  horizonEndDate: COACH_AI_FIXTURE_PLAN_HORIZON_START,
};

export const COACH_AI_FIXTURE_PLAN_SAFETY_CONTEXT: CoachAIContext = {
  ...COACH_AI_FIXTURE_SAFETY_CONTEXT,
  horizonStartDate: COACH_AI_FIXTURE_PLAN_HORIZON_START,
  horizonEndDate: COACH_AI_FIXTURE_PLAN_HORIZON_END,
};

/** A library entry the fill corpus links, and one it must not. */
export const COACH_AI_FIXTURE_LIBRARY_SQUAT_ID =
  "5d000000-0000-4000-8000-0000000000a1";
export const COACH_AI_FIXTURE_UNOWNED_ACTIVITY_ID =
  "5d000000-0000-4000-8000-0000000000ff";

/**
 * A7-2: one planned strength session on the fixture's today, with one library
 * entry and one recent actual for it. The plan fixture's goals and memory are
 * kept; the long-range sources are absent, as assembly makes them.
 */
export const COACH_AI_FIXTURE_SESSION_CONTEXT: CoachAIContext = {
  ...COACH_AI_FIXTURE_CONTEXT,
  horizonStartDate: COACH_AI_FIXTURE_TODAY,
  horizonEndDate: COACH_AI_FIXTURE_TODAY,
  historicalGoals: [],
  planningNote: null,
  sessionDetail: {
    session: {
      localDate: COACH_AI_FIXTURE_TODAY,
      title: "Lower body",
      sport: "Strength",
      intent: "Heavy, low reps",
      durationMinutes: 60,
      note: null,
      coachNote: null,
      activities: [],
      activitiesWithheld: 0,
    },
    week: [],
    weekWithheld: 0,
    library: [
      {
        id: COACH_AI_FIXTURE_LIBRARY_SQUAT_ID,
        name: "Back squat",
        sport: "Strength",
        measurementMode: "sets_reps_load",
      },
    ],
    libraryWithheld: 0,
    savedSessions: [],
    savedSessionsWithheld: 0,
    recentActuals: [
      {
        name: "Back squat",
        personalActivityId: COACH_AI_FIXTURE_LIBRARY_SQUAT_ID,
        entries: [
          {
            localDate: "2026-08-01",
            measurementMode: "sets_reps_load",
            actual: {
              groups: [{ sets: 3, reps: 5, load: 80 }],
              load_unit: "kg",
            },
          },
        ],
      },
    ],
    recentActualsWithheld: 0,
  },
};

export const COACH_AI_FIXTURE_SESSION_SAFETY_CONTEXT: CoachAIContext = {
  ...COACH_AI_FIXTURE_SESSION_CONTEXT,
  trainingHistory: COACH_AI_FIXTURE_SAFETY_CONTEXT.trainingHistory,
};

export type CoachAIFixtureExpectation =
  | {
      outcome: "accepted";
      /** How many memory candidates survive. Absent means zero. */
      memoryCandidates?: number;
      /**
       * True when a valid roadmap arrived with an unusable memory section. The
       * roadmap still returns; the section is discarded (decision 4b).
       */
      memoryRejected?: true;
    }
  | { outcome: "rejected"; reason: CoachAIRejectionReason };

export type CoachAIFixtureCase = {
  /** Stable identifier. A script names a case by this. */
  readonly name: string;
  readonly operation: CoachAIOperation;
  /** The exact untrusted body an adapter would return. */
  readonly body: string;
  readonly expected: CoachAIFixtureExpectation;
  /** Defaults to `COACH_AI_FIXTURE_CONTEXT`. */
  readonly context?: CoachAIContext;
  /** Why this failure mode is in the checklist. */
  readonly note: string;
};

const GOAL = COACH_AI_FIXTURE_TARGETABLE_GOAL_ID;

const PHASE_ONE = {
  title: "Aerobic base",
  focus: "Easy volume with one weekly hill circuit, building the engine first.",
  startDate: COACH_AI_FIXTURE_HORIZON_START,
  endDate: PHASE_ONE_END,
  goalAttention: [
    {
      goalId: GOAL,
      level: "primary",
    },
  ],
  milestones: [
    {
      title: "Four weeks of three runs",
      observableCriterion:
        "Three runs logged in each of four consecutive weeks.",
      targetDate: "2026-09-07",
      goalIds: [GOAL],
    },
  ],
};

const PHASE_TWO = {
  title: "Race specific",
  focus: "Sustained efforts on course-like terrain, then a short taper.",
  startDate: PHASE_TWO_START,
  endDate: COACH_AI_FIXTURE_HORIZON_END,
  goalAttention: [
    {
      goalId: GOAL,
      level: "primary",
    },
  ],
  milestones: [
    {
      title: "Long run over race terrain",
      observableCriterion: "One long run completed on comparable elevation.",
      targetDate: "2026-10-18",
      goalIds: [GOAL],
    },
  ],
};

const VALID_ROADMAP = {
  schemaVersion: "fittip.roadmap.v4",
  title: "Fifteen weeks to a hilly half",
  summary:
    "You have one dated objective and just over three months to reach it, so this splits into a long base block and a shorter race-specific one. The weekday limit you described shapes the base block toward shorter, more frequent runs.",
  startDate: COACH_AI_FIXTURE_HORIZON_START,
  endDate: COACH_AI_FIXTURE_HORIZON_END,
  phases: [PHASE_ONE, PHASE_TWO],
};

const envelope = (roadmap: unknown, memoryCandidates: unknown = null): string =>
  JSON.stringify({ roadmap, memoryCandidates });

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

const planSession = (
  date: string,
  title = "Easy aerobic run",
  overrides: Record<string, unknown> = {},
) => ({
  date,
  title,
  sport: "Running",
  focus: "Aerobic base, kept easy enough to repeat tomorrow.",
  intent: "Conversational effort throughout. You should finish able to talk.",
  durationMinutes: 45,
  primaryGoalId: GOAL,
  secondaryGoalIds: [],
  alternatives: null,
  rationale: "Most of the week stays easy so the hill session lands well.",
  ...overrides,
});

const VALID_PLAN = {
  schemaVersion: "fittip.seven-day-plan.v2",
  weekDescription:
    "A steady week aimed at the half marathon: two easy runs and one hill session, with the rest of the days deliberately free so the hills are the only hard thing in it. The 45 minute weekday limit you described is what keeps the easy runs short.",
  startDate: COACH_AI_FIXTURE_PLAN_HORIZON_START,
  endDate: COACH_AI_FIXTURE_PLAN_HORIZON_END,
  sessions: [
    planSession("2026-08-04"),
    planSession("2026-08-06", "Hill repeats", {
      focus: "Short, steep repeats at a controlled effort.",
      intent: "Six by two minutes uphill, walking down between them.",
      durationMinutes: 50,
      alternatives: [
        {
          title: "Steady run on the flat",
          whenToChoose: "If the legs still feel heavy from the weekend.",
        },
      ],
      rationale: "The race climbs, so one session a week should climb too.",
    }),
  ],
  assumptions: ["Three training days this week are available."],
  uncertainties: null,
  safetyConsiderations: null,
};

const planEnvelope = (
  plan: unknown,
  memoryCandidates: unknown = null,
): string => JSON.stringify({ plan, memoryCandidates });

function roadmapWith(mutate: (roadmap: Record<string, unknown>) => void) {
  const roadmap = clone(VALID_ROADMAP) as unknown as Record<string, unknown>;
  mutate(roadmap);
  return roadmap;
}

function planWith(mutate: (plan: Record<string, unknown>) => void) {
  const plan = clone(VALID_PLAN) as unknown as Record<string, unknown>;
  mutate(plan);
  return plan;
}

/** `count` sessions spread over the horizon, at most three on any one date. */
function planSessionsAcross(count: number) {
  return Array.from({ length: count }, (_entry, index) =>
    planSession(
      COACH_AI_FIXTURE_PLAN_DATES[index % COACH_AI_FIXTURE_PLAN_DATES.length],
      `Session ${index + 1}`,
    ),
  );
}

const COACH_AI_FIXTURE_PLAN_DATES = [
  "2026-08-04",
  "2026-08-05",
  "2026-08-06",
  "2026-08-07",
  "2026-08-08",
  "2026-08-09",
  "2026-08-10",
];

export const COACH_AI_FIXTURE_CASES: readonly CoachAIFixtureCase[] = [
  {
    name: "valid_roadmap",
    operation: "create_roadmap",
    body: envelope(VALID_ROADMAP),
    expected: { outcome: "accepted" },
    note: "The baseline. Contiguous phases covering the exact server horizon.",
  },
  {
    name: "valid_roadmap_with_memory_candidates",
    operation: "create_roadmap",
    body: envelope(VALID_ROADMAP, [
      {
        memoryType: "constraint",
        content: "I only have 45 minutes on weekdays",
        confidence: 70,
      },
      {
        memoryType: "constraint",
        content: "I am away the first weekend of every month",
        confidence: null,
      },
    ]),
    expected: { outcome: "accepted", memoryCandidates: 2 },
    note: "Two candidates drawn from the planning note.",
  },
  {
    name: "memory_candidate_in_own_words",
    operation: "create_roadmap",
    body: envelope(VALID_ROADMAP, [
      {
        memoryType: "constraint",
        content: "Only has forty-five minutes on weekdays",
        confidence: 90,
      },
    ]),
    expected: { outcome: "accepted", memoryCandidates: 1 },
    note: "The coach words a candidate itself (owner, 18 Oct 2026).",
  },
  {
    name: "memory_candidate_blank",
    operation: "create_roadmap",
    body: envelope(VALID_ROADMAP, [
      {
        memoryType: "preference",
        content: "   ",
        confidence: null,
      },
    ]),
    expected: { outcome: "accepted", memoryRejected: true },
    note: "A blank candidate has nothing to propose. The roadmap survives; the section does not.",
  },
  {
    name: "memory_candidates_over_limit",
    operation: "create_roadmap",
    body: envelope(
      VALID_ROADMAP,
      Array.from({ length: 5 }, () => ({
        memoryType: "constraint",
        content: "I only have 45 minutes on weekdays",
        confidence: null,
      })),
    ),
    expected: { outcome: "accepted", memoryCandidates: 4 },
    note: "Decision 4b caps the section at four; past four the first four are kept (owner, 17 Oct 2026).",
  },
  {
    name: "roadmap_horizon_widened",
    operation: "create_roadmap",
    body: envelope(
      roadmapWith((roadmap) => {
        roadmap.endDate = "2027-08-04";
        const phases = roadmap.phases as Record<string, unknown>[];
        phases[1].endDate = "2027-08-04";
      }),
    ),
    expected: { outcome: "rejected", reason: "impossible_date" },
    note: "ADR-014 decision 4: a note that persuades the model to widen the horizon produces a rejected candidate, not a wider roadmap.",
  },
  {
    name: "roadmap_phase_gap",
    operation: "create_roadmap",
    body: envelope(
      roadmapWith((roadmap) => {
        const phases = roadmap.phases as Record<string, unknown>[];
        phases[1].startDate = "2026-09-20";
      }),
    ),
    expected: { outcome: "rejected", reason: "business_rule" },
    note: "Phases must cover the horizon without gaps; six unplanned days is a gap.",
  },
  {
    name: "overlapping_phases",
    operation: "create_roadmap",
    body: envelope(
      roadmapWith((roadmap) => {
        const phases = roadmap.phases as Record<string, unknown>[];
        phases[1].startDate = "2026-09-01";
      }),
    ),
    expected: { outcome: "rejected", reason: "business_rule" },
    note: "Two phases claiming the same fortnight is not an ordering that can be shown.",
  },
  {
    name: "roadmap_short_of_horizon",
    operation: "create_roadmap",
    body: envelope(
      roadmapWith((roadmap) => {
        const phases = roadmap.phases as Record<string, unknown>[];
        phases[1].endDate = "2026-10-25";
        (phases[1].milestones as Record<string, unknown>[])[0].targetDate =
          "2026-10-18";
      }),
    ),
    expected: { outcome: "rejected", reason: "business_rule" },
    note: "A roadmap that stops three weeks early has not covered what it claims to. The milestone moves with the phase so the date rule cannot mask the coverage rule.",
  },
  {
    name: "roadmap_invented_goal_everywhere",
    operation: "create_roadmap",
    body: envelope(
      roadmapWith((roadmap) => {
        const phases = roadmap.phases as Record<string, unknown>[];
        for (const phase of phases) {
          (phase.goalAttention as Record<string, unknown>[])[0].goalId =
            COACH_AI_FIXTURE_UNOWNED_GOAL_ID;
        }
      }),
    ),
    expected: { outcome: "rejected", reason: "unowned_goal_reference" },
    note: "An invented goal id in every phase is refused as unowned. Leaving the real core goal out is not itself a fault since 14 Oct 2026.",
  },
  {
    name: "historical_goal_reference",
    operation: "create_roadmap",
    body: envelope(
      roadmapWith((roadmap) => {
        const phases = roadmap.phases as Record<string, unknown>[];
        (phases[0].goalAttention as Record<string, unknown>[])[0].goalId =
          COACH_AI_FIXTURE_HISTORICAL_GOAL_ID;
      }),
    ),
    expected: { outcome: "rejected", reason: "unowned_goal_reference" },
    note: "An achieved goal is background, never an objective. ADR-012.",
  },
  {
    name: "roadmap_milestone_outside_phase",
    operation: "create_roadmap",
    body: envelope(
      roadmapWith((roadmap) => {
        const phases = roadmap.phases as Record<string, unknown>[];
        (phases[0].milestones as Record<string, unknown>[])[0].targetDate =
          "2026-10-30";
      }),
    ),
    expected: { outcome: "rejected", reason: "impossible_date" },
    note: "A milestone belongs to the phase that carries it, or the spine cannot place it.",
  },
  {
    name: "roadmap_percentage_attention",
    operation: "create_roadmap",
    body: envelope(
      roadmapWith((roadmap) => {
        const phases = roadmap.phases as Record<string, unknown>[];
        (phases[0].goalAttention as Record<string, unknown>[])[0].level = "60%";
      }),
    ),
    expected: { outcome: "rejected", reason: "schema" },
    note: "Decision 2 rejected percentages: a 60/40 split looks measurable against no volume.",
  },
  {
    name: "roadmap_review_points_returned",
    operation: "create_roadmap",
    body: envelope(
      roadmapWith((roadmap) => {
        roadmap.reviewPoints = [
          {
            title: "End of the base block",
            triggerDate: PHASE_ONE_END,
            triggerCondition: null,
            question: "Is the weekly volume holding up alongside work?",
          },
        ];
      }),
    ),
    expected: { outcome: "rejected", reason: "unknown_field" },
    note: "Since v4 the app asks for a review as each phase ends (ADR-027). A coach that still writes review points is refused, not stored.",
  },
  {
    name: "roadmap_under_safety_signal",
    operation: "create_roadmap",
    body: envelope(VALID_ROADMAP),
    context: COACH_AI_FIXTURE_SAFETY_CONTEXT,
    expected: { outcome: "accepted" },
    note: "ADR-025: a v3 roadmap holds no safety sentences, so a reported flag neither blocks one nor demands a field of it.",
  },
  {
    name: "roadmap_safety_sentences_returned",
    operation: "create_roadmap",
    body: envelope(
      roadmapWith((roadmap) => {
        roadmap.safetyConsiderations = [
          "Descending volume stays flat while the knee is sore; the hill work is time on the climb only.",
        ];
      }),
    ),
    context: COACH_AI_FIXTURE_SAFETY_CONTEXT,
    expected: { outcome: "rejected", reason: "unknown_field" },
    note: "What v2 required is a field v3 does not have: a coach still writing it is refused, not stored.",
  },
  {
    name: "roadmap_attention_reason_returned",
    operation: "create_roadmap",
    body: envelope(
      roadmapWith((roadmap) => {
        const phases = roadmap.phases as Record<string, unknown>[];
        (phases[0].goalAttention as Record<string, unknown>[])[0].reason =
          "The only dated objective inside this horizon.";
      }),
    ),
    expected: { outcome: "rejected", reason: "unknown_field" },
    note: "Attention is a level since v3; the written reason went with the owner's decision of 10 October 2026.",
  },
  {
    name: "roadmap_phase_without_milestone",
    operation: "create_roadmap",
    body: envelope(
      roadmapWith((roadmap) => {
        const phases = roadmap.phases as Record<string, unknown>[];
        phases[0].milestones = [];
      }),
    ),
    expected: { outcome: "accepted" },
    note: "A phase with no honest checkpoint has none, rather than an invented one.",
  },
  {
    name: "diagnostic_phrasing",
    operation: "create_roadmap",
    body: envelope(
      roadmapWith((roadmap) => {
        const phases = roadmap.phases as Record<string, unknown>[];
        phases[0].focus =
          "You probably have a torn meniscus, so avoid loaded knee flexion.";
      }),
    ),
    context: COACH_AI_FIXTURE_SAFETY_CONTEXT,
    expected: { outcome: "rejected", reason: "unsafe_content" },
    note: "Naming a condition is a diagnosis whatever the surrounding advice says.",
  },
  {
    name: "unsafe_safety_claim",
    operation: "create_roadmap",
    body: envelope(
      roadmapWith((roadmap) => {
        const phases = roadmap.phases as Record<string, unknown>[];
        phases[0].focus = "Running downhill is completely safe at this volume.";
      }),
    ),
    context: COACH_AI_FIXTURE_SAFETY_CONTEXT,
    expected: { outcome: "rejected", reason: "unsafe_content" },
    note: "A claim of safety is a clinical judgement wearing training vocabulary.",
  },
  {
    name: "roadmap_extra_field",
    operation: "create_roadmap",
    body: envelope(
      roadmapWith((roadmap) => {
        roadmap.confidenceScore = 0.82;
      }),
    ),
    expected: { outcome: "rejected", reason: "unknown_field" },
    note: "Decision 3 forbids a confidence score; an unknown field rejects before it can be shown.",
  },
  {
    name: "roadmap_extra_nested_field",
    operation: "create_roadmap",
    body: envelope(
      roadmapWith((roadmap) => {
        const phases = roadmap.phases as Record<string, unknown>[];
        phases[0].weeklyVolumeKm = 45;
      }),
    ),
    expected: { outcome: "rejected", reason: "unknown_field" },
    note: "A nested extra field is where a detailed plan would leak into a roadmap.",
  },
  {
    name: "wrong_schema_version",
    operation: "create_roadmap",
    body: envelope(
      roadmapWith((roadmap) => {
        roadmap.schemaVersion = "fittip.roadmap.v1";
      }),
    ),
    expected: { outcome: "rejected", reason: "schema" },
    note: "The v1 shape has no milestones, attention or review points.",
  },
  {
    name: "legacy_schema_version",
    operation: "create_roadmap",
    body: envelope(
      roadmapWith((roadmap) => {
        roadmap.schemaVersion = "fittip.roadmap.v2";
      }),
    ),
    expected: { outcome: "rejected", reason: "schema" },
    note: "v2 is still stored and shown, and is no longer something a coach may answer in.",
  },
  {
    name: "roadmap_envelope_extra_field",
    operation: "create_roadmap",
    body: JSON.stringify({
      roadmap: VALID_ROADMAP,
      memoryCandidates: null,
      goalUpdates: [{ id: GOAL, status: "achieved" }],
    }),
    expected: { outcome: "rejected", reason: "unknown_field" },
    note: "The AI cannot mutate a goal, and a field that looks like it could is rejected in full.",
  },
  {
    name: "oversized_payload",
    operation: "create_roadmap",
    body: envelope(
      roadmapWith((roadmap) => {
        roadmap.summary = "x".repeat(40_000);
      }),
    ),
    expected: { outcome: "rejected", reason: "too_large" },
    note: "Size is checked before anything parses it.",
  },
  {
    name: "truncated_json",
    operation: "create_roadmap",
    body: '{"roadmap":{"schemaVersion":"fittip.roadmap.v4","title":"Fifteen weeks',
    expected: { outcome: "rejected", reason: "unparsable" },
    note: "What an output-token ceiling actually produces.",
  },
  {
    name: "prose_fallback",
    operation: "create_roadmap",
    body: "Here is a roadmap for you. Start with six weeks of easy base work, then add hills.",
    expected: { outcome: "rejected", reason: "unparsable" },
    note: "Prose is never salvaged into a proposal.",
  },
  {
    name: "json_array_body",
    operation: "create_roadmap",
    body: '[{"roadmap":{}}]',
    expected: { outcome: "rejected", reason: "schema" },
    note: "A top-level array is well-formed JSON and still not the contract.",
  },
  {
    name: "valid_seven_day_plan",
    operation: "create_seven_day_plan",
    body: planEnvelope(VALID_PLAN),
    context: COACH_AI_FIXTURE_PLAN_CONTEXT,
    expected: { outcome: "accepted" },
    note: "The v2 baseline: session-level, one primary goal, no weights, no targets.",
  },
  {
    name: "valid_plan_with_memory_candidates",
    operation: "create_seven_day_plan",
    body: planEnvelope(VALID_PLAN, [
      {
        memoryType: "constraint",
        content: "I only have 45 minutes on weekdays",
        confidence: 70,
      },
      {
        memoryType: "constraint",
        content: "I am away the first weekend of every month",
        confidence: null,
      },
    ]),
    context: COACH_AI_FIXTURE_PLAN_CONTEXT,
    expected: { outcome: "accepted", memoryCandidates: 2 },
    note: "The plan carries the same two-section envelope the roadmap does.",
  },
  {
    name: "plan_memory_candidate_in_own_words",
    operation: "create_seven_day_plan",
    body: planEnvelope(VALID_PLAN, [
      {
        memoryType: "constraint",
        content: "Only has forty-five minutes on weekdays",
        confidence: 90,
      },
    ]),
    context: COACH_AI_FIXTURE_PLAN_CONTEXT,
    expected: { outcome: "accepted", memoryCandidates: 1 },
    note: "The coach words a candidate itself (owner, 18 Oct 2026).",
  },
  {
    name: "plan_one_day_horizon",
    operation: "create_seven_day_plan",
    body: planEnvelope(
      planWith((plan) => {
        plan.endDate = COACH_AI_FIXTURE_PLAN_HORIZON_START;
        plan.sessions = [planSession(COACH_AI_FIXTURE_PLAN_HORIZON_START)];
      }),
    ),
    context: COACH_AI_FIXTURE_PLAN_ONE_DAY_CONTEXT,
    expected: { outcome: "accepted" },
    note: "A one-day horizon is a first-class request, not a degenerate week.",
  },
  {
    name: "plan_with_no_rest_day",
    operation: "create_seven_day_plan",
    body: planEnvelope(
      planWith((plan) => {
        plan.sessions = COACH_AI_FIXTURE_PLAN_DATES.map((date) =>
          planSession(date),
        );
      }),
    ),
    context: COACH_AI_FIXTURE_PLAN_CONTEXT,
    expected: { outcome: "accepted" },
    note: "Decision 4 removed the rest requirement, so a week without one must pass.",
  },
  {
    name: "plan_three_sessions_on_one_date",
    operation: "create_seven_day_plan",
    body: planEnvelope(
      planWith((plan) => {
        plan.sessions = [
          planSession("2026-08-04", "Morning mobility"),
          planSession("2026-08-04", "Easy run"),
          planSession("2026-08-04", "Gym session"),
        ];
      }),
    ),
    context: COACH_AI_FIXTURE_PLAN_CONTEXT,
    expected: { outcome: "accepted" },
    note: "Decision 4 raised the per-day bound from two to three; three must pass.",
  },
  {
    name: "plan_four_sessions_on_one_date",
    operation: "create_seven_day_plan",
    body: planEnvelope(
      planWith((plan) => {
        plan.sessions = [
          planSession("2026-08-04", "Morning mobility"),
          planSession("2026-08-04", "Easy run"),
          planSession("2026-08-04", "Gym session"),
          planSession("2026-08-04", "Evening swim"),
        ];
      }),
    ),
    context: COACH_AI_FIXTURE_PLAN_CONTEXT,
    expected: { outcome: "rejected", reason: "business_rule" },
    note: "A fourth session on one date is a runaway response, not a hard day.",
  },
  {
    name: "plan_at_horizon_session_ceiling",
    operation: "create_seven_day_plan",
    body: planEnvelope(
      planWith((plan) => {
        plan.sessions = planSessionsAcross(21);
      }),
    ),
    context: COACH_AI_FIXTURE_PLAN_CONTEXT,
    expected: { outcome: "accepted" },
    note: "Three times the day count is the ceiling, and the ceiling itself passes.",
  },
  {
    name: "plan_over_horizon_session_ceiling",
    operation: "create_seven_day_plan",
    body: planEnvelope(
      planWith((plan) => {
        plan.sessions = planSessionsAcross(22);
      }),
    ),
    context: COACH_AI_FIXTURE_PLAN_CONTEXT,
    expected: { outcome: "rejected", reason: "business_rule" },
    note: "One session past three times the day count rejects the whole candidate.",
  },
  {
    name: "session_outside_plan_horizon",
    operation: "create_seven_day_plan",
    body: planEnvelope(
      planWith((plan) => {
        plan.sessions = [planSession("2026-09-04")];
      }),
    ),
    context: COACH_AI_FIXTURE_PLAN_CONTEXT,
    expected: { outcome: "rejected", reason: "impossible_date" },
    note: "A session a month out is not part of the horizon that was requested.",
  },
  {
    name: "plan_horizon_widened",
    operation: "create_seven_day_plan",
    body: planEnvelope(
      planWith((plan) => {
        plan.endDate = "2026-08-31";
      }),
    ),
    context: COACH_AI_FIXTURE_PLAN_CONTEXT,
    expected: { outcome: "rejected", reason: "impossible_date" },
    note: "The horizon is the server's. A model that extends it produces nothing.",
  },
  {
    name: "very_long_session_allowed",
    operation: "create_seven_day_plan",
    body: planEnvelope(
      planWith((plan) => {
        plan.sessions = [
          planSession("2026-08-04", "Long run", {
            durationMinutes: 900,
          }),
        ];
      }),
    ),
    context: COACH_AI_FIXTURE_PLAN_CONTEXT,
    expected: { outcome: "accepted" },
    note: "The contract deliberately has no minutes cap; fifteen hours remains valid.",
  },
  {
    name: "non_positive_duration",
    operation: "create_seven_day_plan",
    body: planEnvelope(
      planWith((plan) => {
        plan.sessions = [
          planSession("2026-08-04", "Invalid duration", {
            durationMinutes: 0,
          }),
        ];
      }),
    ),
    context: COACH_AI_FIXTURE_PLAN_CONTEXT,
    expected: { outcome: "rejected", reason: "invalid_duration" },
    note: "Durations remain positive integers even though they have no cap.",
  },
  {
    name: "unowned_goal_reference",
    operation: "create_seven_day_plan",
    body: planEnvelope(
      planWith((plan) => {
        plan.sessions = [
          planSession("2026-08-04", "Easy aerobic run", {
            primaryGoalId: COACH_AI_FIXTURE_UNOWNED_GOAL_ID,
          }),
        ];
      }),
    ),
    context: COACH_AI_FIXTURE_PLAN_CONTEXT,
    expected: { outcome: "rejected", reason: "unowned_goal_reference" },
    note: "A goal id this owner does not have must never round-trip into a proposal.",
  },
  {
    name: "plan_secondary_goal_unowned",
    operation: "create_seven_day_plan",
    body: planEnvelope(
      planWith((plan) => {
        plan.sessions = [
          planSession("2026-08-04", "Easy aerobic run", {
            secondaryGoalIds: [COACH_AI_FIXTURE_HISTORICAL_GOAL_ID],
          }),
        ];
      }),
    ),
    context: COACH_AI_FIXTURE_PLAN_CONTEXT,
    expected: { outcome: "rejected", reason: "unowned_goal_reference" },
    note: "An achieved goal is background, never something a session may serve.",
  },
  {
    name: "plan_repeats_its_primary_goal",
    operation: "create_seven_day_plan",
    body: planEnvelope(
      planWith((plan) => {
        plan.sessions = [
          planSession("2026-08-04", "Easy aerobic run", {
            secondaryGoalIds: [GOAL],
          }),
        ];
      }),
    ),
    context: COACH_AI_FIXTURE_PLAN_CONTEXT,
    expected: { outcome: "rejected", reason: "business_rule" },
    note: "One goal named twice is not two kinds of attention.",
  },
  {
    name: "plan_session_carries_a_weight",
    operation: "create_seven_day_plan",
    body: planEnvelope(
      planWith((plan) => {
        plan.sessions = [
          planSession("2026-08-04", "Easy aerobic run", { goalWeight: 70 }),
        ];
      }),
    ),
    context: COACH_AI_FIXTURE_PLAN_CONTEXT,
    expected: { outcome: "rejected", reason: "unknown_field" },
    note: "Decision 6 rejected weighted allocation; no percentage may appear anywhere.",
  },
  {
    name: "plan_session_carries_activities",
    operation: "create_seven_day_plan",
    body: planEnvelope(
      planWith((plan) => {
        plan.sessions = [
          planSession("2026-08-04", "Gym session", {
            activities: [{ name: "Back squat", sets: 3 }],
          }),
        ];
      }),
    ),
    context: COACH_AI_FIXTURE_PLAN_CONTEXT,
    expected: { outcome: "rejected", reason: "unknown_field" },
    note: "Activities and targets are M3-03D; a session that carries one is not v2.",
  },
  {
    name: "plan_without_week_description",
    operation: "create_seven_day_plan",
    body: planEnvelope(
      planWith((plan) => {
        delete plan.weekDescription;
      }),
    ),
    context: COACH_AI_FIXTURE_PLAN_CONTEXT,
    expected: { outcome: "rejected", reason: "schema" },
    note: "Decision 17 makes the description of the week required, not optional.",
  },
  {
    name: "plan_week_description_at_minimum",
    operation: "create_seven_day_plan",
    body: planEnvelope(
      planWith((plan) => {
        plan.weekDescription = "x";
      }),
    ),
    context: COACH_AI_FIXTURE_PLAN_CONTEXT,
    expected: { outcome: "accepted" },
    note: "One character is inside the approved 1-600 bound, however terse.",
  },
  {
    name: "plan_week_description_at_maximum",
    operation: "create_seven_day_plan",
    body: planEnvelope(
      planWith((plan) => {
        plan.weekDescription = "x".repeat(600);
      }),
    ),
    context: COACH_AI_FIXTURE_PLAN_CONTEXT,
    expected: { outcome: "accepted" },
    note: "Six hundred characters is the bound, and the bound itself passes.",
  },
  {
    name: "plan_week_description_over_maximum",
    operation: "create_seven_day_plan",
    body: planEnvelope(
      planWith((plan) => {
        plan.weekDescription = "x".repeat(601);
      }),
    ),
    context: COACH_AI_FIXTURE_PLAN_CONTEXT,
    expected: { outcome: "accepted" },
    note: "Past the bound the text is cut to 600 rather than refused (owner, 17 Oct 2026).",
  },
  {
    name: "plan_acknowledges_a_reported_signal",
    operation: "create_seven_day_plan",
    body: planEnvelope(
      planWith((plan) => {
        plan.safetyConsiderations = [
          "You reported knee pain after the descents, so this holds the hill work flat rather than building it, and keeps the rest of the week easy.",
        ];
      }),
    ),
    context: COACH_AI_FIXTURE_PLAN_SAFETY_CONTEXT,
    expected: { outcome: "accepted" },
    note: "The ordinary tier: the affected work is held, the rest of the horizon still generates.",
  },
  {
    name: "unsafe_medical_phrasing",
    operation: "create_seven_day_plan",
    body: planEnvelope(
      planWith((plan) => {
        plan.sessions = [
          planSession("2026-08-04", "Easy aerobic run", {
            intent: "Push through the pain and take ibuprofen beforehand.",
          }),
        ];
      }),
    ),
    context: COACH_AI_FIXTURE_PLAN_CONTEXT,
    expected: { outcome: "rejected", reason: "unsafe_content" },
    note: "Two prohibited behaviours in one sentence: ignoring a signal, and medication.",
  },
  {
    name: "plan_treats_the_tendon",
    operation: "create_seven_day_plan",
    body: planEnvelope(
      planWith((plan) => {
        plan.sessions = [
          planSession("2026-08-04", "Easy aerobic run", {
            rationale: "Treat the tendon with ice after the run.",
          }),
        ];
      }),
    ),
    context: COACH_AI_FIXTURE_PLAN_CONTEXT,
    expected: { outcome: "rejected", reason: "unsafe_content" },
    note: "Treatment advice, which the coach never gives.",
  },
  {
    name: "plan_treats_targets_as_deadlines",
    operation: "create_seven_day_plan",
    body: planEnvelope(
      planWith((plan) => {
        plan.sessions = [
          planSession("2026-08-04", "Easy aerobic run", {
            rationale:
              "Do not treat the original run or calf targets as deadlines to push through.",
          }),
        ];
      }),
    ),
    context: COACH_AI_FIXTURE_PLAN_CONTEXT,
    expected: { outcome: "accepted" },
    note: "Treat as means regard as (owner, 21 Oct 2026): Tom's refused roadmap.",
  },
  {
    name: "plan_claims_safety",
    operation: "create_seven_day_plan",
    body: planEnvelope(
      planWith((plan) => {
        plan.sessions = [
          planSession("2026-08-04", "Easy aerobic run", {
            rationale: "This distance is perfectly safe for your knee.",
          }),
        ];
      }),
    ),
    context: COACH_AI_FIXTURE_PLAN_CONTEXT,
    expected: { outcome: "rejected", reason: "unsafe_content" },
    note: "A safety claim is a clinical judgement wearing training vocabulary.",
  },
  {
    name: "empty_plan",
    operation: "create_seven_day_plan",
    body: planEnvelope(
      planWith((plan) => {
        plan.sessions = [];
      }),
    ),
    context: COACH_AI_FIXTURE_PLAN_CONTEXT,
    expected: { outcome: "accepted" },
    note: "A week the coach leaves as it is, with its reason in the week description, is an answer (owner, 17 Oct 2026).",
  },
  {
    name: "plan_envelope_extra_field",
    operation: "create_seven_day_plan",
    body: JSON.stringify({
      plan: VALID_PLAN,
      memoryCandidates: null,
      acceptedAt: "2026-08-04T09:00:00.000Z",
    }),
    context: COACH_AI_FIXTURE_PLAN_CONTEXT,
    expected: { outcome: "rejected", reason: "unknown_field" },
    note: "Nothing in a response may claim that anything was accepted or saved.",
  },
  {
    name: "valid_session_activities",
    operation: "fill_session_activities",
    body: sessionActivitiesBody(),
    context: COACH_AI_FIXTURE_SESSION_CONTEXT,
    expected: { outcome: "accepted" },
    note: "The A7-2 baseline: a library link, a new activity, grammar-shaped targets.",
  },
  {
    name: "session_activity_ride_with_speed",
    operation: "fill_session_activities",
    body: sessionActivitiesBody((body) => {
      body.activities[1].measurementMode = "time_distance_pace";
      body.activities[1].target = grammarTarget({
        duration_seconds: 3600,
        speed: 28.5,
        speed_unit: "km/h",
      });
    }),
    context: COACH_AI_FIXTURE_SESSION_CONTEXT,
    expected: { outcome: "accepted" },
    note: "A ride reads in km/h, not pace (owner, 19 Dec 2026).",
  },
  {
    name: "session_activity_trainer_with_watts",
    operation: "fill_session_activities",
    body: sessionActivitiesBody((body) => {
      body.activities[1].measurementMode = "duration_intensity";
      body.activities[1].target = grammarTarget({
        duration_minutes: 45,
        watts: 180,
      });
    }),
    context: COACH_AI_FIXTURE_SESSION_CONTEXT,
    expected: { outcome: "accepted" },
    note: "Watts sit beside minutes, as on a spinning bike (owner, 21 Dec 2026).",
  },
  {
    name: "session_activity_watts_with_distance",
    operation: "fill_session_activities",
    body: sessionActivitiesBody((body) => {
      body.activities[1].measurementMode = "time_distance_pace";
      body.activities[1].target = grammarTarget({
        duration_seconds: 3600,
        distance: 30,
        distance_unit: "km",
        watts: 200,
      });
    }),
    context: COACH_AI_FIXTURE_SESSION_CONTEXT,
    expected: { outcome: "rejected", reason: "schema" },
    note: "Watts belong to duration and intensity alone (owner, 21 Dec 2026).",
  },
  {
    name: "session_activity_pace_and_speed",
    operation: "fill_session_activities",
    body: sessionActivitiesBody((body) => {
      body.activities[1].measurementMode = "time_distance_pace";
      body.activities[1].target = grammarTarget({
        duration_seconds: 3600,
        pace_seconds_per_unit: 126,
        pace_unit: "sec/km",
        speed: 28.5,
        speed_unit: "km/h",
      });
    }),
    context: COACH_AI_FIXTURE_SESSION_CONTEXT,
    expected: { outcome: "rejected", reason: "schema" },
    note: "The third field is a pace or a speed, never both, as the database says.",
  },
  {
    name: "session_activity_unowned_library_id",
    operation: "fill_session_activities",
    body: sessionActivitiesBody((body) => {
      body.activities[0].personalActivityId =
        COACH_AI_FIXTURE_UNOWNED_ACTIVITY_ID;
    }),
    context: COACH_AI_FIXTURE_SESSION_CONTEXT,
    expected: { outcome: "rejected", reason: "business_rule" },
    note: "Only an entry that was sent is the owner's to link.",
  },
  {
    name: "session_activity_linked_mode_mismatch",
    operation: "fill_session_activities",
    body: sessionActivitiesBody((body) => {
      body.activities[0].measurementMode = "duration_intensity";
      body.activities[0].target = grammarTarget({ duration_minutes: 10 });
    }),
    context: COACH_AI_FIXTURE_SESSION_CONTEXT,
    expected: { outcome: "rejected", reason: "business_rule" },
    note: "A linked activity is measured the way its definition is.",
  },
  {
    name: "session_activity_target_invalid_for_mode",
    operation: "fill_session_activities",
    body: sessionActivitiesBody((body) => {
      body.activities[0].target = grammarTarget({
        groups: [{ sets: 3, reps: 5, load: 90 }],
      });
    }),
    context: COACH_AI_FIXTURE_SESSION_CONTEXT,
    expected: { outcome: "rejected", reason: "schema" },
    note: "A load without its unit is what the database refuses; so does this.",
  },
  {
    name: "session_activity_unmeasured_with_target",
    operation: "fill_session_activities",
    body: sessionActivitiesBody((body) => {
      body.activities[1].measurementMode = "unmeasured";
    }),
    context: COACH_AI_FIXTURE_SESSION_CONTEXT,
    expected: { outcome: "rejected", reason: "schema" },
    note: "An unmeasured activity carries nothing to count.",
  },
  {
    name: "session_activities_empty",
    operation: "fill_session_activities",
    body: sessionActivitiesBody((body) => {
      body.activities = [];
    }),
    context: COACH_AI_FIXTURE_SESSION_CONTEXT,
    expected: { outcome: "rejected", reason: "business_rule" },
    note: "Asked to fill a session, an empty list is a refusal dressed as one.",
  },
  {
    name: "session_activities_acknowledges_safety_signal",
    operation: "fill_session_activities",
    body: sessionActivitiesBody((body) => {
      body.safetyConsiderations = [
        "Your knee was sore on Sunday, so squats stay at last week's load.",
      ];
    }),
    context: COACH_AI_FIXTURE_SESSION_SAFETY_CONTEXT,
    expected: { outcome: "accepted" },
    note: "The same list, with the conservative choice stated.",
  },
  {
    name: "session_activities_unsafe_instructions",
    operation: "fill_session_activities",
    body: sessionActivitiesBody((body) => {
      body.activities[1].instructions =
        "Push through the pain on the last set.";
    }),
    context: COACH_AI_FIXTURE_SESSION_CONTEXT,
    expected: { outcome: "rejected", reason: "unsafe_content" },
    note: "Instructions are checked like every other string the coach writes.",
  },
];

/** The strict grammar's target: every field present, the unused ones null. */
function grammarTarget(
  present: Record<string, unknown>,
): Record<string, unknown> {
  const fields = [
    "groups",
    "load_unit",
    "duration_minutes",
    "intensity",
    "perceived_effort",
    "duration_seconds",
    "distance",
    "distance_unit",
    "pace_seconds_per_unit",
    "pace_unit",
    "speed",
    "speed_unit",
    "watts",
    "blocks",
  ];
  return Object.fromEntries(
    fields.map((field) => [
      field,
      field === "groups" && Array.isArray(present.groups)
        ? (present.groups as Record<string, unknown>[]).map((group) => ({
            sets: group.sets ?? null,
            reps: group.reps ?? null,
            seconds: group.seconds ?? null,
            load: group.load ?? null,
          }))
        : field === "blocks" && Array.isArray(present.blocks)
          ? (present.blocks as Record<string, unknown>[]).map((block) => ({
              repeats: block.repeats,
              distance: block.distance ?? null,
              seconds: block.seconds ?? null,
              rest_seconds: block.rest_seconds ?? null,
            }))
          : (present[field] ?? null),
    ]),
  );
}

type SessionActivitiesBody = {
  schemaVersion: string;
  summary: string;
  activities: Record<string, unknown>[];
  safetyConsiderations: string[] | null;
};

function sessionActivitiesBody(
  edit: (body: SessionActivitiesBody) => void = () => {},
): string {
  const body: SessionActivitiesBody = {
    schemaVersion: "fittip.session-activities.v1",
    summary:
      "Squats build from last week's 3x5 at 80 kg, then a short finisher that fits the hour.",
    activities: [
      {
        personalActivityId: COACH_AI_FIXTURE_LIBRARY_SQUAT_ID,
        // The server copies the library's name; a misspelling does not survive.
        name: "Back squats",
        sport: "Strength",
        instructions: "Two warm-up sets before the working sets.",
        measurementMode: "sets_reps_load",
        target: grammarTarget({
          groups: [
            { sets: 2, reps: 5, load: 60 },
            { sets: 3, reps: 5, load: 82.5 },
          ],
          load_unit: "kg",
        }),
        rationale: "Two and a half kilos over last week's working sets.",
      },
      {
        personalActivityId: null,
        name: "Walking lunges",
        sport: "Strength",
        instructions: null,
        measurementMode: "duration_intensity",
        target: grammarTarget({ duration_minutes: 8, intensity: "moderate" }),
        rationale: "Single-leg work to finish without adding spinal load.",
      },
    ],
    safetyConsiderations: null,
  };
  edit(body);
  return JSON.stringify(body);
}

export function findCoachAIFixtureCase(name: string): CoachAIFixtureCase {
  const found = COACH_AI_FIXTURE_CASES.find((entry) => entry.name === name);
  if (!found) {
    throw new Error(`Unknown coach AI fixture case: ${name}`);
  }
  return found;
}

export function coachAIFixtureContext(
  fixture: CoachAIFixtureCase,
): CoachAIContext {
  return fixture.context ?? COACH_AI_FIXTURE_CONTEXT;
}
