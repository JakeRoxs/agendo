import { closeSync, constants, fstatSync, lstatSync, openSync, readFileSync, readSync, realpathSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { dirname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CanvasError } from './errors.mjs';
import { buildAgentPrompt } from './agent-requests.mjs';
import { createProposalStore } from './proposals.mjs';
import { createApprovalController } from './approval.mjs';

import { renderCanvas, renderGroupCanvas } from './page.mjs';
import { renderBoardCanvas } from './board.mjs';
import { renderDigestCanvas } from './digest.mjs';
import { renderSettingsPage } from './settings.mjs';
import { assertTodoId, findTodoFile, getRelations, listGroups, listTodoSummaries, loadGroupTodos, loadTodo, PRIORITIES, setCriterionMet, setTodoGroup, setTodoPriority, setTodoStatus, STATUSES, todoFingerprint, todoLocations } from './todos.mjs';

const assetsDir = join(dirname(fileURLToPath(import.meta.url)), 'assets');
const ASSETS = {
  '/page.css': { file: 'page.css', type: 'text/css; charset=utf-8' },
  '/page.js': { file: 'page.js', type: 'text/javascript; charset=utf-8' },
  '/settings.js': { file: 'settings.js', type: 'text/javascript; charset=utf-8' }
};

const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self'",
  "connect-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors * vscode-webview: vscode-file:"
].join('; ');

const MAX_BODY_BYTES = 10_000;
const MAX_HISTORY = 30;
const MAX_QUERY_LENGTH = 200;
const MAX_SEARCH_RESULTS = 20;

// Todo-local image assets. Only raster formats in the todo's own
// `assets/<todoId>/` folder are renderable; everything else fails closed.
const IMAGE_EXTENSIONS = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp' };
const IMAGE_FILENAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*\.(?:png|jpe?g|gif|webp)$/;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_REF_DEPTH = 8;
// O_NOFOLLOW is not defined (or not honored) on every platform; when absent the
// symlink component walk below is the only symlink guard, which is sufficient.
const NOFOLLOW = process.platform === 'win32' ? 0 : (constants.O_NOFOLLOW ?? 0);

/** True when `p` exists and is a symbolic link; missing paths are not symlinks. */
function isSymlink(p) {
  try {
    return lstatSync(p).isSymbolicLink();
  } catch {
    return false;
  }
}

/** Resolve the `assets/<todoId>/` directory for a todo that exists in the workspace. */
function todoAssetDir(todoId, workspaceRoot, rootMode) {
  const filePath = findTodoFile(todoId, workspaceRoot, rootMode);
  if (!filePath) return null;
  const dir = dirname(filePath);
  for (const { base, dirs } of todoLocations(workspaceRoot, rootMode)) {
    if (dirs.includes(dir)) return join(base, 'assets', todoId);
  }
  return null;
}

/**
 * Validate a Markdown image destination against one todo's asset folder and
 * return the canvas-served URL (with the per-instance capability segment), or
 * null when anything is off (unknown todo, traversal, symlink escape,
 * unsupported format, oversized file).
 */
function resolveTodoAsset(workspaceRoot, rootMode, todoId, dest, cap) {
  let ref;
  try {
    ref = String(dest).trim();
  } catch {
    return null;
  }
  if (!ref || ref.length > 500) return null;
  if (ref.startsWith('/') || /^[A-Za-z][A-Za-z0-9+.-]*:/.test(ref)) return null;
  const parts = ref.split('/');
  let depth = 0;
  while (depth < parts.length && (parts[depth] === '.' || parts[depth] === '..')) {
    if (++depth > MAX_REF_DEPTH) return null;
  }
  const rest = parts.slice(depth);
  if (rest.length !== 3 || rest[0] !== 'assets' || rest[1] !== todoId) return null;
  const name = rest[2];
  if (!IMAGE_FILENAME_RE.test(name)) return null;
  const assetDir = todoAssetDir(todoId, workspaceRoot, rootMode);
  if (!assetDir) return null;
  const abs = join(assetDir, name);
  // A symlinked `assets` or `<todoId>` component would redefine the realpath
  // boundary and expose files outside the source-specific todo root; reject
  // every symlink component so the todo root stays the hard boundary.
  const chain = [dirname(assetDir), assetDir, abs];
  if (chain.some(isSymlink)) return null;
  let realAssetDir;
  let realAbs;
  try {
    realAssetDir = realpathSync(assetDir);
    realAbs = realpathSync(abs);
  } catch {
    return null;
  }
  if (!realAbs.startsWith(realAssetDir + sep)) return null;
  let stat;
  try {
    stat = statSync(realAbs);
  } catch {
    return null;
  }
  if (!stat.isFile() || stat.size > MAX_IMAGE_BYTES) return null;
  return `/asset/${cap}/${encodeURIComponent(todoId)}/${encodeURIComponent(name)}`;
}

