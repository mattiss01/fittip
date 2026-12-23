import "server-only";

import {
  INITIAL_COACH_CONSENT_STATE,
  type CoachConsentActionState,
} from "@/app/home/coach-consent-state";
import { decideCoachConsentAction } from "@/app/home/coach-consent-actions";
import { deleteLogAction } from "@/app/home/log/actions";
import { INITIAL_DELETE_LOG_STATE } from "@/app/home/log/log-action-state";
import {
  INITIAL_PLAN_ACTION_STATE,
  INITIAL_TIMEZONE_ACTION_STATE,
} from "@/app/home/plan/action-state";
import {
  changePlanAction,
  confirmPlanTimezoneAction,
} from "@/app/home/plan/actions";
import { INITIAL_ACTIVITY_LIBRARY_ACTION_STATE } from "@/app/home/plan/activities/action-state";
import {
  changeActivityLibraryAction,
  saveActivityToLibraryAction,
  updateActivityInLibraryAction,
} from "@/app/home/plan/activities/actions";
import { INITIAL_CANCELLATION_ACTION_STATE } from "@/app/home/plan/cancellation-action-state";
import { setCancellationReasonAction } from "@/app/home/plan/cancellation-actions";
import {
  dismissSessionActivitiesAction,
  fillSessionActivitiesAction,
} from "@/app/home/plan/fill/actions";
import { INITIAL_PLAN_PROPOSAL_ACTION_STATE } from "@/app/home/plan/proposal/action-state";
import {
  decidePlanProposalItemAction,
  discardPlanProposalAction,
  finishPlanReviewAction,
  generatePlanProposalAction,
  regeneratePlanProposalAction,
} from "@/app/home/plan/proposal/actions";
import { INITIAL_ROADMAP_ACTION_STATE } from "@/app/home/plan/roadmap/action-state";
import {
  acceptRoadmapAction,
  askAgainRoadmapAction,
  declineRoadmapAction,
  deleteRoadmapAction,
  editRoadmapAction,
  generateRoadmapAction,
  rewriteRoadmapAction,
  setMilestoneReachedAction,
  setRoadmapReviewedAction,
  writeRoadmapAction,
} from "@/app/home/plan/roadmap/actions";
import {
  INITIAL_LIBRARY_ACTION_STATE,
  INITIAL_LIBRARY_SAVE_ACTION_STATE,
} from "@/app/home/plan/saved/action-state";
import {
  changeLibraryAction,
  saveLogToLibraryAction,
  saveSessionToLibraryAction,
} from "@/app/home/plan/saved/actions";
import {
  INITIAL_MATERIALIZE_ACTION_STATE,
  INITIAL_SERIES_ACTION_STATE,
} from "@/app/home/plan/series-action-state";
import {
  changeSeriesAction,
  materializePlanSeriesAction,
} from "@/app/home/plan/series-actions";
import { INITIAL_GOAL_ACTION_STATE } from "@/app/home/you/goals/action-state";
import { changeGoalAction } from "@/app/home/you/goals/actions";
import { INITIAL_GOAL_SUGGESTION_ACTION_STATE } from "@/app/home/you/goals/suggestion-action-state";
import { decideGoalSuggestionAction } from "@/app/home/you/goals/suggestion-actions";
import { INITIAL_MEMORY_ACTION_STATE } from "@/app/home/you/memory/action-state";
import { changeMemoryAction } from "@/app/home/you/memory/actions";
import { INITIAL_SETUP_ACTION_STATE } from "@/app/home/you/onboarding/action-state";
import {
  finishSetupAction,
  leaveSetupAction,
  recordSetupStepAction,
  saveSetupGoalsAction,
  startSetupAction,
} from "@/app/home/you/onboarding/actions";
import { INITIAL_PROFILE_ACTION_STATE } from "@/app/home/you/profile-action-state";
import {
  addWeightEntryAction,
  adoptBrowserTimezoneAction,
  deleteWeightEntryAction,
  saveAppSettingsAction,
  saveProfileDetailsAction,
  saveProfileSportsAction,
  saveTrainingSetupAction,
} from "@/app/home/you/profile-actions";
import { COACH_NOTICE_VERSION } from "@/lib/coach-notice";
import {
  addSportAction,
  deleteSportAction,
  renameSportAction,
  setSportColourAction,
} from "@/app/home/you/sport-actions";

