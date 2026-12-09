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
} from './discovery.mjs';
import { STATUSES } from '../canvas/agendo-work-session/statusLifecycle.js';
import {
  getProblemsHandler,
  getProblemsInputSchema,
} from './ipc.mjs';
import {
  loadTodo,
  getRelations,
  listGroups,
  loadGroupTodos,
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
 * Resolve the diagnostics endpoint for a `get_problems` call.
 *
 * Precedence:
 * 1. `--endpoint` (process-level CLI override) wins outright; `bridgeId` is
 *    rejected when both are present because the semantics would be ambiguous.
 * 2. Explicit `bridgeId`: validated against current registrations and the host
 *    PID (KILO_PARENT_PID). Stale or unknown IDs fail safely with
 *    `invalid_input`; a registration that is no longer listening fails with
 *    `editor_unavailable`. Raw socket paths and PIDs are never exposed.
 * 3. Automatic routing via `discoverEndpoint` (unchanged): sole-endpoint
 *    fallback, CWD identity match, Kilo host-PID filter, otherwise ambiguous.
 */
async function resolveProblemsEndpoint(args) {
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
    const records = await collectRegistrations(registryRoot);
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

  // Automatic routing (unchanged).
  return discoverEndpoint(registryRoot, { hostPid: callHostPid, cwd: process.cwd() });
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
      const result = await handler(args, workspaceRoot, rootMode);
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        structuredContent: Array.isArray(result) ? { result } : result,
      };
    }
  );
}

// Handler factories: each receives (args, workspaceRoot, rootMode) and returns
// the MCP tool result. Kept small and focused on a single concern.

function getTodoContextHandler(args, workspaceRoot, rootMode) {
  const { scanIdentity, scanBranch, ...todo } = loadTodo(
    args.todoId, workspaceRoot, rootMode, { includeMarkdown: args.includeMarkdown }
  );
  const relations = getRelations(args.todoId, workspaceRoot, rootMode);
  const workLog = todo.workLog.slice(0, args.workLogLimit ?? 5);
  return {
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
  };
}

function criteriaProgress(todo) {
  return { met: todo.criteria.filter(criterion => criterion.met).length, total: todo.criteria.length };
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
const sessionTodoId = z.string().regex(/^(?:sq-|cql-)?\d{3,}$/);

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
    description: 'Get todo details including file path, acceptance criteria and progress, technical details, dependencies, recent work log, resume context, and scanner evidence. Set includeMarkdown for the complete source file, including custom sections. `workspaceFolder` selects a registered todo root (a workspace folder or a manually added root) by name or path.',
    inputSchema: {
      todoId: z.string().describe('Todo ID, e.g. "001" or "sq-123"'),
      includeMarkdown: z.boolean().optional().describe('Include the complete Markdown file, including frontmatter. Default false.'),
      workLogLimit: z.number().int().min(0).max(100).optional().describe('Newest work log entries to return. Defaults to 5. Use 0 to omit entries.'),
      workspaceFolder: z.string().optional().describe('Registered todo root name or path'),
    },
  },
  getTodoContextHandler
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
    description: 'Get what blocks a todo and what it blocks. `workspaceFolder` selects a registered todo root by name or path.',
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
    return {
      content: [{ type: 'text', text: JSON.stringify(attributedResult, null, 2) }],
      structuredContent: attributedResult,
    };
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
    return {
      content: [{ type: 'text', text: JSON.stringify(bridges, null, 2) }],
      structuredContent: { bridges },
    };
  }
);

// Only serve over stdio when run directly; tests import the handlers without
// opening a transport.
if (import.meta.main) {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('Agendo MCP server running');
}