/** Rewrite `![alt](ref)` image destinations in generated Markdown to served URLs. */
function rewriteDigestImages(content, workspaceRoot, rootMode, cap) {
  return String(content).replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (match, alt, dest) => {
    // Mirror resolveTodoAsset's normalization exactly: only leading "." / ".."
    // segments are stripped, so any other dot segment (or wrong segment count)
    // fails closed instead of being silently canonicalized into a valid ref.
    const parts = dest.split('/');
    let depth = 0;
    while (depth < parts.length && (parts[depth] === '.' || parts[depth] === '..')) {
      if (++depth > MAX_REF_DEPTH) return match;
    }
    const segs = parts.slice(depth);
    if (segs.length !== 3 || segs[0] !== 'assets') return match;
    const url = resolveTodoAsset(workspaceRoot, rootMode, segs[1], dest, cap);
    return url ? `![${alt}](${url})` : match;
  });
}

export function normalizeView(value) {
  if (typeof value === 'string') return { kind: 'todo', todoId: assertTodoId(value) };
  if (value?.kind === 'todo') return { kind: 'todo', todoId: assertTodoId(value.todoId) };
  if (value?.kind === 'group' && typeof value.groupName === 'string' && value.groupName.trim() && value.groupName.length <= 200 && !/[\r\n\0]/.test(value.groupName)) {
    return { kind: 'group', groupName: value.groupName };
  }
  if (value?.kind === 'board' && ['todos', 'code-scanning'].includes(value.scope)) return { kind: 'board', scope: value.scope };
  if (value?.kind === 'digest' && ['todos', 'code-scanning'].includes(value.scope)) return { kind: 'digest', scope: value.scope };
  throw new CanvasError('invalid_input', 'Expected a todo, group, board, or digest selection');
}

// Rejects stale targets so agent navigation reports them instead of showing a missing todo or empty group.
export function assertViewExists(view, workspaceRoot, rootMode = "workspace") {
  if (view.kind === 'todo' && !findTodoFile(view.todoId, workspaceRoot, rootMode)) {
    throw new CanvasError('todo_not_found', `Todo ${view.todoId} not found`);
  }
  if (view.kind === 'group' && !listGroups(workspaceRoot, rootMode).includes(view.groupName)) {
    throw new CanvasError('group_not_found', `Group "${view.groupName}" not found`);
  }
}

export function assertViewSupported(entry, view) {
  if (view.kind === 'board' && !entry.hasBoard) throw new CanvasError('unsupported', 'Board view is not available in this host');
  if (view.kind === 'digest' && !entry.hasDigest) throw new CanvasError('unsupported', 'Digest view is not available in this host');
}

export function normalizeFilters(input, workspaceRoot, rootMode = "workspace") {
  const filters = {};
  if (input?.status !== undefined) {
    if (!STATUSES.includes(input.status)) throw new CanvasError('invalid_input', `status must be one of: ${STATUSES.join(', ')}`);
    filters.status = input.status;
  }
  if (input?.priority !== undefined) {
    if (!PRIORITIES.includes(input.priority)) throw new CanvasError('invalid_input', `priority must be one of: ${PRIORITIES.join(', ')}`);
    filters.priority = input.priority;
  }
  if (input?.group !== undefined) {
    if (typeof input.group !== 'string' || !listGroups(workspaceRoot, rootMode).includes(input.group)) {
      throw new CanvasError('group_not_found', `Group "${input.group}" not found`);
    }
    filters.group = input.group;
  }
  return filters;
}

const viewKey = view => JSON.stringify(view);

// Read-only omnibox search: matches id/title/status/priority case-insensitively and
// returns only safe summary fields. Never mutates navigation state.
export function searchTodos(query, workspaceRoot, rootMode = "workspace") {
  if (typeof query !== 'string' || !query.trim() || query.length > MAX_QUERY_LENGTH) {
    throw new CanvasError('invalid_input', `query must be a non-empty string of at most ${MAX_QUERY_LENGTH} characters`);
  }
  const needle = query.trim().toLowerCase();
  const results = [];
  for (const summary of listTodoSummaries(workspaceRoot, rootMode).values()) {
    const fields = [summary.id, summary.title, summary.status, summary.priority];
    if (fields.some(field => typeof field === 'string' && field.toLowerCase().includes(needle))) {
      results.push({ id: summary.id, title: summary.title, status: summary.status, priority: summary.priority });
      if (results.length >= MAX_SEARCH_RESULTS) break;
    }
  }
  return results;
}

// Moves the cursor to an existing history slot without truncating forward history.
export function selectHistorySlot(entry, index) {
  if (!Number.isInteger(index) || index < 0 || index >= entry.history.length) {
    throw new CanvasError('invalid_input', 'History index is out of range');
  }
  entry.pos = index;
  selectView(entry, entry.history[index], entry.historyReturnTargets[index]);
}

function selectView(entry, view, returnTo) {
  entry.view = view;
  entry.todoId = view.kind === 'todo' ? view.todoId : undefined;
  entry.groupName = view.kind === 'group' ? view.groupName : undefined;
  entry.returnTo = view.kind === 'todo' ? returnTo : undefined;
}

