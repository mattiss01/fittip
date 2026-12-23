import { readProposalState } from "@/app/home/plan/proposal/read-proposal-state";
import {
  isExampleProposal,
  stagedItemCount,
  unresolvedItemCount,
} from "@/lib/plan/plan-proposal-view";
import { forAppUser } from "../respond";

/**
 * Plan with Coach: what asking needs, or the proposal under review. The
 * proposal's own record stays here; the app is sent what the page shows.
 */
export async function GET(request: Request) {
  return await forAppUser(request, async () => {
    const { proposal, ...state } = await readProposalState();
    const open = proposal === null || proposal.decision !== null;
    return Response.json({
      timezoneName: state.timezoneName,
      today: state.today,
      hasGoals: state.hasGoals,
      composable: state.composable,
      memory: state.memory,
      suggestedGoals: state.suggestedGoals,
      review: open
        ? null
        : {
            proposalId: proposal.id,
            regenerationFeedback: proposal.regenerationFeedback,
            weekDescription: proposal.content.weekDescription,
            safetyConsiderations: proposal.content.safetyConsiderations ?? [],
            assumptions: proposal.content.assumptions ?? [],
            uncertainties: proposal.content.uncertainties ?? [],
            nothingAdded: proposal.items.every(
              (item) => item.kind !== "session",
            ),
            planRevision: state.planRevision,
            finishKey: state.finishKey,
            days: state.days,
            planChanged: state.planChangedSinceComposed,
            unresolved: unresolvedItemCount(proposal.items),
            staged: stagedItemCount(proposal.items),
            isExample: isExampleProposal(proposal.providerCode),
          },
    });
  });
}