/** Those that ask the coach, which spends and may take minutes. */
export const COACH_ACTIONS: ReadonlySet<string> = new Set([
  "generatePlan",
  "regeneratePlan",
  "generateRoadmap",
  "askAgainRoadmap",
  "fillSession",
]);

/** What the app sends in place of a form: a repeated field is a list. */
export type Fields = Record<string, string | string[]>;

type FormRun = (fields: Fields) => Promise<unknown>;

const form =
  <State>(
    action: (previous: State, formData: FormData) => Promise<State>,
    initial: State,
  ): FormRun =>
  (fields) => {
    const formData = new FormData();
    for (const [name, value] of Object.entries(fields)) {
      for (const one of [value].flat()) formData.append(name, one);
    }
    return action(initial, formData);
  };

/**
 * The app carries the coach notice itself, so an older one may show a text
 * that has changed since. Agreeing counts only for the version it showed;
 * declining always counts.
 */
const decideCoachConsent: FormRun = async (fields) =>
  fields.decision === "agreed" && fields.version !== COACH_NOTICE_VERSION
    ? ({
        status: "error",
        message:
          "The text about your coach and your data has changed. Update FitTip to read it, then decide.",
      } satisfies CoachConsentActionState)
    : form<CoachConsentActionState>(
        decideCoachConsentAction,
        INITIAL_COACH_CONSENT_STATE,
      )(fields);

/**
 * The website's writes, as the app may ask for them: each is the action the
 * website's own form calls, so what may be changed, and what is said about
 * it, is decided in one place. Only what is named here can be reached.
 */