// History stores typed selections, never fabricated todo IDs for groups or boards.
export function navigate(entry, target, returnTo) {
  const view = normalizeView(target);
  if (returnTo !== undefined && returnTo !== null && (returnTo.kind !== 'board' || !['todos', 'code-scanning'].includes(returnTo.scope))) {
    throw new CanvasError('invalid_input', 'Invalid board return target');
  }
  // A return link belongs to this opening of a todo, not to the shared panel.
  const previousBoard = entry.view?.kind === 'board' ? entry.view : undefined;
  const origin = returnTo === undefined ? previousBoard : returnTo;
  const boardReturn = view.kind === 'todo' && origin ? { kind: 'board', scope: origin.scope } : undefined;
  entry.historyReturnTargets ??= [];
  if (viewKey(entry.history[entry.pos]) !== viewKey(view)) {
    entry.history = [...entry.history.slice(0, entry.pos + 1), view].slice(-MAX_HISTORY);
    entry.historyReturnTargets = [...entry.historyReturnTargets.slice(0, entry.pos + 1), boardReturn].slice(-MAX_HISTORY);
    entry.pos = entry.history.length - 1;
  } else {
    entry.historyReturnTargets[entry.pos] = boardReturn;
  }
  selectView(entry, view, boardReturn);
}

export function step(entry, direction) {
  const next = entry.pos + (direction === 'back' ? -1 : 1);
  if (next < 0 || next >= entry.history.length) {
    throw new CanvasError('invalid_input', `Cannot go ${direction}`);
  }
  entry.pos = next;
  selectView(entry, entry.history[next], entry.historyReturnTargets[next]);
}

export function buildNav(entry, workspaceRoot) {
  const summaries = listTodoSummaries(workspaceRoot, entry.rootMode);
  // One entry per history slot, duplicates preserved, so the omnibox can jump by index.
  const historyEntry = (view, index) => {
    if (view.kind === 'board') return { index, kind: 'board', scope: view.scope, title: view.scope === 'code-scanning' ? 'Code Scanning Board' : 'Todos Board', status: 'board' };
    if (view.kind === 'group') return { index, kind: 'group', groupName: view.groupName, title: `Group: ${view.groupName}`, status: 'group' };
    if (view.kind === 'digest') return { index, kind: 'digest', scope: view.scope, title: view.scope === 'code-scanning' ? 'Code Scanning Digest' : 'Task Digest', status: 'digest' };
    return { index, kind: 'todo', id: view.todoId, todoId: view.todoId, title: summaries.get(view.todoId)?.title ?? `Todo ${view.todoId}`, status: summaries.get(view.todoId)?.status ?? 'missing', priority: summaries.get(view.todoId)?.priority ?? 'p3' };
  };
  const back = [];
  for (let i = entry.pos - 1; i >= 0; i--) back.push(historyEntry(entry.history[i], i));
  const forward = [];
  for (let i = entry.pos + 1; i < entry.history.length; i++) forward.push(historyEntry(entry.history[i], i));
  return { canBack: entry.pos > 0, canForward: entry.pos < entry.history.length - 1, back, forward, returnTo: entry.view?.kind === 'board' ? undefined : entry.returnTo };
}

const escapeHtml = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', chunk => {
      data += chunk;
      if (data.length > MAX_BODY_BYTES) {
        reject(new CanvasError('request_too_large', 'Request body too large'));
        req.destroy();
      }
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

function send(res, status, type, body, extraHeaders = {}) {
  res.writeHead(status, {
    'Content-Type': type,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...extraHeaders
  });
  res.end(body);
}

function forbidden(res) {
  send(res, 403, 'text/plain', 'Forbidden');
}

function notFound(res) {
  send(res, 404, 'text/plain', 'Not found');
}

async function readJsonPayload(req) {
  const payload = JSON.parse(await readBody(req));
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new CanvasError('invalid_input', 'Expected an object');
  }
  return payload;
}

function sendError(req, res, path, e) {
  const status = e instanceof CanvasError || e instanceof SyntaxError ? 400 : 500;
  const text = e instanceof Error ? e.message : 'Server error';
  if (req.method === 'GET' && path === '/') {
    // page.js polls /version, so this page recovers once the view changes.
    send(res, status, 'text/html; charset=utf-8', `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/page.css"></head><body><main class="empty"><h1>Agendo Work Session</h1><p class="error" role="alert">${escapeHtml(text)}</p><p id="status-message" role="status" aria-live="polite"></p></main><script src="/page.js"></script></body></html>`, { 'Content-Security-Policy': CSP });
  } else {
    send(res, status, 'text/plain', text);
  }
}

async function serveStaticAsset(res, path) {
  send(res, 200, ASSETS[path].type, readFileSync(join(assetsDir, ASSETS[path].file)));
}

/**
 * One local HTTP server per canvas instance. The page is rendered from the
 * file on every request, so reopening an instance always shows live state.
 */
