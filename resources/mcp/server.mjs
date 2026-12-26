#!/usr/bin/env node
/**
 * Agendo MCP Server
 *
 * Exposes Agendo todo operations as MCP tools for any MCP client
 * (Kilo, Claude, Codex, etc.).
 *
 * Usage: node resources/mcp/server.mjs
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import extensionManifest from '../../package.json' with { type: 'json' };
import { archiveSessions, captureSession, getSession, listSessions } from './sessions.mjs';
import { createResultFormatter, resolveResultFormat } from './result-format.mjs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  discoverEndpoint,
  collectWorkspaceRegistrations,
  collectRegistrations,
  resolveRootForCall as resolveRootFromRegistrations,
  listLiveBridges,
  isListening,
  workspaceIdentity,
  registrationsForRoot,
} from './discovery.mjs';
import { STATUSES, ACTIVE_STATUSES, TERMINAL_STATUSES } from '../canvas/agendo-work-session/statusLifecycle.js';
import { CanvasError } from '../canvas/agendo-work-session/errors.mjs';
import {
  getProblemsHandler,
  getProblemsInputSchema,
  importScanningHandler,
  importScanningInputSchema,
} from './ipc.mjs';
import {
  createTodo,
  loadTodo,
  getRelations,
  getTodoRevision,
  listGroups,
  listTodoRecords,
  loadGroupTodos,
  queryTodos,
  updateTodo,
  setTodoStatus,
  setTodoPriority,
  setTodoGroup,
  setCriterionMet,
  findTodoFile,
  resolveWorkspaceRoot,
} from '../canvas/agendo-work-session/todos.mjs';

const serverPath = fileURLToPath(import.meta.url);
const serverDir = dirname(serverPath);
// Registration root is the `workspaces/` sibling of the executing stable
// server bundle. A `--workspace-discovery` override preserves one-time
// backwards compatibility.
const registrationRoot = join(serverDir, 'workspaces');

const endpoint = option('--endpoint');
const discoveryDirectory = option('--workspace-discovery');
const formatResult = createResultFormatter(await resolveResultFormat(serverDir, option('--result-format')));

const registryRoot = discoveryDirectory ?? registrationRoot;

// Parse KILO_PARENT_PID once; the server inherits it from the launching
// window. Invalid values are treated as no host PID (generic client mode) so
// MCP tools are not broken by a misconfigured environment variable.
function parseKiloParentPid(value = process.env.KILO_PARENT_PID) {
  if (value === undefined || value === '') return undefined;
  if (!/^\d+$/.test(value)) return undefined;
  const pid = Number(value);
  if (!Number.isSafeInteger(pid) || pid <= 1) return undefined;
  return pid;
}

const hostPid = parseKiloParentPid();

/**
 * Resolve the todo root for one MCP invocation. Reads the workspace-folder
 * discovery records, applies the optional `workspaceFolder` binding, and falls
 * back to the standalone CWD root when no editor registration applies. Returns
 * the resolved root, its mode (`workspace` or `manual`), and the selector used.
 */
async function resolveRootForCall(args) {
  const { workspaceFolder } = args;
  const registrations = await collectWorkspaceRegistrations(registryRoot, hostPid);
  const resolved = resolveRootFromRegistrations(registrations, { workspaceFolder, cwd: process.cwd() });
  if (resolved === undefined) {
    return { workspaceRoot: resolveWorkspaceRoot(process.cwd()), rootMode: 'workspace', workspaceFolder: undefined };
  }
  return resolved;
}

async function diagnosticsEndpoint() {
  if (endpoint !== undefined) return endpoint;

  // Kilo supplies the launching window's identity through the inherited
  // KILO_PARENT_PID environment variable. Never require it in user config.
  const hostPid = resolveCallHostPid();

  // The server's CWD is the workspace root for Kilo (Instance.directory); for
  // generic clients it is wherever the MCP client launched the server.
  return discoverEndpoint(registryRoot, { hostPid, cwd: process.cwd() });
}

function resolveCallHostPid() {
  const kiloParentPid = process.env.KILO_PARENT_PID;
  if (kiloParentPid === undefined || kiloParentPid === '') return hostPid;
  const parsed = parseKiloParentPid(kiloParentPid);
  if (parsed === undefined) {
    throw new Error('invalid_input: KILO_PARENT_PID must be a VS Code extension-host PID.');
  }
  return parsed;
}

/**
 * Resolve the diagnostics endpoint for a `get_problems` or `import_scanning`
 * call.
 *
 * Precedence:
 * 1. `--endpoint` (process-level CLI override) wins outright; `bridgeId` is
 *    rejected when both are present because the semantics would be ambiguous.
 * 2. Explicit `bridgeId`: validated against current registrations and the host
 *    PID (KILO_PARENT_PID). Stale or unknown IDs fail safely with
 *    `invalid_input`; a registration that is no longer listening fails with
 *    `editor_unavailable`. Raw socket paths and PIDs are never exposed.
 * 3. Automatic routing via `discoverEndpoint`: sole-endpoint fallback, selected
 *    root identity match (falling back to the process CWD when no root was
 *    resolved), Kilo host-PID filter, otherwise ambiguous.
 *
 * `directory` is the registration root; it defaults to the bundle's `workspaces/`
 * sibling and is overridable so tests can inject a fixture registry.
 */
