import { CanvasError } from './errors.mjs';
import {
  FILENAME_RE,
  buildFileName,
  isReadyBlocked,
  isValidStatus,
  planTransition,
  PRIORITIES,
  STATUSES,
  TERMINAL_STATUSES,
} from './statusLifecycle.js';
import { existsSync, mkdirSync, openSync, closeSync, fchmodSync, linkSync, readdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, parse, resolve } from 'node:path';
import { createHash, randomBytes } from 'node:crypto';

const TODO_DIRS = ['docs/todos', 'todos'];
const CRITERION_RE = /^(\s*-\s*\[)([ xX])(\])(.+)$/;
const TODO_ID_RE = /^(?:cql-|sq-|fossa-)?\d{3,}$/;
export function assertTodoId(todoId) {
  if (typeof todoId !== 'string' || !TODO_ID_RE.test(todoId)) {
    throw new CanvasError('invalid_todo_id', 'todoId must be an Agendo ID, for example "033" or "cql-001"');
  }
  return todoId;
}

function isQuoted(value) {
  return (value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"));
}

function parseQuotedValue(trimmed) {
  try {
    const decoded = JSON.parse(trimmed);
    if (typeof decoded === 'string') return decoded;
  } catch { /* Also accept ordinary YAML quoted strings. */ }
  return null;
}

function unquote(value) {
  const trimmed = value.trim();
  if (isQuoted(trimmed)) {
    const decoded = parseQuotedValue(trimmed);
    return decoded !== null ? decoded : trimmed.slice(1, -1);
  }
  return trimmed;
}

function parseFrontmatterScalar(value) {
  if (value.startsWith('[') && value.endsWith(']')) {
    return value.slice(1, -1).split(',').map(unquote).filter(Boolean);
  }
  return unquote(value);
}

function parseFrontmatterListItems(lines, index, end) {
  const items = [];
  let consumed = 0;
  while (index + 1 + consumed < end) {
    const item = lines[index + 1 + consumed].match(/^\s+-\s+(\S.*)$/);
    if (!item) break;
    items.push(unquote(item[1]));
    consumed++;
  }
  return { items, consumed };
}

function parseFrontmatter(content) {
  const lines = content.split(/\r?\n/);
  if (lines[0].trim() !== '---') return { frontmatter: {}, body: content };

  const end = lines.findIndex((line, i) => i > 0 && line.trim() === '---');
  if (end === -1) return { frontmatter: {}, body: content };

  const frontmatter = {};
  let skip = 0;
  for (let index = 1; index < end; index++) {
    if (skip > 0) {
      skip--;
      continue;
    }
    const match = lines[index].match(/^(\w+):(.*)$/);
    if (!match) continue;
    let value;
    if (match[2].trim() === '') {
      const { items, consumed } = parseFrontmatterListItems(lines, index, end);
      value = items.length ? items : '';
      skip = consumed;
    } else {
      value = parseFrontmatterScalar(match[2].trim());
    }
    frontmatter[match[1]] = value;
  }
  return { frontmatter, body: lines.slice(end + 1).join('\n') };
}

/**
 * Find the repository whose todos this canvas should show. A project install
 * at <repo>/.github/extensions/<name>/ knows its repo from its own location.
 * A user-level install has no repo of its own, so it starts from the process
 * working directory and walks up to the nearest folder that has a todos folder.
 */
export function resolveWorkspaceRoot(installDir, cwd = process.cwd()) {
  const extensionsDir = dirname(installDir);
  if (basename(extensionsDir) === 'extensions' && basename(dirname(extensionsDir)) === '.github') {
    return dirname(dirname(extensionsDir));
  }
  for (let dir = resolve(cwd); ; dir = dirname(dir)) {
    if (TODO_DIRS.some(todoDir => existsSync(join(dir, todoDir)))) return dir;
    if (dir === parse(dir).root) return resolve(cwd);
  }
}

function frontmatterList(value) {
  let list;
  if (Array.isArray(value)) {
    list = value;
  } else if (typeof value === 'string' && value) {
    list = [value];
  } else {
    list = [];
  }
  return list;
}

function normalizeDependencies(value) {
  return [...new Set(frontmatterList(value).map(String).filter(id => TODO_ID_RE.test(id)))];
}

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf-8'));
  } catch {
    return null;
  }
}

// The `agendo.root` workspace setting, read from .vscode/settings.json (which may contain comments).
function configuredRoot(workspaceRoot) {
  try {
    const text = readFileSync(join(workspaceRoot, '.vscode', 'settings.json'), 'utf-8');
    return text.match(/^"agendo\.root"\s*:\s*"([^"]+)"/m)?.[1] ?? null;
  } catch {
    return null;
  }
}

/** Resolve the primary todo roots without their scanner subdirectories. */
export function todoRootLocations(workspaceRoot, rootMode = "workspace") {
  if (rootMode === "manual") return [workspaceRoot];
  const custom = configuredRoot(workspaceRoot);
  const roots = [...new Set([...(custom ? [custom] : []), ...TODO_DIRS])];
  return roots.map(dir => resolve(workspaceRoot, dir));
}

/** Resolve the configured primary todo root, honoring legacy defaults only when no custom root is set. */
export function primaryTodoRoot(workspaceRoot, rootMode = "workspace") {
  if (rootMode === "manual") return workspaceRoot;
  const custom = configuredRoot(workspaceRoot);
  if (custom) return resolve(workspaceRoot, custom);
  const roots = todoRootLocations(workspaceRoot, rootMode);
  return roots.find(root => existsSync(root)) ?? roots[0];
}

/** Resolve the state-folder names from a `.agendo-config.json` projection, falling back to defaults. */
function folderNames(config) {
  const name = (value, fallback) => (typeof value === 'string' && /^[\w.-]+$/.test(value) ? value : fallback);
  return {
    backlogged: name(config.backloggedFolder, 'backlogged'),
    completed: name(config.completedFolder, 'completed'),
    cancelled: name(config.cancelledFolder, 'cancelled'),
  };
}

/**
 * Every todos root with its state folders. Like the skill, this honors `agendo.root` and the
 * `.agendo-config.json` inside each root (custom folder names), falling back to the defaults.
 *
 * When `rootMode` is `"manual"`, `workspaceRoot` is the todo directory itself (a manually added
 * root), so todos are read directly from it rather than from a `docs/todos` or `todos` subfolder.
 */
export function todoLocations(workspaceRoot, rootMode = "workspace") {
  if (rootMode === "manual") {
    // A manually added root is the todo directory itself; read its
    // `.agendo-config.json` projection and look for todos directly inside it.
    const config = readJson(join(workspaceRoot, '.agendo-config.json')) ?? {};
    const folders = folderNames(config);
    const sourceBases = [workspaceRoot, join(workspaceRoot, 'code-scanning', 'codeql'), join(workspaceRoot, 'code-scanning', 'sonarqube'), join(workspaceRoot, 'code-scanning', 'fossa')];
    return sourceBases.map(sourceBase => ({
      base: sourceBase,
      folders,
      dirs: ['', ...Object.values(folders)].map(sub => join(sourceBase, sub)),
    }));
  }
  return todoRootLocations(workspaceRoot, rootMode).flatMap(base => {
    const config = readJson(join(base, '.agendo-config.json')) ?? {};
    const folders = folderNames(config);
    return [base, join(base, 'code-scanning', 'codeql'), join(base, 'code-scanning', 'sonarqube'), join(base, 'code-scanning', 'fossa')]
      .map(sourceBase => ({ base: sourceBase, folders, dirs: ['', ...Object.values(folders)].map(sub => join(sourceBase, sub)) }));
  });
}

function todoFiles(workspaceRoot, rootMode = "workspace") {
  const files = [];
  for (const { dirs } of todoLocations(workspaceRoot, rootMode)) {
    for (const fullPath of dirs) {
      if (!existsSync(fullPath)) continue;
      for (const name of readdirSync(fullPath)) {
        if (FILENAME_RE.test(name)) files.push(join(fullPath, name));
      }
    }
  }
  return [...new Set(files)];
}

// Cheap change marker over every todo file, so the page reloads when a related todo changes or moves.
export function todoFingerprint(workspaceRoot, rootMode = "workspace") {
  return todoFiles(workspaceRoot, rootMode).map(f => `${f}:${statSync(f).mtimeMs}`).sort((a, b) => a.localeCompare(b)).join('|');
}

