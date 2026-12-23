import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import {
  requireAllowedVerifiedUser,
  VerifiedUserAccessError,
} from "@/lib/auth/verified-user";
import { idChunks } from "@/lib/id-chunks";
import type { Database, Json } from "@/lib/supabase/database.types";
import {
  createServerUserClient,
  type ServerUserClient,
} from "@/lib/supabase/server-user-client";
import {
  CompletionConflictError,
  CompletionDuplicateError,
  CompletionFutureDateError,
  CompletionLog,
  CompletionPersistenceError,
  CompletionTimezoneRequiredError,
  CompletionValidationError,
  COMPLETION_STATUSES,
  type Completion,
  type CompletionActivity,
  type CompletionChange,
  type CompletionLogAdapter,
  type CompletionPlannedActivity,
  type CompletionPlannedSnapshot,
  type CompletionReceipt,
  type ParsedCompletionWindow,
  rankSportUse,
  type SportUse,
} from "@/server/completions/completion-log";
import {
  parseTrainingMeasurement,
  TRAINING_MEASUREMENT_MODES,
} from "@/server/training/training-measurements";

type CompletionClient = SupabaseClient<Database> | ServerUserClient;

const COMPLETION_COLUMNS = `
  id, plan_session_id, status, actual_local_date, timezone_name,
  actual_started_at, duration_minutes, perceived_effort, note,
  replacement_description, planned_snapshot, title, sport, revision,
  updated_at, replaced_by_completion_id,
  completion_activities (
    personal_activity_id, position, planned_position, name, sport,
    instructions, measurement_mode, actual_measurement
  )
` as const;

/** The project's `max_rows`: one request never returns more. */
const SPORT_USE_PAGE = 1000;

export class CompletionAuthenticationError extends Error {
  constructor(readonly accessError?: VerifiedUserAccessError) {
    super("An authenticated FitTip user is required.");
    this.name = "CompletionAuthenticationError";
  }
}

/** Postgres adapter at the completion seam. It never accepts an owner id. */
export class PostgresCompletionLogAdapter implements CompletionLogAdapter {
  /**
   * With a `saveId`, which the iPhone app gives each log it sends, that save
   * is written once however often it is sent (ADR-044).
   */
  constructor(
    private readonly client: CompletionClient,
    private readonly saveId?: string,
  ) {}

  async list({
    startDate,
    endDate,
  }: ParsedCompletionWindow): Promise<Completion[]> {
    const userId = await this.getVerifiedUserId();
    // RLS confines this already; the predicate is repeated because RLS is the
    // backstop rather than the only check.
    const { data, error } = await this.client
      .from("completions")
      .select(COMPLETION_COLUMNS)
      .eq("user_id", userId)
      .gte("actual_local_date", startDate)
      .lte("actual_local_date", endDate)
      .order("actual_local_date", { ascending: false })
      .order("id", { ascending: true });
    if (error) throw new CompletionPersistenceError();
    return await this.withReplacements(userId, data ?? []);
  }

  /**
   * Only the status and the two sport columns of every log, a page at a time:
   * the API returns at most `SPORT_USE_PAGE` rows a request, and a record of a
   * few years outgrows one. Counted here rather than in SQL because PostgREST
   * aggregates are switched off on the project.
   */
  async sportUse(): Promise<SportUse[]> {
    const userId = await this.getVerifiedUserId();
    const rows: { status: Completion["status"]; sport: string | null }[] = [];
    for (let from = 0; ; from += SPORT_USE_PAGE) {
      const { data, error } = await this.client
        .from("completions")
        .select("status, sport, snapshot_sport:planned_snapshot->>sport")
        .eq("user_id", userId)
        .order("id", { ascending: true })
        .range(from, from + SPORT_USE_PAGE - 1);
      if (error) throw new CompletionPersistenceError();
      for (const row of data ?? []) {
        const record = readRecord(row);
        if (!isChoice(record.status, COMPLETION_STATUSES)) {
          throw new CompletionPersistenceError();
        }
        // A blank sport of its own is no sport; the plan's stands in.
        const own =
          typeof record.sport === "string" && record.sport.trim() !== ""
            ? record.sport
            : null;
        const planned =
          typeof record.snapshot_sport === "string"
            ? record.snapshot_sport
            : null;
        rows.push({ status: record.status, sport: own ?? planned });
      }
      if ((data ?? []).length < SPORT_USE_PAGE) break;
    }
    return rankSportUse(rows);
  }

