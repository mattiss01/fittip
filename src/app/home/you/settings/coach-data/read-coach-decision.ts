import "server-only";

import { createConsents } from "@/server/repositories/consent-repository";

/** The decision about the coach that is in force, and in words. */
export async function readCoachDecision(timezoneName: string | null) {
  const consent = await (await createConsents()).current("coach");
  const statusText =
    consent.status === "undecided"
      ? "Not decided yet. The coach is off until you agree."
      : `${consent.status === "agreed" ? "Agreed" : "Declined"} on ${formatDay(
          consent.decidedAt,
          timezoneName,
        )}.${consent.status === "agreed" ? "" : " The coach is off."}`;
  return { status: consent.status, statusText };
}

function formatDay(iso: string, timezoneName: string | null): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: timezoneName ?? "UTC",
  }).format(new Date(iso));
}
