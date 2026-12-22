import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { COACH_NOTICE_VERSION } from "@/lib/coach-notice";
import { TERMS_VERSION } from "@/lib/legal";
import type { Database } from "@/lib/supabase/database.types";

/** Described on the repository that records them (`consent-repository.ts`). */
export type ConsentKind = "terms" | "health" | "coach";

/** The text a decision must have been made against to count today. */
export const CURRENT_CONSENT_VERSION: Record<ConsentKind, string> = {
  terms: TERMS_VERSION,
  health: TERMS_VERSION,
  coach: COACH_NOTICE_VERSION,
};

/**
 * The latest decision of one kind made against today's text, or null when
 * there is none. Shared by the repository and by the check before every write
 * (`terms-write-gate.ts`), so the two cannot disagree about what counts.
 */
export async function readCurrentDecision(
  client: Pick<SupabaseClient<Database>, "from">,
  userId: string,
  kind: ConsentKind,
) {
  const { data, error } = await client
    .from("consent_decisions")
    .select("decision, version, decided_at")
    .eq("user_id", userId)
    .eq("kind", kind)
    .order("decided_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error("The decision could not be read.");
  return data === null || data.version !== CURRENT_CONSENT_VERSION[kind]
    ? null
    : data;
}

/** Whether the Terms and the health consent both stand for today's text. */
export async function hasAcceptedTerms(
  client: Pick<SupabaseClient<Database>, "from">,
  userId: string,
): Promise<boolean> {
  const [terms, health] = await Promise.all([
    readCurrentDecision(client, userId, "terms"),
    readCurrentDecision(client, userId, "health"),
  ]);
  return terms?.decision === "agreed" && health?.decision === "agreed";
}
