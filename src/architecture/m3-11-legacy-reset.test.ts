import { existsSync, readFileSync, readdirSync } from "node:fs";
import { extname, join, sep } from "node:path";

import { describe, expect, it } from "vitest";

const root = process.cwd();

/**
 * M3-12 reopened `/home/plan` against the M3-10 rolling-plan model, so its
 * route module and server actions exist again under the same two paths. What
 * M3-11 closed was the legacy detailed-plan/proposal/completion runtime, and
 * that closure is still asserted here: the legacy server modules stay deleted,
 * no application code calls a removed table or RPC, and the reopened surface is
 * checked below to reach persistence only through the rolling-plan seam.
 */
const legacyModules = [
  "src/server/repositories/training-record-repository.ts",
  "src/server/repositories/completion-repository.ts",
  "src/server/training/training-records.ts",
  "src/server/training/past-plan-protection.ts",
  "src/server/completions/completion-records.ts",
  "src/server/plan-proposal/plan-proposal-service.ts",
  // `src/app/home/plan/roadmap/actions.ts` is deliberately absent: M3-15F
  // restored it against the M3-10/M3-15A seam and M3-15D's context source, not
  // against the legacy repositories this list keeps deleted. It is constrained
  // below instead, by an allowlist and by which repository methods it may call.
  //
  // `src/app/home/plan/proposal/actions.ts` and
  // `src/server/repositories/plan-proposal-repository.ts` are absent for the
  // same reason, added by M3-16A. Neither is the module M3-11 deleted: the
  // repository is written against the new plan-proposal schema and reaches the
  // plan only through `apply_rolling_plan_change_set`, and the actions are
  // constrained by their own allowlist below. `plan-proposal-service.ts`, which
  // held the legacy orchestration against the deleted repositories, stays gone.
] as const;

/**
 * No route is on the maintenance module any more.
 *
 * `/home/plan/proposal` was the last one, and M3-16A reopened it. The check
 * that used to live here — that each listed page rendered `TrainingMaintenance`
 * and imported no server module — is replaced by `planProposalSurface` below,
 * which is strictly stronger: it says which server modules that route may
 * reach, and that only its Server Action module may write. An empty list with
 * a loop over it would assert nothing at all, so the list and its test are
 * gone rather than left looking like coverage.
 *
 * `TrainingMaintenance` itself is kept. It is the honest state for a surface
 * whose persistence has been withdrawn, and the next ticket to withdraw one
 * should not have to write it again.
 */

/**
 * The reopened roadmap route: the read pass and the writes beside it.
 *
 * It gets its own allowlist rather than joining `rollingPlanSurface` below,
 * because `allowedServerModules` is shared with the Plan and Today: adding the
 * roadmap, goal, coaching and completion modules there would hand those two
 * routes a roadmap repository and a coaching service they have no business
 * holding, which is the loosening that list exists to prevent.
 *
 * M3-15F added `actions.ts`. The two allowlists are what keep that addition
 * from being a hole: the actions may reach the coaching seam, the roadmap
 * domain and the three repositories they genuinely need, and nothing else — no
 * provider adapter, no spend ledger, and no plan or training repository. The
 * one Supabase module they may reach is named below rather than left to a
 * pattern, because a rule that bans no specific module bans nothing.
 */
const roadmapSurface = [
  "src/app/home/plan/roadmap/page.tsx",
  "src/app/home/plan/roadmap/actions.ts",
] as const;

/**
 * The only `@/lib/supabase` specifier this surface may import.
 *
 * `actions.ts` needs it: a Server Action is a public endpoint, and
 * `createServerUserClient` is how it re-derives the owner from verified Auth
 * claims before touching the repository. Nothing else on this surface has a
 * reason to hold a client — a component with one could read or write around
 * the endpoint, and the admin client is not importable from here at all.
 */
const allowedRoadmapSupabaseModules = [
  "@/lib/supabase/server-user-client",
] as const;

const allowedRoadmapModules = [
  "@/server/ai/context",
  "@/server/ai/errors",
  "@/server/ai/output-validation",
  "@/server/ai/owner",
  "@/server/ai/owner-text",
  "@/server/goals/goal-records",
  "@/server/repositories/completion-log-repository",
  "@/server/repositories/goal-repository",
  // ADR-034, as on the proposal route: list and decide goal suggestions.
  "@/server/repositories/goal-suggestion-repository",
  "@/server/repositories/profile-repository",
  "@/server/repositories/roadmap-repository",
  "@/server/roadmap/roadmap-edit",
  "@/server/roadmap/roadmap-generation",
  "@/server/roadmap/roadmap-records",
  "@/server/roadmap/roadmap-reviews",
  "@/server/training/training-history-context",
] as const;