export const FORM_ACTIONS = {
  changePlan: form(changePlanAction, INITIAL_PLAN_ACTION_STATE),
  changeSeries: form(changeSeriesAction, INITIAL_SERIES_ACTION_STATE),
  extendSeries: form(
    materializePlanSeriesAction,
    INITIAL_MATERIALIZE_ACTION_STATE,
  ),
  setCancellationReason: form(
    setCancellationReasonAction,
    INITIAL_CANCELLATION_ACTION_STATE,
  ),
  confirmTimezone: form(
    confirmPlanTimezoneAction,
    INITIAL_TIMEZONE_ACTION_STATE,
  ),
  deleteLog: form(deleteLogAction, INITIAL_DELETE_LOG_STATE),
  saveSessionToLibrary: form(
    saveSessionToLibraryAction,
    INITIAL_LIBRARY_SAVE_ACTION_STATE,
  ),
  saveLogToLibrary: form(
    saveLogToLibraryAction,
    INITIAL_LIBRARY_SAVE_ACTION_STATE,
  ),
  changeLibrary: form(changeLibraryAction, INITIAL_LIBRARY_ACTION_STATE),
  changeActivity: form(
    changeActivityLibraryAction,
    INITIAL_ACTIVITY_LIBRARY_ACTION_STATE,
  ),
  changeGoal: form(changeGoalAction, INITIAL_GOAL_ACTION_STATE),
  decideGoalSuggestion: form(
    decideGoalSuggestionAction,
    INITIAL_GOAL_SUGGESTION_ACTION_STATE,
  ),
  changeMemory: form(changeMemoryAction, INITIAL_MEMORY_ACTION_STATE),
  saveProfile: form(saveProfileDetailsAction, INITIAL_PROFILE_ACTION_STATE),
  saveSettings: form(saveAppSettingsAction, INITIAL_PROFILE_ACTION_STATE),
  saveSports: form(saveProfileSportsAction, INITIAL_PROFILE_ACTION_STATE),
  saveTrainingSetup: form(
    saveTrainingSetupAction,
    INITIAL_PROFILE_ACTION_STATE,
  ),
  addWeight: form(addWeightEntryAction, INITIAL_PROFILE_ACTION_STATE),
  deleteWeight: form(deleteWeightEntryAction, INITIAL_PROFILE_ACTION_STATE),
  decideCoachConsent,
  saveSetupGoals: form(saveSetupGoalsAction, INITIAL_SETUP_ACTION_STATE),
  finishSetup: form(finishSetupAction, INITIAL_SETUP_ACTION_STATE),
  // The coach. Those in `COACH_ACTIONS` spend, within the website's limits.
  generatePlan: form(
    generatePlanProposalAction,
    INITIAL_PLAN_PROPOSAL_ACTION_STATE,
  ),
  regeneratePlan: form(
    regeneratePlanProposalAction,
    INITIAL_PLAN_PROPOSAL_ACTION_STATE,
  ),
  decidePlanItem: form(
    decidePlanProposalItemAction,
    INITIAL_PLAN_PROPOSAL_ACTION_STATE,
  ),
  finishPlanReview: form(
    finishPlanReviewAction,
    INITIAL_PLAN_PROPOSAL_ACTION_STATE,
  ),
  discardPlan: form(
    discardPlanProposalAction,
    INITIAL_PLAN_PROPOSAL_ACTION_STATE,
  ),
  generateRoadmap: form(generateRoadmapAction, INITIAL_ROADMAP_ACTION_STATE),
  askAgainRoadmap: form(askAgainRoadmapAction, INITIAL_ROADMAP_ACTION_STATE),
  acceptRoadmap: form(acceptRoadmapAction, INITIAL_ROADMAP_ACTION_STATE),
  declineRoadmap: form(declineRoadmapAction, INITIAL_ROADMAP_ACTION_STATE),
  editRoadmap: form(editRoadmapAction, INITIAL_ROADMAP_ACTION_STATE),
  writeRoadmap: form(writeRoadmapAction, INITIAL_ROADMAP_ACTION_STATE),
  rewriteRoadmap: form(rewriteRoadmapAction, INITIAL_ROADMAP_ACTION_STATE),
  deleteRoadmap: form(deleteRoadmapAction, INITIAL_ROADMAP_ACTION_STATE),
  setMilestoneReached: form(
    setMilestoneReachedAction,
    INITIAL_ROADMAP_ACTION_STATE,
  ),
  setRoadmapReviewed: form(
    setRoadmapReviewedAction,
    INITIAL_ROADMAP_ACTION_STATE,
  ),
} satisfies Record<string, FormRun>;

type Args = Record<string, unknown>;
const text = (value: unknown) => (typeof value === "string" ? value : "");
const optional = (value: unknown) =>
  typeof value === "string" ? value : undefined;

/** The website's actions that take values rather than a form. */
export const VALUE_ACTIONS = {
  saveActivity: ({ activity }) => saveActivityToLibraryAction(activity),
  updateActivity: ({ id, expectedUpdatedAt, activity }) =>
    updateActivityInLibraryAction(id, expectedUpdatedAt, activity),
  /** Spends, within the limits the website's own does. */
  fillSession: (args) =>
    fillSessionActivitiesAction({
      sessionId: text(args.sessionId),
      note: text(args.note),
      idempotencyKey: text(args.idempotencyKey),
      activities: optional(args.activities),
      coachNote: optional(args.coachNote),
    }),
  dismissFill: ({ proposalId }) =>
    dismissSessionActivitiesAction(text(proposalId)),
  addSport: ({ name }) => addSportAction(name),
  renameSport: ({ id, name, merge }) => renameSportAction(id, name, merge),
  setSportColour: ({ id, colour }) => setSportColourAction(id, colour),
  deleteSport: ({ id }) => deleteSportAction(id),
  adoptTimezone: ({ timezoneName }) =>
    adoptBrowserTimezoneAction(text(timezoneName)),
  startSetup: () => startSetupAction(),
  recordSetupStep: ({ step }) => recordSetupStepAction(Number(step)),
  leaveSetup: ({ step }) =>
    leaveSetupAction(step === undefined ? undefined : Number(step)),
} satisfies Record<string, (args: Args) => Promise<unknown>>;