  async get(completionId: string): Promise<Completion | null> {
    const userId = await this.getVerifiedUserId();
    const { data, error } = await this.client
      .from("completions")
      .select(COMPLETION_COLUMNS)
      .eq("user_id", userId)
      .eq("id", completionId)
      .maybeSingle();
    if (error) throw new CompletionPersistenceError();
    return data ? (await this.withReplacements(userId, [data]))[0] : null;
  }

  /**
   * Read in chunks (R3b-2). The ids travel in the request line, and a
   * thirteen-week Plan can hold several hundred sessions: at 37 bytes an id,
   * one request for all of them outgrows what the gateway accepts long before
   * it outgrows the table. Each chunk repeats the owner predicate.
   */
  async findByPlanSessions(planSessionIds: string[]): Promise<Completion[]> {
    const userId = await this.getVerifiedUserId();
    const rows = [];
    for (const chunk of idChunks(planSessionIds)) {
      const { data, error } = await this.client
        .from("completions")
        .select(COMPLETION_COLUMNS)
        .eq("user_id", userId)
        .in("plan_session_id", chunk);
      if (error) throw new CompletionPersistenceError();
      rows.push(...(data ?? []));
    }
    return await this.withReplacements(userId, rows);
  }

  async findByPlanSession(planSessionId: string): Promise<Completion | null> {
    const userId = await this.getVerifiedUserId();
    const { data, error } = await this.client
      .from("completions")
      .select(COMPLETION_COLUMNS)
      .eq("user_id", userId)
      .eq("plan_session_id", planSessionId)
      .maybeSingle();
    if (error) throw new CompletionPersistenceError();
    return data ? (await this.withReplacements(userId, [data]))[0] : null;
  }

  /**
   * Reads what each replaced row points at, in one further owner-scoped
   * query, and parses the rows with it.
   *
   * Not an embedded select: PostgREST resolves the bare self-embed to the
   * other direction - the logs pointing at a row - and does not match a hint
   * for a composite self-referencing key, so the pointer's target is fetched
   * by id instead. The owner predicate is repeated here as everywhere; the
   * composite foreign key already makes a cross-owner pointer impossible.
   */
  private async withReplacements(
    userId: string,
    rows: readonly unknown[],
  ): Promise<Completion[]> {
    const targets = [
      ...new Set(
        rows
          .map((row) => readRecord(row).replaced_by_completion_id)
          .filter((id): id is string => typeof id === "string"),
      ),
    ];
    const linked = new Map<string, unknown>();
    // The reverse: which replaced logs point at each unplanned row read here.
    const unplanned = rows
      .map((row) => readRecord(row))
      .filter((row) => row.plan_session_id === null)
      .map((row) => row.id)
      .filter((id): id is string => typeof id === "string");
    const replacing = new Map<string, Completion["replaces"]>();
    // In chunks, as `findByPlanSessions` reads. Every row that replaces one
    // target arrives in the chunk holding that target, so the order within a
    // target's list is the query's own.
    for (const chunk of idChunks(unplanned)) {
      const { data, error } = await this.client
        .from("completions")
        .select("id, replaced_by_completion_id, title, planned_snapshot")
        .eq("user_id", userId)
        .in("replaced_by_completion_id", chunk)
        .order("actual_local_date", { ascending: true })
        .order("id", { ascending: true });
      if (error) throw new CompletionPersistenceError();
      for (const row of data ?? []) {
        const target = row.replaced_by_completion_id;
        if (typeof target !== "string") throw new CompletionPersistenceError();
        // A replaced log is always planned, so it always has a snapshot; it is
        // read without assuming that, so one odd row is named "A planned
        // session" rather than refusing the whole read.
        const snapshot = row.planned_snapshot;
        const snapshotTitle =
          typeof snapshot === "object" &&
          snapshot !== null &&
          !Array.isArray(snapshot) &&
          typeof snapshot.title === "string"
            ? snapshot.title
            : null;
        const title = row.title ?? snapshotTitle;
        replacing.set(target, [
          ...(replacing.get(target) ?? []),
          { completionId: row.id, title },
        ]);
      }
    }
    for (const chunk of idChunks(targets)) {
      const { data, error } = await this.client
        .from("completions")
        .select("id, actual_local_date, title, sport")
        .eq("user_id", userId)
        .in("id", chunk);
      if (error) throw new CompletionPersistenceError();
      for (const row of data ?? []) linked.set(row.id, row);
    }
    return rows.map((row) => ({
      ...parseCompletion(row, (id) => linked.get(id) ?? null),
      replaces: replacing.get(readRecord(row).id as string) ?? [],
    }));
  }