async function resolveProblemsEndpoint(args, workspaceRoot, directory = registryRoot) {
  // --endpoint takes precedence; bridgeId is rejected when both are present.
  if (endpoint !== undefined) {
    if (args.bridgeId !== undefined) {
      throw new Error('invalid_input: bridgeId is not allowed when --endpoint is configured');
    }
    return endpoint;
  }

  // Validate KILO_PARENT_PID at call time so an invalid value is reported
  // as invalid_input rather than silently falling through to routing.
  const callHostPid = resolveCallHostPid();

  // Explicit bridge selection: validate ID against registrations and host PID.
  if (args.bridgeId !== undefined) {
    const records = await collectRegistrations(directory);
    const candidates = callHostPid === undefined ? records : records.filter((record) => record.hostPid === callHostPid);
    const record = candidates.find((record) => record.id === args.bridgeId);
    if (!record) {
      throw new Error('invalid_input: bridgeId not found or stale');
    }
    if (!(await isListening(record.endpoint))) {
      throw new Error('editor_unavailable: bridge is not live');
    }
    return record.endpoint;
  }

  // Automatic routing, scoped to the todo root selected for this call. The
  // MCP process CWD is the launching client's workspace, which is not
  // necessarily the root being operated on; routing by CWD could send the
  // request to another window's bridge and yield `invalid_workspace`.
  return discoverEndpoint(directory, { hostPid: callHostPid, cwd: workspaceRoot ?? process.cwd() });
}

/**
 * Route `import_scanning` to the bridge that owns the selected workspace root.
 *
 * The host-PID restriction stays absolute: when the requested root is not
 * registered with the originating VS Code window, this fails closed with a
 * deterministic `editor_unavailable` instead of falling back to the caller's own
 * bridge. A silent fallback would import into the wrong workspace and surface a
 * confusing `invalid_workspace` from the bridge rather than an explainable
 * error. Within the caller's host, routing is scoped to the selected root, so a
 * multi-root window still reaches the correct bridge rather than the process
 * CWD's bridge.
 */
async function resolveImportEndpoint(args, workspaceRoot, directory = registryRoot) {
  // Preserve the documented process-level override precedence: an explicit
  // endpoint is authoritative, and root/host discovery must not reject it.
  if (endpoint !== undefined) {
    return resolveProblemsEndpoint(args, workspaceRoot, directory);
  }
  const callHostPid = resolveCallHostPid();
  if (workspaceRoot !== undefined && callHostPid !== undefined) {
    const registrations = await collectRegistrations(directory);
    const owned = registrationsForRoot(registrations, workspaceRoot, callHostPid);
    if (owned.length === 0) {
      throw new Error(
        'editor_unavailable: the selected workspace root is not registered with the originating VS Code window.',
      );
    }
  }
  return resolveProblemsEndpoint(args, workspaceRoot, directory);
}

function option(name) {
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === name) {
      return argv[i + 1] ?? undefined;
    }
    if (arg.startsWith(`${name}=`)) {
      return arg.slice(name.length + 1);
    }
  }
  return undefined;
}

/**
 * Register an MCP tool that resolves a todo root from the call arguments and
 * then delegates to a root-aware handler. The handler receives
 * `(args, workspaceRoot, rootMode)` and returns the tool result.
 */
function registerRootTool(server, name, options, handler) {
  server.registerTool(
    name,
    { description: options.description, inputSchema: options.inputSchema },
    async (args) => {
      const { workspaceRoot, rootMode } = await resolveRootForCall(args);
      return formatResult(await handler(args, workspaceRoot, rootMode));
    }
  );
}

// Handler factories: each receives (args, workspaceRoot, rootMode) and returns
// the MCP tool result. Kept small and focused on a single concern.

const CONTEXT_SECTION_KEYS = {
  criteria: ['criteria', 'criteriaProgress'],
  resume: ['resumeContext'],
  scannerEvidence: ['scannerEvidence'],
  workLogs: ['workLog', 'workLogTotal', 'workLogTruncated'],
  dependencies: ['dependencies', 'blockedBy', 'dependents'],
};

function getTodoContextHandler(args, workspaceRoot, rootMode) {
  const { scanIdentity, scanBranch, ...todo } = loadTodo(
    args.todoId, workspaceRoot, rootMode, { includeMarkdown: args.includeMarkdown }
  );
  const relations = getRelations(args.todoId, workspaceRoot, rootMode);
  const workLog = todo.workLog.slice(0, args.workLogLimit ?? 5);
  const full = {
    ...todo,
    workspaceRoot,
    rootMode,
    criteriaProgress: criteriaProgress(todo),
    scan: { ...todo.scan, identity: scanIdentity, branch: scanBranch },
    dependencies: relations.dependencies,
    blockedBy: relations.blocked,
    dependents: relations.dependents,
    workLog,
    workLogTotal: todo.workLog.length,
    workLogTruncated: workLog.length < todo.workLog.length,
    revision: getTodoRevision(args.todoId, workspaceRoot, rootMode),
  };
  // Field selector: when sections are requested, return only those sections
  // plus identity metadata. When omitted, the legacy full response is kept.
  if (!args.sections || args.sections.length === 0) return full;
  const selected = [...new Set(args.sections)];
  const result = {
    id: full.id,
    filePath: full.filePath,
    status: full.status,
    priority: full.priority,
    workspaceRoot: full.workspaceRoot,
    rootMode: full.rootMode,
    revision: full.revision,
  };
  for (const section of selected) {
    for (const key of CONTEXT_SECTION_KEYS[section]) result[key] = full[key];
  }
  return result;
}

