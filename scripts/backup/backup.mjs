/**
 * A backup of the founder project (B3, ADR-043 decision 7, owner 16 Nov
 * 2026): the data dumped, encrypted to the owner's backup key, written to
 * OneDrive, and anything older than four weeks deleted. Run weekly by a
 * Windows scheduled task, and before each hosted migration:
 *
 *   npm.cmd run backup
 *   npm.cmd run backup -- --reason pre-migration
 *
 * The readable dump exists only in a working folder outside OneDrive. It is
 * deleted on every way out, and one left by an interrupted run (sleep,
 * shutdown) is deleted when the next run starts. Encrypting reads the public
 * key from a file, `%USERPROFILE%\.fittip-backup-key.asc`, and not from the
 * keyring: Git's gpg reads that through a helper process that did not always
 * answer in the scheduled task (22 Dec 2026); restoring (`restore.mjs`) needs the private key and its
 * passphrase, which the owner keeps. Only data is dumped: the schema is the
 * migrations applied to the hosted project then. The commit in the name is
 * the checkout's, for orientation; a restore fits the data to the local
 * schema and lists anything it could not place.
 */

import { spawnSync } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

import {
  BackupError,
  backupFileName,
  expiredBackups,
  isBackupKey,
  isLeftoverDump,
  isPartialBackup,
  msysPath,
  readBackupConfig,
  readReason,
  redact,
  RETENTION_DAYS,
} from "./backup-core.mjs";

export function loadConfig() {
  const file = path.join(os.homedir(), ".fittip-backup.json");
  if (!existsSync(file)) {
    throw new BackupError(`No backup configuration at ${file}.`);
  }
  return readBackupConfig(JSON.parse(readFileSync(file, "utf8")), {
    oneDrive: process.env.OneDrive,
    localAppData: process.env.LOCALAPPDATA,
  });
}

const KEY_FILE = path.join(os.homedir(), ".fittip-backup-key.asc");

/** For restoring only, which needs the private key from the keyring. */
export function gpgEnv(config) {
  return { ...process.env, GNUPGHOME: msysPath(config.gnupgHome) };
}

/** The working folder, emptied of any readable dump an earlier run left. */
export function prepareWorkDir(config) {
  mkdirSync(config.workDir, { recursive: true });
  for (const name of readdirSync(config.workDir).filter(isLeftoverDump)) {
    rmSync(path.win32.join(config.workDir, name), { force: true });
  }
}

function run(command, args, options = {}) {
  return spawnSync(command, args, {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    ...options,
  });
}

function backup(config, reason) {
  if (run("docker", ["info"]).status !== 0) {
    throw new BackupError(
      "Docker is not running. Start Docker Desktop; the Supabase CLI dumps through it.",
    );
  }
  if (!existsSync(KEY_FILE)) {
    throw new BackupError(`The backup's public key is not at ${KEY_FILE}.`);
  }
  // A home of its own, holding no key, so nothing depends on the keyring.
  const gnupgHome = path.win32.join(path.dirname(config.workDir), "gnupg");
  mkdirSync(gnupgHome, { recursive: true });
  const env = { ...process.env, GNUPGHOME: msysPath(gnupgHome) };
  const key = run(
    config.gpg,
    ["--batch", "--with-colons", "--show-keys", KEY_FILE],
    { env },
  );
  if (key.status !== 0 || !isBackupKey(key.stdout, config.fingerprint)) {
    throw new BackupError(
      "The public key file is not the configured backup key.",
    );
  }
  const commit = run("git", ["rev-parse", "--short", "HEAD"]).stdout?.trim();
  const name = backupFileName(new Date(), reason, commit ?? "");

  prepareWorkDir(config);
  mkdirSync(config.folder, { recursive: true });
  for (const old of readdirSync(config.folder).filter(isPartialBackup)) {
    rmSync(path.win32.join(config.folder, old), { force: true });
  }
  const plain = path.win32.join(config.workDir, name.replace(/\.gpg$/, ""));
  const target = path.win32.join(config.folder, name);
  const partial = `${target}.partial`;
  try {
    const dumped = run(
      `node_modules\\.bin\\supabase.cmd db dump --linked --data-only --use-copy --file ${plain}`,
      [],
      { shell: true },
    );
    if (dumped.status !== 0 || !existsSync(plain)) {
      throw new BackupError(
        `The dump failed: ${redact(dumped.stderr || dumped.stdout || dumped.status)}`,
      );
    }
    if (!/^COPY /m.test(readFileSync(plain, "utf8"))) {
      throw new BackupError("The dump holds no data.");
    }
    const encrypted = run(
      config.gpg,
      [
        "--batch",
        "--yes",
        "--trust-model",
        "always",
        "--recipient-file",
        KEY_FILE,
        "--output",
        partial,
        "--encrypt",
        plain,
      ],
      { env },
    );
    if (encrypted.status !== 0 || !existsSync(partial)) {
      rmSync(partial, { force: true });
      throw new BackupError(`Encrypting failed: ${redact(encrypted.stderr)}`);
    }
    renameSync(partial, target);
  } finally {
    rmSync(plain, { force: true });
  }

  const pruned = expiredBackups(readdirSync(config.folder), new Date());
  for (const old of pruned) {
    rmSync(path.win32.join(config.folder, old), { force: true });
  }
  return { name, bytes: statSync(target).size, pruned: pruned.length };
}

function log(config, line) {
  try {
    mkdirSync(path.dirname(config.log), { recursive: true });
    appendFileSync(config.log, `${new Date().toISOString()} ${line}\n`);
  } catch (error) {
    // The console still has the line; say why the log does not.
    console.error(`The log could not be written: ${redact(error?.message)}`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  let config;
  try {
    config = loadConfig();
    const reason = readReason(process.argv.slice(2));
    const result = backup(config, reason);
    const line = `OK ${result.name} (${result.bytes} bytes), ${result.pruned} older than ${RETENTION_DAYS} days deleted`;
    log(config, line);
    console.log(line);
  } catch (error) {
    const line = `FAILED ${redact(error instanceof Error ? error.message : error)}`;
    if (config) log(config, line);
    console.error(line);
    process.exitCode = 1;
  }
}