/**
 * Everything the roadmap route renders, wherever it lives.
 *
 * The rule below is not "these files do not write" any more — M3-15F restored
 * the write path — but "only `actions.ts` does". A component that reached a
 * repository write method directly would bypass the one module that
 * re-verifies the owner and revalidates the route, and it would do it from a
 * file nobody reviews as an endpoint.
 */
const roadmapSurfaceDirectories = [
  "src/app/home/plan/roadmap",
  "src/components/roadmap",
] as const;

/** The only file in those directories permitted to reach a roadmap write. */
const roadmapWriteEntryPoint = "src/app/home/plan/roadmap/actions.ts";

/**
 * The five ADR-015 functions, and the repository methods that are the only
 * application path to them.
 *
 * M3-11 revoked all five from every role; M3-15F re-granted them to
 * `authenticated`. What is asserted here is no longer that nothing reaches
 * them, but that only the Server Action module does, and that it reaches them
 * through the repository rather than by naming a function in SQL of its own.
 */
const roadmapFunctions = [
  "begin_roadmap_generation",
  "finish_roadmap_generation",
  "record_roadmap_memory_candidates",
  "apply_roadmap_proposal_change",
  "accept_roadmap_proposal",
] as const;

const roadmapWriteMethods = [
  "beginGeneration",
  "finishGenerationWithProposal",
  "finishGenerationAsFailed",
  "recordMemoryCandidates",
  "editProposal",
  "declineProposal",
  "acceptProposal",
] as const;

/**
 * The reopened surface, which may reach only the M3-10 rolling-plan seam and
 * the M3-15A completion seam beside it. M3-15B moved Today and logging off the
 * maintenance module and onto those two, so they are constrained here rather
 * than left unchecked: dropping them from the list above without adding them
 * here would have retired the only assertion covering how they reach
 * persistence. M3-15C moves the two Progress routes the same way, for the same
 * reason. This list alone does not stop those two reaching the plan, because
 * the allowlist below is shared with the routes that legitimately do;
 * `completionOnlySurface` carries that half of the constraint.
 */
const rollingPlanSurface = [
  "src/app/home/plan/page.tsx",
  "src/app/home/plan/actions.ts",
  "src/app/home/today/page.tsx",
  "src/app/home/log/page.tsx",
  "src/app/home/log/actions.ts",
  // The save the website and the iPhone app share (ADR-044).
  "src/app/home/log/save-log.ts",
  "src/app/home/progress/page.tsx",
  "src/app/home/progress/[id]/page.tsx",
] as const;

/**
 * The routes that read completions and nothing else. `allowedServerModules` is
 * shared across the whole reopened surface and rightly carries the plan
 * modules for the Plan and Today, so it cannot express this exclusion; without
 * the assertion below, either Progress route could import
 * `readPlanWindowToppedUp` and still pass every other check here.
 *
 * The exclusion is the point of M3-15C's read: ADR-017 consequence 3's top-up
 * materializes future occurrences, so a history surface that called it would
 * write plan rows as a side effect of somebody looking at the past.
 */
const completionOnlySurface = [
  "src/app/home/progress/page.tsx",
  "src/app/home/progress/[id]/page.tsx",
] as const;

/**
 * The routes on the reopened surface that may read or write the activity
 * library (A5). The Plan's editors offer it, and since "log from the library"
 * the log's do too: a logged row can start from a definition, be saved as a
 * new one, or update the one it came from — each a write of one owned
 * `personal_activities` row and nothing in the plan or the log. Today and
 * Progress do not reach it, and the assertion below keeps them from reaching
 * it through the shared list or through the route modules that wrap it.
 */
const activityLibrarySurface = [
  "src/app/home/plan/page.tsx",
  "src/app/home/log/page.tsx",
] as const;

