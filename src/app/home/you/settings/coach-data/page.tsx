import { CoachConsentSettings } from "@/components/consent/coach-consent-settings";
import { CoachNotice } from "@/components/consent/coach-notice";
import { readOwnProfile, SettingPage } from "../settings-page";
import { readCoachDecision } from "./read-coach-decision";

export const dynamic = "force-dynamic";

/**
 * Coach and your data (ADR-043 decision 5): the notice, the decision in
 * force, and the way to change it. Asked first in the dialog after sign-in
 * (owner, 12 Nov 2026); decided or not, it is changed here.
 */
export default async function CoachDataPage() {
  const profile = await readOwnProfile((profiles) =>
    profiles.getCurrentProfile(),
  );
  const { status, statusText } = await readCoachDecision(profile.timezoneName);

  return (
    <SettingPage title="Coach and your data">
      <CoachNotice showTitle={false} />
      <CoachConsentSettings status={status} statusText={statusText} />
    </SettingPage>
  );
}

/** The day a decision was made, in the person's own zone where known. */
