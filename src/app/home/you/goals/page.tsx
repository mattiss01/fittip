import { redirect } from "next/navigation";

import { GoalManager } from "@/components/goals/goal-manager";
import { GoalSuggestions } from "@/components/goals/goal-suggestions";
import { GoalSuggestionAuthenticationError } from "@/server/repositories/goal-suggestion-repository";
import { GoalAuthenticationError } from "@/server/repositories/goal-repository";
import { ProfileAuthenticationError } from "@/server/repositories/profile-repository";
import homeStyles from "../../home.module.css";
import { BackLink } from "../back-link";
import youStyles from "../you.module.css";
import styles from "./goals.module.css";
import { readGoals } from "./read-goals";

export const dynamic = "force-dynamic";

export default async function GoalsPage() {
  let read: Awaited<ReturnType<typeof readGoals>>;
  try {
    read = await readGoals();
  } catch (error) {
    if (
      (error instanceof GoalAuthenticationError ||
        error instanceof ProfileAuthenticationError ||
        error instanceof GoalSuggestionAuthenticationError) &&
      error.accessError?.reason === "not-owner"
    ) {
      redirect("/auth/denied");
    }
    if (
      error instanceof GoalAuthenticationError ||
      error instanceof ProfileAuthenticationError ||
      error instanceof GoalSuggestionAuthenticationError
    ) {
      redirect("/");
    }
    throw error;
  }

  return (
    <main className={`${homeStyles.shell} ${styles.page}`} id="main-content">
      <BackLink href="/home/you" label="You" />
      {/* No intro: the two lists below are headed Core goals and
          Supporting goals, which is all the old one said. */}
      <header className={youStyles.header}>
        <h1>Goals</h1>
      </header>
      {/* The coach's suggestions waiting on the owner (ADR-034), above the
          goals they would join. Gone once each is decided. */}
      {read.suggested.suggestions.length === 0 ? null : (
        <section className={styles.suggestions} data-goal-suggestions>
          <h2>Suggested by the coach</h2>
          <GoalSuggestions
            suggestions={read.suggested.suggestions}
            expectedGoalRevision={read.suggested.goalRevision}
          />
        </section>
      )}
      <GoalManager
        expectedRevision={read.revision}
        today={read.today}
        initialGoals={read.goals}
      />
    </main>
  );
}

/**
 * The day a goal entered the status it has now, in the owner's zone: the
 * moment it was achieved, or for a paused or abandoned goal its last change.
 * Read with the status it had then, and used only while the goal still has it.
 */