/**
 * Every `@/server/**` module the reopened surface may reach. This is an
 * allowlist rather than a pattern on purpose: the substring check below only
 * ever proved that *one* seam import was present, so any of these modules
 * could have imported an arbitrary additional persistence module and still
 * passed. Four of these files also moved here from `maintenancePages`, whose
 * predicate forbade `@/server/**` outright, so without this the move would
 * have traded a strict check for a loose one.
 *
 * M3-15C added no entry: both Progress routes reach only modules that were
 * already on this list.
 *
 * A5 added `personal-activity-repository`: the Plan's session editors offer
 * the owner's activity library, so the Plan page reads it. It is not a legacy
 * module — `personal_activities` survived M3-11 untouched — and it writes one
 * owned row of that table and nothing in the plan or the log. This list is
 * shared, so `activityLibrarySurface` below keeps the reach to the Plan and
 * the log.
 *
 * "Log from the library" added `saved-session-repository`: the Plan's
 * Create session and an unplanned log may start from a saved session, so both
 * pages list them, and redirect on its authentication error. Like the library,
 * `saved_sessions` was not part of M3-11's reset.
 *
 * "Why a session was cancelled" added `session-cancellation-repository` and
 * its domain module: the session's own page reads the reason and its action
 * edits it. The table is new, not a legacy one, and
 * `session-cancellation-boundary.test.ts` keeps its reach to those two files.
 *
 * ADR-033 added `coach-cancellation-repository`: the Plan, Today and the
 * session's page leave a session the coach's replacement stands in for off
 * its day, and the replacement offers to bring it back. Read-only, and it
 * holds no text, only which session a finished review cancelled and what
 * replaced it; `finish_plan_proposal_review` is the table's one writer.
 */
const allowedServerModules = [
  "@/server/completions/completion-log",
  "@/server/completions/plan-window-top-up",
  // The reminder on Today (owner, 5 Nov 2026): past sessions with no log. It
  // only reads the plan and the log through the two interfaces above, and
  // writes nothing, not even the top-up.
  "@/server/completions/unlogged-sessions",
  // The sports list (owner, 8 Oct 2026): a sport typed on a session, a
  // series or a log joins the owner's sports once that save has gone
  // through. One narrow module that reads and writes `profiles.sports` and
  // nothing of the plan.
  "@/server/profile/keep-sports",
  "@/server/repositories/coach-cancellation-repository",
  "@/server/repositories/completion-log-repository",
  // ADR-037: a workout in progress, finished through the log. Its module
  // writes only `live_workouts` and the log's own function; it changes no
  // plan.
  "@/server/live-workout/live-workout",
  "@/server/repositories/live-workout-repository",
  "@/server/repositories/personal-activity-repository",
  "@/server/repositories/profile-repository",
  "@/server/repositories/rolling-plan-repository",
  "@/server/repositories/saved-session-repository",
  "@/server/repositories/session-cancellation-repository",
  // R3a: the Plan names each week's roadmap phase. The one module it may
  // reach reads the current version's phase titles, focus and dates and
  // nothing else — not the roadmap repository, whose writes stay with the
  // roadmap route.
  "@/server/roadmap/roadmap-phases",
  "@/server/rolling-plan/rolling-plan",
  "@/server/rolling-plan/session-cancellation",
  // A7-4, both narrow on purpose. An edit that saved a coach's activity list
  // records "accepted" after the plan write — that one decision and nothing
  // else — and the Plan reads the suggestions still open. Neither reaches the
  // repository's other writes or the paid request, which only the fill action
  // module (off this surface) calls.
  "@/server/session-detail/open-session-activity-proposals",
  "@/server/session-detail/session-activity-acceptance",
  // The day's plan beside its logs, shared with the iPhone app (ADR-044): a
  // pure join that reads nothing.
  "@/server/today/join-day",
] as const;

/**
 * The tables M3-11 dropped that nothing has restored.
 *
 * Four plan-proposal names left this list in M3-16A, which rebuilt them against
 * the rolling plan. They are not the legacy tables under a familiar name — the
 * legacy ones had no plan revision, no items and no per-item decision — and the
 * reads that reach them are confined by `allowedPlanProposalModules` below.
 */
/**
 * The reopened proposal route: the read pass and the writes beside it.
 *
 * It gets its own allowlist for the same reason the roadmap does. The plan's
 * own `allowedServerModules` is shared with Today, and adding the coaching
 * seam and the proposal repository there would hand a read-only surface the
 * ability to ask a coach for something and apply it.
 *
 * The one thing this surface may reach that the roadmap's may not is
 * `rolling-plan-repository`: the review is merged against the plan, and the
 * finish is measured against a plan revision. That is a read. The write still
 * belongs to the database function, which assembles the change set itself — no
 * file here may call `applyChangeSet`, and the assertion below says so.
 */