function criteriaProgress(todo) {
  return { met: todo.criteria.filter(criterion => criterion.met).length, total: todo.criteria.length };
}

// ---------------------------------------------------------------------------
// Shared cursor pagination for bounded todo reads (issue 092).
//
// A cursor binds the resolved root identity and the canonical filter set, so
// a cursor issued by one tool call is rejected with a stable
// `invalid_cursor` error when reused against a different root or a different
// filter set. Ordering is deterministic: filtered records sorted by ID.
// ---------------------------------------------------------------------------

const CURSOR_VERSION = 1;
const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 20;
// Pagination domains: list_todos pages the filtered set, get_work_queue pages
// the active subset. The same numeric offset means different things in each,
// so a cursor must declare its domain and be rejected across tools.
const CURSOR_DOMAIN_LIST = 'list';
const CURSOR_DOMAIN_QUEUE = 'queue';

function canonicalFilters(args) {
  const filters = {};
  for (const key of ['group', 'priority', 'source', 'status']) {
    if (args[key] !== undefined) filters[key] = args[key];
  }
  return Object.fromEntries(Object.entries(filters).sort(([a], [b]) => a.localeCompare(b)));
}

function canonicalFilterKey(filters) {
  return JSON.stringify(Object.entries(canonicalFilters(filters)));
}

function invalidCursor() {
  return new CanvasError(
    'invalid_cursor',
    'cursor is invalid or was issued for a different root, filter set, or tool',
  );
}