export function createInstanceServer(workspaceRoot, actions = {}, options = {}) {
  const settingsOnly = options.settingsOnly === true;
  const entry = { todoId: undefined, view: undefined, groupName: undefined, returnTo: undefined, history: [], historyReturnTargets: [], pos: -1, url: '', server: null, filters: {}, workspaceRoot, rootMode: options.rootMode ?? "workspace" };
  // Per-instance capability segment for the /asset route. It is embedded only in
  // URLs the server itself generates from validated todo asset references, so
  // forged or guessed URLs are rejected; loopback Host validation still applies.
  entry.assetCap = randomBytes(16).toString('hex');
  const hasBoard = typeof actions.getBoardSnapshot === 'function' && typeof actions.handleBoardMessage === 'function';
  entry.hasBoard = hasBoard;
  const hasDigest = typeof actions.getDigest === 'function';
  entry.hasDigest = hasDigest;
  // Rootless settings-only mode skips the proposal store and approval
  // controller entirely: there is no todo root to read or write, so no
  // project projection is ever created.
  if (!settingsOnly) {
    entry.proposals = createProposalStore(workspaceRoot);
    entry.approval = createApprovalController({
      proposals: entry.proposals, workspaceRoot, getView: () => entry.view,
      assertWritable: actions.assertWritable
    });
    entry.resetApproval = () => entry.approval.setPolicy({ mode: 'manual' });
    entry.disposeProposals = () => entry.approval.dispose();
  }
  const proposalVersion = () => settingsOnly ? '' : JSON.stringify({
    policy: entry.approval.getPolicy(),
    proposals: entry.todoId ? entry.approval.list(entry.todoId).map(proposal =>
      [proposal.id, proposal.state, proposal.changes.map(change => change.state), proposal.approval]) : []
  });
  let agentPreview;
  const agentState = () => actions.getAgentState?.() ?? { supported: false, status: 'unavailable' };
  const showAskAgent = () => actions.getShowAskAgent?.() !== false;
  // Saved per-status section layouts live in workspace settings; a host without
  // the bridge simply renders the defaults.
  const sectionOrders = async () => {
    try {
      return (await actions.getSectionOrders?.()) ?? {};
    } catch {
      return {};
    }
  };
  const agentSelection = () => ({ view: entry.view, filters: entry.filters });
  const groupMembers = groupName => loadGroupTodos(groupName, workspaceRoot, entry.rootMode).filter(todo =>
    (!entry.filters.status || todo.status === entry.filters.status) &&
    (!entry.filters.priority || todo.priority === entry.filters.priority) &&
    (!entry.filters.group || todo.group === entry.filters.group));
  const agentPrompt = intent => {
    let todos;
    if (entry.view?.kind === 'todo') todos = [loadTodo(entry.todoId, workspaceRoot, entry.rootMode)];
    else if (entry.view?.kind === 'group') {
      todos = groupMembers(entry.groupName);
    } else throw new CanvasError('unsupported', 'Select a todo or group before requesting agent help');
    return buildAgentPrompt({ intent, todos, selection: agentSelection() });
  };
  const boardScope = () => {
    if (!hasBoard || entry.view?.kind !== 'board') throw new CanvasError('unsupported', 'Board view is not available in this host');
    return entry.view.scope;
  };

  // ---------------------------------------------------------------------------
  // Route layers. The createServer callback is a thin dispatcher; each layer
  // owns one concern and stays well under the cognitive complexity budget.
  // ---------------------------------------------------------------------------

  const LOOPBACK_HOST_RE = /^(127\.0\.0\.1|localhost)(:\d+)?$/;
  const SETTINGS_ONLY_ROUTES = new Set(['/settings', '/settings/action', '/settings.js', '/page.css']);
  const WRITE_ROUTES = new Set(['/toggle', '/open', '/nav', '/status', '/priority', '/group', '/edit', '/return-board', '/board-message', '/context', '/search', '/agent/preview', '/agent/send', '/agent/state', '/report/preview', '/report/generate', '/proposals/create', '/proposals/list', '/proposals/apply', '/proposals/reject', '/proposals/policy']);
  const TODO_MUTATION_ROUTES = new Set(['/toggle', '/status', '/priority', '/group', '/edit']);

  // --- GET routes ---

  async function serveVersion(req, res) {
    send(res, 200, 'text/plain', `${viewKey(entry.view)}|${JSON.stringify(entry.filters)}|${todoFingerprint(workspaceRoot, entry.rootMode)}|${proposalVersion()}|${showAskAgent()}`);
  }

  /** Validate the /asset/<cap>/<todoId>/<name> URL; throws CanvasError on any failure. */
  function validateAssetRequest(req, path) {
    const match = /^\/asset\/([^/]+)\/([^/]+)\/([^/]+)$/.exec(path);
    if (!match) throw new CanvasError('invalid_input', 'Unknown asset');
    if (match[1] !== entry.assetCap) throw new CanvasError('invalid_input', 'Unknown asset');
    let todoId;
    let name;
    try {
      todoId = decodeURIComponent(match[2]);
      name = decodeURIComponent(match[3]);
    } catch {
      throw new CanvasError('invalid_input', 'Unknown asset');
    }
    if (!IMAGE_FILENAME_RE.test(name)) throw new CanvasError('invalid_input', 'Unknown asset');
    const assetDir = todoAssetDir(todoId, workspaceRoot, entry.rootMode);
    if (!assetDir) throw new CanvasError('invalid_input', 'Unknown asset');
    const abs = join(assetDir, name);
    // Reject symlinked components (including the `assets` and todo-ID
    // directories) so the source-specific todo root stays the boundary.
    const chain = [dirname(assetDir), assetDir, abs];
    if (chain.some(isSymlink)) throw new CanvasError('invalid_input', 'Unknown asset');
    let realAssetDir;
    let realAbs;
    try {
      realAssetDir = realpathSync(assetDir);
      realAbs = realpathSync(abs);
    } catch {
      throw new CanvasError('invalid_input', 'Unknown asset');
    }
    if (!realAbs.startsWith(realAssetDir + sep)) throw new CanvasError('invalid_input', 'Unknown asset');
    const ext = name.slice(name.lastIndexOf('.')).toLowerCase();
    const type = IMAGE_EXTENSIONS[ext];
    if (!type) throw new CanvasError('invalid_input', 'Unknown asset');
    return { abs, type };
  }

  async function serveAsset(req, res, path) {
    // `<img>` loads send no Origin header, so an absent Origin is valid;
    // a supplied Origin must match the effective local request origin.
    const origin = req.headers.origin;
    if (origin && origin !== `http://${req.headers.host}`) {
      send(res, 403, 'text/plain', 'Forbidden');
      return;
    }
    const { abs, type } = validateAssetRequest(req, path);
    // Single-open descriptor read: fstat the descriptor and send the bytes
    // read from it, so size and content metadata always agree even if the
    // file changes between checks and read.
    let fd;
    try {
      fd = openSync(abs, NOFOLLOW ? constants.O_RDONLY | NOFOLLOW : 'r');
    } catch (err) {
      // Platforms without O_NOFOLLOW fall back to a plain open; the symlink
      // component walk above already rejects symlinked files there.
      if (NOFOLLOW && err?.code === 'EINVAL') fd = openSync(abs, 'r');
      else throw new CanvasError('invalid_input', 'Unknown asset');
    }
    try {
      const stat = fstatSync(fd);
      if (!stat.isFile() || stat.size > MAX_IMAGE_BYTES) throw new CanvasError('invalid_input', 'Unknown asset');
      const chunks = [];
      let remaining = stat.size;
      while (remaining > 0) {
        const buf = Buffer.alloc(Math.min(remaining, 1024 * 1024));
        const n = readSync(fd, buf, 0, buf.length, stat.size - remaining);
        if (n <= 0) break;
        chunks.push(buf.subarray(0, n));
        remaining -= n;
      }
      // Content-Length reflects the bytes actually read from the descriptor,
      // so size and content metadata agree even if the file changed mid-read.
      const sent = Buffer.concat(chunks);
      send(res, 200, type, sent, { 'Content-Length': String(sent.length) });
    } finally {
      closeSync(fd);
    }
  }

  async function serveBoardSnapshot(req, res) {
    const snapshot = await actions.getBoardSnapshot(boardScope());
    send(res, 200, 'application/json', JSON.stringify(snapshot));
  }

  async function serveDigestSnapshot(req, res) {
    if (!hasDigest || entry.view?.kind !== 'digest') throw new CanvasError('unsupported', 'Digest view is not available in this host');
    const digest = await actions.getDigest(entry.view.scope);
    const content = rewriteDigestImages(digest.content ?? '', workspaceRoot, entry.rootMode, entry.assetCap);
    send(res, 200, 'application/json', JSON.stringify({ ...digest, content }));
  }

  async function serveSettings(req, res) {
    let info = {};
    try { info = await actions.getSettingsInfo?.() ?? {}; } catch { /* ignore */ }
    send(res, 200, 'text/html; charset=utf-8', renderSettingsPage(
      settingsOnly ? { ...info, settingsOnly: true } : info,
    ), { 'Content-Security-Policy': CSP });
  }

  function renderSpecialIndex(res) {
    if (entry.view?.kind === 'board') {
      boardScope();
      const nonce = randomBytes(16).toString('hex');
      const boardCsp = `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'self' 'unsafe-inline'; img-src 'self'; connect-src 'self'; frame-ancestors * vscode-webview: vscode-file:;`;
      send(res, 200, 'text/html; charset=utf-8', renderBoardCanvas(entry.view.scope, buildNav(entry, workspaceRoot), nonce, boardCsp), { 'Content-Security-Policy': boardCsp });
      return true;
    }
    if (entry.view?.kind === 'digest') {
      if (!hasDigest) throw new CanvasError('unsupported', 'Digest view is not available in this host');
      const nonce = randomBytes(16).toString('hex');
      const digestCsp = `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'self' 'unsafe-inline'; img-src 'self'; connect-src 'self'; frame-ancestors * vscode-webview: vscode-file:;`;
      send(res, 200, 'text/html; charset=utf-8', renderDigestCanvas(entry.view.scope, buildNav(entry, workspaceRoot), nonce, digestCsp), { 'Content-Security-Policy': digestCsp });
      return true;
    }
    return false;
  }

  async function renderDefaultIndex() {
    const nav = buildNav(entry, workspaceRoot);
    if (!actions.returnToBoard && !hasBoard) nav.returnTo = undefined;
    if (entry.groupName !== undefined) {
      // Group overview view
      return renderGroupCanvas(entry.groupName, groupMembers(entry.groupName), nav, { ...actions, showAskAgent: showAskAgent() }, entry.filters);
    }
    let todo = null;
    let relations = null;
    let groups = [];
    try {
      todo = loadTodo(entry.todoId, workspaceRoot, entry.rootMode);
      relations = getRelations(entry.todoId, workspaceRoot, entry.rootMode);
      groups = listGroups(workspaceRoot, entry.rootMode);
    } catch (e) {
      if (!(e instanceof CanvasError)) throw e;
    }
    const resolveImage = todo
      ? dest => resolveTodoAsset(workspaceRoot, entry.rootMode, todo.id, dest, entry.assetCap)
      : null;
    return renderCanvas(todo, relations, nav, { ...actions, showAskAgent: showAskAgent() }, { groups, proposals: todo ? entry.approval.list(todo.id) : [], policy: entry.approval.getPolicy(), savedOrders: await sectionOrders(), resolveImage });
  }

  async function renderIndex(req, res) {
    if (renderSpecialIndex(res)) return;
    send(res, 200, 'text/html; charset=utf-8', await renderDefaultIndex(), { 'Content-Security-Policy': CSP });
  }

  const GET_HANDLERS = {
    '/version': serveVersion,
    '/board-snapshot': serveBoardSnapshot,
    '/digest-snapshot': serveDigestSnapshot,
    '/settings': serveSettings,
    '/': renderIndex,
    '/page.css': (_req, res, path) => serveStaticAsset(res, path),
    '/page.js': (_req, res, path) => serveStaticAsset(res, path),
    '/settings.js': (_req, res, path) => serveStaticAsset(res, path)
  };

  // --- POST routes ---

  async function serveSettingsAction(req, res) {
    if (req.headers['x-agendo-canvas'] !== '1') {
      forbidden(res);
      return;
    }
    const payload = await readJsonPayload(req);
    if (!actions.handleSettingsAction) throw new CanvasError('unsupported', 'Settings actions are not available in this host');
    const result = await actions.handleSettingsAction(payload);
    send(res, 200, 'application/json', JSON.stringify(result ?? { success: true }));
  }

  async function handleWriteRoute(req, res, path, payload) {
    if (path.startsWith('/proposals/')) return handleProposalRoutes(req, res, path, payload);
    if (path.startsWith('/agent/')) return handleAgentRoutes(req, res, path, payload);
    if (path.startsWith('/report/')) return handleReportRoutes(req, res, path, payload);
    if (TODO_MUTATION_ROUTES.has(path)) return handleTodoMutations(req, res, path, payload);
    return handleTodoMiscRoutes(req, res, path, payload);
  }

  async function handleProposalRoutes(req, res, path, payload) {
    // Revoking automation must remain available even if navigation made the visible page stale.
    if (path === '/proposals/policy' && payload.policy?.mode === 'manual') {
      entry.approval.setPolicy(payload.policy);
      return send(res, 200, 'application/json', JSON.stringify(entry.approval.getPolicy()));
    }
    const todoId = assertTodoId(entry.todoId);
    if (viewKey(normalizeView(payload.view)) !== viewKey(entry.view)) {
      throw new CanvasError('stale_selection', 'Select the proposal target again before reviewing changes');
    }
    if (path === '/proposals/policy') {
      entry.approval.setPolicy(payload.policy);
      return send(res, 200, 'application/json', JSON.stringify(entry.approval.getPolicy()));
    }
    if (path === '/proposals/create') {
      const result = await entry.approval.create({ todoId, changes: payload.changes, requestId: payload.requestId });
      return send(res, 200, 'application/json', JSON.stringify(result));
    }
    if (path === '/proposals/list') {
      const result = { proposals: entry.approval.list(todoId), canApply: typeof actions.assertWritable === 'function', policy: entry.approval.getPolicy() };
      return send(res, 200, 'application/json', JSON.stringify(result));
    }
    if (!entry.proposals.list(todoId).some(proposal => proposal.id === payload.proposalId)) {
      throw new CanvasError('invalid_input', 'No proposal for this selection');
    }
    const result = path === '/proposals/reject'
      ? entry.proposals.reject(payload.proposalId, payload.changeIds)
      : await entry.proposals.apply(payload.proposalId, payload.changeIds, {
        assertWritable: typeof actions.assertWritable === 'function' ? async id => {
          await actions.assertWritable(id);
          if (entry.todoId !== todoId) throw new CanvasError('stale_selection', 'The selected todo changed before application');
        } : undefined
      });
    entry.approval.noteManual(payload.proposalId, path === '/proposals/reject' ? 'rejected' : 'applied');
    return send(res, 200, 'application/json', JSON.stringify(result));
  }

  async function handleAgentRoutes(req, res, path, payload) {
    if (path === '/agent/state') return send(res, 200, 'application/json', JSON.stringify(agentState()));
    if (path === '/agent/preview') return handleAgentPreview(req, res, payload);
    return handleAgentSend(req, res, payload);
  }

  async function handleAgentPreview(req, res, payload) {
    if (!showAskAgent()) throw new CanvasError('unsupported', 'Ask Agent is hidden in Settings');
    if (agentPreview?.status === 'sending') throw new CanvasError('busy', 'A request is already being submitted');
    if (viewKey(normalizeView(payload.view)) !== viewKey(entry.view)) {
      throw new CanvasError('stale_selection', 'The selection changed. Reload and preview again');
    }
    const prompt = agentPrompt(payload.intent);
    agentPreview = {
      requestId: randomBytes(24).toString('hex'), intent: payload.intent, prompt,
      selection: JSON.stringify(agentSelection()), createdAt: Date.now(), status: 'preview'
    };
    return send(res, 200, 'application/json', JSON.stringify({
      requestId: agentPreview.requestId, prompt, state: agentState()
    }));
  }

  async function handleAgentSend(req, res, payload) {
    if (!showAskAgent()) throw new CanvasError('unsupported', 'Ask Agent is hidden in Settings');
    const preview = agentPreview;
    if (!preview || payload.requestId !== preview.requestId) throw new CanvasError('invalid_input', 'Preview this request before sending');
    if (preview.result) return send(res, 200, 'application/json', JSON.stringify(preview.result));
    if (preview.status === 'sending') throw new CanvasError('busy', 'This request is already being submitted');
    if (Date.now() - preview.createdAt > 300_000 || preview.selection !== JSON.stringify(agentSelection()) || preview.prompt !== agentPrompt(preview.intent)) {
      throw new CanvasError('stale_selection', 'The selection or evidence changed. Preview again before sending');
    }
    if (typeof actions.sendAgentRequest !== 'function') {
      return send(res, 200, 'application/json', JSON.stringify({
        success: false, reason: 'unsupported', message: 'Direct sending is unavailable in this host. Use Copy Request.'
      }));
    }
    preview.status = 'sending';
    try {
      const result = await actions.sendAgentRequest({ prompt: preview.prompt });
      // Only a confirmed admission consumes the token; busy/failed sends can be retried explicitly.
      if (result.success) preview.result = result;
      return send(res, 200, 'application/json', JSON.stringify(result));
    } finally {
      preview.status = 'preview';
    }
  }

  async function handleReportRoutes(req, res, path, payload) {
    if (path === '/report/generate') {
      if (!payload?.prompt || typeof payload.prompt !== 'string') {
        throw new CanvasError('invalid_input', 'Report preview required before generation');
      }
      if (typeof actions.sendAgentRequest !== 'function') {
        return send(res, 200, 'application/json', JSON.stringify({
          success: false, reason: 'unsupported', message: 'Direct sending is unavailable in this host. Use Copy Request.'
        }));
      }
      const result = await actions.sendAgentRequest({ prompt: payload.prompt });
      return send(res, 200, 'application/json', JSON.stringify(result));
    }
    // Build a report packet for the current selection (group/filter or period)
    const view = normalizeView(payload?.view ?? entry.view);
    let reportTodos = [];
    if (view.kind === 'group' && view.groupName) {
      const members = loadGroupTodos(view.groupName, workspaceRoot, entry.rootMode).filter(todo =>
        (!entry.filters.status || todo.status === entry.filters.status) &&
        (!entry.filters.priority || todo.priority === entry.filters.priority) &&
        (!entry.filters.group || todo.group === entry.filters.group));
      reportTodos = members.filter(t => t.status === 'completed');
    } else if (view.kind === 'board' && view.scope) {
      const summaries = listTodoSummaries(workspaceRoot, entry.rootMode);
      reportTodos = summaries.filter(t => t.status === 'completed' && t.group === view.scope);
    } else if (view.kind === 'todo' && view.todoId) {
      const todo = loadTodo(view.todoId, workspaceRoot, entry.rootMode);
      reportTodos = todo.status === 'completed' ? [todo] : [];
    }
    const matched = reportTodos.length;
    const included = reportTodos.slice(0, 25);
    const omitted = matched - included.length;
    const prompt = buildAgentPrompt({
      intent: 'report',
      todos: included,
      selection: {
        view: { kind: view.kind, todoId: view.todoId, groupName: view.groupName },
        filters: entry.filters
      }
    });
    return send(res, 200, 'application/json', JSON.stringify({
      matched, included: included.length, omitted, prompt, state: agentState()
    }));
  }

  async function handleTodoMutation(req, path, payload) {
    switch (path) {
      case '/toggle': {
        const todoId = assertTodoId(entry.todoId);
        if (actions.assertWritable) await actions.assertWritable(todoId);
        setCriterionMet(todoId, payload.index, payload.met, workspaceRoot, entry.rootMode);
        return;
      }
      case '/status':
        if (actions.setStatus) await actions.setStatus(assertTodoId(entry.todoId), payload.status);
        else setTodoStatus(entry.todoId, payload.status, workspaceRoot, entry.rootMode);
        return;
      case '/priority':
        if (actions.setPriority) await actions.setPriority(assertTodoId(entry.todoId), payload.priority);
        else setTodoPriority(entry.todoId, payload.priority, workspaceRoot, entry.rootMode);
        return;
      case '/group':
        if (actions.setGroup) await actions.setGroup(assertTodoId(entry.todoId), payload.group);
        else setTodoGroup(entry.todoId, payload.group, workspaceRoot, entry.rootMode);
        return;
      default:
        break;
    }
    const filePath = findTodoFile(entry.todoId, workspaceRoot, entry.rootMode);
    if (!actions.edit || !filePath) throw new CanvasError('unsupported', 'Editing is not available here');
    await actions.edit(filePath);
  }

  async function handleTodoMutations(req, res, path, payload) {
    await handleTodoMutation(req, path, payload);
    return send(res, 200, 'application/json', '{"success":true}');
  }

  async function handleBoardMessage(req, res, payload) {
    const scope = boardScope();
    if (typeof payload.type !== 'string') throw new CanvasError('invalid_input', 'Expected a typed board message');
    await actions.handleBoardMessage(scope, payload);
    return send(res, 200, 'application/json', JSON.stringify({ success: true, view: entry.view }));
  }

  function handleTodoContext(res) {
    const todo = loadTodo(assertTodoId(entry.todoId), workspaceRoot, entry.rootMode);
    const relations = getRelations(entry.todoId, workspaceRoot, entry.rootMode);
    return send(res, 200, 'application/json', JSON.stringify({
      id: todo.id,
      title: todo.title,
      status: todo.status,
      priority: todo.priority,
      group: todo.group,
      description: todo.description,
      criteria: todo.criteria,
      dependencies: relations.dependencies,
      blockedBy: relations.blocked,
      scannerEvidence: todo.scannerEvidence,
      resumeContext: todo.resumeContext,
      validation: todo.validation
    }));
  }

  async function handleReturnBoard(res) {
    if (!entry.returnTo || (!actions.returnToBoard && !hasBoard)) {
      throw new CanvasError('unsupported', 'No board return action is available in this host');
    }
    if (hasBoard) {
      navigate(entry, entry.returnTo);
      return send(res, 200, 'application/json', JSON.stringify({ success: true, view: entry.view }));
    }
    await actions.returnToBoard(entry.returnTo.scope);
    return send(res, 200, 'application/json', JSON.stringify({ success: true }));
  }

  function handleNavigation(payload) {
    if (payload.index !== undefined) {
      selectHistorySlot(entry, payload.index);
      return;
    }
    if (payload.direction !== 'back' && payload.direction !== 'forward') {
      throw new CanvasError('invalid_input', 'direction must be "back" or "forward"');
    }
    step(entry, payload.direction);
  }

  function handleTodoNavigation(payload) {
    const view = normalizeView(payload.view ?? payload.todoId);
    assertViewSupported(entry, view);
    if (view.kind === 'todo' && !findTodoFile(view.todoId, workspaceRoot, entry.rootMode)) {
      throw new CanvasError('todo_not_found', `Todo ${view.todoId} not found`);
    }
    navigate(entry, view);
  }

  async function handleTodoMiscRoutes(req, res, path, payload) {
    if (path === '/board-message') return handleBoardMessage(req, res, payload);
    if (path === '/context') return handleTodoContext(res);
    if (path === '/return-board') return handleReturnBoard(res);
    if (path === '/nav') handleNavigation(payload);
    else if (path === '/search') return send(res, 200, 'application/json', JSON.stringify(searchTodos(payload.query, workspaceRoot, entry.rootMode)));
    else handleTodoNavigation(payload);
    return send(res, 200, 'application/json', '{"success":true}');
  }

  // --- dispatcher and error layer ---

  async function handleGetRequest(req, res, path) {
    if (path.startsWith('/asset/')) return serveAsset(req, res, path);
    const handler = Object.hasOwn(GET_HANDLERS, path) ? GET_HANDLERS[path] : undefined;
    if (handler) return handler(req, res, path);
    notFound(res);
  }

  async function handlePostRequest(req, res, path) {
    if (path === '/settings/action') return serveSettingsAction(req, res);
    if (!WRITE_ROUTES.has(path)) {
      notFound(res);
      return;
    }
    // The custom header forces a CORS preflight, so other web pages cannot trigger writes.
    if (req.headers['x-agendo-canvas'] !== '1') {
      forbidden(res);
      return;
    }
    const payload = await readJsonPayload(req);
    return handleWriteRoute(req, res, path, payload);
  }

  async function route(req, res) {
    const path = (req.url || '/').split('?')[0];
    // Reject requests whose Host is not a loopback name (DNS rebinding guard).
    // The port is not checked because a forwarded port (remote workspaces)
    // differs from the one we listen on.
    if (!LOOPBACK_HOST_RE.test(req.headers.host ?? '')) {
      forbidden(res);
      return;
    }
    // settings-only mode serves just the settings page, its action endpoint,
    // and the static assets those need; every other route 404s so the
    // rootless canvas never exposes todo, board, or proposal state.
    if (settingsOnly && !SETTINGS_ONLY_ROUTES.has(path)) {
      notFound(res);
      return;
    }
    try {
      if (req.method === 'GET') return await handleGetRequest(req, res, path);
      if (req.method === 'POST') return await handlePostRequest(req, res, path);
      notFound(res);
    } catch (e) {
      sendError(req, res, path, e);
    }
  }

  entry.server = createServer((req, res) => {
    void route(req, res);
  });

  entry.server.once('close', () => entry.disposeProposals?.());
  return entry;
}

export async function listen(entry) {
  await new Promise((resolve, reject) => {
    entry.server.once('error', reject);
    entry.server.listen(0, '127.0.0.1', resolve);
  });
  entry.url = `http://127.0.0.1:${entry.server.address().port}/`;
}

/**
 * Close an HTTP server with a bounded timeout so shutdown cannot hang on lingering
 * connections. `server.close()` stops accepting new connections and its callback waits
 * for every open socket to drain; a keep-alive connection from the canvas page (which
 * polls /version every few seconds) can keep a socket active indefinitely. On timeout,
 * `closeAllConnections()` is used when available to close already-accepted sockets so
 * the server handle is released and the host process can exit. Always resolves.
 */
export function closeServer(server) {
  return new Promise((resolve) => {
    let settled = false;
    function settle() {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      resolve();
    }
    server.once('close', settle);
    server.close();
    const timeout = setTimeout(() => {
      if (settled) return;
      // Force-close lingering connections so the server handle is released.
      if (typeof server.closeAllConnections === 'function') {
        server.closeAllConnections();
      }
    }, 5000);
  });
}