const planProposalSurface = [
  "src/app/home/plan/proposal/page.tsx",
  "src/app/home/plan/proposal/actions.ts",
] as const;

/**
 * The only `@/lib/supabase` specifier this surface may import.
 *
 * `actions.ts` needs it: a Server Action is a public endpoint, and
 * `createServerUserClient` is how it re-derives the owner from verified Auth
 * claims before touching the repository.
 */
const allowedPlanProposalSupabaseModules = [
  "@/lib/supabase/server-user-client",
] as const;

const allowedPlanProposalModules = [
  "@/server/ai/context",
  "@/server/ai/errors",
  "@/server/ai/owner",
  "@/server/ai/owner-text",
  "@/server/goals/goal-records",
  "@/server/plan-proposal/plan-generation",
  "@/server/plan-proposal/plan-proposal-records",
  // Owner, 6 Nov 2026: accepting the coach's sessions adds their sports to
  // the owner's list, as typing one does. It reaches `keep_sports` and no
  // plan, proposal or log write.
  "@/server/profile/keep-sports",
  // ADR-024, 9 Oct 2026, read-only. A session with training logged against
  // it can be neither offered for replacement nor replaced, so the page and
  // the ask-again action read which planned sessions have a log. They take
  // the session ids from it and nothing else; no write of the log is reached.
  "@/server/repositories/completion-log-repository",
  "@/server/repositories/goal-repository",
  // ADR-034: the review lists the coach's goal suggestions and decides them
  // through decide_goal_suggestion, which creates a goal only via
  // apply_goal_change. No other goal write is reached.
  "@/server/repositories/goal-suggestion-repository",
  "@/server/repositories/plan-proposal-repository",
  "@/server/repositories/profile-repository",
  // M3-16B added a read of the roadmap the proposal was planned under; the
  // owner removed that section on 19 Oct 2026, and both entries went with it.
  //
  // What this list does NOT constrain, and did not before: `proposal-review.tsx`
  // imports `../actions` relatively, so the plan write it performs is outside
  // every check here — these assertions match `@/server/...` specifiers only.
  // That write is the product owner's explicit decision of 20 September 2026
  // (a planned session is editable inside review, through the plan's own
  // action rather than a second write path), and it is covered by
  // `actions.test.ts` rather than by this file. Since 19 Oct 2026 the review
  // also decides memory suggestions through the memory page's own action
  // (`@/components/memory/memory-suggestions`), which reaches
  // `apply_memory_change` and re-derives the owner; it is outside these
  // checks for the same reason. Stated because the heading below says
  // "behind the one Server Action module", and a reader should not have to
  // discover that it means the one *proposal* Server Action module.
  "@/server/repositories/rolling-plan-repository",
] as const;

/** Everything the proposal route renders, wherever it lives. */
const planProposalSurfaceDirectories = ["src/app/home/plan/proposal"] as const;

/** The only file in those directories permitted to reach a proposal write. */
const planProposalWriteEntryPoint = "src/app/home/plan/proposal/actions.ts";

/**
 * The five M3-16A functions, and the repository methods that are the only
 * application path to them.
 *
 * `applyChangeSet` is on the forbidden list beside them deliberately. The plan
 * write this ticket performs happens inside `finish_plan_proposal_review`,
 * which calls `apply_rolling_plan_change_set` itself; a surface file that
 * assembled its own change set would be a second way for a proposal to reach
 * the plan, with none of the revalidation the terminal decision row provides.
 */
const planProposalFunctions = [
  "begin_plan_generation",
  "finish_plan_generation",
  "decide_plan_proposal_item",
  "finish_plan_proposal_review",
  "discard_plan_proposal",
] as const;

const planProposalWriteMethods = [
  "beginGeneration",
  "finishGenerationWithProposal",
  "finishGenerationAsFailed",
  "decideItem",
  "finishReview",
  "applyChangeSet",
] as const;

const legacyTables = [
  "completed_activities",
  "completion_heads",
  "completed_sessions",
  "planned_activities",
  "planned_sessions",
  "detailed_plan_heads",
  "detailed_plan_versions",
] as const;

