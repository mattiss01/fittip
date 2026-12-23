import Link from "next/link";
import { PageTitle } from "@/components/brand/page-title";

import {
  saveActivityToLibraryAction,
  updateActivityInLibraryAction,
} from "./activities/actions";
import { PlanManager } from "./plan-manager";
import { redirectOnAuthError } from "./plan-read";
import { readPlanWeeks } from "./read-plan-weeks";
import styles from "./plan.module.css";
import w from "./plan-week.module.css";
import { TimezoneConfirmation } from "./timezone-confirmation";

import homeStyles from "../home.module.css";
import { CoachSpark } from "@/components/home/coach-spark";
import { isoDateInTimezone } from "@/lib/date/local-date";
import { ROADMAP_ATTENTION_NOTES } from "@/lib/roadmap/roadmap-control-copy";
import { ActivityLibraryProvider } from "@/components/training/activity-editor";
import { createProfileRepository } from "@/server/repositories/profile-repository";
import {
  readRoadmapAttention,
  type RoadmapAttention,
} from "@/server/roadmap/roadmap-phases";

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<{ day?: string | string[] }>;
};

export default async function PlanPage({ searchParams }: Props) {
  const requested = (await searchParams).day;
  const initialDate =
    typeof requested === "string" && /^\d{4}-\d{2}-\d{2}$/.test(requested)
      ? requested
      : null;
  let timezoneName: string | null;
  // A phase of the roadmap has ended and the owner has not looked yet
  // (ADR-027), or there is no roadmap at all (owner, 16 Oct 2026). The Plan
  // says so with a dot on the Roadmap chip and nothing else. Without a
  // confirmed zone "today" is UTC's, as it is for the Roadmap page and for the
  // database when the review is marked.
  let attention: RoadmapAttention = null;
  try {
    timezoneName =
      (await (await createProfileRepository()).getCurrentProfile())
        ?.timezoneName ?? null;
    attention = await readRoadmapAttention(
      timezoneName === null
        ? new Date().toISOString().slice(0, 10)
        : isoDateInTimezone(new Date(), timezoneName),
    );
  } catch (error) {
    redirectOnAuthError(error);
    throw error;
  }

  return (
    <main className={`${homeStyles.shell} ${styles.page}`} id="main-content">
      <header className={w.header}>
        <PageTitle>Plan</PageTitle>
        <nav className={w.chips} aria-label="Plan surfaces">
          <Link
            aria-describedby={
              attention === null ? undefined : "roadmap-attention-note"
            }
            href="/home/plan/roadmap"
          >
            Roadmap
            {attention === null ? null : (
              <span
                aria-hidden="true"
                className={w.chipDot}
                data-roadmap-review-due={
                  attention === "review_due" ? "" : undefined
                }
                data-roadmap-missing={attention === "missing" ? "" : undefined}
                data-roadmap-ended={attention === "ended" ? "" : undefined}
              />
            )}
          </Link>
          <Link href="/home/plan/saved">Session Library</Link>
          <Link href="/home/plan/activities">Activity Library</Link>
        </nav>
        {/* Planning with the coach is an action, not a place, so it stands
            apart from the chips and says what it does (owner, 1 Oct 2026),
            full width under them and out of the heading row (owner, 15 Nov
            2026). */}
        <Link className={w.coach} href="/home/plan/proposal">
          <CoachSpark />
          Plan with Coach
        </Link>
        {/* Said as well as shown, as a description: the link is still named
            "Roadmap", which is what it is looked for by. */}
        {attention === null ? null : (
          <span className={w.srOnly} id="roadmap-attention-note">
            {ROADMAP_ATTENTION_NOTES[attention]}
          </span>
        )}
      </header>
      {timezoneName === null ? (
        <TimezoneConfirmation />
      ) : (
        <PlanWindow timezoneName={timezoneName} initialDate={initialDate} />
      )}
    </main>
  );
}

async function PlanWindow({
  timezoneName,
  initialDate,
}: {
  timezoneName: string;
  initialDate: string | null;
}) {
  const { library, modes, ...plan } = await readPlanWeeks(timezoneName);
  return (
    <ActivityLibraryProvider
      activities={library}
      modes={modes}
      saveToLibrary={saveActivityToLibraryAction}
      updateInLibrary={updateActivityInLibraryAction}
    >
      <PlanManager {...plan} initialDate={initialDate} />
    </ActivityLibraryProvider>
  );
}
