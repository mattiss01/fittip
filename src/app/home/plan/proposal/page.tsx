import Link from "next/link";
import { redirect } from "next/navigation";

import { ComposeProposal } from "./compose-proposal";
import styles from "./proposal.module.css";
import { ProposalReview } from "./proposal-review";
import { readProposalState } from "./read-proposal-state";

import homeStyles from "../../home.module.css";
import { readMeasurementHistory } from "../activities/measurement-history";
import { SubPageHeader } from "../sub-page-header";
import { GoalSuggestions } from "@/components/goals/goal-suggestions";
import { MemorySuggestions } from "@/components/memory/memory-suggestions";
import { ActivityLibraryProvider } from "@/components/training/activity-editor";
import { PLAN_PROPOSAL_COPY } from "@/lib/plan/plan-proposal-copy";
import {
  isExampleProposal,
  stagedItemCount,
  unresolvedItemCount,
} from "@/lib/plan/plan-proposal-view";
import { GoalAuthenticationError } from "@/server/repositories/goal-repository";
import { PlanProposalAuthenticationError } from "@/server/repositories/plan-proposal-repository";
import { ProfileAuthenticationError } from "@/server/repositories/profile-repository";
import { RollingPlanAuthenticationError } from "@/server/repositories/rolling-plan-repository";

export const dynamic = "force-dynamic";

const COPY = PLAN_PROPOSAL_COPY;

/**
 * The coach proposal review.
 *
 * M3-11 left this route on the maintenance stub because there was nothing
 * behind it: the plan-proposal tables and every function that wrote them were
 * dropped. M3-16A puts the whole loop back — ask, review against what is
 * already planned, decide each day, apply in one atomic change — and this
 * module only reads. The writes live in `actions.ts` beside it, where each one
 * re-derives the owner from verified claims and revalidates this path.
 *
 * The timeline it renders is merged on purpose. A proposal read on its own
 * cannot show a clash, and a clash is the thing the owner most needs to see
 * before deciding: the coach was given the planned sessions as context, but
 * being told what it knew is not the same as seeing it beside what it said.
 */
export default async function PlanProposalPage() {
  let state: Awaited<ReturnType<typeof readProposalState>>;
  try {
    state = await readProposalState();
  } catch (error) {
    redirectOnAuthError(error);
    throw error;
  }

  return (
    <main className={`${homeStyles.shell} ${styles.page}`} id="main-content">
      {/* No intro (owner, 2 Oct 2026). That nothing reaches the plan before
          the review is finished is said beside the button that asks. */}
      <SubPageHeader title={COPY.routeTitle} />

      {state.timezoneName === null ? (
        <p className={styles.notice} data-state="rule">
          {COPY.outcomes.timezoneRequired}
        </p>
      ) : (
        <>
          {state.memory.suggestions.length > 0 ? (
            <p className={styles.memoryJump}>
              {COPY.memoryCandidatesJump(state.memory.suggestions.length)}{" "}
              <a href="#memory-candidates">{COPY.memoryJumpLink}</a>
            </p>
          ) : null}
          {/*
            Asking is hidden while a proposal is open. The two are not things to
            do at once: everything below is a decision about the proposal that
            already exists, and a compose form above it invites starting over
            rather than finishing. It returns once the proposal is decided or
            discarded, which are the two ways an open one ends.
          */}
          {state.proposal === null || state.proposal.decision !== null ? (
            <ComposeProposal
              hasGoals={state.hasGoals}
              today={state.today}
              planned={state.composable}
            />
          ) : null}
          {/* With no proposal the form above is the whole page: a "No
              proposal open" card under it only pointed back up at it. */}
          {/* A decided proposal leaves nothing here: a discarded one since
              9 Oct 2026, a finished one since 17 Oct 2026 (owner). What it
              added is on the Plan, which is where to look. */}
          {state.proposal === null ||
          state.proposal.decision !== null ? null : (
            // No library here, as before; only how each sport was last
            // measured, for a row added while reviewing.
            <ActivityLibraryProvider
              activities={[]}
              modes={await readMeasurementHistory()}
            >
              <ProposalReview
                // Keyed on the proposal: a new one after "ask for a different
                // plan" starts with that box closed (17 Oct 2026).
                key={state.proposal.id}
                proposalId={state.proposal.id}
                regenerationFeedback={state.proposal.regenerationFeedback}
                weekDescription={state.proposal.content.weekDescription}
                safetyConsiderations={
                  state.proposal.content.safetyConsiderations ?? []
                }
                assumptions={state.proposal.content.assumptions ?? []}
                uncertainties={state.proposal.content.uncertainties ?? []}
                // No proposed session (17 Oct 2026). It may still suggest
                // cancelling one (ADR-033), and the line stays true then.
                nothingAdded={state.proposal.items.every(
                  (item) => item.kind !== "session",
                )}
                expectedPlanRevision={state.planRevision}
                finishKey={state.finishKey}
                days={state.days}
                planChangedSinceComposed={state.planChangedSinceComposed}
                unresolved={unresolvedItemCount(state.proposal.items)}
                staged={stagedItemCount(state.proposal.items)}
                isExample={isExampleProposal(state.proposal.providerCode)}
                memory={state.memory}
                suggestedGoals={state.suggestedGoals}
              />
            </ActivityLibraryProvider>
          )}
          {state.memory.suggestions.length > 0 ? (
            <section className={styles.memoryPanel} id="memory-candidates">
              <h2>{COPY.memoryPanelTitle}</h2>
              <MemorySuggestions
                suggestions={state.memory.suggestions}
                expectedRevision={state.memory.revision}
              />
              <Link
                className={homeStyles.secondaryAction}
                href="/home/you/memory?from=plan-proposal"
              >
                {COPY.memoryReviewLink}
              </Link>
            </section>
          ) : null}
          {state.suggestedGoals.suggestions.length > 0 ? (
            <section className={styles.memoryPanel} data-plan-goal-suggestions>
              <h2>{COPY.goalPanelTitle}</h2>
              <GoalSuggestions
                suggestions={state.suggestedGoals.suggestions}
                expectedGoalRevision={state.suggestedGoals.goalRevision}
              />
            </section>
          ) : null}
        </>
      )}
    </main>
  );
}

/**
 * The same two exits every other plan route uses: the denied page for a signed-
 * in account that is not the allowed owner, and the sign-in form at `/` for
 * everyone else. There is no `/sign-in` route.
 */
function redirectOnAuthError(error: unknown): void {
  const authError =
    error instanceof ProfileAuthenticationError ||
    error instanceof PlanProposalAuthenticationError ||
    error instanceof RollingPlanAuthenticationError ||
    error instanceof GoalAuthenticationError
      ? error
      : null;
  if (authError === null) return;
  if (authError.accessError?.reason === "not-owner") redirect("/auth/denied");
  redirect("/");
}