function encodeCursor(workspaceRoot, filters, offset, domain) {
  const payload = {
    v: CURSOR_VERSION,
    o: offset,
    r: workspaceIdentity(workspaceRoot),
    f: canonicalFilterKey(filters),
    d: domain,
  };
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

function decodeCursor(token, domain) {
  let payload;
  try {
    payload = JSON.parse(Buffer.from(token, 'base64url').toString('utf8'));
  } catch {
    throw invalidCursor();
  }
  if (
    !payload || typeof payload !== 'object' ||
    payload.v !== CURSOR_VERSION ||
    payload.d !== domain ||
    typeof payload.r !== 'string' ||
    typeof payload.f !== 'string' ||
    !Number.isInteger(payload.o) || payload.o < 0
  ) {
    throw invalidCursor();
  }
  return payload;
}

/** Re-surface CanvasError codes in the tool-error text as `code: message`. */
function withStableCodes(handler) {
  return async (args, workspaceRoot, rootMode) => {
    try {
      return await handler(args, workspaceRoot, rootMode);
    } catch (error) {
      if (error instanceof CanvasError) throw new Error(`${error.code}: ${error.message}`);
      throw error;
    }
  };
}

function clampOffset(offset, total) {
  return Math.max(0, Math.min(offset, total));
}

async function listTodosHandler(args, workspaceRoot, rootMode) {
  const filters = canonicalFilters(args);
  const limit = Math.min(args.limit ?? DEFAULT_LIMIT, MAX_LIMIT);
  let offset = 0;
  if (args.cursor !== undefined) {
    const payload = decodeCursor(args.cursor, CURSOR_DOMAIN_LIST);
    if (payload.r !== workspaceIdentity(workspaceRoot) || payload.f !== canonicalFilterKey(filters)) {
      throw invalidCursor();
    }
    offset = payload.o;
  }
  const page = queryTodos(workspaceRoot, rootMode, { filters, offset, limit });
  const nextOffset = offset + page.items.length;
  return {
    workspaceRoot,
    rootMode,
    filters,
    total: page.total,
    count: page.count,
    countScope: 'filtered',
    items: page.items,
    ...(nextOffset < page.total ? { nextCursor: encodeCursor(workspaceRoot, filters, nextOffset, CURSOR_DOMAIN_LIST) } : {}),
  };
}

function unmetDependencyBlockers(record, byId) {
  const blockers = [];
  for (const id of record.dependencies) {
    const dep = byId.get(id);
    if (!dep) blockers.push({ id, reason: 'missing' });
    else if (dep.ambiguous) blockers.push({ id, reason: 'ambiguous' });
    else if (!TERMINAL_STATUSES.includes(dep.status)) blockers.push({ id, reason: 'not-terminal' });
  }
  return blockers;
}

async function getWorkQueueHandler(args, workspaceRoot, rootMode) {
  const filters = canonicalFilters(args);
  if (args.status !== undefined && !ACTIVE_STATUSES.includes(args.status)) {
    throw new CanvasError('invalid_input', `status must be an active status (${ACTIVE_STATUSES.join(', ')}) for get_work_queue`);
  }
  const limit = Math.min(args.limit ?? DEFAULT_LIMIT, MAX_LIMIT);
  let offset = 0;
  if (args.cursor !== undefined) {
    const payload = decodeCursor(args.cursor, CURSOR_DOMAIN_QUEUE);
    if (payload.r !== workspaceIdentity(workspaceRoot) || payload.f !== canonicalFilterKey(filters)) {
      throw invalidCursor();
    }
    offset = payload.o;
  }
  const records = [...listTodoRecords(workspaceRoot, rootMode).values()];
  const byId = new Map(records.map((record) => [record.id, record]));
  const filtered = records
    .filter((record) => matchesFiltersPublic(record, filters))
    .sort((a, b) => a.id.localeCompare(b.id));
  const statusCounts = Object.fromEntries(STATUSES.map((status) => [status, 0]));
  for (const record of filtered) statusCounts[record.status]++;
  const active = filtered.filter((record) => ACTIVE_STATUSES.includes(record.status));
  const start = clampOffset(offset, active.length);
  const page = active.slice(start, start + limit);
  const nextOffset = start + page.length;
  return {
    workspaceRoot,
    rootMode,
    filters,
    statusCounts,
    filteredTotal: filtered.length,
    activeTotal: active.length,
    count: page.length,
    countScope: 'filtered',
    items: page.map((record) => ({
      ...record,
      blockers: unmetDependencyBlockers(record, byId),
      nextStep: record.firstUnmetCriterion ?? null,
    })),
    ...(nextOffset < active.length ? { nextCursor: encodeCursor(workspaceRoot, filters, nextOffset, CURSOR_DOMAIN_QUEUE) } : {}),
  };
}

// queryTodos validates filter values; this local mirror keeps the work queue's
// record set consistent with the shared query without re-validating.
function matchesFiltersPublic(record, filters) {
  if (filters.source !== undefined && record.scanSource !== filters.source) return false;
  if (filters.status !== undefined && record.status !== filters.status) return false;
  if (filters.priority !== undefined && record.priority !== filters.priority) return false;
  if (filters.group !== undefined && record.group !== filters.group) return false;
  return true;
}

function listGroupsHandler(_args, workspaceRoot, rootMode) {
  const groups = listGroups(workspaceRoot, rootMode);
  return groups.map((name) => {
    const members = loadGroupTodos(name, workspaceRoot, rootMode);
    const statusCounts = Object.fromEntries(STATUSES.map(status => [status, 0]));
    for (const member of members) statusCounts[member.status.toLowerCase()]++;
    return { name, memberCount: members.length, statusCounts };
  });
}

function listGroupMembersHandler(args, workspaceRoot, rootMode) {
  const members = loadGroupTodos(args.groupName, workspaceRoot, rootMode);
  return members.map((member) => ({
    id: member.id,
    title: member.title,
    status: member.status,
    priority: member.priority,
    filePath: member.filePath,
    tags: member.tags,
    dependencies: member.dependencies,
    criteriaProgress: criteriaProgress(member),
    scanSource: member.scan.source,
  }));
}

function getDependenciesHandler(args, workspaceRoot, rootMode) {
  // Resolve the subject with the same duplicate-ID checks as get_todo_context.
  const filePath = findTodoFile(args.todoId, workspaceRoot, rootMode);
  const relations = getRelations(args.todoId, workspaceRoot, rootMode);
  return { ...relations, todoId: args.todoId, filePath, workspaceRoot, rootMode };
}

function setPriorityHandler(args, workspaceRoot, rootMode) {
  return setTodoPriority(args.todoId, args.priority, workspaceRoot, rootMode);
}

function setGroupHandler(args, workspaceRoot, rootMode) {
  return setTodoGroup(args.todoId, args.group, workspaceRoot, rootMode);
}

function toggleCriterionHandler(args, workspaceRoot, rootMode) {
  return setCriterionMet(args.todoId, args.criterionIndex, args.met, workspaceRoot, rootMode);
}

function getTodoFileHandler(args, workspaceRoot, rootMode) {
  const filePath = findTodoFile(args.todoId, workspaceRoot, rootMode);
  return filePath ? { path: filePath } : { error: 'Todo not found' };
}

const server = new McpServer({
  name: 'agendo',
  version: extensionManifest.version,
});

const sessionTopic = z.string().max(64).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const sessionWorkspace = z.string().optional().describe('Registered todo root name or path');
const sessionTodoId = z.string().regex(/^(?:sq-|cql-|fossa-)?\d{3,}$/);

registerRootTool(server, 'capture_session', {
  description: 'Save a new Markdown session summary in the selected Agendo root and return its ID.',
  inputSchema: {
    title: z.string().trim().min(1).max(200).regex(/^[^\r\n]+$/),
    topic: sessionTopic.describe('Lowercase topic slug'),
    todoIds: z.array(sessionTodoId).max(50).optional(),
    summary: z.string().trim().min(1).max(24000).describe('Markdown summary of decisions, verification, and next steps'),
    workspaceFolder: sessionWorkspace,
  },
}, captureSession);

registerRootTool(server, 'list_sessions', {
  description: 'List session summaries in the selected Agendo root, newest first. Filter by topic or todo ID.',
  inputSchema: {
    topic: sessionTopic.optional(),
    todoId: sessionTodoId.optional(),
    includeArchived: z.boolean().optional(),
    offset: z.number().int().nonnegative().optional(),
    limit: z.number().int().min(1).max(100).optional(),
    workspaceFolder: sessionWorkspace,
  },
}, listSessions);

registerRootTool(server, 'get_session', {
  description: 'Read a Markdown session summary by ID in the selected Agendo root.',
  inputSchema: {
    id: z.string().max(200),
    workspaceFolder: sessionWorkspace,
  },
}, getSession);

registerRootTool(server, 'archive_sessions', {
  description: 'Move explicitly selected session IDs into the selected Agendo root’s archive. Returns an outcome for each ID.',
  inputSchema: {
    ids: z.array(z.string().max(200)).min(1).max(100),
    workspaceFolder: sessionWorkspace,
  },
}, archiveSessions);

registerRootTool(server, 'get_todo_context',
  {
    description: 'Get todo details including file path, acceptance criteria and progress, technical details, full dependency relations (dependencies, blockers, and dependents), recent work log, resume context, and scanner evidence. These relations are also returned here, so do not call get_dependencies immediately afterward for the same todo unless you need a fresh relationship check. Set includeMarkdown for the complete source file, including custom sections. `workspaceFolder` selects a registered todo root (a workspace folder or a manually added root) by name or path.',
    inputSchema: {
      todoId: z.string().describe('Todo ID, e.g. "001" or "sq-123"'),
      includeMarkdown: z.boolean().optional().describe('Include the complete Markdown file, including frontmatter. Default false.'),
      workLogLimit: z.number().int().min(0).max(100).optional().describe('Newest work log entries to return. Defaults to 5. Use 0 to omit entries.'),
      sections: z.array(z.enum(['criteria', 'resume', 'scannerEvidence', 'workLogs', 'dependencies'])).max(5).optional()
        .describe('Return only these sections (plus todo identity). Omit to keep the full default response.'),
      workspaceFolder: z.string().optional().describe('Registered todo root name or path'),
    },
  },
  getTodoContextHandler
);

const todoFilterSchema = {
  source: z.enum(['codeql', 'sonarqube', 'fossa']).optional().describe('Restrict to todos imported from this scanner'),
  status: z.enum(STATUSES).optional().describe('Restrict to this lifecycle status'),
  priority: z.enum(['p1', 'p2', 'p3']).optional().describe('Restrict to this priority'),
  group: z.string().max(200).optional().describe('Restrict to this group'),
};

const todoPageSchema = {
  cursor: z.string().max(4096).optional().describe('Opaque pagination cursor from a previous response of the same tool for the same root and filter set. Cursors are bound to the issuing tool, so a list_todos cursor is rejected by get_work_queue (and vice versa) with invalid_cursor.'),
  limit: z.number().int().min(1).max(100).optional().describe('Page size (1-100). Defaults to 20.'),
  workspaceFolder: z.string().optional().describe('Registered todo root name or path'),
};

registerRootTool(server, 'list_todos',
  {
    description: 'Bounded, root-scoped listing of todos in the selected root. Supports source, status, priority, and group filters with deterministic ID ordering and cursor pagination. `total` is the filtered total across all pages; `count` is the current page size. Scanner todos include a summary derived from their persisted scan snapshot when present. `criteriaProgress` counts human criteria only; importer-generated per-finding rows are scanner state and are excluded.',
    inputSchema: { ...todoFilterSchema, ...todoPageSchema },
  },
  withStableCodes(listTodosHandler)
);

registerRootTool(server, 'get_work_queue',
  {
    description: 'Root-scoped work-queue summary: active todos (pending, in-progress, ready) with unmet dependency blockers and next steps. `statusCounts` and `filteredTotal` describe the filtered set across all statuses; `activeTotal` and per-page `count` describe the active subset. Filters behave like list_todos, but pagination cursors are domain-specific and are not interchangeable with list_todos cursors.',
    inputSchema: { ...todoFilterSchema, ...todoPageSchema },
  },
  withStableCodes(getWorkQueueHandler)
);

// ---------------------------------------------------------------------------
// update_todos: guarded structured batch writes (issue 092).
//
// Conservative payload: explicit desired-state criterion changes (not toggles),
// optional work-log append with an idempotency key, optional Resume Context
// replacement, and an optional guarded ready→completed transition. Each item
// carries the revision (content hash + path) returned by get_todo_context;
// apply rechecks it before writing and never overwrites concurrent edits.
// Scanner-managed evidence blocks are never rewritten; completion requires
// zero open scanner findings and all criteria met. One failed item does not
// hide or roll back successful items. This tool does not reconcile scanner
// findings; that is the extension importer's job.
// ---------------------------------------------------------------------------

const MAX_UPDATE_ITEMS = 50;

/** Stable per-item code for an operational write failure (filesystem,
 * permissions, malformed content). Not a scanner or lifecycle code. */
const UPDATE_FAILURE_CODE = 'update_failed';

const criterionChangeSchema = z.object({
  criterionIndex: z.number().int().min(0).describe('Zero-based criterion index'),
  met: z.boolean().describe('Desired met state (explicit, not a toggle)'),
});

const workLogSchema = z.object({
  key: z.string().min(8).max(100).describe('Idempotency key; embedded in the entry so a retry with the same key never duplicates the append'),
  summary: z.string().min(1).max(2000).describe('Work-log entry summary'),
});

const updateItemSchema = z.object({
  todoId: z.string().regex(/^(?:sq-|cql-|fossa-)?\d{3,}$/),
  expectedRevision: z.object({
    content: z.string().min(64).max(64).describe('SHA-256 content hash from get_todo_context'),
    path: z.string().min(1).describe('Resolved file path from get_todo_context'),
  }),
  criteria: z.array(criterionChangeSchema).max(100).optional().describe('Explicit desired-state criterion updates'),
  workLog: workLogSchema.optional().describe('Append one work-log entry for this todo'),
  resumeContext: z.string().min(1).max(4000).optional().describe('Replace the Resume Context section'),
  complete: z.boolean().optional().describe('Request a guarded ready→completed transition'),
});

const updateTodosSchema = {
  dryRun: z.boolean().optional().describe('Validate and return proposed changes and item revisions without writing'),
  items: z.array(updateItemSchema).min(1).max(50).describe('Explicit todo IDs to update; each item fails independently'),
  sharedWorkLog: workLogSchema.optional().describe('Default work-log entry for items that omit their own; key must be unique per logical operation'),
  workspaceFolder: sessionWorkspace,
};

function resolveItemUpdates(item, sharedWorkLog) {
  const updates = {};
  if (item.criteria !== undefined) updates.criteria = item.criteria;
  const workLog = item.workLog ?? sharedWorkLog;
  if (workLog !== undefined) updates.workLog = workLog;
  if (item.resumeContext !== undefined) updates.resumeContext = item.resumeContext;
  if (item.complete !== undefined) updates.complete = item.complete;
  return updates;
}

async function updateTodosHandler(args, workspaceRoot, rootMode) {
  const dryRun = args.dryRun === true;
  const items = [];
  for (const item of args.items) {
    const updates = resolveItemUpdates(item, args.sharedWorkLog);
    try {
      items.push(updateTodo(item.todoId, updates, workspaceRoot, item.expectedRevision, rootMode, { dryRun }));
    } catch (error) {
      if (error instanceof CanvasError) {
        items.push({ todoId: item.todoId, outcome: 'failed', code: error.code, message: error.message });
        continue;
      }
      // Operational failures (EACCES, ENOSPC, unreadable content) are not
      // domain errors. They must not abort the batch or discard the writes
      // already applied; report a sanitized per-item failure and continue.
      // Only the strict node error code is echoed, never the message or path.
      const code = typeof error?.code === 'string' && /^E[A-Z]{2,}$/.test(error.code) ? ` (${error.code})` : '';
      items.push({
        todoId: item.todoId,
        outcome: 'failed',
        code: UPDATE_FAILURE_CODE,
        message: `Operational failure while writing the todo; retry the batch.${code}`,
      });
    }
  }
  return { dryRun, items };
}

registerRootTool(server, 'update_todos',
  {
    description: 'Guarded structured batch update of explicit todo IDs. Per item: desired-state criterion changes, optional work-log append (idempotent via key), optional Resume Context replacement, and optional guarded ready→completed transition. `dryRun: true` validates and returns proposed changes and revisions without writing. Apply rechecks each expected revision (SHA-256 content hash + path from get_todo_context) before writing and never overwrites concurrent edits. Writes land atomically at the final path (single rename), preserving the source file mode. Importer-generated per-finding rows are scanner state: they are excluded from completion criteria and rejected as `invalid_index` if targeted directly. Completion is blocked by unmet human criteria and open or unknown scanner findings. Stable per-item codes: todo_not_found, stale_revision, invalid_index, invalid_input, not_ready, unmet_criterion, unverified_scanner_findings, update_failed. Every requested ID returns an outcome; an operational write failure is reported as `update_failed` for that item and does not abort or roll back the rest.',
    inputSchema: updateTodosSchema,
  },
  withStableCodes(updateTodosHandler)
);

registerRootTool(server, 'list_groups',
  {
    description: 'List all todo groups with member counts by status. `workspaceFolder` selects a registered todo root by name or path.',
    inputSchema: {
      workspaceFolder: z.string().optional().describe('Registered todo root name or path'),
    },
  },
  listGroupsHandler
);

registerRootTool(server, 'list_group_members',
  {
    description: 'List all todos in a group with file paths, dependency IDs, criteria progress, and scanner source when applicable. `workspaceFolder` selects a registered todo root by name or path.',
    inputSchema: {
      groupName: z.string().describe('Group name'),
      workspaceFolder: z.string().optional().describe('Registered todo root name or path'),
    },
  },
  listGroupMembersHandler
);

registerRootTool(server, 'get_dependencies',
  {
    description: 'Get only what blocks a todo and what it blocks, without full todo context. `get_todo_context` already includes these relations; use this tool when you only need the relationship graph or need to re-check it after state may have changed. `workspaceFolder` selects a registered todo root by name or path.',
    inputSchema: {
      todoId: z.string().describe('Todo ID'),
      workspaceFolder: z.string().optional().describe('Registered todo root name or path'),
    },
  },
  getDependenciesHandler
);

export const setStatusInputSchema = {
  todoId: z.string().describe('Todo ID'),
  status: z.enum(STATUSES).describe('New status'),
  workspaceFolder: z.string().optional().describe('Workspace folder name or path'),
};

export async function setStatusHandler(args, workspaceRoot, rootMode = "workspace") {
  return setTodoStatus(args.todoId, args.status, workspaceRoot, rootMode);
}

registerRootTool(server, 'set_status',
  {
    description: 'Set the status of a todo. `workspaceFolder` selects a registered todo root by name or path.',
    inputSchema: setStatusInputSchema,
  },
  (args, workspaceRoot, rootMode) => setStatusHandler(args, workspaceRoot, rootMode)
);

registerRootTool(server, 'set_priority',
  {
    description: 'Set the priority of a todo. `workspaceFolder` selects a registered todo root by name or path.',
    inputSchema: {
      todoId: z.string().describe('Todo ID'),
      priority: z.enum(['p1', 'p2', 'p3']).describe('New priority'),
      workspaceFolder: z.string().optional().describe('Registered todo root name or path'),
    },
  },
  setPriorityHandler
);

registerRootTool(server, 'set_group',
  {
    description: 'Set or clear the group of a todo. `workspaceFolder` selects a registered todo root by name or path.',
    inputSchema: {
      todoId: z.string().describe('Todo ID'),
      group: z.string().describe('Group name (empty string to clear)'),
      workspaceFolder: z.string().optional().describe('Registered todo root name or path'),
    },
  },
  setGroupHandler
);

registerRootTool(server, 'toggle_criterion',
  {
    description: 'Mark an acceptance criterion as met or unmet. `workspaceFolder` selects a registered todo root by name or path.',
    inputSchema: {
      todoId: z.string().describe('Todo ID'),
      criterionIndex: z.number().int().min(0).describe('Criterion index (0-based)'),
      met: z.boolean().describe('Whether the criterion is met'),
      workspaceFolder: z.string().optional().describe('Registered todo root name or path'),
    },
  },
  toggleCriterionHandler
);

registerRootTool(server, 'get_todo_file',
  {
    description: 'Get the filesystem path of a todo. `workspaceFolder` selects a registered todo root by name or path.',
    inputSchema: {
      todoId: z.string().describe('Todo ID'),
      workspaceFolder: z.string().optional().describe('Registered todo root name or path'),
    },
  },
  getTodoFileHandler
);

// ---------------------------------------------------------------------------
// create_todo: root-scoped creation of regular (non-scanner) todos
// (issue 094).
//
// The server owns the ID, status, and filename; the caller supplies content
// fields only. Allocation scans every todo location inside the selected root
// (active and archive folders alike) and never unrelated registered roots.
// Publication is atomic without overwriting: a temp file is written with
// exclusive creation and hard-linked to the final path, so a concurrent
// creator fails with EEXIST and the operation retries with a fresh ID.
// Idempotency persists only SHA-256 hashes of the caller's key and canonical
// payload in reserved frontmatter fields; raw values are never stored.
// ---------------------------------------------------------------------------

function createTodoHandler(args, workspaceRoot, rootMode) {
  return createTodo(args, workspaceRoot, rootMode);
}

registerRootTool(server, 'create_todo',
  {
    description: 'Create a regular (non-scanner) todo in the selected root. The server allocates the next bare numeric ID by scanning every todo location in the selected root (active and archive folders), always creates it as `pending`, and writes it atomically without overwriting existing files. Concurrent creates reserve IDs atomically and skip IDs already claimed by other requests. Claims remain permanent to preserve uniqueness; if a creator crashes before publishing, that ID remains blocked until an operator inspects and clears the abandoned claim. Idempotent: an omitted idempotencyKey makes identical normalized requests retries that return the existing todo with `created: false`; supply a distinct key to intentionally create identical content more than once. A reused key with a different payload fails with `idempotency_conflict`. Dependencies must resolve uniquely in the selected root; unknown or ambiguous IDs fail with `invalid_dependency`. Returns `{ id, filePath, title, status, priority, created, revision }`; the revision is immediately usable by update_todos. `workspaceFolder` selects a registered todo root by name or path. Stable codes: invalid_input, invalid_dependency, idempotency_conflict, create_in_progress, create_failed.',
    inputSchema: {
      title: z.string().trim().min(1).max(200).regex(/^[^\r\n]+$/).describe('Single-line todo title'),
      problemStatement: z.string().trim().min(1).max(8000).describe('Problem statement (multiline allowed)'),
      acceptanceCriteria: z.array(z.string().trim().min(1).max(500).regex(/^[^\r\n]+$/)).min(1).max(50).describe('Single-line acceptance criteria'),
      priority: z.enum(['p1', 'p2', 'p3']).optional().describe('Priority. Defaults to p2.'),
      tags: z.array(z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)).max(20).optional().describe('Lowercase slug tags, unique'),
      dependencies: z.array(z.string().regex(/^(?:sq-|cql-|fossa-)?\d{3,}$/)).max(50).optional().describe('Todo IDs that must resolve uniquely in the selected root'),
      group: z.string().max(200).regex(/^[^\r\n]+$/).optional().describe('Single-line group name'),
      key: z.string().max(100).regex(/^[^\r\n]+$/).optional().describe('External tracking key (Jira, GitHub, etc.)'),
      idempotencyKey: z.string().min(8).max(100).optional().describe('Caller-supplied key; only its SHA-256 hash is persisted'),
      workspaceFolder: sessionWorkspace,
    },
  },
  withStableCodes(createTodoHandler)
);