  /**
   * The one atomic completion mutation. Retries are disabled because a create
   * is not idempotent and an edit or a delete answers to a revision: replaying
   * a dropped response would either write a second record or reapply a change
   * the owner was told to review.
   */
  async applyChange(change: CompletionChange): Promise<CompletionReceipt> {
    await this.getVerifiedUserId();
    const { data, error } =
      this.saveId === undefined || change.operation === "delete"
        ? await this.client
            .rpc("apply_completion_change", toArguments(change))
            .retry(false)
        : await this.client.rpc("apply_completion_change_once", {
            p_save_id: this.saveId,
            ...toArguments(change),
          });
    if (error) {
      if (error.code === "PT409") throw new CompletionConflictError();
      if (error.code === "PT428") throw new CompletionTimezoneRequiredError();
      if (error.code === "PT430") throw new CompletionFutureDateError();
      if (error.code === "PT431") throw new CompletionDuplicateError();
      if (error.code === "22023") throw new CompletionValidationError();
      throw new CompletionPersistenceError();
    }
    const result = data?.result;
    if (
      !data ||
      data.completion_id === null ||
      data.revision === null ||
      (result !== "created" && result !== "updated" && result !== "deleted")
    ) {
      throw new CompletionPersistenceError();
    }
    return {
      completionId: data.completion_id,
      revision: data.revision,
      result,
    };
  }

  /** What this save already wrote, or null when it has not been written. */
  async findSave(): Promise<CompletionReceipt | null> {
    if (this.saveId === undefined) return null;
    const userId = await this.getVerifiedUserId();
    const { data, error } = await this.client
      .from("completion_saves")
      .select("completion_id, revision, result")
      .eq("user_id", userId)
      .eq("save_id", this.saveId)
      .maybeSingle();
    if (error) throw new CompletionPersistenceError();
    return data === null
      ? null
      : {
          completionId: data.completion_id,
          revision: data.revision,
          result: data.result === "updated" ? "updated" : "created",
        };
  }

  private async getVerifiedUserId() {
    try {
      return await requireAllowedVerifiedUser(this.client);
    } catch (error) {
      if (error instanceof VerifiedUserAccessError) {
        throw new CompletionAuthenticationError(error);
      }
      throw new CompletionAuthenticationError();
    }
  }
}

export async function createCompletionLog(): Promise<CompletionLog> {
  return new CompletionLog(
    new PostgresCompletionLogAdapter(await createServerUserClient()),
  );
}

/**
 * Both writes reach the same owner-derived function. A create carries the
 * planned link and the activity list; an edit never carries the link, which is
 * immutable, and restates the list for planned and unplanned logs alike. The
 * planned
 * snapshot is never sent: the function captures it from the plan row itself,
 * so no caller can compose or forge one.
 */
function toArguments(change: CompletionChange) {
  // ADR-031: a delete names the log and the revision read, and carries no
  // content; the function refuses one that does.
  if (change.operation === "delete") {
    return {
      p_operation: "delete",
      p_completion_id: change.completionId,
      p_expected_revision: change.expectedRevision,
    };
  }
  if (change.operation === "edit") {
    return {
      p_operation: "edit",
      p_completion_id: change.completionId,
      p_expected_revision: change.expectedRevision,
      p_completion: change.completion as unknown as Json,
    };
  }
  return {
    p_operation: "create",
    p_completion: change.completion as unknown as Json,
  };
}

