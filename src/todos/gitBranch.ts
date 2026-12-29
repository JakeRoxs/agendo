/**
 * Read-only detection of the workspace's current Git branch for the headless
 * MCP scanner-import path. Returns `undefined` when the branch cannot be
 * determined (detached HEAD, not a Git repository, git missing, or timeout);
 * the caller then falls back to the root's saved import configuration.
 */

import { execFile } from "node:child_process";
import { promisify } from "node:util";

const exec = promisify(execFile);

/** Fixed arguments; the branch name is never interpolated into the command. */
const SYMBOLIC_REF_ARGS = ["symbolic-ref", "--short", "HEAD"] as const;

const DETECTION_TIMEOUT_MS = 10_000;

/**
 * Resolves the short name of the current branch (e.g. `dev`, `main`). Returns
 * `undefined` for detached HEAD, non-repository directories, a missing `git`
 * binary, or any timeout/failure.
 */
export async function detectCurrentGitBranch(cwd: string): Promise<string | undefined> {
  try {
    const { stdout } = await exec("git", [...SYMBOLIC_REF_ARGS], {
      cwd,
      timeout: DETECTION_TIMEOUT_MS,
    });
    const branch = stdout.trim();
    return branch || undefined;
  } catch {
    return undefined;
  }
}