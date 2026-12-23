import { readRoadmapState } from "@/app/home/plan/roadmap/read-roadmap-state";
import { lockedPhaseCount } from "@/lib/roadmap/roadmap-locked-phases";
import {
  inactiveGoalsNote,
  inactiveNamedGoals,
  isExampleAuthored,
  roadmapForEditor,
} from "@/server/roadmap/roadmap-records";
import { forAppUser } from "../respond";

/**
 * The roadmap in force and the proposal that waits, as the page shows them.
 * An owner's planning note and what an older row holds besides stay here.
 */
export async function GET(request: Request) {
  return await forAppUser(request, async () => {
    const state = await readRoadmapState();
    const { current, openProposal: proposal } = state;
    const titles = Object.fromEntries(
      state.goals.map((goal) => [goal.id, goal.title]),
    );
    const inactive =
      proposal === null
        ? null
        : inactiveNamedGoals(proposal.content, titles, state.otherGoalTitles);
    return Response.json({
      today: state.today,
      headRevision: state.head.revision,
      goals: state.goals.map(({ id, title }) => ({ id, title })),
      defaultEndDate: state.defaultEndDate,
      regenerationsRemaining: state.regenerationsRemaining,
      memory: state.memory,
      suggestedGoals: state.suggestedGoals,
      current:
        current === null
          ? null
          : {
              id: current.id,
              content: roadmapForEditor(current.content),
              isExample: isExampleAuthored(current.providerCode),
              lockedPhases: lockedPhaseCount(
                current.content.phases,
                state.today,
              ),
              reached: state.reached,
              reviewedThrough: state.reviewedThrough,
              reviewDue: state.reviewDue,
            },
      proposal:
        proposal === null
          ? null
          : {
              id: proposal.id,
              content: roadmapForEditor(proposal.content),
              // The days asked for, or the roadmap's own where they are gone.
              startDate: proposal.startDate || proposal.content.startDate,
              endDate: proposal.endDate || proposal.content.endDate,
              isExample: isExampleAuthored(proposal.providerCode),
              inactiveGoals:
                inactive === null || inactive.count === 0
                  ? null
                  : inactiveGoalsNote(inactive),
            },
    });
  });
}
