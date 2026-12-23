import { redirect } from "next/navigation";

import { readRoadmapState } from "./read-roadmap-state";
import styles from "./roadmap.module.css";

import homeStyles from "../../home.module.css";
import { SubPageHeader } from "../sub-page-header";
import { RoadmapScreen } from "@/components/roadmap/roadmap-screen";
import { GoalAuthenticationError } from "@/server/repositories/goal-repository";
import { ProfileAuthenticationError } from "@/server/repositories/profile-repository";
import { RoadmapAuthenticationError } from "@/server/repositories/roadmap-repository";
import {
  ROADMAP_COPY,
  type RoadmapScreenState,
} from "@/server/roadmap/roadmap-records";

export const dynamic = "force-dynamic";

/**
 * The roadmap.
 *
 * This module still only reads. Everything the screen shows is read here, in
 * one owner-scoped pass, and handed down as one already-authorized
 * `RoadmapScreenState`; the writes live in `actions.ts` beside it, where each
 * one re-derives the owner from verified claims and revalidates this path.
 *
 * M3-15E reopened the route as a read surface because the five ADR-015
 * functions were revoked from every role, and it deliberately showed no
 * control rather than a disabled one — an owner cannot tell a button that is
 * waiting from one that is gone. M3-15F restores those grants, so the controls
 * on this surface are present and all of them work. None of them is gated on an
 * environment, and none appears without its capability.
 */
export default async function RoadmapPage() {
  let state: RoadmapScreenState;

  try {
    state = await readRoadmapState();
  } catch (error) {
    redirectOnAuthError(error);
    throw error;
  }

  return (
    <main className={`${homeStyles.shell} ${styles.page}`} id="main-content">
      {/* Its controls are ⋯ beside the roadmap's own title (owner, 19 Oct
          2026), not the corner. */}
      <SubPageHeader title={ROADMAP_COPY.routeTitle} />
      <RoadmapScreen state={state} />
    </main>
  );
}

/**
 * Signed out goes home; a session that is authenticated but not this owner
 * goes to the denial. Every `/home` route behaves this way, and the roadmap
 * gains no exception — the four repositories it reads raise their own
 * authentication error and each carries the same access reason.
 */
function redirectOnAuthError(error: unknown): void {
  const authError =
    error instanceof RoadmapAuthenticationError ||
    error instanceof GoalAuthenticationError ||
    error instanceof ProfileAuthenticationError
      ? error
      : null;
  if (authError === null) return;
  if (authError.accessError?.reason === "not-owner") redirect("/auth/denied");
  redirect("/");
}
