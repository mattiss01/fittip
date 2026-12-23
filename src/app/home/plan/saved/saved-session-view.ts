import type { SavedSessionView } from "./saved-library";

import { toActivityValue } from "@/lib/training/activity-value";
import type { SavedSession } from "@/server/saved-sessions/saved-sessions";

/** Only what the surface renders crosses to the client. */
export function toSavedSessionView(session: SavedSession): SavedSessionView {
  return {
    id: session.id,
    revision: session.revision,
    title: session.title,
    sport: session.sport,
    intent: session.intent ?? null,
    expectedDurationMinutes: session.expectedDurationMinutes ?? null,
    note: session.note ?? null,
    activities: session.activities.map(toActivityValue),
  };
}