export function listTodoSummaries(workspaceRoot, rootMode = "workspace") {
  const byId = new Map();
  const dupes = new Set();
  for (const filePath of todoFiles(workspaceRoot, rootMode)) {
    const nameMatch = basename(filePath).match(FILENAME_RE);
    if (byId.has(nameMatch[1])) {
      dupes.add(nameMatch[1]);
      continue;
    }
    const { frontmatter, body } = parseFrontmatter(readFileSync(filePath, 'utf-8'));
    byId.set(nameMatch[1], {
      id: nameMatch[1],
      filePath,
      title: frontmatter.title || body.match(/^#\s+(\S.*)$/m)?.[1].trim() || `Todo ${nameMatch[1]}`,
      status: nameMatch[2],
      priority: nameMatch[3],
      dependencies: normalizeDependencies(frontmatter.dependencies),
      ambiguous: false
    });
  }
  for (const id of dupes) {
    const existing = byId.get(id);
    if (existing) existing.ambiguous = true;
  }
  return byId;
}

export function getRelations(todoId, workspaceRoot, rootMode = "workspace") {
  assertTodoId(todoId);
  const all = listTodoSummaries(workspaceRoot, rootMode);
  const self = all.get(todoId);
  if (!self) throw new CanvasError('todo_not_found', `Todo ${todoId} not found`);

  const dependencies = self.dependencies.map(id => {
    const dep = all.get(id);
    if (!dep) return { id, missing: true, satisfied: false, ambiguous: false };
    const { title, status, priority } = dep;
    const ambiguous = !!dep.ambiguous;
    return {
      id, title, status, priority,
      filePath: ambiguous ? undefined : dep.filePath,
      satisfied: !ambiguous && TERMINAL_STATUSES.includes(status),
      ambiguous,
      circular: dep.dependencies.includes(todoId)
    };
  });

  const dependents = [...all.values()]
    .filter(t => t.dependencies.includes(todoId))
    .sort((a, b) => a.id.localeCompare(b.id))
    .map(({ id, title, status, priority, filePath, ambiguous }) => ({
      id, title, status, priority, ambiguous,
      filePath: ambiguous ? undefined : filePath,
      active: !TERMINAL_STATUSES.includes(status) && status !== 'backlogged'
    }));

  return {
    blocked: dependencies.some(d => !d.satisfied),
    dependencies,
    dependents
  };
}

// List all unique group names from todos in the workspace.
export function listGroups(workspaceRoot, rootMode = "workspace") {
  const groups = new Set();
  for (const { dirs } of todoLocations(workspaceRoot, rootMode)) {
    for (const fullPath of dirs) {
      visitTodoFiles(fullPath, workspaceRoot, rootMode, todo => {
        if (todo.group) groups.add(todo.group);
      });
    }
  }
  return [...groups].sort((a, b) => a.localeCompare(b));
}

// Visit every loadable todo under a directory, skipping files that fail to load.
function visitTodoFiles(dir, workspaceRoot, rootMode, visitor) {
  if (!existsSync(dir)) return;
  for (const file of readdirSync(dir)) {
    const nameMatch = file.match(FILENAME_RE);
    if (!nameMatch) continue;
    try {
      visitor(loadTodo(nameMatch[1], workspaceRoot, rootMode));
    } catch {
      // Skip files that fail to load
    }
  }
}

// Load all todos that belong to a specific group.
export function loadGroupTodos(groupName, workspaceRoot, rootMode = "workspace") {
  if (typeof groupName !== 'string' || !groupName.trim()) {
    throw new CanvasError('invalid_group', 'groupName must be a non-empty string');
  }
  const members = [];
  for (const { dirs } of todoLocations(workspaceRoot, rootMode)) {
    for (const fullPath of dirs) {
      visitTodoFiles(fullPath, workspaceRoot, rootMode, todo => {
        if (todo.group === groupName) members.push(todo);
      });
    }
  }
  members.sort(compareGroupTodos);
  return members;
}

function compareGroupTodos(a, b) {
  const statusOrder = { 'in-progress': 0, 'pending': 1, 'ready': 2, 'backlogged': 3, 'completed': 4, 'cancelled': 5 };
  const sa = statusOrder[a.status] ?? 6;
  const sb = statusOrder[b.status] ?? 6;
  if (sa !== sb) return sa - sb;
  return a.id.localeCompare(b.id);
}

function scanDirForTodo(dir, todoId, matches) {
  if (!existsSync(dir)) return;
  for (const f of readdirSync(dir)) {
    if (f.startsWith(`${todoId}-`) && FILENAME_RE.test(f)) {
      matches.add(resolve(join(dir, f)));
    }
  }
}

export function findTodoFile(todoId, workspaceRoot, rootMode = "workspace") {
  if (!todoId || !TODO_ID_RE.test(todoId)) return null;
  const matches = new Set();
  for (const { dirs } of todoLocations(workspaceRoot, rootMode)) {
    for (const fullPath of dirs) {
      scanDirForTodo(fullPath, todoId, matches);
    }
  }
  if (matches.size === 0) return null;
  if (matches.size > 1) {
    throw new CanvasError('invalid_input', `Ambiguous todo ID ${todoId}: ${matches.size} files match`);
  }
  return [...matches][0];
}

// Locate a "## Heading" section as [start, end) over raw file lines.
function toggleScanner(line, scanner) {
  if (line.startsWith('<!-- agendo:scan-evidence:start -->')) return true;
  if (line.startsWith('<!-- agendo:scan-evidence:end -->')) return false;
  return scanner;
}

function findSection(lines, heading) {
  let start = -1;
  let scanner = false;
  let fence = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    scanner = toggleScanner(line, scanner);
    if (scanner) continue;
    const marker = line.match(/^(`{3,}|~{3,})/);
    if (marker) {
      fence = updateFence(marker, fence);
      continue;
    }
    if (fence) continue;
    if (start === -1) {
      const headingLine = `## ${heading}`;
      if (line.startsWith(headingLine) && line.length === headingLine.length) start = i;
    } else if (lines[i].startsWith('## ')) {
      return { start, end: i };
    }
  }
  return start === -1 ? null : { start, end: lines.length };
}

function updateFence(marker, fence) {
  if (!fence) return marker[1];
  if (marker[1][0] === fence[0] && marker[1].length >= fence.length) return null;
  return fence;
}

function criterionLineIndices(lines) {
  const range = findSection(lines, 'Acceptance Criteria');
  const indices = [];
  let scanner = false;
  let fence = null;
  if (!range) return indices;
  for (let i = range.start + 1; i < range.end; i++) {
    const line = lines[i].trim();
    if (line.startsWith('<!-- agendo:scan-evidence:start -->')) { scanner = true; continue; }
    if (line.startsWith('<!-- agendo:scan-evidence:end -->')) { scanner = false; continue; }
    if (scanner) continue;
    const marker = line.match(/^(`{3,}|~{3,})/);
    if (marker) {
      fence = updateFence(marker, fence);
      continue;
    }
    if (fence) continue;
    if (!fence && CRITERION_RE.test(lines[i])) indices.push(i);
  }
  return indices;
}

function extractScannerEvidenceFromBlock(scannerBlock) {
  if (!scannerBlock) return null;
  return scannerBlock[1]
    .replace(/<!-- agendo:scan-snapshot\n[\s\S]*?\n-->/g, '')
    .replace(/^\s*## Scanner Evidence\s*/, '')
    .trim() || null;
}

function parseCriteria(bodyLines) {
  return criterionLineIndices(bodyLines).map(index => {
    const match = bodyLines[index].match(CRITERION_RE);
    return { met: match[2].toLowerCase() === 'x', text: match[4].trim() };
  });
}

function parseWorkLog(logText) {
  const workLog = [];
  if (!logText) return workLog;
  let sourceOrder = 0;
  for (const entry of logText.split(/^### /m).filter(e => e.trim())) {
    const [date, ...rest] = entry.split(/\r?\n/);
    const heading = date.trim();
    const timestamp = heading.match(/\b\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})\b/);
    const day = heading.match(/\b\d{4}-\d{2}-\d{2}\b/);
    let sortTime = Number.NEGATIVE_INFINITY;
    if (timestamp) sortTime = Date.parse(timestamp[0]);
    else if (day) sortTime = Date.parse(`${day[0]}T00:00:00Z`);
    workLog.push({ date: heading, content: rest.join('\n').trim(), sortTime, sourceOrder: sourceOrder++ });
  }
  const sortedWorkLog = [...workLog].sort((a, b) => b.sortTime - a.sortTime || a.sourceOrder - b.sourceOrder);
  return sortedWorkLog.map(({ date, content }) => ({ date, content }));
}

function computeValidation(ctx) {
  const {
    filenameStatus,
    frontmatterStatus,
    filenamePriority,
    frontmatterPriority,
    titleIndex,
    criteria,
    bodyLines,
    workLog,
    sectionText,
  } = ctx;
  const validation = [];
  if (filenameStatus && frontmatterStatus && filenameStatus !== frontmatterStatus) {
    validation.push(`status mismatch: filename says "${filenameStatus}" but frontmatter says "${frontmatterStatus}"`);
  }
  if (filenamePriority && frontmatterPriority && filenamePriority !== frontmatterPriority) {
    validation.push(`priority mismatch: filename says "${filenamePriority}" but frontmatter says "${frontmatterPriority}"`);
  }
  if (!filenameStatus && !frontmatterStatus) {
    validation.push('status missing: neither filename nor frontmatter specifies status');
  }
  if (!filenamePriority && !frontmatterPriority) {
    validation.push('priority missing: neither filename nor frontmatter specifies priority');
  }
  if (titleIndex === -1) {
    validation.push('title missing: no "# Title" heading found');
  }
  const status = filenameStatus || frontmatterStatus || 'pending';
  if (['pending', 'in-progress', 'ready'].includes(status) && criteria.length === 0 && !findSection(bodyLines, 'Acceptance Criteria')) {
    validation.push('acceptance criteria missing: active todo has no Acceptance Criteria section');
  }
  if (['in-progress', 'ready'].includes(status) && workLog.length === 0 && !findSection(bodyLines, 'Work Log')) {
    validation.push('work log missing: active todo has no Work Log section');
  }
  if (status === 'in-progress' && !sectionText('Resume Context')) {
    validation.push('resume context missing: in-progress todo has no Resume Context section');
  }
  return validation;
}

function computeTitle(frontmatter, body, todoId) {
  return frontmatter.title || body.match(/^#\s+(\S.*)$/m)?.[1].trim() || `Todo ${todoId}`;
}

export function loadTodo(todoId, workspaceRoot, rootMode = "workspace", { includeMarkdown = false } = {}) {
  assertTodoId(todoId);
  const filePath = findTodoFile(todoId, workspaceRoot, rootMode);
  if (!filePath) {
    throw new CanvasError('todo_not_found', `Todo ${todoId} not found`);
  }

  const markdown = readFileSync(filePath, 'utf-8');
  const { frontmatter, body: rawBody } = parseFrontmatter(markdown);
  const scannerBlock = rawBody.match(/<!-- agendo:scan-evidence:start -->([\s\S]*?)<!-- agendo:scan-evidence:end -->/);
  const scannerEvidence = extractScannerEvidenceFromBlock(scannerBlock);
  // Scanner explanations may contain headings and example checkboxes, not user-owned sections.
  const body = scannerBlock ? rawBody.replace(scannerBlock[0], '') : rawBody;
  const bodyLines = body.split(/\r?\n/);
  const sectionText = heading => {
    const range = findSection(bodyLines, heading);
    return range ? bodyLines.slice(range.start + 1, range.end).join('\n').trim() : null;
  };

  const criteria = parseCriteria(bodyLines);

  // Text under the title before the first section, then the Problem Statement.
  const titleIndex = bodyLines.findIndex(line => /^#\s+/.test(line));
  const firstSection = bodyLines.findIndex((line, i) => i > titleIndex && /^##\s+/.test(line));
  const intro = bodyLines
    .slice(titleIndex + 1, firstSection === -1 ? bodyLines.length : firstSection)
    .join('\n')
    .trim();
  const description = [intro, sectionText('Problem Statement')].filter(Boolean).join('\n\n');

  const workLog = parseWorkLog(sectionText('Work Log'));

  // Filename is authoritative for status and priority; frontmatter is only a fallback.
  const nameMatch = basename(filePath).match(FILENAME_RE);
  const filenameStatus = nameMatch?.[2];
  const filenamePriority = nameMatch?.[3];
  const frontmatterStatus = typeof frontmatter.status === 'string' ? frontmatter.status.toLowerCase() : null;
  const frontmatterPriority = typeof frontmatter.priority === 'string' ? frontmatter.priority.toLowerCase() : null;

  const validation = computeValidation({
    filenameStatus,
    frontmatterStatus,
    filenamePriority,
    frontmatterPriority,
    titleIndex,
    criteria,
    bodyLines,
    workLog,
    sectionText,
  });

  return {
    id: todoId,
    filePath,
    ...(includeMarkdown ? { markdown } : {}),
    criteria,
    workLog,
    description,
    scannerEvidence,
    resumeContext: sectionText('Resume Context'),
    triage: ['Findings', 'Proposed Solutions', 'Recommended Action']
      .map(heading => ({ heading, text: sectionText(heading) }))
      .filter(section => section.text),
    technicalDetails: sectionText('Technical Details'),
    resources: sectionText('Resources'),
    notes: sectionText('Notes'),
    relatedFileWork: sectionText('Related File Work'),
    tags: frontmatterList(frontmatter.tags),
    key: frontmatter.key || undefined,
    parent: frontmatter.parent || undefined,
    children: normalizeDependencies(frontmatter.children),
    epic: frontmatter.epic === 'true',
    supersededBy: frontmatter.superseded_by || undefined,
    title: computeTitle(frontmatter, body, todoId),
    status: filenameStatus || frontmatterStatus || 'pending',
    priority: filenamePriority || frontmatterPriority || 'p3',
    dependencies: normalizeDependencies(frontmatter.dependencies),
    group: frontmatter.group || undefined,
    validation,
    scanIdentity: frontmatter.scan_identity || undefined,
    scanBranch: frontmatter.scan_branch || undefined,
    scan: {
      source: frontmatter.scan_source || undefined,
      scope: frontmatter.scan_scope || undefined,
      grouping: frontmatter.scan_grouping || undefined,
      target: frontmatter.scan_target || undefined,
      refreshedAt: frontmatter.scan_refreshed_at || undefined,
      reviewRequired: frontmatter.scan_review_required === 'true'
    }
  };
}

// Revision: exact content hash + resolved path for optimistic concurrency.
export function getTodoRevision(todoId, workspaceRoot, rootMode = "workspace") {
  assertTodoId(todoId);
  const filePath = findTodoFile(todoId, workspaceRoot, rootMode);
  if (!filePath) {
    throw new CanvasError('todo_not_found', `Todo ${todoId} not found`);
  }
  const content = readFileSync(filePath, 'utf-8');
  return {
    content: createHash('sha256').update(content, 'utf-8').digest('hex'),
    path: filePath
  };
}

// Shared validated criterion-editing operation. Applies a set of {criterionIndex, met} changes
// atomically via temp file + rename, with EOL preservation and an optimistic revision recheck
// performed AFTER temp write and immediately BEFORE rename.
function validateCriterionChanges(changes) {
  if (!Array.isArray(changes) || changes.length === 0) {
    throw new CanvasError('invalid_input', 'changes must be a non-empty array');
  }
  const seen = new Set();
  for (const ch of changes) {
    if (!ch || typeof ch !== 'object' || Array.isArray(ch)) throw new CanvasError('invalid_input', 'Each criterion change must be an object');
    if (seen.has(ch.criterionIndex)) {
      throw new CanvasError('invalid_input', `duplicate criterion index ${ch.criterionIndex}`);
    }
    seen.add(ch.criterionIndex);
    if (!Number.isInteger(ch.criterionIndex) || ch.criterionIndex < 0) {
      throw new CanvasError('invalid_input', `criterionIndex must be a non-negative integer`);
    }
    if (typeof ch.met !== 'boolean') {
      throw new CanvasError('invalid_input', 'met must be a boolean');
    }
  }
}

function readBaselineRevision(filePath) {
  const content = readFileSync(filePath, 'utf-8');
  return {
    content,
    revision: {
      content: createHash('sha256').update(content, 'utf-8').digest('hex'),
      path: filePath
    }
  };
}

function verifyExpectedRevision(expectedRevision, baselineRevision, filePath, todoId) {
  if (!expectedRevision) return;
  if (expectedRevision.path !== filePath) {
    throw new CanvasError('stale_revision', `Todo ${todoId} file has moved`);
  }
  if (expectedRevision.content !== baselineRevision.content) {
    throw new CanvasError('stale_revision', `Todo ${todoId} has changed since revision was captured`);
  }
}

function applyChangesToLines(content, changes, filePath) {
  const separators = content.match(/\r?\n/g) ?? [];
  const lines = content.split(/\r?\n/);
  const criterionLines = criterionLineIndices(lines);
  for (const ch of changes) {
    if (ch.criterionIndex >= criterionLines.length) {
      throw new CanvasError('invalid_index', `Criterion index ${ch.criterionIndex} out of range`);
    }
  }
  const mode = statSync(filePath).mode & 0o777;
  for (const ch of changes) {
    const lineIndex = criterionLines[ch.criterionIndex];
    lines[lineIndex] = lines[lineIndex].replace(CRITERION_RE, `$1${ch.met ? 'x' : ' '}$3$4`);
  }
  const nextContent = lines.map((line, index) => line + (separators[index] ?? '')).join('');
  return { nextContent, lines, criterionLines, mode };
}

// Shared validated criterion-editing operation. Applies a set of {criterionIndex, met} changes
// atomically via temp file + rename, with EOL preservation and an optimistic revision recheck
// performed AFTER temp write and immediately BEFORE rename.
export function applyCriteriaChanges(todoId, changes, workspaceRoot, expectedRevision, rootMode = "workspace") {
  assertTodoId(todoId);
  validateCriterionChanges(changes);

  const filePath = findTodoFile(todoId, workspaceRoot, rootMode);
  if (!filePath) {
    throw new CanvasError('todo_not_found', `Todo ${todoId} not found`);
  }

  const { content, revision: baselineRevision } = readBaselineRevision(filePath);
  verifyExpectedRevision(expectedRevision, baselineRevision, filePath, todoId);

  const { nextContent, lines, criterionLines, mode } = applyChangesToLines(content, changes, filePath);
  const revision = { content: createHash('sha256').update(nextContent, 'utf-8').digest('hex'), path: filePath };

  // Write to a unique crypto-random temp file with exclusive creation (O_EXCL)
  const tempName = `.${basename(filePath)}.tmp.${randomBytes(12).toString('hex')}`;
  const temp = join(dirname(filePath), tempName);
  let fd = null;
  try {
    fd = openSync(temp, 'wx', mode);
    fchmodSync(fd, mode);
    writeFileSync(fd, nextContent, 'utf-8');
    closeSync(fd);
    fd = null;

    // Optimistic final revision recheck: read current file again, compare
    // BEFORE renaming temp over it. No async work between this read and rename.
    const currentContent = readFileSync(filePath, 'utf-8');
    const currentRevision = {
      content: createHash('sha256').update(currentContent, 'utf-8').digest('hex'),
      path: filePath
    };
    if (currentRevision.content !== baselineRevision.content || findTodoFile(todoId, workspaceRoot) !== filePath) {
      throw new CanvasError('stale_revision', `Todo ${todoId} changed during apply`);
    }

    // Atomic rename
    renameSync(temp, filePath);
  } catch (e) {
    if (fd !== null) {
      try { closeSync(fd); } catch { /* ignore */ }
    }
    try { unlinkSync(temp); } catch { /* already gone */ }
    if (e instanceof CanvasError) throw e;
    throw new CanvasError('apply_failed', `Failed to write todo: ${e.message}`);
  }

  return {
    success: true,
    applied: changes.length,
    revision,
    completed: criterionLines.filter(index => lines[index].match(CRITERION_RE)[2].toLowerCase() === 'x').length,
    total: criterionLines.length
  };
}

// Edit only the targeted checkbox line, then replace the file atomically so a
// concurrent reader or the Agendo file watcher never sees a partial write.
export function setCriterionMet(todoId, index, met, workspaceRoot, rootMode = "workspace") {
  const result = applyCriteriaChanges(todoId, [{ criterionIndex: index, met }], workspaceRoot, null, rootMode);
  return {
    success: true,
    message: `Criterion ${index + 1} marked as ${met ? 'met' : 'not met'}`,
    completed: result.completed,
    total: result.total
  };
}

// Rewrite one flow-style frontmatter field, or add it when missing.
function setFrontmatterField(lines, key, value) {
  const end = lines.findIndex((line, i) => i > 0 && line.trim() === '---');
  if (end === -1) {
    throw new CanvasError('invalid_input', 'Malformed frontmatter: missing closing ---');
  }
  const index = lines.findIndex((line, i) => i > 0 && i < end && new RegExp(String.raw`^${key}\s*:`).test(line));
  if (index !== -1) lines[index] = `${key}: ${value}`;
  else lines.splice(end, 0, `${key}: ${value}`);
}

// Resolve the todo location and state folders for a file path.
function resolveTodoLocation(filePath, workspaceRoot, rootMode) {
  const locations = todoLocations(workspaceRoot, rootMode);
  const location = locations.find((l) => l.dirs.includes(dirname(filePath)));
  const folders = location ? location.folders : {
    backlogged: 'backlogged',
    completed: 'completed',
    cancelled: 'cancelled',
  };
  return { location, folders };
}

// Enforce the shared ready gate: an ambiguous dependency is unsatisfied even
// when one copy is terminal.
function enforceReadyGate(todo, all, allTodos, newStatus) {
  if (newStatus !== 'ready') return;
  const blocked = isReadyBlocked(todo.dependencies, allTodos) ||
    todo.dependencies.some((depId) => all.get(depId)?.ambiguous);
  if (blocked) {
    const blockedBy = todo.dependencies.filter((depId) => {
      const dep = all.get(depId);
      return !dep || !TERMINAL_STATUSES.includes(dep.status) || dep.ambiguous;
    }).join(', ');
    throw new CanvasError('invalid_input', `Cannot set to ready: unresolved dependencies ${blockedBy}`);
  }
}

export function setTodoStatus(todoId, newStatus, workspaceRoot, rootMode = "workspace") {
  assertTodoId(todoId);
  if (!isValidStatus(newStatus)) {
    throw new CanvasError('invalid_input', `status must be one of: ${STATUSES.join(', ')}`);
  }
  const filePath = findTodoFile(todoId, workspaceRoot, rootMode);
  if (!filePath) throw new CanvasError('todo_not_found', `Todo ${todoId} not found`);

  const name = basename(filePath);
  const nameMatch = name.match(FILENAME_RE);
  if (!nameMatch) {
    throw new CanvasError('invalid_input', `Todo ${todoId} has an invalid filename`);
  }
  const [, id, oldStatus, priority, description] = nameMatch;
  if (oldStatus === newStatus) return { success: true, message: `Already ${newStatus}`, changed: false };

  const content = readFileSync(filePath, 'utf-8');

  // Derive the todo record and dependency statuses for the shared ready gate.
  const todo = loadTodo(todoId, workspaceRoot, rootMode);
  const all = listTodoSummaries(workspaceRoot, rootMode);
  const allTodos = [...all.values()].map((t) => ({ id: t.id, status: t.status }));
  enforceReadyGate(todo, all, allTodos, newStatus);

  const { location, folders } = resolveTodoLocation(filePath, workspaceRoot, rootMode);

  let plan;
  try {
    plan = planTransition({
      content,
      id,
      status: oldStatus,
      priority,
      description,
      newStatus,
      folders,
    });
  } catch (e) {
    // The core is pure and throws plain Errors (e.g. malformed frontmatter);
    // the canvas adapter surfaces them as actionable CanvasErrors.
    if (e instanceof CanvasError) throw e;
    throw new CanvasError('invalid_input', `Failed to plan transition: ${e.message}`);
  }
  if (!plan) return { success: true, message: `Already ${newStatus}`, changed: false };

  const { newContent, fileName, targetFolder } = plan;
  const targetDir = targetFolder ? join(location.base, targetFolder) : location.base;

  // Atomic temp write + rename + move, mirroring the criteria editor's transaction.
  const temp = join(dirname(filePath), `.${name}.${process.pid}.${Date.now()}.tmp`);
  writeFileSync(temp, newContent, 'utf-8');
  renameSync(temp, filePath);
  if (!existsSync(targetDir)) mkdirSync(targetDir, { recursive: true });
  renameSync(filePath, join(targetDir, fileName));
  return { success: true, message: `Status changed to ${newStatus}`, changed: true, filePath: join(targetDir, fileName) };
}

export function setTodoPriority(todoId, newPriority, workspaceRoot, rootMode = "workspace") {
  assertTodoId(todoId);
  if (!PRIORITIES.includes(newPriority)) {
    throw new CanvasError('invalid_input', `priority must be one of: ${PRIORITIES.join(', ')}`);
  }
  const filePath = findTodoFile(todoId, workspaceRoot, rootMode);
  if (!filePath) throw new CanvasError('todo_not_found', `Todo ${todoId} not found`);

  const name = basename(filePath);
  const [, , status, oldPriority] = name.match(FILENAME_RE) ?? [];
  if (oldPriority === newPriority) return { success: true, message: `Already ${newPriority}`, changed: false };

  const content = readFileSync(filePath, 'utf-8');
  const eol = content.includes('\r\n') ? '\r\n' : '\n';
  let lines = content.split(/\r?\n/);
  if (lines[0].trim() === '---') {
    setFrontmatterField(lines, 'priority', newPriority);
  } else {
    lines.unshift('---', `priority: ${newPriority}`, '---');
  }

  const text = lines.join(eol);
  const slug = name.replace(/^(?:(?:cql|sq|fossa)-)?\d{3,}-[a-z-]+?-p[123]-/, '');
  const target = join(dirname(filePath), `${todoId}-${status}-${newPriority}-${slug}`);

  const temp = join(dirname(filePath), `.${name}.${process.pid}.${Date.now()}.tmp`);
  writeFileSync(temp, text, 'utf-8');
  renameSync(temp, filePath);
  renameSync(filePath, target);
  return { success: true, message: `Priority changed to ${newPriority}`, changed: true, filePath: target };
}

function yamlScalar(value) {
  if (/^[\w.-]+$/.test(value)) return value;
  return JSON.stringify(value);
}

function updateGroupField(lines, trimmed, hasFrontmatter) {
  if (!trimmed) {
    if (hasFrontmatter) {
      const end = lines.findIndex((line, i) => i > 0 && line.trim() === '---');
      if (end !== -1) {
        const groupIndex = lines.findIndex((line, i) => i > 0 && i < end && /^group\s*:/.test(line));
        if (groupIndex !== -1) lines.splice(groupIndex, 1);
      }
    }
  } else if (hasFrontmatter) {
    setFrontmatterField(lines, 'group', yamlScalar(trimmed));
  } else {
    lines.unshift('---', `group: ${yamlScalar(trimmed)}`, '---');
  }
}

export function setTodoGroup(todoId, newGroup, workspaceRoot, rootMode = "workspace") {
  assertTodoId(todoId);
  if (typeof newGroup !== 'string') {
    throw new CanvasError('invalid_input', 'group must be a string');
  }
  const trimmed = newGroup.trim();
  if (newGroup.length > 200) {
    throw new CanvasError('invalid_input', 'group must be at most 200 characters');
  }
  if (/[\r\n\0]/.test(newGroup)) {
    throw new CanvasError('invalid_input', 'group must be a single line');
  }
  const filePath = findTodoFile(todoId, workspaceRoot, rootMode);
  if (!filePath) throw new CanvasError('todo_not_found', `Todo ${todoId} not found`);

  const content = readFileSync(filePath, 'utf-8');
  const lines = content.split(/\r?\n/);
  const hasFrontmatter = lines[0].trim() === '---';
  if (hasFrontmatter && !lines.some((line, i) => i > 0 && line.trim() === '---')) {
    throw new CanvasError('invalid_input', 'Malformed frontmatter: missing closing ---');
  }
  const { frontmatter } = parseFrontmatter(content);
  const currentGroup = typeof frontmatter.group === 'string' ? frontmatter.group : undefined;
  const nextGroup = trimmed || undefined;
  if (currentGroup === nextGroup) {
    return {
      success: true,
      message: nextGroup ? `Already ${nextGroup}` : 'Already cleared',
      changed: false,
    };
  }

  const eol = content.includes('\r\n') ? '\r\n' : '\n';
  updateGroupField(lines, trimmed, hasFrontmatter);

  const text = lines.join(eol);
  const temp = join(dirname(filePath), `.${basename(filePath)}.${process.pid}.${Date.now()}.tmp`);
  writeFileSync(temp, text, 'utf-8');
  renameSync(temp, filePath);
  return { success: true, message: trimmed ? `Group set to ${trimmed}` : 'Group cleared', changed: true, filePath };
}

export { PRIORITIES, STATUSES };

// ---------------------------------------------------------------------------
// Read-side queries. Additive exports only: listTodoSummaries,
// loadTodo, and the write APIs above are unchanged.
// ---------------------------------------------------------------------------

const SNAPSHOT_RE = /<!-- agendo:scan-snapshot\r?\n([\s\S]*?)\r?\n-->/;
const SCANNER_SOURCES = ['codeql', 'sonarqube', 'fossa'];

/**
 * Legacy todos imported before `scan_source` existed in frontmatter carry no
 * provenance field. Their ID namespace is the only reliable signal, so a shared
 * resolver infers the source from the `cql-`, `sq-`, or `fossa-` prefix. Every
 * scanner-aware path (completion verification, source filters, summaries) goes
 * through it so a legacy todo is never silently exempt.
 */
const SCAN_SOURCE_BY_ID_PREFIX = [
  ['cql-', 'codeql'],
  ['sq-', 'sonarqube'],
  ['fossa-', 'fossa'],
];

function resolveScanSource(todoId, frontmatter) {
  const declared = typeof frontmatter?.scan_source === 'string' ? frontmatter.scan_source.trim() : '';
  // A declared but unrecognized value is not silently reinterpreted; it stays
  // unknown so the todo fails closed rather than being attributed to a scanner
  // it was never imported from.
  if (declared) return SCANNER_SOURCES.includes(declared) ? declared : undefined;
  const prefix = SCAN_SOURCE_BY_ID_PREFIX.find(([token]) => todoId.startsWith(token));
  return prefix ? prefix[1] : undefined;
}

/**
 * Validate and return the raw embedded `agendo:scan-snapshot` JSON, or
 * undefined when the block is missing or fails basic shape validation.
 */
function parseScannerSnapshot(content) {
  const match = content.match(SNAPSHOT_RE);
  if (!match) return undefined;
  let snapshot;
  try {
    snapshot = JSON.parse(match[1]);
  } catch {
    return undefined;
  }
  if (snapshot?.version !== 1 || !Array.isArray(snapshot.findings)) return undefined;
  if (typeof snapshot.retrievedAt !== 'string' || !Number.isFinite(Date.parse(snapshot.retrievedAt))) return undefined;
  return snapshot;
}

/**
 * Compact scanner summary from the embedded snapshot. Returns undefined when
 * the block is missing or invalid, so callers omit scanner fields rather than
 * inventing them.
 *
 * Cleared-by-absence counts come only from the importer's persisted
 * `clearedIds` decision. Absence alone is never sufficient: a closed or
 * preserved freshness gate must not be reported as clearance, including on
 * refreshes where the gate stayed closed. Ignored findings are a distinct
 * disposition and are excluded from open and unknown.
 */
function summarizeScannerSnapshot(content) {
  const snapshot = parseScannerSnapshot(content);
  if (!snapshot) return undefined;
  const findings = snapshot.findings.filter((f) => f && typeof f.id === 'string');
  const returned = findings.filter((f) => f.returned === true);
  const ignored = returned.filter((f) => f.ignored === true);
  const resolved = returned.filter((f) => f.resolved === true && f.ignored !== true);
  const open = returned.filter((f) => f.resolved === false && f.ignored !== true);
  const cleared = establishedClearance(snapshot);
  const clearedByAbsence = absentFindings(snapshot).filter((f) => cleared.has(f.id)).length;
  return {
    source: typeof snapshot.source === 'string' ? snapshot.source : undefined,
    retrievedAt: snapshot.retrievedAt,
    analyzedAt: typeof snapshot.analyzedAt === 'string' ? snapshot.analyzedAt : undefined,
    revision: typeof snapshot.revision === 'string' ? snapshot.revision : undefined,
    findings: {
      total: findings.length,
      returned: returned.length,
      resolved: resolved.length,
      ignored: ignored.length,
      open: open.length,
      unknown: findings.length - resolved.length - open.length - ignored.length - clearedByAbsence,
      clearedByAbsence,
    },
  };
}

/** Findings the latest retrieval did not report. */
function absentFindings(snapshot) {
  return snapshot.findings.filter((f) => f && f.returned !== true);
}

/**
 * The importer's authoritative clearance decision for this snapshot. Absent
 * findings not listed here are unknown, not cleared: a closed or preserved
 * freshness gate establishes nothing new.
 */
function establishedClearance(snapshot) {
  return new Set(Array.isArray(snapshot.clearedIds) ? snapshot.clearedIds : []);
}

/**
 * Full per-todo records for a root: the fields bounded listings need, plus a
 * scanner summary when the file carries a valid snapshot. Duplicate IDs are
 * collapsed like listTodoSummaries (first file wins, marked ambiguous);
 * file order is sorted for deterministic results.
 */
export function listTodoRecords(workspaceRoot, rootMode = "workspace") {
  const byId = new Map();
  const dupes = new Set();
  for (const filePath of todoFiles(workspaceRoot, rootMode).sort((a, b) => a.localeCompare(b))) {
    const nameMatch = basename(filePath).match(FILENAME_RE);
    if (!nameMatch) continue;
    if (byId.has(nameMatch[1])) {
      dupes.add(nameMatch[1]);
      continue;
    }
    const record = readTodoRecord(filePath, nameMatch);
    if (record) byId.set(nameMatch[1], record);
  }
  for (const id of dupes) {
    const existing = byId.get(id);
    if (existing) existing.ambiguous = true;
  }
  return byId;
}

function readTodoRecord(filePath, nameMatch) {
  let content;
  try {
    content = readFileSync(filePath, 'utf-8');
  } catch {
    return undefined;
  }
  const { frontmatter, body } = parseFrontmatter(content);
  const scannerBlock = body.match(/<!-- agendo:scan-evidence:start -->([\s\S]*?)<!-- agendo:scan-evidence:end -->/);
  const userBody = scannerBlock ? body.replace(scannerBlock[0], '') : body;
  const criteria = parseHumanCriteria(userBody.split(/\r?\n/));
  const scanSource = resolveScanSource(nameMatch[1], frontmatter);
  return {
    id: nameMatch[1],
    filePath,
    title: frontmatter.title || body.match(/^#\s+(\S.*)$/m)?.[1].trim() || `Todo ${nameMatch[1]}`,
    status: nameMatch[2],
    priority: nameMatch[3],
    group: typeof frontmatter.group === 'string' && frontmatter.group.trim() ? frontmatter.group.trim() : undefined,
    tags: frontmatterList(frontmatter.tags),
    dependencies: normalizeDependencies(frontmatter.dependencies),
    criteriaProgress: { met: criteria.filter((c) => c.met).length, total: criteria.length },
    firstUnmetCriterion: criteria.find((c) => !c.met)?.text,
    scanSource,
    scanner: SCANNER_SOURCES.includes(scanSource) ? summarizeScannerSnapshot(content) : undefined,
    ambiguous: false,
  };
}

function matchesFilters(record, filters) {
  if (filters.source !== undefined && record.scanSource !== filters.source) return false;
  if (filters.status !== undefined && record.status !== filters.status) return false;
  if (filters.priority !== undefined && record.priority !== filters.priority) return false;
  if (filters.group !== undefined && record.group !== filters.group) return false;
  return true;
}

/**
 * Shared filtered, deterministically ordered query over a root's todos.
 * Filter values are validated here as well as at the MCP schema layer, so
 * both entry points surface the same stable `invalid_input` errors.
 * Returns `{ items, total, count }`; `total` is the filtered total across
 * all pages and `count` is the current page size.
 */
export function queryTodos(workspaceRoot, rootMode = "workspace", { filters = {}, offset = 0, limit = 20 } = {}) {
  validateTodoFilters(filters);
  const records = [...listTodoRecords(workspaceRoot, rootMode).values()]
    .filter((record) => matchesFilters(record, filters))
    .sort((a, b) => a.id.localeCompare(b.id));
  const total = records.length;
  const start = Math.max(0, Math.min(Number.isFinite(offset) ? offset : 0, total));
  const end = Math.min(start + Math.max(1, limit), total);
  return { items: records.slice(start, end), total, count: end - start };
}

function validateTodoFilters(filters) {
  const enumFilters = [
    ['source', SCANNER_SOURCES],
    ['status', STATUSES],
    ['priority', PRIORITIES],
  ];
  for (const [name, values] of enumFilters) {
    const value = filters[name];
    if (value !== undefined && !values.includes(value)) {
      throw new CanvasError('invalid_input', `${name} must be one of: ${values.join(', ')}`);
    }
  }
  const group = filters.group;
  if (group !== undefined && (typeof group !== 'string' || !group.trim() || group.length > 200)) {
    throw new CanvasError('invalid_input', 'group must be a non-empty string of at most 200 characters');
  }
}

// ---------------------------------------------------------------------------
// Guarded structured batch writes. Per-todo atomic: one content
// rewrite per item, plus an optional lifecycle move. The extension importer
// owns scanner reconciliation; this layer never starts a scan or re-reconciles
// findings — it only reads the persisted snapshot to decide completion
// eligibility.
// ---------------------------------------------------------------------------

const MAX_CRITERIA_CHANGES = 100;

/**
 * Findings that still block completion, mirroring the canonical importer
 * semantics: a finding is cleared when it is returned and resolved, or when it
 * is explicitly ignored, or when it is absent and listed in the importer's
 * persisted `clearedIds`. Everything else — including absent findings under a
 * closed or preserved freshness gate — blocks.
 */
function blockingFindings(snapshot) {
  const cleared = establishedClearance(snapshot);
  return snapshot.findings.filter((f) => {
    if (f.returned) return f.ignored !== true && f.resolved !== true;
    return !cleared.has(f.id);
  });
}

// ---------------------------------------------------------------------------
// Consolidated branch sidecar (guarded completion only).
//
// A consolidated todo persists every scanner lane in an additive
// `agendo:scan-branches` container; the v1 snapshot block remains the
// authoritative record for the most recently imported lane only. Guarded
// completion must aggregate across every persisted lane, or a cleared primary
// lane can mask an open sibling lane. The container is validated here so the
// standalone canvas and MCP paths share one fail-closed implementation.
// ---------------------------------------------------------------------------

const VERSION_SUFFIX = /^\d+(?:\.\d+)*(?:[-+][0-9A-Za-z.]+)?$/;
const BRANCHES_MARKER = '<!-- agendo:scan-branches';
const BRANCHES_CONTAINER_RE = /<!-- agendo:scan-branches\r?\n([\s\S]*?)\r?\n-->/g;

/**
 * Canonical consolidation target for a scanner lane. FOSSA package lanes are
 * keyed by `manager:name@version`; consolidation strips the trailing version so
 * all versions collapse onto one todo. Other sources/groupings are no-ops.
 */
function consolidatedScanningTarget(source, grouping, target) {
  if (source !== 'fossa' || grouping !== 'package') return target;
  const separator = target.lastIndexOf('@');
  if (separator <= 0) return target;
  const suffix = target.slice(separator + 1);
  if (!VERSION_SUFFIX.test(suffix)) return target;
  const head = target.slice(0, separator);
  if (!head || head.endsWith('/')) return target;
  return head;
}

/**
 * Collision-free lane key decoder. The default lane (no branch) is the bare
 * literal `default`; named lanes are prefixed `b:` with `:` and `\` escaped.
 * Returns undefined for the default lane, the branch string for named lanes, or
 * null when the key is not decodable.
 */
function decodeBranchKey(key) {
  if (key === 'default') return undefined;
  if (!key.startsWith('b:')) return null;
  let branch = '';
  let index = 2;
  while (index < key.length) {
    const character = key[index];
    if (character === '\\') {
      const next = key[index + 1];
      if (next !== '\\' && next !== ':') return null;
      branch += next;
      index += 2;
      continue;
    }
    branch += character;
    index += 1;
  }
  return branch;
}

/**
 * Validate one persisted lane against the expected provenance and the set of
 * already-seen branch IDs. Returns `{ lane }` on success or `{ invalid }` with
 * a human-readable reason when the lane is malformed, duplicated, or
 * inconsistent. Each lane snapshot carries the same basic v1 shape as the
 * primary snapshot.
 */
/**
 * Shape checks for a lane entry that must run before the key and snapshot
 * checks in validateScannerLane. Returns the reason string when the lane fails
 * any check, otherwise undefined.
 */
function scannerLaneShapeIssue(lane) {
  if (
    !lane || typeof lane !== 'object' || Array.isArray(lane) ||
    typeof lane.key !== 'string' || !('branch' in lane) ||
    !lane.snapshot || typeof lane.snapshot !== 'object' || Array.isArray(lane.snapshot)
  ) {
    return 'Consolidated branch lane is malformed.';
  }
  const key = lane.key;
  const incomplete = lane.incomplete;
  if (incomplete !== undefined && typeof incomplete !== 'boolean') {
    return `Consolidated branch lane "${key}" has an invalid incomplete flag.`;
  }
  if (decodeBranchKey(key) === null) {
    return `Consolidated branch lane key "${key}" is not decodable.`;
  }
  const laneBranch = lane.branch === null ? undefined : lane.branch;
  if (laneBranch !== undefined && typeof laneBranch !== 'string') {
    return `Consolidated branch lane "${key}" has an invalid branch value.`;
  }
  return undefined;
}

/**
 * Validate the persisted snapshot of a lane against the lane's own branch and
 * the v1 snapshot shape. Returns the reason string when the snapshot fails,
 * otherwise undefined.
 */
function scannerSnapshotIssue(key, laneBranch, snapshot) {
  if (snapshot.branch !== laneBranch) {
    return `Consolidated branch lane "${key}" disagrees with its snapshot branch.`;
  }
  if (
    snapshot.version !== 1 ||
    typeof snapshot.source !== 'string' ||
    typeof snapshot.scope !== 'string' ||
    typeof snapshot.grouping !== 'string' ||
    typeof snapshot.target !== 'string' ||
    !Array.isArray(snapshot.findings) ||
    typeof snapshot.retrievedAt !== 'string' ||
    !Number.isFinite(Date.parse(snapshot.retrievedAt)) ||
    !snapshot.findings.every((f) => f && typeof f.id === 'string' && typeof f.returned === 'boolean')
  ) {
    return `Consolidated branch lane "${key}" failed snapshot validation.`;
  }
  return undefined;
}

/**
 * Cross-check a lane snapshot against the expected provenance. Returns the
 * reason string on the first mismatch, otherwise undefined.
 */
function scannerExpectedIssue(key, snapshot, expected, expectedTarget) {
  if (!expected) return undefined;
  if (expected.source !== undefined && snapshot.source !== expected.source) {
    return `Consolidated branch lane "${key}" has a mismatched scanner source.`;
  }
  if (expected.grouping !== undefined && snapshot.grouping !== expected.grouping) {
    return `Consolidated branch lane "${key}" has a mismatched grouping.`;
  }
  if (expected.scope !== undefined && snapshot.scope !== expected.scope) {
    return `Consolidated branch lane "${key}" has a mismatched scope.`;
  }
  if (
    expected.target !== undefined && expectedTarget !== undefined &&
    consolidatedScanningTarget(expected.source, expected.grouping, snapshot.target) !== expectedTarget
  ) {
    return `Consolidated branch lane "${key}" has a mismatched target.`;
  }
  return undefined;
}

function validateScannerLane(lane, expected, expectedTarget, seen) {
  const shapeIssue = scannerLaneShapeIssue(lane);
  if (shapeIssue) return { invalid: shapeIssue };

  const key = lane.key;
  const incomplete = lane.incomplete;
  const decoded = decodeBranchKey(key);
  const laneBranch = lane.branch === null ? undefined : lane.branch;
  if (decoded !== laneBranch) {
    return { invalid: `Consolidated branch lane key "${key}" does not match its branch value.` };
  }
  const branchId = JSON.stringify(decoded ?? null);
  if (seen.has(branchId)) {
    return { invalid: `Duplicate consolidated branch lane "${key}" for branch "${decoded ?? 'default'}".` };
  }
  seen.add(branchId);

  const snapshot = lane.snapshot;
  const snapshotIssue = scannerSnapshotIssue(key, laneBranch, snapshot);
  if (snapshotIssue) return { invalid: snapshotIssue };

  const expectedIssue = scannerExpectedIssue(key, snapshot, expected, expectedTarget);
  if (expectedIssue) return { invalid: expectedIssue };

  return { lane: { snapshot, ...(incomplete === undefined ? {} : { incomplete }) } };
}

/**
 * Read and validate the additive branch sidecar. Returns undefined when the
 * todo carries no marker (the common legacy case), `{ lanes }` when valid, or
 * `{ invalid: reason }` when malformed, duplicated, unclosed, or missing the
 * primary lane — the guarded completion path fails closed on all of these so a
 * corrupt or truncated container can never fall back to a cleared primary.
 *
 * Marker presence is detected independently of the closing delimiter: a sidecar
 * that is present but unclosed must not be silently treated as absent.
 */
function readScannerBranchContainer(raw, expected, primary) {
  const markerCount = raw.split(BRANCHES_MARKER).length - 1;
  if (markerCount === 0) return undefined;
  if (markerCount > 1) {
    return { invalid: 'Duplicate consolidated branch containers; remove the extra block.' };
  }
  const matches = [...raw.matchAll(BRANCHES_CONTAINER_RE)];
  if (matches.length === 0) {
    return { invalid: 'Consolidated branch container is malformed or unclosed.' };
  }
  let container;
  try {
    container = JSON.parse(matches[0][1]);
  } catch {
    return { invalid: 'Consolidated branch container is not valid JSON.' };
  }
  if (!container || typeof container !== 'object' || Array.isArray(container) || container.version !== 1) {
    return { invalid: 'Consolidated branch container is missing or has an unsupported version.' };
  }
  if (!Array.isArray(container.lanes) || container.lanes.length === 0) {
    return { invalid: 'Consolidated branch container has no lanes.' };
  }
  const expectedTarget = expected?.target !== undefined
    ? consolidatedScanningTarget(expected.source, expected.grouping, expected.target)
    : undefined;
  const seen = new Set();
  const lanes = [];
  for (const lane of container.lanes) {
    const result = validateScannerLane(lane, expected, expectedTarget, seen);
    if (result.invalid) return result;
    lanes.push(result.lane);
  }
  // Cross-check: a consolidated sidecar must include the primary lane. When the
  // primary snapshot is available but no lane matches its branch, a lane was
  // lost and the remaining evidence cannot be trusted to establish clearance.
  if (primary) {
    const primaryBranch = primary.branch;
    const hasPrimaryLane = lanes.some((lane) => (lane.snapshot.branch ?? undefined) === primaryBranch);
    if (!hasPrimaryLane) {
      return { invalid: 'Consolidated branch container is missing the primary lane; restore it before completing.' };
    }
  }
  return { lanes };
}

/**
 * Blocking findings aggregated across every persisted lane. Mirrors the
 * importer's cross-lane semantics: open or unknown findings in any lane block
 * completion; ignored, resolved, and explicitly cleared findings do not. An
 * incomplete lane (HTTP 202) reports every finding as unknown.
 */
function crossLaneBlockingFindings(lanes) {
  const ids = new Set();
  for (const lane of lanes) {
    if (lane.incomplete === true) {
      for (const finding of lane.snapshot.findings) ids.add(finding.id);
      continue;
    }
    for (const finding of blockingFindings(lane.snapshot)) ids.add(finding.id);
  }
  return [...ids];
}

/** Expected provenance for lane validation, derived from the todo's own
 *  frontmatter. Missing fields are not compared rather than guessed. */
function expectedProvenance(scanSource, frontmatter) {
  const field = (name) => {
    const value = frontmatter[name];
    return typeof value === 'string' && value.trim() ? value.trim() : undefined;
  };
  return {
    source: scanSource,
    scope: field('scan_scope'),
    grouping: field('scan_grouping'),
    target: field('scan_target'),
  };
}

/**
 * Importer-generated acceptance criteria (see the extension's code-scanning
 * service). Scanner clearance satisfies these gates, so they never block the
 * ready→completed transition; only user-authored criteria do.
 */
const GENERATED_CRITERION_TEXTS = new Set([
  'Scan findings are resolved and cleared by the latest scanner results',
  'Review each finding and address or document its disposition',
  'Verify changes with local tests',
  'Verify changes with tests and a new scan',
]);

/**
 * Completion prerequisites for a ready todo. Open or unknown scanner findings
 * and any unmet user-authored criterion block the ready→completed transition.
 * Importer-generated verification criteria are satisfied by scanner clearance
 * and are never counted as blockers.
 */
function completionBlockers(todoId, todo, criteria) {
  const blockers = [];
  if (todo.status !== 'ready') {
    blockers.push({ code: 'not_ready', message: `Todo ${todoId} is "${todo.status}", not ready` });
  }
  const scannerTodo = SCANNER_SOURCES.includes(todo.scanSource);
  const unmet = criteria.filter(
    (criterion) => !criterion.met && !(scannerTodo && GENERATED_CRITERION_TEXTS.has(criterion.text)),
  );
  if (unmet.length > 0) {
    const index = criteria.indexOf(unmet[0]) + 1;
    blockers.push({ code: 'unmet_criterion', message: `Criterion ${index} unmet: ${unmet[0].text}` });
  }
  if (SCANNER_SOURCES.includes(todo.scanSource)) {
    if (todo.branches?.invalid !== undefined) {
      // Fail closed: the persisted container is corrupt or inconsistent, so
      // lane evidence cannot be trusted to establish clearance.
      blockers.push({ code: 'unverified_scanner_findings', message: todo.branches.invalid });
    } else if (todo.branches?.lanes) {
      const incompleteLane = todo.branches.lanes.find((lane) => lane.incomplete === true);
      const blockedFindings = crossLaneBlockingFindings(todo.branches.lanes);
      if (incompleteLane) {
        blockers.push({
          code: 'unverified_scanner_findings',
          message: `Branch lane "${incompleteLane.snapshot.branch ?? 'default'}" is incomplete (scan in progress); findings cannot be verified`,
        });
      } else if (blockedFindings.length > 0) {
        blockers.push({
          code: 'unverified_scanner_findings',
          message: `${blockedFindings.length} open or unknown finding(s): ${blockedFindings.join(', ')}`,
        });
      }
    } else if (!todo.scanner) {
      blockers.push({ code: 'unverified_scanner_findings', message: `No scanner snapshot persisted for ${todoId}; findings are unknown` });
    } else {
      const blockedFindings = blockingFindings(todo.scanner);
      if (blockedFindings.length > 0) {
        blockers.push({
          code: 'unverified_scanner_findings',
          message: `${blockedFindings.length} open or unknown finding(s): ${blockedFindings.map((f) => f.id).join(', ')}`,
        });
      }
    }
  }
  return blockers;
}

function validateDesiredCriteria(changes, criteriaCount) {
  if (changes.length > MAX_CRITERIA_CHANGES) {
    throw new CanvasError('invalid_input', `at most ${MAX_CRITERIA_CHANGES} criterion changes per todo`);
  }
  const seen = new Set();
  for (const change of changes) {
    if (!change || typeof change !== 'object') throw new CanvasError('invalid_input', 'Each criterion change must be an object');
    if (seen.has(change.criterionIndex)) {
      throw new CanvasError('invalid_input', `duplicate criterion index ${change.criterionIndex}`);
    }
    seen.add(change.criterionIndex);
    if (!Number.isInteger(change.criterionIndex) || change.criterionIndex < 0 || change.criterionIndex >= criteriaCount) {
      throw new CanvasError('invalid_index', `criterion index ${change.criterionIndex} out of range`);
    }
    if (typeof change.met !== 'boolean') {
      throw new CanvasError('invalid_input', 'met must be a boolean');
    }
  }
}

function isScannerManagedCriterion(lines, lineIndex) {
  return scannerManagedLineSet(lines).has(lineIndex);
}

/**
 * Line indices inside the importer-generated `### Findings` / `### End Findings`
 * block within Acceptance Criteria. These rows are scanner state, not human
 * criteria: they must not be counted in listing totals or completion
 * eligibility, and must not be editable through update_todos.
 */
function scannerManagedLineSet(lines) {
  const indices = new Set();
  const range = findSection(lines, 'Acceptance Criteria');
  if (!range) return indices;
  let inBlock = false;
  for (let index = range.start + 1; index < range.end; index++) {
    const heading = lines[index].trim();
    if (heading === '### Findings') inBlock = true;
    else if (heading === '### End Findings') inBlock = false;
    else if (inBlock) indices.add(index);
  }
  return indices;
}

/** Criteria parsed with scanner-generated finding rows excluded. */
function parseHumanCriteria(lines) {
  const managed = scannerManagedLineSet(lines);
  return criterionLineIndices(lines)
    .filter((index) => !managed.has(index))
    .map((index) => {
      const match = lines[index].match(CRITERION_RE);
      return { met: match[2].toLowerCase() === 'x', text: match[4].trim() };
    });
}

function appendWorkLogEntry(lines, update) {
  const token = `req:${update.key}`;
  const entry = [`### ${new Date().toISOString()}`, '', update.summary, '', token];
  const range = findSection(lines, 'Work Log');
  if (range) {
    lines.splice(range.end, 0, '', ...entry, '');
  } else {
    lines.push('', '## Work Log', '', ...entry);
  }
}

/**
 * True when the idempotency token appears as a standalone line inside a
 * parsed work-log entry. Scoped to the Work Log section (not arbitrary
 * document text) and matched exactly to avoid false substring positives.
 */
function workLogHasToken(lines, token) {
  const range = findSection(lines, 'Work Log');
  if (!range) return false;
  return parseWorkLog(lines.slice(range.start + 1, range.end).join('\n'))
    .some((entry) => entry.content.split('\n').some((line) => line.trim() === token));
}

/**
 * Write `content` to `finalPath` atomically: temp file created in the
 * destination directory with the source file's mode, chmod'd to match, then a
 * single rename to the final path. When the todo moved folders the previous
 * path is unlinked afterward. Any failure unlinks the temp file, so a failed
 * write never leaves a stray artifact or a mismatched name/frontmatter pair.
 */
function writeTodoFileAtomically(sourcePath, finalPath, content, mode) {
  const destDir = dirname(finalPath);
  if (!existsSync(destDir)) mkdirSync(destDir, { recursive: true });
  const temp = join(destDir, `.${basename(finalPath)}.${process.pid}.${Date.now()}.tmp`);
  let fd = null;
  try {
    fd = openSync(temp, 'wx', mode);
    fchmodSync(fd, mode);
    writeFileSync(fd, content, 'utf-8');
    closeSync(fd);
    fd = null;
    renameSync(temp, finalPath);
    if (finalPath !== sourcePath) {
      try { unlinkSync(sourcePath); } catch { /* already gone */ }
    }
  } catch (error) {
    if (fd !== null) { try { closeSync(fd); } catch { /* ignore */ } }
    try { unlinkSync(temp); } catch { /* already gone */ }
    throw error;
  }
}

// ---------------------------------------------------------------------------
// Root-scoped todo creation.
//
// Creation is server-owned: the caller supplies content fields only; the ID,
// status, and filename are derived here. Allocation scans every todo location
// inside the selected root (never unrelated registered roots) for bare numeric
// IDs. Each ID is reserved via an atomic claim file carrying the idempotency
// identity (canonical payload hash + key hash), published by exclusive temp
// write + hard link so it is never partially visible. A concurrent creator
// with the same identity polls for the winner's todo and fails closed with
// `create_in_progress` if it does not appear; a different identity advances to
// the next ID. Publication is atomic without overwriting: a temp file is
// written with exclusive `wx` creation and hard-linked to the final path, so
// an existing destination fails with EEXIST instead of being replaced. The
// winner releases its claim once the published todo reserves the ID.
// An abandoned claim (crashed creator) blocks its ID until
// manually cleared — there is no TTL-based automatic reclamation, because
// safe reclaim requires fencing that the filesystem primitives cannot
// provide. Idempotency persists only
// SHA-256 hashes of the caller's key and canonical payload, never raw values.
// ---------------------------------------------------------------------------

const CREATE_MAX_RETRIES = 5;
const CREATE_BARE_ID_RE = /^\d{3,}$/;
const TAG_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CREATE_LOCK_DIR = '.agendo-create-locks';

function sha256(value) {
  return createHash('sha256').update(value, 'utf-8').digest('hex');
}

/**
 * Idempotency identity: the canonical payload hash plus the key mode. Two
 * requests share an identity when both hashes match, including null vs null
 * for unkeyed requests. Distinct explicit keys produce distinct identities so
 * intentional duplicates are never confused with retries.
 */
function createIdentity(input) {
  return {
    payloadHash: sha256(canonicalCreatePayload(input)),
    keyHash: input.idempotencyKey !== undefined ? sha256(input.idempotencyKey) : null,
  };
}

function identityMatches(a, b) {
  return a.payloadHash === b.payloadHash && a.keyHash === b.keyHash;
}

function invalidCreate(message) {
  throw new CanvasError('invalid_input', message);
}

function normalizeTags(tags) {
  if (tags === undefined) return [];
  if (!Array.isArray(tags)) invalidCreate('tags must be an array');
  if (tags.length > 20) invalidCreate('at most 20 tags');
  const seen = new Set();
  tags.forEach((tag) => {
    addNormalizedTag(seen, tag);
  });
  return [...seen];
}

function addNormalizedTag(seen, tag) {
  if (typeof tag !== 'string' || !TAG_SLUG_RE.test(tag)) {
    invalidCreate('tags must be lowercase slugs like "mcp" or "todo-creation"');
  }
  if (seen.has(tag)) invalidCreate(`duplicate tag "${tag}"`);
  seen.add(tag);
}

function normalizeDependenciesList(dependencies, workspaceRoot, rootMode) {
  if (dependencies === undefined) return [];
  if (!Array.isArray(dependencies)) invalidCreate('dependencies must be an array');
  if (dependencies.length > 50) invalidCreate('at most 50 dependencies');
  const seen = new Set();
  for (const dep of dependencies) {
    if (typeof dep !== 'string' || !TODO_ID_RE.test(dep)) {
      invalidCreate('dependencies must be Agendo IDs like "033" or "cql-001"');
    }
    if (seen.has(dep)) invalidCreate(`duplicate dependency "${dep}"`);
    seen.add(dep);
  }
  // Resolve each dependency inside the selected root only. Unknown or
  // ambiguous IDs fail closed with a stable code instead of being dropped.
  for (const dep of seen) validateDependencyExists(dep, workspaceRoot, rootMode);
  return [...seen];
}

function validateDependencyExists(dep, workspaceRoot, rootMode) {
  let filePath;
  try {
    filePath = findTodoFile(dep, workspaceRoot, rootMode);
  } catch (error) {
    if (error instanceof CanvasError && error.code === 'invalid_input') {
      throw new CanvasError('invalid_dependency', `Dependency ${dep} is ambiguous in the selected root`);
    }
    throw error;
  }
  if (!filePath) {
    throw new CanvasError('invalid_dependency', `Dependency ${dep} does not exist in the selected root`);
  }
}

function normalizeRequiredText(value, errorMessage, maxLength) {
  if (typeof value !== 'string' || value.trim().length === 0 || value.length > maxLength) {
    invalidCreate(errorMessage);
  }
  return value.trim();
}

function normalizeCriteria(criteria) {
  if (!Array.isArray(criteria) || criteria.length === 0 || criteria.length > 50) {
    invalidCreate('acceptanceCriteria is required with 1-50 items');
  }
  return criteria.map((criterion) => {
    const normalized = normalizeRequiredText(criterion, 'each acceptance criterion must be 1-500 characters', 500);
    if (/[\r\n]/.test(criterion)) invalidCreate('each acceptance criterion must be a single line');
    return normalized;
  });
}

function normalizeOptionalLine(value, maxLength, maxMessage, lineMessage) {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || value.length > maxLength) invalidCreate(maxMessage);
  if (/[\r\n\0]/.test(value)) invalidCreate(lineMessage);
  return value.trim() || undefined;
}

function normalizeIdempotencyKey(value) {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || value.length < 8 || value.length > 100) {
    invalidCreate('idempotencyKey must be 8-100 characters');
  }
  return value;
}

function normalizeCreateInput(input, workspaceRoot, rootMode) {
  if (!input || typeof input !== 'object') invalidCreate('input must be an object');
  const normalizedTitle = normalizeRequiredText(input.title, 'title is required and must be 1-200 characters', 200);
  if (/[\r\n]/.test(input.title)) invalidCreate('title must be a single line');
  const normalizedProblemStatement = normalizeRequiredText(input.problemStatement, 'problemStatement is required and must be 1-8000 characters', 8000);
  const normalizedCriteria = normalizeCriteria(input.acceptanceCriteria);
  const normalizedPriority = input.priority === undefined ? 'p2' : input.priority;
  if (!PRIORITIES.includes(normalizedPriority)) {
    invalidCreate(`priority must be one of: ${PRIORITIES.join(', ')}`);
  }
  return {
    title: normalizedTitle,
    problemStatement: normalizedProblemStatement,
    acceptanceCriteria: normalizedCriteria,
    priority: normalizedPriority,
    tags: normalizeTags(input.tags),
    dependencies: normalizeDependenciesList(input.dependencies, workspaceRoot, rootMode),
    group: normalizeOptionalLine(input.group, 200, 'group must be at most 200 characters', 'group must be a single line'),
    key: normalizeOptionalLine(input.key, 100, 'key must be at most 100 characters', 'key must be a single line'),
    idempotencyKey: normalizeIdempotencyKey(input.idempotencyKey),
  };
}

/** Canonical request payload for idempotency hashing (caller key excluded). */
function canonicalCreatePayload(input) {
  const canonical = {
    title: input.title,
    problemStatement: input.problemStatement,
    acceptanceCriteria: input.acceptanceCriteria,
    priority: input.priority,
    tags: input.tags,
    dependencies: input.dependencies,
    group: input.group ?? null,
    key: input.key ?? null,
  };
  return JSON.stringify(canonical, Object.keys(canonical).sort((a, b) => a.localeCompare(b, 'en')));
}

/** Bare numeric IDs currently in use anywhere inside the selected root. */
function collectBareIds(workspaceRoot, rootMode) {
  const ids = new Set();
  for (const filePath of todoFiles(workspaceRoot, rootMode)) {
    const id = basename(filePath).split('-')[0];
    if (CREATE_BARE_ID_RE.test(id)) ids.add(id);
  }
  return ids;
}

/**
 * Atomic per-ID reservation carrying the idempotency identity. The record is
 * written to a unique temp file and hard-linked into place so it is never
 * partially visible. Returns the claim path on success, null when a claim
 * already exists (caller reads the record to decide). Any extant claim blocks
 * re-claiming; it is never removed or replaced by a contender.
 */
function createLockPath(targetDir, id) {
  return join(targetDir, CREATE_LOCK_DIR, `${id}.claim`);
}

function ensureLockDir(targetDir) {
  const dir = join(targetDir, CREATE_LOCK_DIR);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  return dir;
}

function writeClaimAtomically(targetDir, id, record) {
  const locksDir = ensureLockDir(targetDir);
  const claimPath = createLockPath(targetDir, id);
  const tempPath = join(locksDir, `${id}.claim.${process.pid}.${randomBytes(6).toString('hex')}.tmp`);
  let fd = null;
  try {
    fd = openSync(tempPath, 'wx');
    writeFileSync(fd, JSON.stringify(record), 'utf-8');
    closeSync(fd);
    fd = null;
    linkSync(tempPath, claimPath);
    return claimPath;
  } finally {
    if (fd !== null) { try { closeSync(fd); } catch { /* ignore */ } }
    try { unlinkSync(tempPath); } catch { /* already gone */ }
  }
}

/**
 * Read a claim record. Returns 'missing' when the file does not exist,
 * 'corrupt' when it exists but cannot be parsed as a valid identity record,
 * or the parsed record otherwise.
 */
function readClaim(targetDir, id) {
  const path = createLockPath(targetDir, id);
  let content;
  try {
    content = readFileSync(path, 'utf-8');
  } catch (error) {
    return error.code === 'ENOENT' ? 'missing' : 'corrupt';
  }
  try {
    const record = JSON.parse(content);
    if (typeof record !== 'object' || record === null) return 'corrupt';
    if (typeof record.payload_hash !== 'string' || record.payload_hash.length !== 64) return 'corrupt';
    if (record.key_hash !== null && typeof record.key_hash !== 'string') return 'corrupt';
    return record;
  } catch {
    return 'corrupt';
  }
}

function claimBareId(targetDir, id, identity) {
  const path = createLockPath(targetDir, id);
  ensureLockDir(targetDir);
  try {
    writeClaimAtomically(targetDir, id, {
      v: 1,
      payload_hash: identity.payloadHash,
      key_hash: identity.keyHash,
      claimed_at: Date.now(),
    });
    return path;
  } catch (error) {
    // Any extant claim is a reservation, regardless of age. The caller
    // reads the record and decides: same identity polls or fails closed;
    // different identity excludes the ID and retries the next.
    if (error && error.code !== 'EEXIST') throw error;
    return null;
  }
}

function releaseBareIdClaim(targetDir, id) {
  try { unlinkSync(createLockPath(targetDir, id)); } catch { /* already released */ }
}

/** Stable, path-free error for a same-identity claim whose winner has not published. */
function createInProgress() {
  throw new CanvasError(
    'create_in_progress',
    'A create_todo reservation blocks this ID; retry if its creator is active, or ask an operator to inspect an abandoned claim',
  );
}

/**
 * Bounded synchronous sleep for the post-claim-failure poll. No timers are
 * available in this sync context; Atomics.wait blocks the thread cleanly.
 */
function sleepMs(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/**
 * After losing a same-identity claim, poll for the winner's file to appear.
 * Bounded so a crashed winner cannot block forever; if the winner never
 * appears the caller fails closed with create_in_progress rather than
 * advancing to a different ID.
 */
function waitForConcurrentCreation(workspaceRoot, rootMode, normalized, maxPollMs = 250) {
  const deadline = Date.now() + maxPollMs;
  while (Date.now() < deadline) {
    const found = findIdempotentCreation(workspaceRoot, rootMode, normalized);
    if (found) return found;
    sleepMs(25);
  }
  return null;
}

function nextBareId(workspaceRoot, rootMode, exclude = new Set()) {
  const all = [...collectBareIds(workspaceRoot, rootMode)]
    .map(Number)
    .filter((n) => Number.isSafeInteger(n) && n > 0);
  let candidate = (all.length ? Math.max(...all) : 0) + 1;
  // Advance past locally excluded IDs so a claim conflict never re-picks the
  // same ID within the retry loop (the winner may not have published yet).
  while (exclude.has(candidate)) candidate++;
  return String(candidate).padStart(3, '0');
}

/**
 * Reserved frontmatter fields carrying only SHA-256 hashes of the caller's
 * idempotency key and canonical payload. Raw values are never persisted.
 */
function createIdempotencyFields(input) {
  const fields = { create_payload_hash: sha256(canonicalCreatePayload(input)) };
  if (input.idempotencyKey !== undefined) {
    fields.create_key_hash = sha256(input.idempotencyKey);
  }
  return fields;
}

/**
 * Scan the selected root for a prior creation with the same idempotency key
 * and canonical payload hash. Returns the existing todo's file path when the
 * key matches; returns null when the key is absent or unmatched.
 */
function findIdempotentCreation(workspaceRoot, rootMode, input) {
  const payloadHash = sha256(canonicalCreatePayload(input));
  const keyHash = input.idempotencyKey !== undefined ? sha256(input.idempotencyKey) : undefined;
  for (const filePath of todoFiles(workspaceRoot, rootMode)) {
    let content;
    try {
      content = readFileSync(filePath, 'utf-8');
    } catch {
      continue;
    }
    const { frontmatter } = parseFrontmatter(content);
    if (frontmatter.create_payload_hash !== payloadHash) continue;
    if (keyHash === undefined) {
      if (frontmatter.create_key_hash === undefined) return filePath;
      continue;
    }
    if (frontmatter.create_key_hash === keyHash) return filePath;
    // Same payload hash but a different idempotency key: the caller
    // intentionally requested a second identical todo.
  }
  return null;
}

/**
 * Scan the selected root's primary todo directory for canonical claim files
 * (`NNN.claim`) and account for them before the retry loop. Valid different-
 * identity claims are added to the exclusion set in one pass; a same-identity
 * or corrupt claim triggers fail-closed (`create_in_progress`) so the caller
 * cannot silently duplicate. Claims created after this pre-scan still use the
 * existing per-ID collision handling inside the retry loop.
 */
function scanExistingClaims(workspaceRoot, rootMode, identity, normalized) {
  const targetDir = primaryTodoRoot(workspaceRoot, rootMode);
  const locksDir = join(targetDir, CREATE_LOCK_DIR);
  if (!existsSync(locksDir)) return new Set();
  const excluded = new Set();
  for (const name of readdirSync(locksDir)) {
    if (!CREATE_BARE_ID_RE.test(name.replace(/\.claim$/, ''))) continue;
    if (!name.endsWith('.claim')) continue;
    const id = name.slice(0, -'.claim'.length);
    const claim = readClaim(targetDir, id);
    // The owner may have finished since readdirSync.
    if (claim === 'missing') continue;
    if (claim === 'corrupt') {
      // Cannot determine the holder's identity: fail closed rather than risk
      // duplicating a same-identity creator.
      createInProgress();
    }
    if (identityMatches(identity, { payloadHash: claim.payload_hash, keyHash: claim.key_hash })) {
      // Same identity: the winner may still be publishing. Poll for the
      // published todo; fail closed if it never appears.
      const winner = waitForConcurrentCreation(workspaceRoot, rootMode, normalized);
      if (winner) {
        const winnerId = basename(winner).split('-')[0];
        const winnerContent = readFileSync(winner, 'utf-8');
        return { returnExisting: { id: winnerId, filePath: winner, content: winnerContent } };
      }
      createInProgress();
    }
    // Different identity: exclude in one pass so the retry loop does not
    // consume attempts on it.
    excluded.add(Number(id));
  }
  return excluded;
}

/** True when a stored creation carries a different payload hash for the same key. */
function findIdempotencyConflict(workspaceRoot, rootMode, input) {
  if (input.idempotencyKey === undefined) return false;
  const keyHash = sha256(input.idempotencyKey);
  const payloadHash = sha256(canonicalCreatePayload(input));
  for (const filePath of todoFiles(workspaceRoot, rootMode)) {
    let content;
    try {
      content = readFileSync(filePath, 'utf-8');
    } catch {
      continue;
    }
    const { frontmatter } = parseFrontmatter(content);
    if (frontmatter.create_key_hash !== keyHash) continue;
    return frontmatter.create_payload_hash !== payloadHash;
  }
  return false;
}

function renderCreatedTodoContent(input, id, idempotencyFields) {
  const frontmatterLines = [
    'status: pending',
    `priority: ${input.priority}`,
    `issue_id: "${id}"`,
    `tags: [${input.tags.map((tag) => yamlScalar(tag)).join(', ')}]`,
    `dependencies: [${input.dependencies.map((dep) => yamlScalar(dep)).join(', ')}]`,
    ...Object.entries(idempotencyFields).map(([key, value]) => `${key}: ${value}`),
  ];
  if (input.group !== undefined) frontmatterLines.push(`group: ${yamlScalar(input.group)}`);
  if (input.key !== undefined) frontmatterLines.push(`key: ${yamlScalar(input.key)}`);

  const lines = [
    '---',
    ...frontmatterLines,
    '---',
    '',
    `# ${input.title}`,
    '',
    '## Problem Statement',
    '',
    input.problemStatement,
    '',
    '## Acceptance Criteria',
    '',
    ...input.acceptanceCriteria.map((criterion) => `- [ ] ${criterion}`),
    '',
    '## Resume Context',
    '',
    `**Current state:** Created via the Agendo MCP create_todo tool; no work started.`,
    '',
    `**Next step:** Triage the todo and select the first concrete action.`,
    '',
    '## Work Log',
    '',
    `### ${new Date().toISOString().slice(0, 10)} - Todo Created`,
    '',
    '**By:** Agendo MCP create_todo',
    '',
    '**Actions:**',
    '',
    `- Created todo ${id} through the MCP create_todo operation`,
    '',
  ];
  return `${lines.join('\n')}\n`;
}

/** Converge on an already-published todo with the same idempotency identity. */
function convergeOnExisting(filePath, normalized) {
  const content = readFileSync(filePath, 'utf-8');
  return {
    id: basename(filePath).split('-')[0],
    filePath,
    title: normalized.title,
    status: 'pending',
    priority: normalized.priority,
    created: false,
    revision: { content: sha256(content), path: filePath },
  };
}

/** Outcome of one creation attempt: a converged result or a retry error. */
function retryAttempt(lastError) {
  return { kind: 'retry', lastError };
}

function createOutcome(result) {
  return { kind: 'result', result };
}

/**
 * Inspect a claim held by another creator. Same identity means the winner is
 * still publishing (poll for the todo, or fail closed with create_in_progress);
 * different identity means we can safely advance to the next ID.
 */
function resolveClaimConflict(targetDir, id, identity, normalized, workspaceRoot, rootMode, excludedIds) {
  const claim = readClaim(targetDir, id);
  if (claim === 'corrupt') {
    // Fail closed: cannot determine the holder's identity, so we cannot
    // rule out a same-identity duplicate. Do not advance.
    createInProgress();
  }
  if (claim === 'missing') {
    // The owner finished between EEXIST and this read. Re-scan published todos.
    return retryAttempt(undefined);
  }
  const claimIdentity = { payloadHash: claim.payload_hash, keyHash: claim.key_hash };
  if (identityMatches(identity, claimIdentity)) {
    // Same idempotency identity: the winner is still working. Poll for
    // the published todo; if it never appears, fail closed rather than
    // allocate a duplicate.
    const winner = waitForConcurrentCreation(workspaceRoot, rootMode, normalized);
    if (winner) return createOutcome(convergeOnExisting(winner, normalized));
    createInProgress();
  }
  // Different identity: the holder is creating a different todo. Advance.
  excludedIds.add(Number(id));
  return retryAttempt(new Error(`id ${id} is claimed by a concurrent creator`));
}

/** Classify a failed creation attempt for the retry loop or the final error. */
function mapCreateError(error) {
  if (error?.code === 'EEXIST') return retryAttempt(error);
  if (error instanceof CanvasError) throw error;
  // Operational failures (EACCES, ENOSPC, malformed content) are not
  // domain errors. Only the strict node error code is echoed, never the
  // message or path.
  const code = typeof error?.code === 'string' && /^E[A-Z]{2,}$/.test(error.code) ? ` (${error.code})` : '';
  throw new CanvasError('create_failed', `Operational failure while creating the todo; retry the request.${code}`);
}

/**
 * One bounded attempt at creating the todo: re-check idempotency, allocate an
 * ID, reserve it, publish atomically, and map any failure back to the retry
 * loop. Returns either `{ kind: 'result', result }` or `{ kind: 'retry', lastError }`.
 */
function attemptCreateAttempt(workspaceRoot, rootMode, normalized, identity, excludedIds) {
  // Re-scan idempotency and free IDs on every attempt: a concurrent creator
  // may have landed between the initial scan and this attempt's publish.
  const concurrent = findIdempotentCreation(workspaceRoot, rootMode, normalized);
  if (concurrent) return createOutcome(convergeOnExisting(concurrent, normalized));
  const id = nextBareId(workspaceRoot, rootMode, excludedIds);
  const description = normalized.title;
  const fileName = buildFileName(id, 'pending', normalized.priority, description);
  const targetDir = primaryTodoRoot(workspaceRoot, rootMode);
  const finalPath = join(targetDir, fileName);
  const idempotencyFields = createIdempotencyFields(normalized);
  const content = renderCreatedTodoContent(normalized, id, idempotencyFields);
  const mode = 0o644;

  const temp = join(targetDir, `.${fileName}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`);
  let fd = null;
  let claimed = null;
  try {
    // Atomic per-ID reservation carrying the idempotency identity. A live
    // claim held by another creator is inspected: same identity means the
    // winner is still publishing (poll for the todo, or fail closed with
    // create_in_progress); different identity means we can safely advance.
    claimed = claimBareId(targetDir, id, identity);
    if (!claimed) {
      return resolveClaimConflict(targetDir, id, identity, normalized, workspaceRoot, rootMode, excludedIds);
    }
    // A previous owner may have published and released this ID between
    // selection and acquisition. Different titles have different final paths,
    // so the no-overwrite link alone cannot detect an occupied numeric ID.
    const published = findIdempotentCreation(workspaceRoot, rootMode, normalized);
    if (published) return createOutcome(convergeOnExisting(published, normalized));
    if (collectBareIds(workspaceRoot, rootMode).has(id)) return retryAttempt(undefined);
    fd = openSync(temp, 'wx', mode);
    try {
      fchmodSync(fd, mode);
      writeFileSync(fd, content, 'utf-8');
    } finally {
      closeSync(fd);
      fd = null;
    }
    // Atomic no-overwrite publish: hard link fails with EEXIST when the
    // destination already exists, so a concurrent creator is never
    // overwritten. The temp file is then unlinked.
    linkSync(temp, finalPath);
    unlinkSync(temp);
    // Revision is computed from the content we wrote, not re-read from
    // disk, so a stale or ambiguous lookup can never leak into it.
    return createOutcome({
      id,
      filePath: finalPath,
      title: normalized.title,
      status: 'pending',
      priority: normalized.priority,
      created: true,
      revision: { content: sha256(content), path: finalPath },
    });
  } catch (error) {
    if (fd !== null) {
      try { closeSync(fd); } catch { /* ignore */ }
    }
    try { unlinkSync(temp); } catch { /* already gone */ }
    return mapCreateError(error);
  } finally {
    if (claimed !== null) releaseBareIdClaim(targetDir, id);
  }
}

/**
 * Create a regular (non-scanner) todo in the selected root. The server owns
 * the ID, status, and filename; the caller supplies content fields only.
 *
 * Returns `{ id, filePath, title, status, priority, created, revision }`.
 * `created` is false when an idempotent retry matched a prior creation.
 * `revision` is the exact content hash + path of the file and is immediately
 * usable by `update_todos`.
 */
export function createTodo(input, workspaceRoot, rootMode = "workspace") {
  const normalized = normalizeCreateInput(input, workspaceRoot, rootMode);

  // Idempotency: a repeated key+payload returns the existing todo; a repeated
  // key with a different payload fails closed with a stable code.
  const existing = findIdempotentCreation(workspaceRoot, rootMode, normalized);
  if (existing) {
    const content = readFileSync(existing, 'utf-8');
    const { frontmatter } = parseFrontmatter(content);
    return {
      id: basename(existing).split('-')[0],
      filePath: existing,
      title: frontmatter.title ?? normalized.title,
      status: 'pending',
      priority: normalized.priority,
      created: false,
      revision: { content: sha256(content), path: existing },
    };
  }
  if (findIdempotencyConflict(workspaceRoot, rootMode, normalized)) {
    throw new CanvasError(
      'idempotency_conflict',
      'This idempotencyKey was already used for a different create_todo payload',
    );
  }

  // Pre-scan existing claims in the primary todo directory so accumulated
  // reservations from crashed creators are excluded in one pass rather than
  // consuming the bounded retry budget. Same-identity or corrupt claims
  // fail closed here; claims created after the scan still use per-ID collision
  // handling inside the loop.
  const identity = createIdentity(normalized);
  const preScanned = scanExistingClaims(workspaceRoot, rootMode, identity, normalized);
  if (preScanned?.returnExisting) {
    const { filePath, content } = preScanned.returnExisting;
    return {
      id: basename(filePath).split('-')[0],
      filePath,
      title: normalized.title,
      status: 'pending',
      priority: normalized.priority,
      created: false,
      revision: { content: sha256(content), path: filePath },
    };
  }
  const excludedIds = preScanned instanceof Set ? preScanned : new Set();
  let lastError;
  for (let attempt = 0; attempt < CREATE_MAX_RETRIES; attempt++) {
    const outcome = attemptCreateAttempt(workspaceRoot, rootMode, normalized, identity, excludedIds);
    if (outcome.kind === 'retry') {
      lastError = outcome.lastError;
      continue;
    }
    return outcome.result;
  }
  lastError = lastError ?? new Error('create retries exhausted');
  // Exhausted retries are operational: only the strict node code is echoed,
  // never the message or path.
  const code = typeof lastError?.code === 'string' && /^E[A-Z]{2,}$/.test(lastError.code) ? ` (${lastError.code})` : '';
  throw new CanvasError('create_failed', `Failed to create todo after ${CREATE_MAX_RETRIES} attempts.${code}`);
}

function replaceSection(lines, heading, text) {
  const range = findSection(lines, heading);
  if (range) {
    lines.splice(range.start + 1, range.end - range.start - 1, '', '', text, '');
  } else {
    lines.push('', `## ${heading}`, '', text, '');
  }
}

function applyCriteriaUpdates(lines, updates) {
  const criterionLines = criterionLineIndices(lines);
  const changes = updates.criteria ?? [];
  validateDesiredCriteria(changes, criterionLines.length);
  for (const change of changes) {
    const index = criterionLines[change.criterionIndex];
    if (isScannerManagedCriterion(lines, index)) {
      throw new CanvasError('invalid_index', `criterion index ${change.criterionIndex} is scanner-managed`);
    }
    lines[index] = lines[index].replace(CRITERION_RE, `$1${change.met ? 'x' : ' '}$3$4`);
  }
  return { changes, criteriaAfter: parseHumanCriteria(lines) };
}

function appendRequestedWorkLog(lines, workLogUpdate) {
  if (!workLogUpdate) return false;
  if (workLogHasToken(lines, `req:${workLogUpdate.key}`)) return true;
  appendWorkLogEntry(lines, workLogUpdate);
  return false;
}

function planCompletionTransition({ complete, todoId, status, priority, description, frontmatter, raw, editedContent, criteriaAfter, folders }) {
  if (!complete) return { blockers: [], transition: null };
  const scanSource = resolveScanSource(todoId, frontmatter);
  const primary = parseScannerSnapshot(raw);
  const branches = SCANNER_SOURCES.includes(scanSource)
    ? readScannerBranchContainer(raw, expectedProvenance(scanSource, frontmatter), primary)
    : undefined;
  const blockers = completionBlockers(todoId, {
    status,
    scanSource,
    scanner: primary,
    branches,
  }, criteriaAfter);
  const transition = blockers.length === 0
    ? planTransition({ content: editedContent, id: todoId, status, priority, description, newStatus: 'completed', folders })
    : null;
  return { blockers, transition };
}

function persistTodoUpdate({ todoId, filePath, baseline, transition, editedContent, location, status, workLogSkipped }) {
  const current = readFileSync(filePath, 'utf-8');
  if (createHash('sha256').update(current, 'utf-8').digest('hex') !== baseline.content) {
    throw new CanvasError('stale_revision', `Todo ${todoId} changed during apply`);
  }
  const finalContent = transition ? transition.newContent : editedContent;
  const targetDir = transition ? join(location.base, transition.targetFolder ?? '') : dirname(filePath);
  const finalPath = transition ? join(targetDir, transition.fileName) : filePath;
  const mode = statSync(filePath).mode & 0o777;
  writeTodoFileAtomically(filePath, finalPath, finalContent, mode);
  return {
    todoId,
    outcome: 'applied',
    revision: { content: createHash('sha256').update(finalContent, 'utf-8').digest('hex'), path: finalPath },
    workLogSkipped,
    ...(transition ? { completion: { from: status, to: 'completed' } } : {}),
  };
}

const SCAN_RESUME_START = '<!-- agendo:scan-resume:start -->';
const SCAN_RESUME_END = '<!-- agendo:scan-resume:end -->';

/**
 * Replace the user-owned Resume Context while retaining the importer-owned
 * `agendo:scan-resume` block. That block carries scanner status and next-step
 * evidence; dropping it would silently erase provenance the importer wrote and
 * that `update_todos` promises to preserve alongside user content.
 *
 * The block is preserved even when the replacement text mentions the marker:
 * user text is never trusted ownership of the block. Marker-like text inside
 * user text is stripped so the section keeps exactly one well-formed block.
 */
function replaceResumeContext(lines, text, eol) {
  const range = findSection(lines, 'Resume Context');
  const current = range ? lines.slice(range.start + 1, range.end).join('\n') : '';
  const start = current.indexOf(SCAN_RESUME_START);
  const end = start < 0 ? -1 : current.indexOf(SCAN_RESUME_END, start);
  const preserved = start >= 0 && end >= 0 ? current.slice(start, end + SCAN_RESUME_END.length) : undefined;
  const sanitized = stripResumeMarkers(text);
  replaceSection(lines, 'Resume Context', preserved ? `${sanitized}${eol}${eol}${preserved}` : sanitized);
}

/**
 * User text is not trusted ownership of the importer's scan-resume block;
 * strip marker-like tokens so it cannot duplicate or malform the block that
 * `replaceResumeContext` preserves.
 */
function stripResumeMarkers(text) {
  return text
    .split(SCAN_RESUME_START).join('')
    .split(SCAN_RESUME_END).join('');
}

/**
 * Apply one todo's desired-state updates atomically:
 * - criteria: explicit desired met/unmet state (not toggles), last-write-wins
 *   per index, validated against the current criteria count
 * - work log: append one entry with an idempotency token embedded in the
 *   entry text; a retry with the same key finds the token and skips the append
 * - resume context: replace (or append) the section
 * - completion: guarded ready→completed lifecycle move, blocked by unmet
 *   criteria and open/unknown scanner findings
 *
 * The expected revision (content hash + path) is verified before any write,
 * and rechecked after the temp write but before the rename, so concurrent
 * edits are never overwritten. Scanner-managed evidence blocks are never
 * rewritten; only user-owned sections and the frontmatter status field change.
 *
 * Returns `{ todoId, outcome, revision, workLogSkipped, completion? }` where
 * outcome is `applied`, `blocked`, or `proposed` (dry run). `blocked` items
 * carry a stable code and message; they are never written.
 */
export function updateTodo(todoId, updates, workspaceRoot, expectedRevision, rootMode = "workspace", { dryRun = false } = {}) {
  assertTodoId(todoId);
  const filePath = findTodoFile(todoId, workspaceRoot, rootMode);
  if (!filePath) throw new CanvasError('todo_not_found', `Todo ${todoId} not found`);

  const raw = readFileSync(filePath, 'utf-8');
  const baseline = {
    content: createHash('sha256').update(raw, 'utf-8').digest('hex'),
    path: filePath,
  };
  verifyExpectedRevision(expectedRevision, baseline, filePath, todoId);

  const nameMatch = basename(filePath).match(FILENAME_RE);
  const [, , status, priority] = nameMatch ?? [];
  const description = nameMatch?.[4];
  const { frontmatter } = parseFrontmatter(raw);

  const lines = raw.split(/\r?\n/);
  const workLogUpdate = updates.workLog;
  const { changes: criteriaChanges, criteriaAfter } = applyCriteriaUpdates(lines, updates);
  const workLogSkipped = appendRequestedWorkLog(lines, workLogUpdate);

  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  if (updates.resumeContext !== undefined) {
    replaceResumeContext(lines, updates.resumeContext, eol);
  }

  const editedContent = lines.join(eol);
  const { location, folders } = resolveTodoLocation(filePath, workspaceRoot, rootMode);
  const { blockers, transition } = planCompletionTransition({
    complete: updates.complete === true,
    todoId,
    status,
    priority,
    description,
    frontmatter,
    raw,
    editedContent,
    criteriaAfter,
    folders,
  });

  const proposed = {
    criteria: criteriaChanges,
    ...(workLogUpdate && !workLogSkipped ? { workLog: workLogUpdate } : {}),
    ...(updates.resumeContext !== undefined ? { resumeContext: updates.resumeContext } : {}),
    ...(transition ? { statusChange: { from: status, to: 'completed' } } : {}),
  };

  if (blockers.length > 0) {
    return {
      todoId,
      outcome: 'blocked',
      code: blockers[0].code,
      message: blockers[0].message,
      revision: baseline,
      workLogSkipped,
      proposed,
    };
  }
  if (dryRun) {
    return { todoId, outcome: 'proposed', revision: baseline, workLogSkipped, proposed };
  }

  return persistTodoUpdate({
    todoId,
    filePath,
    baseline,
    transition,
    editedContent,
    location,
    status,
    workLogSkipped,
  });
}