function parseCompletion(
  value: unknown,
  replacementOf: (completionId: string) => unknown = () => null,
): Completion {
  const completion = readRecord(value);
  const activities = completion.completion_activities;
  if (
    !isUuid(completion.id) ||
    !(
      completion.plan_session_id === null || isUuid(completion.plan_session_id)
    ) ||
    !isChoice(completion.status, COMPLETION_STATUSES) ||
    !isIsoDate(completion.actual_local_date) ||
    typeof completion.timezone_name !== "string" ||
    !(
      completion.actual_started_at === null ||
      typeof completion.actual_started_at === "string"
    ) ||
    !(
      completion.duration_minutes === null ||
      isInteger(completion.duration_minutes, 0)
    ) ||
    !(
      completion.perceived_effort === null ||
      isInteger(completion.perceived_effort, 1)
    ) ||
    !(completion.note === null || typeof completion.note === "string") ||
    !(
      completion.replacement_description === null ||
      typeof completion.replacement_description === "string"
    ) ||
    !isInteger(completion.revision, 0) ||
    typeof completion.updated_at !== "string" ||
    // The link and the snapshot are two halves of one fact. Half of one would
    // mean the row no longer says what it was measured against, which is worse
    // than refusing to read it.
    (completion.plan_session_id === null) !==
      (completion.planned_snapshot === null) ||
    // The name is one fact in two columns, as the table's check says.
    !(
      (completion.title === null && completion.sport === null) ||
      (typeof completion.title === "string" &&
        typeof completion.sport === "string")
    ) ||
    !Array.isArray(activities)
  ) {
    throw new CompletionPersistenceError();
  }
  return {
    id: completion.id,
    planSessionId: completion.plan_session_id,
    status: completion.status,
    actualLocalDate: completion.actual_local_date,
    timezoneName: completion.timezone_name,
    ...(completion.actual_started_at === null
      ? {}
      : {
          actualStartedAt: new Date(completion.actual_started_at).toISOString(),
        }),
    ...(completion.duration_minutes === null
      ? {}
      : { durationMinutes: completion.duration_minutes }),
    ...(completion.perceived_effort === null
      ? {}
      : { perceivedEffort: completion.perceived_effort }),
    ...(completion.note === null ? {} : { note: completion.note }),
    ...(completion.replacement_description === null
      ? {}
      : { replacementDescription: completion.replacement_description }),
    plannedSnapshot:
      completion.planned_snapshot === null
        ? null
        : parsePlannedSnapshot(completion.planned_snapshot),
    title: completion.title as string | null,
    sport: completion.sport as string | null,
    replaces: [],
    replacedBy: parseReplacedBy(
      completion.replaced_by_completion_id,
      typeof completion.replaced_by_completion_id === "string"
        ? replacementOf(completion.replaced_by_completion_id)
        : null,
    ),
    revision: completion.revision,
    updatedAt: completion.updated_at,
    activities: activities
      .map(parseCompletionActivity)
      .toSorted((left, right) => left.position - right.position),
  };
}

/**
 * The unplanned log a replaced one points at. The foreign key names the same
 * owner, so its row is always readable when the pointer is set; a pointer with
 * no row beside it means the read lost something, and is refused rather than
 * shown as a replacement that went nowhere.
 */
function parseReplacedBy(
  pointer: unknown,
  target: unknown,
): Completion["replacedBy"] {
  if (pointer === null) return null;
  const row = readRecord(target);
  if (
    !isUuid(pointer) ||
    row.id !== pointer ||
    !isIsoDate(row.actual_local_date) ||
    !(row.title === null || typeof row.title === "string") ||
    !(row.sport === null || typeof row.sport === "string")
  ) {
    throw new CompletionPersistenceError();
  }
  return {
    completionId: pointer,
    localDate: row.actual_local_date,
    title: row.title,
    sport: row.sport,
  };
}

/**
 * The stored snapshot is whatever `rolling_plan_session_state` wrote, which is
 * the same shape a `rolling_plan_change_entries.after_state` carries. This
 * projects the part a consumer needs; the row itself keeps every key, and
 * nothing here ever writes it back. A snapshot written before 9 Oct 2026 also
 * holds `isLocked`, on the session and on each activity; the key went with the
 * lock and is not read.
 */