server.registerTool(
  'get_problems',
  {
    description: 'Snapshot diagnostics already published in the selected VS Code window. This tool does not open files or start analysis. For a file-level SonarQube check, open the file in that window and confirm analysis before querying. An empty result before confirmed analysis is inconclusive. `workspaceFolder` selects an open workspace folder within that bridge (by name, absolute path, or file URI); it does not select a bridge and is not merely a path filter. The result identifies both the selected folder and the bridge registered workspace.',
    inputSchema: getProblemsInputSchema(),
    annotations: { readOnlyHint: true },
  },
  async (args) => {
    const endpoint = await resolveProblemsEndpoint(args);
    const result = await getProblemsHandler(endpoint, args);
    const registrations = await collectRegistrations(registryRoot);
    const selectedRegistrations = args.bridgeId !== undefined
      ? registrations.filter((record) => record.id === args.bridgeId)
      : registrations.filter((record) => record.endpoint === endpoint);
    const registeredWorkspaces = [];
    const seenWorkspaces = new Set();
    for (const record of selectedRegistrations) {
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
    const firstRegistration = selectedRegistrations[0];
    const registeredWorkspace = firstRegistration?.workspace === undefined
      ? null
      : {
          name: basename(firstRegistration.workspace),
          path: firstRegistration.workspace,
        };
    const resolvedWorkspaceFolder = result.workspaceFolderDetails ?? null;
    const selectionDiffersFromRegisteredWorkspace = resolvedWorkspaceFolder && registeredWorkspaces.length > 0
      ? !registeredWorkspaces.some((workspace) =>
          workspaceIdentity(workspace.path) === workspaceIdentity(resolvedWorkspaceFolder.path)
        )
      : null;
    const attributedResult = {
      ...result,
      requestedWorkspaceFolder: args.workspaceFolder ?? null,
      resolvedWorkspaceFolder,
      bridge: {
        id: args.bridgeId ?? firstRegistration?.id ?? null,
        workspaceName: result.workspaceName ?? null,
        registeredWorkspace,
      },
      selectionDiffersFromRegisteredWorkspace,
      registeredWorkspace: registeredWorkspaces[0] ?? null,
      registeredWorkspaces,
    };
    return formatResult(attributedResult);
  }
);

server.registerTool(
  'list_diagnostic_bridges',
  {
    description: 'List live VS Code diagnostics bridges selectable for get_problems. Each entry distinguishes `registeredWorkspace` (the registered path) from the live VS Code workspace name and `availableWorkspaceFolders`. The legacy `workspace` and `folders` fields remain. `workspaceFolder` on get_problems selects one available open folder within the selected bridge; it does not select a bridge and is not merely a path filter. `defaultWorkspaceFolder` is null when no default is configured. Folder metadata may be unavailable for older or unreachable bridges. Raw socket paths and PIDs are not exposed. IDs may change after restart.',
    inputSchema: {},
    annotations: { readOnlyHint: true },
  },
  async () => {
    const bridges = await listLiveBridges(registryRoot, { hostPid: resolveCallHostPid() });
    return formatResult(bridges, 'bridges');
  }
);

// ---------------------------------------------------------------------------
// import_scanning: source-only headless import (issue 091).
//
// The client names a scanner source; everything else is resolved here. The
// resolved root and its mode come from workspace registration records, so no
// client-supplied filesystem path can reach the importer, and the extension
// bridge re-validates the request independently. Manual roots are refused
// before any IPC attempt.
// ---------------------------------------------------------------------------

registerRootTool(server, 'import_scanning',
  {
    description: 'Request a headless code-scanning import in the VS Code extension. The MCP server never calls a scanner; it forwards a fixed, source-only request over the extension IPC bridge and returns the safe aggregate outcome (created, updated, refreshed, auto-completed, reopened counts, plus review-required and todo totals). The result includes the actual `branch` used; if the workspace Git branch could not be used, `branchFallback` explains why and identifies the saved-config branch used. Only the scanner source may be named — there are no URL, token, project-key, branch, or grouping inputs. `workspaceFolder` selects a registered todo root (a workspace folder or a manually added root) by name or path; the request is routed to the bridge that owns that root, not the MCP process working directory. Manually added roots are refused with `manual_root_not_supported`. When the selected root is registered with a different VS Code window than the one that launched this server, the request fails closed with `editor_unavailable` rather than silently importing into the caller\'s own workspace. Stable codes: invalid_source, invalid_workspace, untrusted_workspace, manual_root_not_supported, root_not_found, config_missing, auth_required, scanner_failed, editor_unavailable.',
    inputSchema: importScanningInputSchema(),
  },
  async (args, workspaceRoot, rootMode) => {
    // Shared endpoint router: it only reads `args.bridgeId`, which this tool
    // does not expose, so it falls through to automatic routing — scoped to
    // the resolved root rather than the MCP process CWD, and gated so a root
    // owned by another window fails closed instead of reaching the caller's
    // unrelated bridge.
    const endpoint = await resolveImportEndpoint(args, workspaceRoot);
    return importScanningHandler(endpoint, {
      source: args.source,
      workspaceRoot,
      rootMode,
    });
  }
);

// Exported for the MCP regression suites. The registration closures above call
// the same functions; the transport path is unchanged. `updateTodosHandler` is
// exported because the batch's per-item error mapping is the only place the
// sanitized `update_failed` code is produced, and no registration-level seam
// exposes it: `registryRoot` and `hostPid` are module constants baked in at
// import time, so the captured `registerTool` wrapper cannot be driven with a
// fixture registry.
export { resolveImportEndpoint, resolveProblemsEndpoint, updateTodosHandler };

// Only serve over stdio when run directly; tests import the handlers without
// opening a transport.
if (import.meta.main) {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('Agendo MCP server running');
}
