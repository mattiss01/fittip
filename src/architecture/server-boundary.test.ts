import { readFileSync, readdirSync } from "node:fs";
import { extname, join } from "node:path";

import { describe, expect, it } from "vitest";

const CLIENT_DIRECTIVE = /^\s*["']use client["'];/m;
const SERVER_IMPORT =
  /from\s+["']@\/server\/|from\s+["'][^"']*profile-repository["']/;

describe("server repository import boundary", () => {
  it("keeps client components from importing server repositories", () => {
    const clientComponents = sourceFiles(join(process.cwd(), "src")).filter(
      (path) => CLIENT_DIRECTIVE.test(readFileSync(path, "utf8")),
    );

    for (const component of clientComponents) {
      expect(readFileSync(component, "utf8")).not.toMatch(SERVER_IMPORT);
    }
  });

  // M3-11 removes the two legacy training call sites. Each remaining RPC is an
  // atomic owner-scoped mutation whose conflict must reach the caller
  // unchanged, so an automatic retry could re-run a change the user was told
  // to review.
  // M3-13 adds the fifth: a library create is not idempotent, so an automatic
  // retry of a dropped response would save the same session twice.
  // M3-15A adds the sixth for both reasons at once: a completion create is not
  // idempotent, and a completion edit answers to a revision the owner read.
  it("disables retries only for the six approved atomic RPCs", () => {
    const sources = sourceFiles(join(process.cwd(), "src")).filter(
      (path) => !path.endsWith(".test.ts") && !path.endsWith(".test.tsx"),
    );
    const retryFiles = sources.filter((path) =>
      readFileSync(path, "utf8").includes(".retry(false)"),
    );
    const goalRepositoryPath = join(
      process.cwd(),
      "src",
      "server",
      "repositories",
      "goal-repository.ts",
    );
    const memoryRepositoryPath = join(
      process.cwd(),
      "src",
      "server",
      "repositories",
      "memory-repository.ts",
    );
    const rollingPlanRepositoryPath = join(
      process.cwd(),
      "src",
      "server",
      "repositories",
      "rolling-plan-repository.ts",
    );
    const savedSessionRepositoryPath = join(
      process.cwd(),
      "src",
      "server",
      "repositories",
      "saved-session-repository.ts",
    );
    const completionLogRepositoryPath = join(
      process.cwd(),
      "src",
      "server",
      "repositories",
      "completion-log-repository.ts",
    );
    const goalRepository = readFileSync(goalRepositoryPath, "utf8");
    const memoryRepository = readFileSync(memoryRepositoryPath, "utf8");
    const rollingPlanRepository = readFileSync(
      rollingPlanRepositoryPath,
      "utf8",
    );
    const savedSessionRepository = readFileSync(
      savedSessionRepositoryPath,
      "utf8",
    );
    const completionLogRepository = readFileSync(
      completionLogRepositoryPath,
      "utf8",
    );

    expect(retryFiles.sort()).toEqual(
      [
        goalRepositoryPath,
        memoryRepositoryPath,
        rollingPlanRepositoryPath,
        savedSessionRepositoryPath,
        completionLogRepositoryPath,
      ].sort(),
    );
    expect(goalRepository.match(/\.retry\(false\)/g)).toHaveLength(1);
    expect(goalRepository).toMatch(
      /\.rpc\(\s*"apply_goal_change",[\s\S]*?\)\s*\.retry\(false\)/,
    );
    expect(memoryRepository.match(/\.retry\(false\)/g)).toHaveLength(1);
    expect(memoryRepository).toMatch(
      /\.rpc\(\s*"apply_memory_change",[\s\S]*?\)\s*\.retry\(false\)/,
    );
    expect(rollingPlanRepository.match(/\.retry\(false\)/g)).toHaveLength(1);
    expect(rollingPlanRepository).toMatch(
      /\.rpc\(\s*"apply_rolling_plan_change_set",[\s\S]*?\)\s*\.retry\(false\)/,
    );
    expect(savedSessionRepository.match(/\.retry\(false\)/g)).toHaveLength(1);
    expect(savedSessionRepository).toMatch(
      /\.rpc\(\s*"apply_saved_session_change",[\s\S]*?\)\s*\.retry\(false\)/,
    );
    expect(completionLogRepository.match(/\.retry\(false\)/g)).toHaveLength(1);
    expect(completionLogRepository).toMatch(
      /\.rpc\(\s*"apply_completion_change",[\s\S]*?\)\s*\.retry\(false\)/,
    );
  });
});

/**
 * A client made with a pending response skips the check for the Terms and the
 * health consent before a write (`terms-write-gate.ts`), which only the auth
 * routes may do, and nothing else may build a client of its own.
 */
describe("consent before every write", () => {
  const src = join(process.cwd(), "src");
  const sources = sourceFiles(src).filter(
    (path) => !/\.test\.tsx?$/.test(path),
  );

  it("lets only the auth routes make an unchecked client", () => {
    const authRoutes = join(src, "app", "auth");
    const factory = join(src, "lib", "supabase", "server-user-client.ts");
    const unchecked = sources.filter(
      (path) =>
        path !== factory &&
        /createServerUserClient\(\s*[^)\s]/.test(readFileSync(path, "utf8")),
    );
    expect(unchecked.length).toBeGreaterThan(0);
    for (const path of unchecked) {
      expect(path.startsWith(authRoutes)).toBe(true);
    }
  });

  // The iPhone app signs in over its own addresses (ADR-044). Everything else
  // there goes through `forAppUser`, whose client is checked.
  it("lets only the app's session and account routes make its unchecked client", () => {
    const routes = join(src, "app", "api", "v1");
    const allowed = [join(routes, "session"), join(routes, "account")];
    const unchecked = sources.filter((path) =>
      /\bcreateAppAuthClient\(\)(?! \{)/.test(readFileSync(path, "utf8")),
    );
    expect(unchecked.length).toBeGreaterThan(0);
    for (const path of unchecked) {
      expect(allowed.some((route) => path.startsWith(route))).toBe(true);
    }
  });

  // While it runs, every read and action acts as the client it was given.
  it("answers as an app's person only once the token is checked", () => {
    expect(
      sources.filter((path) =>
        /\bwithAppClient\(/.test(readFileSync(path, "utf8")),
      ),
    ).toEqual([join(src, "app", "api", "v1", "respond.ts")]);
  });

  it("answers the app only for a person it has checked", () => {
    const routes = sourceFiles(join(src, "app", "api")).filter((path) =>
      path.endsWith("route.ts"),
    );
    expect(routes.length).toBeGreaterThan(0);
    for (const path of routes) {
      const source = readFileSync(path, "utf8");
      expect(source).toMatch(/forAppUser\(|createAppAuthClient\(/);
      // A cookie must never sign anyone in to these addresses. A repository
      // asked for before `forAppUser` runs would read one.
      expect(source).not.toMatch(/createServerUserClient|next\/headers/);
      expect(source.split("forAppUser(")[0]).not.toMatch(
        /await create(?!AppAuthClient)[A-Z]\w*\(/,
      );
    }
  });

  // `change-password.ts` checks the current password on a client of its own
  // and writes nothing to the database with it.
  it("builds clients only where they are known to be safe", () => {
    expect(
      sources
        .filter((path) =>
          /\bcreate(Server|Browser)?Client[<(]/.test(
            readFileSync(path, "utf8"),
          ),
        )
        .sort(),
    ).toEqual(
      [
        join(src, "lib", "supabase", "server-user-client.ts"),
        join(src, "lib", "supabase", "app-user-client.ts"),
        join(src, "lib", "supabase", "browser-client.ts"),
        join(src, "proxy.ts"),
        join(src, "server", "account", "change-password.ts"),
      ].sort(),
    );
  });
});

/**
 * M3-01 adds `src/server/ai`, the module that decides what user data may ever
 * leave this system. Two invariants protect it: the browser cannot import it,
 * and inside it only the owner seam may reach the database.
 */
describe("server-only AI boundary", () => {
  const aiRoot = join(process.cwd(), "src", "server", "ai");
  /** The only module permitted to touch Auth claims or a repository. */
  const databaseSeams = [join(aiRoot, "owner.ts")];

  it("keeps client components from importing the AI module", () => {
    const aiImport =
      /from\s+["'](?:@\/server\/ai\/|[^"']*\.{1,2}\/server\/ai\/)/;
    const clientComponents = sourceFiles(join(process.cwd(), "src")).filter(
      (path) => CLIENT_DIRECTIVE.test(readFileSync(path, "utf8")),
    );

    // The general rule already covers `@/server/**`; this asserts the AI case
    // explicitly so narrowing that rule later cannot quietly uncover it.
    expect(SERVER_IMPORT.test('from "@/server/ai/coach-ai-service"')).toBe(
      true,
    );
    expect(aiImport.test('from "@/server/ai/coach-ai-service"')).toBe(true);
    expect(clientComponents.length).toBeGreaterThan(0);

    for (const component of clientComponents) {
      expect(readFileSync(component, "utf8")).not.toMatch(aiImport);
    }
  });

  it("lets only the owner seam reach the database", () => {
    const databaseImport =
      /from\s+["'](?:@\/server\/repositories\/|@\/lib\/supabase\/|@\/lib\/auth\/verified-user)/;
    const aiFiles = sourceFiles(aiRoot).filter(
      (path) => !path.endsWith(".test.ts"),
    );

    expect(aiFiles.length).toBeGreaterThan(8);

    for (const path of aiFiles) {
      if (databaseSeams.includes(path)) continue;
      expect(readFileSync(path, "utf8")).not.toMatch(databaseImport);
    }
  });

  it("keeps every adapter out of the database entirely", () => {
    // An adapter receives an already-authorized payload. If it could query, it
    // could widen the context past what the domain service authorized.
    for (const path of sourceFiles(join(aiRoot, "fixtures"))) {
      expect(readFileSync(path, "utf8")).not.toMatch(
        /from\s+["'](?:@\/server\/repositories\/|@\/lib\/)/,
      );
    }
  });
});

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);

    if (entry.isDirectory()) {
      return sourceFiles(path);
    }

    return [".ts", ".tsx"].includes(extname(entry.name)) ? [path] : [];
  });
}
