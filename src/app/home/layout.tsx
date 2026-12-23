import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { readCoachConsent, readShell } from "./read-shell";

import { CoachAgreedProvider } from "@/components/consent/coach-agreed";
import { CoachConsentDialog } from "@/components/consent/coach-consent-dialog";
import { ConnectionNotice } from "@/components/home/connection-notice";
import { LiveWorkoutPill } from "@/components/home/live-workout-clock";
import { MobileNavigation } from "@/components/home/mobile-navigation";
import { OwnedSportsProvider } from "@/components/sports/owned-sports";
import { COACH_CONSENT_LATER_COOKIE } from "@/lib/coach-consent-cookie";
import {
  ConsentAuthenticationError,
  createConsents,
} from "@/server/repositories/consent-repository";
import styles from "./home.module.css";

export const dynamic = "force-dynamic";

export default async function HomeLayout({
  children,
}: {
  children: ReactNode;
}) {
  // Read before anything is drawn, not streamed in behind a Suspense
  // boundary. That was tried on 6 Oct 2026 so the page would not wait for one
  // small read, and the first CI run with it lost a Server Action's answer
  // in the plan-proposal flow with "The destination stream closed early", an
  // error no earlier run had logged. One run proves nothing either way, so
  // the plainer form stays: every page under here already waits for the
  // same claims check and a read of its own.
  //
  // The Terms and the health consent come first (owner, 15 Nov 2026): until
  // both are given, nothing under /home opens.
  if ((await readTermsState()) === "undecided") redirect("/welcome");
  const {
    setupOpen,
    decisionsOpen,
    noGoal,
    roadmapAttention,
    unloggedOpen,
    sports,
    liveWorkout,
  } = await readShell();
  const coach = await readCoachConsent(async () =>
    (await cookies()).has(COACH_CONSENT_LATER_COOKIE),
  );
  return (
    <div className={styles.appShell}>
      <a className={styles.skipLink} href="#main-content">
        Skip to content
      </a>
      <ConnectionNotice />
      <CoachAgreedProvider agreed={coach.agreed}>
        <OwnedSportsProvider sports={sports}>{children}</OwnedSportsProvider>
      </CoachAgreedProvider>
      {/* After the page, so its room is below the content (owner, 21 Oct
          2026: the clock sits at the bottom, above the navigation). */}
      {liveWorkout === null ? null : <LiveWorkoutPill workout={liveWorkout} />}
      <MobileNavigation
        setupOpen={setupOpen}
        decisionsOpen={decisionsOpen}
        noGoal={noGoal}
        roadmapAttention={roadmapAttention}
        unloggedOpen={unloggedOpen}
      />
      {coach.ask ? <CoachConsentDialog /> : null}
    </div>
  );
}

/**
 * Whether the Terms and the health consent both stand. Signed out or not
 * admitted is "unknown": those are the page's to explain. A database that
 * does not answer counts as not given, so the app never opens without them;
 * /welcome then says it could not check and offers to try again.
 */
async function readTermsState(): Promise<"agreed" | "undecided" | "unknown"> {
  try {
    return (await (await createConsents()).termsAccepted())
      ? "agreed"
      : "undecided";
  } catch (error) {
    return error instanceof ConsentAuthenticationError
      ? "unknown"
      : "undecided";
  }
}
