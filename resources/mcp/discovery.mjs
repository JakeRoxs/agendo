import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { statSync } from 'node:fs';
import { createConnection } from 'node:net';
import { basename, dirname, isAbsolute, join, resolve } from 'node:path';
import { sendListWorkspaceFoldersRequest } from './ipc.mjs';

const uuid = '[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}';
const registrationName = new RegExp(String.raw`^${uuid}\.json$`);
const unixDirectory = new RegExp(`^agendo-ipc-${uuid}$`);
const pipePrefix = String.raw`\\.\pipe\agendo-`;
const pipeToken = new RegExp(`^${uuid}$`);

/** Canonicalize an absolute filesystem path for cross-platform identity comparison. */
function normalizePath(path) {
  const normalized = resolve(path).replaceAll('\\', '/');
  return process.platform === 'win32' ? normalized.toLowerCase() : normalized;
}

/**
 * Stable identity for a workspace root: SHA-256 of the normalized absolute
 * path. The extension and the bundled MCP server compute the same identity from
 * a path, so the server can match a client's CWD to a registration.
 */
export function workspaceIdentity(workspacePath) {
  return createHash('sha256').update(normalizePath(workspacePath)).digest('hex');
}

function validEndpoint(endpoint) {
  if (typeof endpoint !== 'string') return false;
  return process.platform === 'win32'
    ? endpoint.startsWith(pipePrefix) && pipeToken.test(endpoint.slice(pipePrefix.length))
    : isAbsolute(endpoint) && basename(endpoint) === 'socket' && unixDirectory.test(basename(dirname(endpoint)));
}

async function readEndpoint(fullPath, name) {
  if (!registrationName.test(name)) return undefined;
  try {
    const record = JSON.parse(await readFile(fullPath, 'utf8'));
    if (!validEndpoint(record?.endpoint)) return undefined;
    // rootMode is validated at consumption time; preserve the raw value so
    // buildCandidates can apply its safe default ('workspace').
    const rootMode = typeof record.rootMode === 'string' ? record.rootMode : undefined;
    const label = typeof record.label === 'string' ? record.label : undefined;
    // The registration filename (without extension) is a registration-scoped,
    // opaque bridge ID. It may change after restart because a new UUID is
    // generated for each registration.
    const id = name.replace(/\.json$/, '');
    return {
      id,
      endpoint: record.endpoint,
      hostPid: Number.isSafeInteger(record.hostPid) && record.hostPid > 1 ? record.hostPid : undefined,
      // Preserve the workspace path published by the bridge so consumers can
      // bind the endpoint to a specific workspace root. Old records without the
      // field yield undefined and are ignored by todo-root resolution.
      workspace: typeof record.workspace === 'string' ? record.workspace : undefined,
      rootMode,
      label,
    };
  } catch (error) {
    if (error.code === 'ENOENT' || error instanceof SyntaxError) return undefined;
    throw error;
  }
}