/**
 * The RPCs M3-11 dropped that nothing has restored.
 *
 * `begin_plan_generation` and `finish_plan_generation` left this list in
 * M3-16A. Both names are back with different signatures and different bodies,
 * and like the roadmap's five they are asserted below to be reachable only
 * through the repository — no file on the proposal surface may name one.
 * `record_plan_memory_candidates` and `reject_plan_proposal` stay: M3-16A
 * deliberately rebuilt neither.
 */
const legacyRpcs = [
  "save_manual_plan_version",
  "save_training_completion",
  "record_plan_memory_candidates",
  "reject_plan_proposal",
] as const;

describe("M3-11 legacy runtime closure", () => {
  it("removes every legacy server entry point", () => {
    for (const path of legacyModules) {
      expect(existsSync(join(root, path)), path).toBe(false);
    }
  });

  it("lets the reopened roadmap route reach only its own allowlist", () => {
    for (const path of roadmapSurface) {
      const source = readFileSync(join(root, path), "utf8");
      const imported = [...source.matchAll(/from "(@\/server\/[^"]+)"/g)].map(
        (match) => match[1],
      );
      expect(imported.length, path).toBeGreaterThan(0);
      for (const specifier of imported) {
        expect(
          allowedRoadmapModules as readonly string[],
          `${path} imports ${specifier}`,
        ).toContain(specifier);
      }

      const supabase = [
        ...source.matchAll(/from "(@\/lib\/supabase\/[^"]+)"/g),
      ].map((match) => match[1]);
      for (const specifier of supabase) {
        expect(
          allowedRoadmapSupabaseModules as readonly string[],
          `${path} imports ${specifier}`,
        ).toContain(specifier);
      }
    }
  });

  it("keeps every roadmap write behind the one Server Action module", () => {
    const files = roadmapSurfaceDirectories.flatMap((directory) =>
      sourceFiles(join(root, directory)),
    );
    expect(files.length).toBeGreaterThan(3);

    let writeEntryPoints = 0;
    for (const path of files) {
      const source = readFileSync(path, "utf8");
      const isEntryPoint = path.endsWith(
        roadmapWriteEntryPoint.replaceAll("/", sep),
      );
      const isTest = path.endsWith(".test.ts") || path.endsWith(".test.tsx");

      // No file on this surface writes SQL or names a function directly, the
      // entry point included: the repository is the only application path to
      // ADR-015's five, and it is the only place that maps their conflicts.
      for (const name of roadmapFunctions) {
        expect(source, `${path} names ${name}`).not.toContain(name);
      }
      expect(source, `${path} calls rpc directly`).not.toContain(".rpc(");

      const callsWrite = roadmapWriteMethods.some((method) =>
        source.includes(`${method}(`),
      );
      if (callsWrite) {
        expect(isEntryPoint, `${path} reaches a roadmap write`).toBe(true);
      }

      if (isEntryPoint) {
        writeEntryPoints += 1;
        // A Server Action is a public endpoint. It declares itself as one, and
        // it invalidates the route it changed; a write that did neither would
        // leave the owner reading a roadmap that is no longer theirs.
        expect(source, path).toContain('"use server"');
        expect(source, path).toContain('revalidatePath("/home/plan/roadmap")');
        continue;
      }

      // Everything else on the surface renders. A component that declared an
      // action would be an endpoint nobody reviews as one, and one holding a
      // Supabase client could read or write around the endpoint entirely. A
      // test beside it may name either, because naming one is how a test
      // asserts about it.
      if (isTest) continue;
      expect(source, path).not.toContain('"use server"');
      expect(source, path).not.toContain("revalidatePath");
      expect(source, path).not.toMatch(/@\/lib\/supabase/);
    }

    expect(writeEntryPoints, "the write entry point must exist").toBe(1);
  });

  it("lets the reopened proposal route reach only its own allowlist", () => {
    for (const path of planProposalSurface) {
      const source = readFileSync(join(root, path), "utf8");
      const imported = [...source.matchAll(/from "(@\/server\/[^"]+)"/g)].map(
        (match) => match[1],
      );
      expect(imported.length, path).toBeGreaterThan(0);
      for (const specifier of imported) {
        expect(
          allowedPlanProposalModules as readonly string[],
          `${path} imports ${specifier}`,
        ).toContain(specifier);
      }

      const supabase = [
        ...source.matchAll(/from "(@\/lib\/supabase\/[^"]+)"/g),
      ].map((match) => match[1]);
      for (const specifier of supabase) {
        expect(
          allowedPlanProposalSupabaseModules as readonly string[],
          `${path} imports ${specifier}`,
        ).toContain(specifier);
      }
    }
  });

  it("keeps every proposal write behind the one Server Action module", () => {
    const files = planProposalSurfaceDirectories.flatMap((directory) =>
      sourceFiles(join(root, directory)),
    );
    expect(files.length).toBeGreaterThan(3);

    let writeEntryPoints = 0;
    for (const path of files) {
      const source = readFileSync(path, "utf8");
      const isEntryPoint = path.endsWith(
        planProposalWriteEntryPoint.replaceAll("/", sep),
      );
      const isTest = path.endsWith(".test.ts") || path.endsWith(".test.tsx");

      // No file on this surface writes SQL or names a function directly, the
      // entry point included: the repository is the only application path to
      // M3-16A's five, and it is the only place that maps their conflicts.
      for (const name of planProposalFunctions) {
        expect(source, `${path} names ${name}`).not.toContain(name);
      }
      expect(source, `${path} calls rpc directly`).not.toContain(".rpc(");
      // Not even the entry point may assemble its own change set. The plan
      // write belongs to `finish_plan_proposal_review` alone, which is what
      // makes the terminal decision and the plan change one transaction.
      expect(source, `${path} applies a change set`).not.toContain(
        "applyChangeSet(",
      );

      const callsWrite = planProposalWriteMethods.some((method) =>
        source.includes(`${method}(`),
      );
      if (callsWrite) {
        expect(isEntryPoint, `${path} reaches a proposal write`).toBe(true);
      }

      if (isEntryPoint) {
        writeEntryPoints += 1;
        // A Server Action is a public endpoint. It declares itself as one, and
        // it invalidates the routes it changed — both of them, because a
        // finished review changes the plan the owner goes back to.
        expect(source, path).toContain('"use server"');
        expect(source, path).toContain('revalidatePath("/home/plan/proposal")');
        expect(source, path).toContain('revalidatePath("/home/plan")');
        continue;
      }

      if (isTest) continue;
      expect(source, path).not.toContain('"use server"');
      expect(source, path).not.toContain("revalidatePath");
      expect(source, path).not.toMatch(/@\/lib\/supabase/);
    }

    expect(writeEntryPoints, "the write entry point must exist").toBe(1);
  });

  it("keeps the reopened plan surface on the rolling-plan seam only", () => {
    for (const path of rollingPlanSurface) {
      const source = readFileSync(join(root, path), "utf8");
      expect(source, path).toMatch(/@\/server\/(rolling-plan|repositories)\//);
      expect(source, path).not.toMatch(
        /training-record|completion-repository|plan-proposal|past-plan-protection|@\/lib\/supabase/,
      );
    }
  });

  it("lets the reopened surface reach only allowlisted server modules", () => {
    for (const path of rollingPlanSurface) {
      const source = readFileSync(join(root, path), "utf8");
      const imported = [...source.matchAll(/from "(@\/server\/[^"]+)"/g)].map(
        (match) => match[1],
      );
      expect(imported.length, path).toBeGreaterThan(0);
      for (const specifier of imported) {
        expect(
          allowedServerModules as readonly string[],
          `${path} imports ${specifier}`,
        ).toContain(specifier);
      }
    }
  });

  it("keeps the activity library to the Plan and the log", () => {
    for (const path of rollingPlanSurface) {
      if ((activityLibrarySurface as readonly string[]).includes(path))
        continue;
      const source = readFileSync(join(root, path), "utf8");
      expect(source, path).not.toMatch(
        /personal-activity-repository|personal-activities|plan\/activities\//,
      );
    }
  });

  it("keeps the completion-only surface away from every plan read", () => {
    for (const path of completionOnlySurface) {
      const source = readFileSync(join(root, path), "utf8");
      expect(source, path).not.toMatch(/plan-window-top-up|rolling-plan/);
    }
  });

  it("contains no application call to a removed table or RPC", () => {
    const source = sourceFiles(join(root, "src"))
      .map((path) => readFileSync(path, "utf8"))
      .join("\n");

    for (const table of legacyTables) {
      expect(source).not.toContain(`.from("${table}")`);
    }
    for (const rpc of legacyRpcs) {
      expect(source).not.toContain(`.rpc("${rpc}"`);
    }
  });
});

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return [".ts", ".tsx"].includes(extname(entry.name)) ? [path] : [];
  });
}