function parsePlannedSnapshot(value: unknown): CompletionPlannedSnapshot {
  const snapshot = readRecord(value);
  if (
    !isIsoDate(snapshot.localDate) ||
    !isInteger(snapshot.position, 0) ||
    typeof snapshot.title !== "string" ||
    typeof snapshot.sport !== "string" ||
    !(snapshot.intent === null || typeof snapshot.intent === "string") ||
    !(
      snapshot.expectedDurationMinutes === null ||
      isInteger(snapshot.expectedDurationMinutes, 1)
    ) ||
    !(snapshot.note === null || typeof snapshot.note === "string") ||
    !(snapshot.status === "active" || snapshot.status === "cancelled") ||
    !(snapshot.seriesId === null || isUuid(snapshot.seriesId)) ||
    !(snapshot.occurrenceDate === null || isIsoDate(snapshot.occurrenceDate)) ||
    !Array.isArray(snapshot.activities)
  ) {
    throw new CompletionPersistenceError();
  }
  return {
    localDate: snapshot.localDate,
    position: snapshot.position,
    title: snapshot.title,
    sport: snapshot.sport,
    ...(snapshot.intent === null ? {} : { intent: snapshot.intent }),
    ...(snapshot.expectedDurationMinutes === null
      ? {}
      : { expectedDurationMinutes: snapshot.expectedDurationMinutes }),
    ...(snapshot.note === null ? {} : { note: snapshot.note }),
    status: snapshot.status,
    seriesId: snapshot.seriesId,
    occurrenceDate: snapshot.occurrenceDate,
    activities: snapshot.activities
      .map(parsePlannedActivity)
      .toSorted((left, right) => left.position - right.position),
  };
}

function parsePlannedActivity(value: unknown): CompletionPlannedActivity {
  const activity = readMeasuredActivity(value);
  return {
    ...activity.identity,
    ...(activity.measurement === undefined
      ? {}
      : { target: activity.measurement }),
    measurementMode: activity.measurementMode,
  };
}

function parseCompletionActivity(value: unknown): CompletionActivity {
  const activity = readMeasuredActivity(value, "actual_measurement");
  const planned = readRecord(value).planned_position;
  if (!(planned === null || isInteger(planned, 0))) {
    throw new CompletionPersistenceError();
  }
  return {
    ...activity.identity,
    ...(planned === null ? {} : { plannedPosition: planned }),
    ...(activity.measurement === undefined
      ? {}
      : { actualMeasurement: activity.measurement }),
    measurementMode: activity.measurementMode,
  };
}

/**
 * A planned activity and a completed one differ only in which key holds the
 * measurement and whether the row is snake or camel cased, so the shared part
 * is read once.
 */
function readMeasuredActivity(value: unknown, measurementKey?: string) {
  const activity = readRecord(value);
  const stored = measurementKey !== undefined;
  const personalActivityId = stored
    ? activity.personal_activity_id
    : activity.personalActivityId;
  const measurementMode = stored
    ? activity.measurement_mode
    : activity.measurementMode;
  const measurement = stored ? activity[measurementKey] : activity.target;
  if (
    !(personalActivityId === null || isUuid(personalActivityId)) ||
    !isInteger(activity.position, 0) ||
    typeof activity.name !== "string" ||
    typeof activity.sport !== "string" ||
    !(
      activity.instructions === null ||
      typeof activity.instructions === "string"
    ) ||
    !isChoice(measurementMode, TRAINING_MEASUREMENT_MODES)
  ) {
    throw new CompletionPersistenceError();
  }
  let parsed;
  if (measurement !== null && measurement !== undefined) {
    try {
      parsed = parseTrainingMeasurement(measurementMode, measurement);
    } catch {
      throw new CompletionPersistenceError();
    }
  }
  return {
    identity: {
      ...(personalActivityId === null ? {} : { personalActivityId }),
      position: activity.position,
      name: activity.name,
      sport: activity.sport,
      ...(activity.instructions === null
        ? {}
        : { instructions: activity.instructions }),
    },
    measurementMode,
    measurement: parsed,
  };
}

function readRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new CompletionPersistenceError();
  }
  return value as Record<string, unknown>;
}

function isInteger(value: unknown, minimum: number): value is number {
  return (
    typeof value === "number" && Number.isInteger(value) && value >= minimum
  );
}

function isChoice<const T extends readonly string[]>(
  value: unknown,
  choices: T,
): value is T[number] {
  return typeof value === "string" && choices.includes(value);
}

function isUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    )
  );
}

function isIsoDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}