async function readDirectory(directory) {
  try {
    return await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
}

async function readRegistrations(directory, identity) {
  const entries = await readDirectory(directory);
  const files = entries.filter((entry) => entry.isFile() && registrationName.test(entry.name));
  const records = await Promise.all(files.map((entry) => readEndpoint(join(directory, entry.name), entry.name)));
  return records.filter(Boolean).map((record) => ({ ...record, identity }));
}

export async function collectRegistrations(directory) {
  const entries = await readDirectory(directory);
  const directIdentity = /^[a-f0-9]{64}$/.test(basename(directory)) ? basename(directory) : undefined;
  const directories = entries.filter((entry) => entry.isDirectory() && /^[a-f0-9]{64}$/.test(entry.name));
  const nested = await Promise.all(directories.map((entry) => readRegistrations(join(directory, entry.name), entry.name)));
  const direct = await readRegistrations(directory, directIdentity);
  return [...direct, ...nested.flat()];
}

function selectHostRecords(records, hostPid) {
  if (hostPid === undefined) return records;
  const matching = records.filter((record) => record.hostPid === hostPid);
  if (matching.length === 0) {
    throw new Error('editor_unavailable: The originating VS Code window has no listening Agendo diagnostics bridge.');
  }
  return matching;
}

/**
 * Match a registration record against a target workspace path.
 *
 * The published `workspace` field is authoritative: the extension keys each
 * discovery directory by the todo-root hash (e.g. `<folder>/docs/todos`) while
 * the record's `workspace` carries the workspace folder path the client routes
 * by. Comparing the directory-name hash to the caller's CWD identity would
 * never match, so the normalized workspace path is the binding identity.
 *
 * Legacy records written before the `workspace` field existed fall back to the
 * directory-name identity hash, preserving prior routing for old registries.
 */
function matchesWorkspace(record, targetPath) {
  if (record.workspace !== undefined) {
    return normalizePath(record.workspace) === normalizePath(targetPath);
  }
  return record.identity === workspaceIdentity(resolve(targetPath));
}

function scopeToWorkspace(records, cwd) {
  if (cwd === undefined) return records;
  const matching = records.filter((record) => matchesWorkspace(record, cwd));
  return matching.length ? matching : records;
}

async function liveEndpoints(records) {
  const endpoints = [...new Set(records.map((record) => record.endpoint))];
  const live = await Promise.all(endpoints.map(async (endpoint) => await isListening(endpoint) ? endpoint : undefined));
  return live.filter(Boolean);
}

function selectEndpoint(live, { hostPid, cwdIdentity }) {
  if (live.length === 1) return live[0];
  if (live.length > 1) {
    throw new Error('ambiguous_window: Multiple VS Code diagnostics bridges match and the originating window cannot be uniquely identified. Use an explicit --endpoint or leave only one matching window open.');
  }
  if (hostPid !== undefined) {
    throw new Error('editor_unavailable: The originating VS Code window has no listening Agendo diagnostics bridge.');
  }
  if (cwdIdentity !== undefined) {
    throw new Error('editor_unavailable: No VS Code diagnostics bridge is listening for this workspace. Open it in VS Code with Agendo enabled.');
  }
  throw new Error('editor_unavailable: No VS Code diagnostics bridge is listening for this workspace. Open it in VS Code with Agendo enabled.');
}

export function isListening(endpoint) {
  return new Promise((resolve, reject) => {
    const socket = createConnection(endpoint);
    const finish = () => {
      clearTimeout(timeout);
      socket.destroy();
    };
    const timeout = setTimeout(() => {
      finish();
      reject(new Error('editor_unavailable: timed out checking the workspace diagnostics bridge'));
    }, 1000);
    socket.once('connect', () => {
      finish();
      resolve(true);
    });
    socket.once('error', (error) => {
      finish();
      if (error.code === 'ENOENT' || error.code === 'ECONNREFUSED') resolve(false);
      else reject(new Error(`editor_unavailable: ${error.message}`));
    });
  });
}

/**
 * Registrations for an explicitly selected todo root, restricted to the
 * originating VS Code window when a host PID is known.
 *
 * `import_scanning` uses this to fail closed instead of falling back to the
 * caller's own bridge. A silent fallback would import into the wrong
 * workspace and surface a confusing `invalid_workspace` from the bridge rather
 * than an explainable error. With no host PID (generic client), any registration
 * for the root qualifies.
 */
export function registrationsForRoot(registrations, workspaceRoot, hostPid) {
  return registrations.filter(
    (record) => matchesWorkspace(record, workspaceRoot) && (hostPid === undefined || record.hostPid === hostPid),
  );
}

/**
 * Resolve the diagnostics endpoint for an MCP client.
 *
 * `directory` is the registration root: either the `--workspace-discovery`
 * override or the `workspaces/` sibling of the executing stable server bundle.
 *
 * Routing:
 * - When `hostPid` is supplied (Kilo via inherited `KILO_PARENT_PID`), filter
 *   registration records to that host PID only and never fall back to another
 *   PID. If none is live, report `editor_unavailable`.
 * - Otherwise (generic clients), prefer registrations whose workspace identity
 *   matches the client's CWD. If exactly one live endpoint matches, use it.
 *   If no CWD match but exactly one live endpoint exists overall, use it.
 *   Otherwise report `ambiguous_window` rather than guessing.
 */
export async function discoverEndpoint(directory, options = {}) {
  const { hostPid, cwd } = options;
  const cwdIdentity = cwd ? workspaceIdentity(resolve(cwd)) : undefined;
  const records = await collectRegistrations(directory);
  const candidates = selectHostRecords(records, hostPid);
  const scoped = scopeToWorkspace(candidates, cwd);
  return selectEndpoint(await liveEndpoints(scoped), { hostPid, cwdIdentity });
}

/**
 * List live diagnostics bridges selectable for `get_problems`.
 *
 * Returns registration-scoped IDs with workspace and label details. Raw
 * endpoint paths and PIDs are not exposed. IDs are registration-scoped and may
 * change after restart. When `hostPid` is supplied (Kilo via inherited
 * `KILO_PARENT_PID`), only registrations from that host are considered. Listing
 * includes only endpoints that are currently listening.
 */
export async function listLiveBridges(directory, { hostPid } = {}) {
  const records = await collectRegistrations(directory);
  const candidates = hostPid === undefined ? records : records.filter((record) => record.hostPid === hostPid);
  const live = await liveEndpoints(candidates);
  const liveSet = new Set(live);
  const byEndpoint = new Map();
  for (const record of candidates) {
    if (!liveSet.has(record.endpoint)) continue;
    let entry = byEndpoint.get(record.endpoint);
    if (!entry) {
      entry = { id: record.id, endpoint: record.endpoint, registrations: [] };
      byEndpoint.set(record.endpoint, entry);
    }
    entry.registrations.push(record);
  }

  return Promise.all([...byEndpoint.values()].map(async (entry) => {
    let workspaceInfo;
    try {
      const result = await sendListWorkspaceFoldersRequest(entry.endpoint);
      if (
        result &&
        typeof result === 'object' &&
        (typeof result.workspaceName === 'string' || result.workspaceName === null) &&
        Array.isArray(result.folders) &&
        result.folders.every((folder) =>
          folder &&
          typeof folder.name === 'string' &&
          typeof folder.path === 'string'
        ) &&
        typeof result.truncated === 'boolean'
      ) {
        workspaceInfo = result;
      }
    } catch {
      // Keep bridge enumeration useful when an older or unhealthy bridge cannot
      // provide live folder metadata.
    }

    const registeredWorkspaces = [];
    const seenWorkspaces = new Set();
    for (const record of entry.registrations) {
      if (record.workspace === undefined) continue;
      const key = `${record.workspace}\0${record.label ?? ''}\0${record.rootMode ?? ''}`;
      if (seenWorkspaces.has(key)) continue;
      seenWorkspaces.add(key);
      registeredWorkspaces.push({
        path: record.workspace,
        label: record.label,
        rootMode: record.rootMode,
      });
    }
    const firstRegistration = entry.registrations[0];
    const registeredWorkspace = firstRegistration.workspace === undefined
      ? null
      : {
          name: basename(firstRegistration.workspace),
          path: firstRegistration.workspace,
        };
    const availableWorkspaceFolders = workspaceInfo?.availableWorkspaceFolders
      ?? workspaceInfo?.folders
      ?? [];
    return {
      id: entry.id,
      // `workspace` and `label` remain as aliases for the first registration.
      workspace: firstRegistration.workspace,
      label: firstRegistration.label,
      registeredWorkspace,
      registeredWorkspaces,
      workspaceName: workspaceInfo?.workspaceName ?? null,
      availableWorkspaceFolders,
      defaultWorkspaceFolder: workspaceInfo?.defaultWorkspaceFolder ?? null,
      // `folders` remains as a compatibility alias for availableWorkspaceFolders.
      folders: availableWorkspaceFolders,
      foldersTruncated: workspaceInfo?.truncated ?? false,
      folderMetadataAvailable: workspaceInfo !== undefined,
    };
  }));
}

/**
 * Collect registration records that carry a workspace path, optionally filtered
 * by host PID. Host PID filtering mirrors the diagnostics endpoint: when a PID
 * is supplied (Kilo), only registrations from that host are considered and the
 * absence of a match is reported as `editor_unavailable` rather than falling
 * back to another window. Records without a workspace path are ignored.
 */
export async function collectWorkspaceRegistrations(directory, hostPid) {
  const records = await collectRegistrations(directory);
  const candidates = selectHostRecords(records, hostPid);
  return candidates.filter((record) => record.workspace !== undefined);
}

/**
 * Build one candidate per registered todo root. Only records carrying a
 * workspace path that resolves to a directory are considered; workspace-file
 * aliases are files, not directories, so they are never roots. Duplicate
 * registrations for the same workspace path are collapsed.
 */
function buildCandidates(registrations) {
  const candidates = [];
  const seen = new Set();
  for (const r of registrations) {
    if (r.workspace === undefined) continue;
    let isDirectory;
    try {
      isDirectory = statSync(r.workspace).isDirectory();
    } catch {
      continue;
    }
    if (!isDirectory) continue;
    if (seen.has(r.workspace)) continue;
    seen.add(r.workspace);
    candidates.push({
      workspace: r.workspace,
      rootMode: r.rootMode === 'manual' ? 'manual' : 'workspace',
      label: typeof r.label === 'string' && r.label.length > 0 ? r.label : undefined,
    });
  }
  return candidates;
}

/**
 * Select a root by an explicit `workspaceFolder` selector. Exact path match
 * (absolute or relative, resolved) always wins and disambiguates name
 * collisions. Otherwise matches by root label or basename. Throws
 * `ambiguous_root` when a name collides across roots, or `invalid_input` when
 * no registered root matches.
 */
function selectByWorkspaceFolder(candidates, workspaceFolder) {
  // Exact path match (absolute or relative, resolved) always wins.
  const exactMatches = candidates.filter((c) => {
    const ws = c.workspace;
    if (ws === workspaceFolder) return true;
    try {
      return normalizePath(ws) === normalizePath(resolve(workspaceFolder));
    } catch {
      return false;
    }
  });
  if (exactMatches.length === 1) {
    return { workspaceRoot: exactMatches[0].workspace, rootMode: exactMatches[0].rootMode, workspaceFolder };
  }

  // Name match by root label or basename.
  const nameMatches = candidates.filter((c) => {
    const name = workspaceFolder;
    if (c.label !== undefined && c.label === name) return true;
    if (basename(c.workspace) === name) return true;
    return false;
  });

  // A name that matches multiple roots is ambiguous unless an exact path
  // selects exactly one (handled above).
  if (nameMatches.length > 1) {
    throw new Error(`ambiguous_root: Multiple registered roots match "${workspaceFolder}".`);
  }
  if (nameMatches.length === 1) {
    return { workspaceRoot: nameMatches[0].workspace, rootMode: nameMatches[0].rootMode, workspaceFolder };
  }
  // No match: invalid selector.
  throw new Error(`invalid_input: No registered root matches "${workspaceFolder}".`);
}

/**
 * Select a root when no `workspaceFolder` is given: prefer a CWD identity
 * match, then a sole root. Throws `ambiguous_root` when multiple CWD matches
 * or multiple roots exist. Returns `undefined` when no editor registration
 * exists (caller falls back to the standalone CWD root).
 */
function selectWithoutSelector(candidates, cwd) {
  const cwdIdentity = cwd ? workspaceIdentity(resolve(cwd)) : undefined;
  if (cwdIdentity !== undefined) {
    const cwdMatches = candidates.filter((c) => c.workspace && workspaceIdentity(c.workspace) === cwdIdentity);
    if (cwdMatches.length === 1) {
      return { workspaceRoot: cwdMatches[0].workspace, rootMode: cwdMatches[0].rootMode, workspaceFolder: undefined };
    }
    if (cwdMatches.length > 1) {
      throw new Error(`ambiguous_root: Multiple registered roots match the current directory.`);
    }
  }

  if (candidates.length === 1) {
    return { workspaceRoot: candidates[0].workspace, rootMode: candidates[0].rootMode, workspaceFolder: undefined };
  }
  if (candidates.length > 1) {
    throw new Error(`ambiguous_root: Multiple registered roots exist; specify workspaceFolder to select one.`);
  }

  // No editor registration: caller uses standalone fallback.
  return undefined;
}

/**
 * Resolve the todo root for one MCP invocation from registration records.
 *
 * `registrations` are registration records (with workspace paths) already
 * filtered by host PID when in Kilo mode. Duplicate registrations for the same
 * workspace path are collapsed into one candidate.
 *
 * `workspaceFolder` is optional: a root label, a root name (basename), or an
 * exact absolute path. When a name matches multiple roots it is ambiguous
 * unless an exact path selects exactly one.
 *
 * Returns `{ workspaceRoot, rootMode, workspaceFolder }` or `undefined` when no
 * editor registration exists (caller should use the standalone CWD fallback).
 *
 * Throws:
 * - `invalid_input: ...` when `workspaceFolder` names no registered root.
 * - `ambiguous_root: ...` when multiple registered roots match.
 */
export function resolveRootForCall(registrations, { workspaceFolder, cwd }) {
  const candidates = buildCandidates(registrations);
  if (workspaceFolder !== undefined) {
    return selectByWorkspaceFolder(candidates, workspaceFolder);
  }
  return selectWithoutSelector(candidates, cwd);
}

/**
 * Resolve the todo root path for an MCP invocation. Kept for callers that only
 * need the root path; prefer {@link resolveRootForCall} when the root mode is
 * also needed.
 */
export function resolveTodoRoot(registrations, { workspaceFolder, cwd }) {
  const resolved = resolveRootForCall(registrations, { workspaceFolder, cwd });
  return resolved ? resolved.workspaceRoot : undefined;
}
