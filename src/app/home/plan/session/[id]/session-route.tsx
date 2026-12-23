import Link from "next/link";
import { redirect } from "next/navigation";

import {
  saveActivityToLibraryAction,
  updateActivityInLibraryAction,
} from "../../activities/actions";
import styles from "../../plan.module.css";
import { redirectOnAuthError } from "../../plan-read";
import { readSessionPage } from "./read-session-page";
import { SessionPage, type SessionPageOrigin } from "./session-page";
import sessionStyles from "./session-page.module.css";

import homeStyles from "../../../home.module.css";
import { ActivityLibraryProvider } from "@/components/training/activity-editor";
import { LogDeletedNote } from "@/components/home/log-deleted-note";
import { createProfileRepository } from "@/server/repositories/profile-repository";
import { SessionCancellationAuthenticationError } from "@/server/repositories/session-cancellation-repository";

export type SessionRouteProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    /** Where the page was opened from, from a fixed list: never a URL. */
    from?: string | string[];
    /** The day Today was showing, which finds a session before the window. */
    date?: string | string[];
    /** "deleted" after this session's log was deleted here (ADR-031). */
    log?: string | string[];
  }>;
};

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * One planned session on its own page (owner, 29 Sep 2026). The Plan and
 * Today list sessions; this is where one is read in full and changed.
 *
 * A session that does not exist and one that belongs to somebody else are the
 * same answer: every read here is owner-scoped, so both come back empty and
 * render the same state. The client decides what an empty answer means right
 * after its own delete, because only it knows that it just deleted something.
 */
export async function SessionRoute({
  params,
  searchParams,
  editing = false,
}: SessionRouteProps & {
  /** The session's edit page rather than the session (owner, 19 Oct 2026). */
  editing?: boolean;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const origin: SessionPageOrigin = query.from === "today" ? "today" : "plan";

  let timezoneName: string | null;
  try {
    timezoneName =
      (await (await createProfileRepository()).getCurrentProfile())
        ?.timezoneName ?? null;
  } catch (error) {
    redirectOnAuthError(error);
    throw error;
  }

  return (
    <main className={`${homeStyles.shell} ${styles.page}`} id="main-content">
      {/* The global stylesheet centres a main's children and lets each
          shrink to its content; one full-width column keeps the sheet, its
          notice and its panels the same width, as the Plan's manager does. */}
      <div className={sessionStyles.page}>
        <LogDeletedNote flag={query.log} />
        {timezoneName === null ? (
          <section className={homeStyles.stateCard}>
            <p className={homeStyles.kicker}>Plan</p>
            <h1>Confirm your time zone first</h1>
            <p>Sessions are planned by your local date.</p>
            <Link className={homeStyles.primaryAction} href="/home/plan">
              Open Plan
            </Link>
          </section>
        ) : (
          <SessionRead
            id={UUID.test(id) ? id.toLowerCase() : null}
            origin={origin}
            requestedDate={readDate(query.date)}
            timezoneName={timezoneName}
            editing={editing}
          />
        )}
      </div>
    </main>
  );
}

async function SessionRead({
  id,
  origin,
  requestedDate,
  timezoneName,
  editing,
}: {
  editing: boolean;
  id: string | null;
  origin: SessionPageOrigin;
  requestedDate: string | null;
  timezoneName: string;
}) {
  let read: Awaited<ReturnType<typeof readSessionPage>>;
  try {
    read = await readSessionPage({ id, requestedDate, timezoneName });
  } catch (error) {
    redirectOnAuthError(error);
    if (error instanceof SessionCancellationAuthenticationError) {
      redirect(
        error.accessError?.reason === "not-owner" ? "/auth/denied" : "/",
      );
    }
    throw error;
  }

  const { library, modes, ...page } = read;
  return (
    <ActivityLibraryProvider
      activities={library}
      modes={modes}
      saveToLibrary={saveActivityToLibraryAction}
      updateInLibrary={updateActivityInLibraryAction}
    >
      <SessionPage
        {...page}
        origin={origin}
        originDate={requestedDate}
        editing={editing}
      />
    </ActivityLibraryProvider>
  );
}

function readDate(value: string | string[] | undefined): string | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.valueOf()) &&
    parsed.toISOString().slice(0, 10) === value
    ? value
    : null;
}
