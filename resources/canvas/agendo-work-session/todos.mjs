import { CanvasError } from './errors.mjs';
import {
  FILENAME_RE,
  isReadyBlocked,
  isValidStatus,
  planTransition,
  PRIORITIES,
  STATUSES,
  TERMINAL_STATUSES,
} from './statusLifecycle.js';
import { existsSync, mkdirSync, openSync, closeSync, fchmodSync, readdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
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
// Read-side queries (issue 092). Additive exports only: listTodoSummaries,
// loadTodo, and the write APIs above are unchanged.
// ---------------------------------------------------------------------------

const SNAPSHOT_RE = /<!-- agendo:scan-snapshot\n([\s\S]*?)\n-->/;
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
  if (!snapshot || snapshot.version !== 1 || !Array.isArray(snapshot.findings)) return undefined;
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
  for (const filePath of todoFiles(workspaceRoot, rootMode).sort()) {
    const nameMatch = basename(filePath).match(FILENAME_RE);
    if (!nameMatch) continue;
    if (byId.has(nameMatch[1])) {
      dupes.add(nameMatch[1]);
      continue;
    }
    let content;
    try {
      content = readFileSync(filePath, 'utf-8');
    } catch {
      continue;
    }
    const { frontmatter, body } = parseFrontmatter(content);
    // Scanner evidence blocks carry generated checkboxes; strip them so
    // criteria progress reflects user-owned criteria only.
    const scannerBlock = body.match(/<!-- agendo:scan-evidence:start -->([\s\S]*?)<!-- agendo:scan-evidence:end -->/);
    const userBody = scannerBlock ? body.replace(scannerBlock[0], '') : body;
    const criteria = parseHumanCriteria(userBody.split(/\r?\n/));
    const scanSource = resolveScanSource(nameMatch[1], frontmatter);
    byId.set(nameMatch[1], {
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
    });
  }
  for (const id of dupes) {
    const existing = byId.get(id);
    if (existing) existing.ambiguous = true;
  }
  return byId;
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
  for (const [name, value] of Object.entries(filters)) {
    if (value === undefined) continue;
    if (name === 'source' && !SCANNER_SOURCES.includes(value)) {
      throw new CanvasError('invalid_input', `source must be one of: ${SCANNER_SOURCES.join(', ')}`);
    }
    if (name === 'status' && !STATUSES.includes(value)) {
      throw new CanvasError('invalid_input', `status must be one of: ${STATUSES.join(', ')}`);
    }
    if (name === 'priority' && !PRIORITIES.includes(value)) {
      throw new CanvasError('invalid_input', `priority must be one of: ${PRIORITIES.join(', ')}`);
    }
    if (name === 'group' && (typeof value !== 'string' || !value.trim() || value.length > 200)) {
      throw new CanvasError('invalid_input', 'group must be a non-empty string of at most 200 characters');
    }
  }
  const records = [...listTodoRecords(workspaceRoot, rootMode).values()]
    .filter((record) => matchesFilters(record, filters))
    .sort((a, b) => a.id.localeCompare(b.id));
  const total = records.length;
  const start = Math.max(0, Math.min(Number.isFinite(offset) ? offset : 0, total));
  const end = Math.min(start + Math.max(1, limit), total);
  return { items: records.slice(start, end), total, count: end - start };
}

// ---------------------------------------------------------------------------
// Guarded structured batch writes (issue 092). Per-todo atomic: one content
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

/**
 * Completion prerequisites for a ready todo. Scanner resolution and human
 * verification stay distinct: open or unknown scanner findings and any unmet
 * criterion (including importer-generated verification criteria) block the
 * ready→completed transition.
 */
function completionBlockers(todoId, todo, criteria) {
  const blockers = [];
  if (todo.status !== 'ready') {
    blockers.push({ code: 'not_ready', message: `Todo ${todoId} is "${todo.status}", not ready` });
  }
  const unmet = criteria.filter((criterion) => !criterion.met);
  if (unmet.length > 0) {
    const index = criteria.indexOf(unmet[0]) + 1;
    blockers.push({ code: 'unmet_criterion', message: `Criterion ${index} unmet: ${unmet[0].text}` });
  }
  if (SCANNER_SOURCES.includes(todo.scanSource)) {
    if (!todo.scanner) {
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

function replaceSection(lines, heading, text) {
  const range = findSection(lines, heading);
  if (range) {
    lines.splice(range.start + 1, range.end - range.start - 1, '', '', text, '');
  } else {
    lines.push('', `## ${heading}`, '', text, '');
  }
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
  const criterionLines = criterionLineIndices(lines);
  const criteriaChanges = updates.criteria ?? [];
  validateDesiredCriteria(criteriaChanges, criterionLines.length);

  for (const change of criteriaChanges) {
    const index = criterionLines[change.criterionIndex];
    if (isScannerManagedCriterion(lines, index)) {
      throw new CanvasError('invalid_index', `criterion index ${change.criterionIndex} is scanner-managed`);
    }
    lines[index] = lines[index].replace(CRITERION_RE, `$1${change.met ? 'x' : ' '}$3$4`);
  }
  const criteriaAfter = parseHumanCriteria(lines);

  let workLogSkipped = false;
  const workLogUpdate = updates.workLog;
  if (workLogUpdate && !workLogHasToken(lines, `req:${workLogUpdate.key}`)) {
    appendWorkLogEntry(lines, workLogUpdate);
  } else if (workLogUpdate) {
    workLogSkipped = true;
  }

  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  if (updates.resumeContext !== undefined) {
    replaceResumeContext(lines, updates.resumeContext, eol);
  }

  const editedContent = lines.join(eol);
  const complete = updates.complete === true;
  const { location, folders } = resolveTodoLocation(filePath, workspaceRoot, rootMode);
  let transition = null;
  let blockers = [];
  if (complete) {
    blockers = completionBlockers(todoId, {
      status,
      scanSource: resolveScanSource(todoId, frontmatter),
      scanner: parseScannerSnapshot(raw),
    }, criteriaAfter);
    if (blockers.length === 0) {
      transition = planTransition({
        content: editedContent,
        id: todoId,
        status,
        priority,
        description,
        newStatus: 'completed',
        folders,
      });
    }
  }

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

  // Optimistic final recheck: read the file again and compare BEFORE renaming
  // the temp over it, mirroring applyCriteriaChanges.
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
