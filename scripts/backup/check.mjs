/**
 * Says so when the newest backup is more than eight days old. It runs before
 * `npm.cmd run dev`, because the weekly task has nobody to tell when it
 * fails: from 23 November to 21 December 2026 none of its copies was made,
 * unnoticed. It only ever warns, and is silent on a machine that has no
 * backup configuration, such as a CI runner.
 */

import { existsSync, readdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { overdueMessage, redact } from "./backup-core.mjs";
import { loadConfig } from "./backup.mjs";

if (existsSync(path.join(os.homedir(), ".fittip-backup.json"))) {
  let message;
  try {
    const { folder } = loadConfig();
    message = overdueMessage(
      existsSync(folder) ? readdirSync(folder) : [],
      new Date(),
    );
  } catch (error) {
    message = `The backups could not be checked: ${redact(error?.message)}`;
  }
  if (message !== null) {
    console.warn(
      `\nWARNING: ${message} Start Docker Desktop and run: npm.cmd run backup\n`,
    );
  }
}
