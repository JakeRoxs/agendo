/**
 * Real-browser smoke + parity test for the consolidated Settings canvas page
 * (resources/canvas/agendo-work-session/settings.mjs + assets/settings.js,
 * served by server.mjs /settings and /settings/action).
 *
 * The production settings renderer, client script, and HTTP routing are real;
 * the extension host is represented by an injected bridge that mimics
 * SettingsService persistence. This verifies that settings changes round-trip
 * through the rendered page and survive reload, and that per-board preferences
 * are isolated between the Todos and Code Scanning boards. The SettingsService
 * validation itself is covered by the extension suites (`npm test`).
 *
 * Coverage model (todo 090 cross-surface parity):
 *  - Every contributed VS Code setting that the canvas Settings page renders a
 *    control for is exercised with a real rendered interaction, a typed bridge
 *    payload, a bridge-state change, and persistence after reload.
 *  - Every board presentation preference is exercised independently for both the
 *    `todos` and `code-scanning` scopes, proving no cross-scope writes.
 *
 * Known surface gaps (reported to the Lead, not silently skipped):
 *  - `agendo.canvas.sectionOrder` has NO control on the Settings page; it is
 *    edited through the todo-page section reorder UI (assets/page.js posts
 *    `set-section-order`). Real-browser evidence lives in
 *    resources/canvas/agendo-work-session/test/page-reorder.test.mjs (VM harness)
 *    and section-order.test.mjs (render-only). Neither is a real-browser test.
 *
 * This suite does NOT validate the installed VS Code profile; the bridge models
 * host persistence only.
 */
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { closeServer, createInstanceServer, listen } from '../../resources/canvas/agendo-work-session/server.mjs';

const REPORTS_DIR = fileURLToPath(new URL('../../reports/e2e/', import.meta.url));
const extensionVersion = JSON.parse(
  readFileSync(fileURLToPath(new URL('../../package.json', import.meta.url)), 'utf8'),
).version;

/** Catalog defaults for board prefs, used to prove scope isolation. */
const BOARD_DEFAULTS = {
  hiddenStatuses: [],
  statusOrder: [],
  cardFieldOrder: [],
  hiddenCardFields: ['createdAt', 'updatedAt'],
  cardDensity: 'comfortable',
  sort: 'default',
  descriptionPreview: 'hidden',
  hideEmptyColumns: false,
  showMetadataLabels: false,
  dateFormat: 'full',
  tagLimit: 'all',
  titleWrapping: 'twoLines',
  missingValueBehavior: 'omit',
  cardAccent: 'priority',
  columnWidth: 'standard',
  terminalCardLimit: 'all',
  columnSorts: {},
  grouping: 'none',
  wipLimits: {},
};

const INITIAL_INFO = {
  extensionVersion,
  host: {
    extensionHost: true,
    workspaceRoot: true,
    boardContext: true,
    secretStorage: true,
  },
  workspace: {
    root: 'docs/todos',
    gitignored: true,
    backloggedFolder: 'backlogged',
    cancelledFolder: 'cancelled',
    completedFolder: 'completed',
    sonarQubeUrl: '',
    sonarQubeProjectKey: '',
  },
  viewOptions: {
    viewMode: 'default',
    groupBy: 'status',
    sortByDate: false,
    codeScanningSortByDate: false,
    showDependencyNodes: false,
    criteriaChangesEnabled: false,
    sessionsEnabled: true,
    mcpProblemsEnabled: true,
    skillUpdateCheck: true,
    skillUpdateSource: '',
    canvasUpdateSource: '',
  },
  defaults: {
    root: 'docs/todos',
    priority: 'p3',
    viewMode: 'default',
    skillUpdateCheck: true,
    showAskAgent: true,
    mcpResultFormat: 'toon',
  },
  boards: [
    { scope: 'todos', ...BOARD_DEFAULTS, wipLimits: { pending: 5 }, columnSorts: { pending: 'global' } },
    { scope: 'code-scanning', ...BOARD_DEFAULTS },
  ],
  skill: { known: true, installed: true, installedVersion: '1.5.1', bundledVersion: '1.5.1' },
  canvas: { known: true, installed: true, installedVersion: '0.1.6', bundledVersion: '0.1.6' },
};

/** Maps a canvas board-preference action to the board field the bridge stores. */
const BOARD_ACTION_FIELD = {
  'set-board-card-density': 'cardDensity',
  'set-board-sort': 'sort',
  'set-board-description-preview': 'descriptionPreview',
  'set-board-date-format': 'dateFormat',
  'set-board-tag-limit': 'tagLimit',
  'set-board-title-wrapping': 'titleWrapping',
  'set-board-missing-value-behavior': 'missingValueBehavior',
  'set-board-card-accent': 'cardAccent',
  'set-board-column-width': 'columnWidth',
  'set-board-terminal-card-limit': 'terminalCardLimit',
  'set-board-grouping': 'grouping',
  'set-board-hide-empty-columns': 'hideEmptyColumns',
  'set-board-metadata-labels': 'showMetadataLabels',
};

/** Canvas-editable enum board preferences (select controls). */
const BOARD_ENUM_PREFS = [
  { key: 'cardDensity', action: 'set-board-card-density', options: ['compact', 'comfortable', 'spacious'] },
  { key: 'sort', action: 'set-board-sort', options: ['default', 'priority', 'id', 'title', 'createdAt', 'updatedAt'] },
  { key: 'descriptionPreview', action: 'set-board-description-preview', options: ['hidden', 'oneLine', 'twoLines'] },
  { key: 'dateFormat', action: 'set-board-date-format', options: ['relative', 'short', 'full'] },
  { key: 'tagLimit', action: 'set-board-tag-limit', options: ['all', '1', '2', '3', '5'] },
  { key: 'titleWrapping', action: 'set-board-title-wrapping', options: ['oneLine', 'twoLines', 'unlimited'] },
  { key: 'missingValueBehavior', action: 'set-board-missing-value-behavior', options: ['omit', 'placeholder'] },
  { key: 'cardAccent', action: 'set-board-card-accent', options: ['priority', 'status', 'blocked', 'none'] },
  { key: 'columnWidth', action: 'set-board-column-width', options: ['narrow', 'standard', 'wide'] },
  { key: 'terminalCardLimit', action: 'set-board-terminal-card-limit', options: ['all', '10', '25', '50', '100'] },
  { key: 'grouping', action: 'set-board-grouping', options: ['none', 'priority', 'group', 'epic'] },
];

/** Canvas-editable boolean board preferences (checkbox controls). */
const BOARD_BOOL_PREFS = [
  { key: 'hideEmptyColumns', action: 'set-board-hide-empty-columns' },
  { key: 'showMetadataLabels', action: 'set-board-metadata-labels' },
];

/**
 * Every contributed VS Code setting the canvas Settings page renders a control
 * for. `root`, `groupBy`, and `defaultPriority` are covered by the dedicated
 * legacy tests below; `sectionOrder` is the reported todo-page surface gap.
 */
const VSCODE_SETTING_SPECS = [
  { key: 'codeScanning.sortByDate', action: 'set-code-scanning-sort-by-date', kind: 'bool', field: ['viewOptions', 'codeScanningSortByDate'] },
  { key: 'codeScanning.sonarqube.url', action: 'set-sonarqube-url', kind: 'text', value: 'https://sonar.example.com', field: ['workspace', 'sonarQubeUrl'] },
  { key: 'codeScanning.sonarqube.projectKey', action: 'set-sonarqube-project-key', kind: 'text', value: 'parity-project', field: ['workspace', 'sonarQubeProjectKey'] },
  { key: 'completedFolder', action: 'set-completed-folder', kind: 'text', value: 'done', field: ['workspace', 'completedFolder'] },
  { key: 'cancelledFolder', action: 'set-cancelled-folder', kind: 'text', value: 'archived', field: ['workspace', 'cancelledFolder'] },
  { key: 'backloggedFolder', action: 'set-backlogged-folder', kind: 'text', value: 'later', field: ['workspace', 'backloggedFolder'] },
  { key: 'viewMode', action: 'set-view-mode', kind: 'enum', options: ['default', 'editor', 'preview', 'previewEditor', 'canvas'], field: ['viewOptions', 'viewMode'] },
  { key: 'gitignoreTodos', action: 'set-gitignored', kind: 'bool', field: ['workspace', 'gitignored'] },
  { key: 'skillUpdateSource', action: 'set-skill-update-source', kind: 'text', value: 'https://skill.example.com', field: ['viewOptions', 'skillUpdateSource'] },
  { key: 'canvasUpdateSource', action: 'set-canvas-update-source', kind: 'text', value: 'https://canvas.example.com', field: ['viewOptions', 'canvasUpdateSource'] },
  { key: 'canvas.showAskAgent', action: 'set-show-ask-agent', kind: 'bool', field: ['defaults', 'showAskAgent'] },
  { key: 'showDependencyNodes', action: 'set-show-dependency-nodes', kind: 'bool', field: ['viewOptions', 'showDependencyNodes'] },
  { key: 'sortByDate', action: 'set-sort-by-date', kind: 'bool', field: ['viewOptions', 'sortByDate'] },
  { key: 'criteriaChanges.enabled', action: 'set-criteria-changes-enabled', kind: 'bool', field: ['viewOptions', 'criteriaChangesEnabled'] },
  { key: 'sessions.enabled', action: 'set-sessions-enabled', kind: 'bool', field: ['viewOptions', 'sessionsEnabled'] },
  { key: 'mcp.problems.enabled', action: 'set-mcp-problems-enabled', kind: 'bool', field: ['viewOptions', 'mcpProblemsEnabled'] },
  { key: 'skillUpdateCheck', action: 'set-skill-update-check', kind: 'bool', field: ['viewOptions', 'skillUpdateCheck'] },
  { key: 'defaultPreview', action: 'set-default-preview', kind: 'enum', options: ['default', 'editor', 'preview', 'previewEditor', 'canvas'], field: ['defaults', 'viewMode'] },
  { key: 'defaultRoot', action: 'set-default-root', kind: 'text', value: 'docs/global', field: ['defaults', 'root'] },
  { key: 'defaultUpdateCheck', action: 'set-default-update-check', kind: 'bool', field: ['defaults', 'skillUpdateCheck'] },
  { key: 'mcp.resultFormat', action: 'set-mcp-result-format', kind: 'enum', options: ['toon', 'json'], field: ['defaults', 'mcpResultFormat'] },
];

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

describe('canvas settings browser smoke', () => {
  let root;
  let entry;
  let info;
  let actions;
  let browser;
  let page;
  let pageTimeOrigin;
  const consoleLines = [];
  const actionPayloads = [];

  before(async () => {
    rmSync(REPORTS_DIR, { recursive: true, force: true });
    try {
      root = mkdtempSync(join(tmpdir(), 'agendo-settings-e2e-'));
      mkdirSync(join(root, 'docs', 'todos'), { recursive: true });
      info = deepClone(INITIAL_INFO);
      actions = {
        getSettingsInfo: async () => deepClone(info),
        handleSettingsAction: async payload => {
          actionPayloads.push(deepClone(payload));
          applyAction(payload);
          return { success: true, reload: true };
        },
      };
      entry = createInstanceServer(root, actions);
      await listen(entry);

      browser = await chromium.launch();
      const context = await browser.newContext();
      page = await context.newPage();
      page.on('console', message => consoleLines.push(`[console:${message.type()}] ${message.text()}`));
      page.on('pageerror', error => consoleLines.push(`[pageerror] ${error.message}`));
      await page.goto(entry.url, { waitUntil: 'domcontentloaded' });
      await page.goto(entry.url.replace(/\/$/, '') + '/settings', { waitUntil: 'domcontentloaded' });
      pageTimeOrigin = await page.evaluate(() => performance.timeOrigin);
    } catch (error) {
      mkdirSync(REPORTS_DIR, { recursive: true });
      writeFileSync(join(REPORTS_DIR, 'settings-smoke-setup-console.log'), consoleLines.join('\n'), 'utf-8');
      throw error;
    }
  });

  after(async () => {
    await browser?.close();
    if (entry?.server) await closeServer(entry.server);
    if (root) rmSync(root, { recursive: true, force: true });
  });

  // Mirrors SettingsService semantics closely enough for the canvas contract:
  // typed actions mutate the stored info; the page reloads to show persisted values.
  function applyAction(payload) {
    const { action, value } = payload ?? {};
    switch (action) {
      case 'set-view-mode':
        info.viewOptions.viewMode = value;
        break;
      case 'set-group-by':
        info.viewOptions.groupBy = value;
        break;
      case 'set-sort-by-date':
        info.viewOptions.sortByDate = Boolean(value);
        break;
      case 'set-root':
        info.workspace.root = String(value);
        break;
      case 'set-gitignored':
        info.workspace.gitignored = Boolean(value);
        break;
      case 'set-default-priority':
        info.defaults.priority = value;
        break;
      case 'set-board-status-visibility': {
        const scope = payload.scope === 'code-scanning' ? 'code-scanning' : 'todos';
        const board = info.boards.find(candidate => candidate.scope === scope);
        if (!board || typeof payload.status !== 'string') break;
        const hidden = new Set(board.hiddenStatuses ?? []);
        if (value === true || value === 'true') hidden.delete(payload.status);
        else hidden.add(payload.status);
        board.hiddenStatuses = [...hidden];
        break;
      }
      case 'set-board-wip-limit': {
        const scope = payload.scope === 'code-scanning' ? 'code-scanning' : 'todos';
        const board = info.boards.find(candidate => candidate.scope === scope);
        if (!board || typeof payload.status !== 'string') break;
        // The client script forwards `limit` from data-limit when the UI markup
        // includes it; fall back to the generic `value` string for older markup.
        const limit = typeof payload.limit === 'number' ? payload.limit : Number(value);
        if (Number.isNaN(limit) || limit < 0) break;
        board.wipLimits = board.wipLimits ?? {};
        board.wipLimits[payload.status] = Math.min(limit, 999);
        break;
      }
      case 'set-board-column-sort': {
        const scope = payload.scope === 'code-scanning' ? 'code-scanning' : 'todos';
        const board = info.boards.find(candidate => candidate.scope === scope);
        if (!board || typeof payload.status !== 'string') break;
        // The client script forwards `columnSort` from data-column-sort when
        // the UI markup includes it; fall back to the generic `value` string.
        const columnSort = typeof payload.columnSort === 'string' ? payload.columnSort : value;
        if (typeof columnSort !== 'string') break;
        board.columnSorts = board.columnSorts ?? {};
        board.columnSorts[payload.status] = columnSort;
        break;
      }
      case 'set-code-scanning-sort-by-date':
      case 'set-show-dependency-nodes':
      case 'set-criteria-changes-enabled':
      case 'set-sessions-enabled':
      case 'set-mcp-problems-enabled':
      case 'set-skill-update-check': {
        const map = {
          'set-code-scanning-sort-by-date': 'codeScanningSortByDate',
          'set-show-dependency-nodes': 'showDependencyNodes',
          'set-criteria-changes-enabled': 'criteriaChangesEnabled',
          'set-sessions-enabled': 'sessionsEnabled',
          'set-mcp-problems-enabled': 'mcpProblemsEnabled',
          'set-skill-update-check': 'skillUpdateCheck',
        };
        info.viewOptions[map[action]] = Boolean(value);
        break;
      }
      case 'set-skill-update-source':
        info.viewOptions.skillUpdateSource = String(value);
        break;
      case 'set-canvas-update-source':
        info.viewOptions.canvasUpdateSource = String(value);
        break;
      case 'set-backlogged-folder':
        info.workspace.backloggedFolder = String(value);
        break;
      case 'set-cancelled-folder':
        info.workspace.cancelledFolder = String(value);
        break;
      case 'set-completed-folder':
        info.workspace.completedFolder = String(value);
        break;
      case 'set-sonarqube-url':
        info.workspace.sonarQubeUrl = String(value).trim();
        break;
      case 'set-sonarqube-project-key':
        info.workspace.sonarQubeProjectKey = String(value).trim();
        break;
      case 'set-default-root':
        info.defaults.root = String(value);
        break;
      case 'set-default-preview':
        info.defaults.viewMode = value;
        break;
      case 'set-default-update-check':
        info.defaults.skillUpdateCheck = Boolean(value);
        break;
      case 'set-show-ask-agent':
        info.defaults.showAskAgent = Boolean(value);
        break;
      case 'set-mcp-result-format':
        info.defaults.mcpResultFormat = value;
        break;
      case 'set-board-status-order': {
        const scope = payload.scope === 'code-scanning' ? 'code-scanning' : 'todos';
        const board = info.boards.find(candidate => candidate.scope === scope);
        if (board && Array.isArray(payload.statuses)) board.statusOrder = [...payload.statuses];
        break;
      }
      case 'set-board-card-field-visibility': {
        const scope = payload.scope === 'code-scanning' ? 'code-scanning' : 'todos';
        const board = info.boards.find(candidate => candidate.scope === scope);
        if (!board || typeof payload.field !== 'string') break;
        const fields = new Set(board.hiddenCardFields ?? []);
        if (value === true || value === 'true') fields.delete(payload.field);
        else fields.add(payload.field);
        board.hiddenCardFields = [...fields];
        break;
      }
      case 'set-board-card-field-order': {
        const scope = payload.scope === 'code-scanning' ? 'code-scanning' : 'todos';
        const board = info.boards.find(candidate => candidate.scope === scope);
        // The host snapshot always carries the normalized complete order; the
        // client only swaps adjacent known fields, so the posted array is
        // already complete and unique.
        if (board && Array.isArray(payload.fields)) board.cardFieldOrder = [...payload.fields];
        break;
      }
      default: {
        // Scalar board presentation preferences shared by both scopes. The
        // client forwards the typed `value`; the bridge stores it per scope.
        const boardPrefMap = {
          'set-board-card-density': 'cardDensity',
          'set-board-sort': 'sort',
          'set-board-description-preview': 'descriptionPreview',
          'set-board-date-format': 'dateFormat',
          'set-board-tag-limit': 'tagLimit',
          'set-board-title-wrapping': 'titleWrapping',
          'set-board-missing-value-behavior': 'missingValueBehavior',
          'set-board-card-accent': 'cardAccent',
          'set-board-column-width': 'columnWidth',
          'set-board-terminal-card-limit': 'terminalCardLimit',
          'set-board-grouping': 'grouping',
          'set-board-hide-empty-columns': 'hideEmptyColumns',
          'set-board-metadata-labels': 'showMetadataLabels',
        };
        const field = boardPrefMap[action];
        if (!field) throw new Error(`unmapped settings E2E action: ${action}`);
        const scope = payload.scope === 'code-scanning' ? 'code-scanning' : 'todos';
        const board = info.boards.find(candidate => candidate.scope === scope);
        if (!board) throw new Error(`missing ${scope} board for settings E2E action: ${action}`);
        board[field] = field === 'hideEmptyColumns' || field === 'showMetadataLabels' ? Boolean(value) : value;
        break;
      }
    }
  }

  async function captureDiagnostics(name) {
    mkdirSync(REPORTS_DIR, { recursive: true });
    await page.screenshot({ path: join(REPORTS_DIR, `${name}-failure.png`), fullPage: true });
    writeFileSync(join(REPORTS_DIR, `${name}-console.log`), consoleLines.join('\n'), 'utf-8');
  }

  // ---------------------------------------------------------------------
  // Shared assertion helpers (parameterized; failures stay attributable
  // because every test names its setting key / action explicitly).
  // ---------------------------------------------------------------------

  const lastPayload = action => actionPayloads.filter(p => p.action === action).at(-1);
  const readBridge = spec => spec.field.reduce((node, key) => node[key], info);
  const otherScope = scope => (scope === 'todos' ? 'code-scanning' : 'todos');
  const boardOf = scope => info.boards.find(board => board.scope === scope);

  async function reloadSettings() {
    // Compare document time origins so this remains reliable even if a reload
    // starts before this helper is called. A failed POST does not reload;
    // settings.js instead marks #status-message as an error.
    const previousTimeOrigin = pageTimeOrigin;
    await page.waitForFunction(previous => {
      const status = document.querySelector('#status-message');
      return status?.classList.contains('is-error') ||
        (performance.timeOrigin > previous && document.readyState === 'complete');
    }, previousTimeOrigin, { timeout: 15_000 });
    const status = page.locator('#status-message');
    assert.ok(
      !(await status.evaluate(element => element.classList.contains('is-error'))),
      `settings save failed: ${await status.textContent()}`,
    );
    pageTimeOrigin = await page.evaluate(() => performance.timeOrigin);
    await page.waitForSelector('[data-setting]');
  }

  function locateControl(spec, scope) {
    const scopeAttr = scope ? `[data-scope="${scope}"]` : '';
    if (spec.kind === 'bool') return page.locator(`input[type="checkbox"][data-setting="${spec.action}"]${scopeAttr}`);
    if (spec.kind === 'text') return page.locator(`form[data-setting="${spec.action}"]${scopeAttr}`);
    return page.locator(`select[data-setting="${spec.action}"]${scopeAttr}`);
  }

  it('shows separated workspace, extension, and global sections with current values', async () => {
    try {
      assert.ok(await page.locator('#workspace-settings').isVisible(), 'workspace section should render');
      assert.ok(await page.locator('#extension-preferences').isVisible(), 'extension preferences section should render');
      assert.ok(await page.locator('#user-defaults').isVisible(), 'user defaults section should render');

      const rootValue = await page.locator('#set-root').inputValue();
      assert.strictEqual(rootValue, 'docs/todos', 'workspace root folder should show the stored value');
      const defaultPriority = page.locator('select[data-setting="set-default-priority"]');
      assert.strictEqual(await defaultPriority.inputValue(), 'p3', 'global default priority should show the stored value');
      const groupBy = page.locator('select[data-setting="set-group-by"]');
      assert.strictEqual(await groupBy.inputValue(), 'status', 'workspace grouping should show the stored value');

      // Both board scopes render independent visibility fieldsets.
      const todosReady = page.locator('input[data-setting="set-board-status-visibility"][data-scope="todos"][data-status="ready"]');
      const scanningReady = page.locator('input[data-setting="set-board-status-visibility"][data-scope="code-scanning"][data-status="ready"]');
      assert.strictEqual(await todosReady.count(), 1, 'todos board should render a Ready visibility control');
      assert.strictEqual(await scanningReady.count(), 1, 'code-scanning board should render a Ready visibility control');
      assert.strictEqual(await todosReady.isChecked(), true, 'todos Ready starts visible');
      assert.strictEqual(await scanningReady.isChecked(), true, 'code-scanning Ready starts visible');
    } catch (error) {
      await captureDiagnostics('settings-sections');
      throw error;
    }
  });

  it('persists a workspace setting across reload through /settings/action', async () => {
    try {
      const groupBy = page.locator('select[data-setting="set-group-by"]');
      await groupBy.selectOption('priority');
      // settings.js POSTs the typed action and reloads the page.
      await reloadSettings();
      assert.strictEqual(await groupBy.inputValue(), 'priority', 'workspace grouping should persist after save and reload');
      assert.strictEqual(info.viewOptions.groupBy, 'priority', 'host bridge should have received the typed action');
    } catch (error) {
      await captureDiagnostics('settings-persist');
      throw error;
    }
  });

  it('saves a text form value and shows it after reload', async () => {
    try {
      const rootInput = page.locator('#set-root');
      await rootInput.fill('docs/backlog');
      await page.locator('form[data-setting="set-root"] button[type="submit"]').click();
      await reloadSettings();
      assert.strictEqual(await rootInput.inputValue(), 'docs/backlog', 'root folder text value should persist');
      assert.strictEqual(info.workspace.root, 'docs/backlog', 'host bridge should have received the text value');
    } catch (error) {
      await captureDiagnostics('settings-text-form');
      throw error;
    }
  });

  it('persists a changed global default across reload', async () => {
    try {
      const priority = page.locator('select[data-setting="set-default-priority"]');
      assert.strictEqual(await priority.inputValue(), 'p3', 'global default starts at p3');

      // Real rendered interaction: change the select, which settings.js POSTs
      // as a typed action and then reloads the page.
      await priority.selectOption('p1');
      await reloadSettings();

      assert.strictEqual(await priority.inputValue(), 'p1', 'changed global default should remain visible after reload');
      assert.strictEqual(info.defaults.priority, 'p1', 'host bridge should have received the changed global default');
      assert.notStrictEqual(info.defaults.priority, 'p3', 'bridge state must actually change, not just re-render the old value');
    } catch (error) {
      await captureDiagnostics('settings-global-default');
      throw error;
    }
  });

  it('isolates board column visibility per scope', async () => {
    try {
      const todosReady = page.locator('input[data-setting="set-board-status-visibility"][data-scope="todos"][data-status="ready"]');
      const scanningReady = page.locator('input[data-setting="set-board-status-visibility"][data-scope="code-scanning"][data-status="ready"]');

      await todosReady.uncheck();
      await reloadSettings();

      assert.strictEqual(await todosReady.isChecked(), false, 'todos Ready should be hidden after unchecking');
      assert.strictEqual(await scanningReady.isChecked(), true, 'code-scanning Ready must stay visible (scope isolation)');
      assert.deepStrictEqual(
        boardOf('todos').hiddenStatuses,
        ['ready'],
        'host bridge should isolate the hidden status to the todos scope',
      );
      assert.deepStrictEqual(
        boardOf('code-scanning').hiddenStatuses,
        [],
        'code-scanning scope should be untouched',
      );
    } catch (error) {
      await captureDiagnostics('settings-board-visibility');
      throw error;
    }
  });

  it('sets WIP limit in one board scope and persists it across reload', async () => {
    try {
      const todosLimit = page.locator('input[data-setting="set-board-wip-limit"][data-scope="todos"][data-status="pending"]');
      assert.strictEqual(await todosLimit.inputValue(), '5', 'todos pending WIP limit should show initial value');

      await todosLimit.fill('10');
      // Number inputs fire `change` on blur, not on programmatic fill.
      await todosLimit.blur();
      await reloadSettings();

      // Assert bridge received numeric limit in the correct scope and status.
      const wipPayload = lastPayload('set-board-wip-limit');
      assert.ok(wipPayload, 'bridge should have received a WIP limit action');
      assert.strictEqual(wipPayload.scope, 'todos', 'limit must be in todos scope');
      assert.strictEqual(wipPayload.status, 'pending', 'limit must be for pending status');
      assert.strictEqual(typeof wipPayload.limit, 'number', 'limit must be numeric, not a string');
      assert.strictEqual(wipPayload.limit, 10, 'limit value must be 10');

      // Assert persistence through the bridge and re-rendered page.
      assert.strictEqual(await todosLimit.inputValue(), '10', 'changed WIP limit should persist after reload');
      assert.strictEqual(boardOf('todos').wipLimits.pending, 10, 'bridge state should reflect the new limit');

      // Assert scope isolation: the other scope is untouched.
      const scanningLimit = page.locator('input[data-setting="set-board-wip-limit"][data-scope="code-scanning"][data-status="pending"]');
      assert.strictEqual(await scanningLimit.inputValue(), '0', 'code-scanning pending WIP limit should be untouched');
    } catch (error) {
      await captureDiagnostics('settings-wip-limit');
      throw error;
    }
  });

  it('sets column sort in one board scope and persists it across reload', async () => {
    try {
      const todosSort = page.locator('select[data-setting="set-board-column-sort"][data-scope="todos"][data-status="pending"]');
      assert.strictEqual(await todosSort.inputValue(), 'global', 'todos pending column sort should start at global');

      await todosSort.selectOption('priority');
      await reloadSettings();

      // Assert bridge received a defined columnSort (not undefined) in the
      // correct scope. This is the data-attribute bug the review found.
      const sortPayload = lastPayload('set-board-column-sort');
      assert.ok(sortPayload, 'bridge should have received a column sort action');
      assert.strictEqual(sortPayload.scope, 'todos', 'column sort must be in todos scope');
      assert.ok(typeof sortPayload.columnSort === 'string', 'columnSort must be a defined string, not undefined');
      assert.strictEqual(sortPayload.columnSort, 'priority', 'columnSort value must be priority');

      // Assert persistence through the bridge and re-rendered page.
      assert.strictEqual(await todosSort.inputValue(), 'priority', 'changed column sort should persist after reload');
      assert.strictEqual(boardOf('todos').columnSorts.pending, 'priority', 'bridge state should reflect the new column sort');

      // Assert scope isolation: the other scope is untouched.
      const scanningSort = page.locator('select[data-setting="set-board-column-sort"][data-scope="code-scanning"]').nth(1);
      assert.strictEqual(await scanningSort.inputValue(), 'global', 'code-scanning pending column sort should be untouched');
    } catch (error) {
      await captureDiagnostics('settings-column-sort');
      throw error;
    }
  });

  // ---------------------------------------------------------------------
  // Parameterized parity coverage: every canvas-editable contributed
  // VS Code setting. One test per setting key so failures are attributable.
  // ---------------------------------------------------------------------

  async function exerciseVscodeSetting(spec) {
    const control = locateControl(spec);
    assert.ok(await control.count() >= 1, `${spec.key}: rendered control must exist for ${spec.action}`);
    const label = `${spec.key} (${spec.action})`;

    if (spec.kind === 'bool') {
      const before = await control.isChecked();
      const target = !before;
      await control.setChecked(target);
      await reloadSettings();
      const payload = lastPayload(spec.action);
      assert.ok(payload, `${label}: bridge must receive the action`);
      assert.strictEqual(payload.value, target, `${label}: typed boolean payload`);
      assert.strictEqual(readBridge(spec), target, `${label}: bridge state must change`);
      assert.strictEqual(await control.isChecked(), target, `${label}: value must persist after reload`);
    } else if (spec.kind === 'text') {
      const input = control.locator('input[name="value"]');
      await input.fill(spec.value);
      await control.locator('button[type="submit"]').click();
      await reloadSettings();
      const payload = lastPayload(spec.action);
      assert.ok(payload, `${label}: bridge must receive the action`);
      assert.strictEqual(payload.value, spec.value, `${label}: typed text payload`);
      assert.strictEqual(readBridge(spec), spec.value, `${label}: bridge state must change`);
      assert.strictEqual(await input.inputValue(), spec.value, `${label}: value must persist after reload`);
    } else {
      const current = await control.inputValue();
      const target = spec.options.find(option => option !== current);
      await control.selectOption(target);
      await reloadSettings();
      const payload = lastPayload(spec.action);
      assert.ok(payload, `${label}: bridge must receive the action`);
      assert.strictEqual(payload.value, target, `${label}: typed enum payload`);
      assert.strictEqual(readBridge(spec), target, `${label}: bridge state must change`);
      assert.strictEqual(await control.inputValue(), target, `${label}: value must persist after reload`);
    }
  }

  for (const spec of VSCODE_SETTING_SPECS) {
    it(`persists ${spec.key} across reload with a typed payload`, async () => {
      try {
        await exerciseVscodeSetting(spec);
      } catch (error) {
        await captureDiagnostics(`vscode-${spec.action}`);
        throw error;
      }
    });
  }

  // ---------------------------------------------------------------------
  // Parameterized parity coverage: enum + boolean board preferences,
  // exercised independently for BOTH scopes with scope-isolation proof.
  // ---------------------------------------------------------------------

  async function exerciseBoardEnumPref(pref, scope) {
    const field = BOARD_ACTION_FIELD[pref.action];
    const control = page.locator(`select[data-setting="${pref.action}"][data-scope="${scope}"]`);
    assert.ok(await control.count() >= 1, `${pref.key} (${scope}): rendered select must exist`);
    const otherControl = page.locator(`select[data-setting="${pref.action}"][data-scope="${otherScope(scope)}"]`);
    const otherBefore = await otherControl.inputValue();

    const current = await control.inputValue();
    const target = pref.options.find(option => option !== current);
    await control.selectOption(target);
    await reloadSettings();

    const label = `${pref.key} (${pref.action}, ${scope})`;
    const payload = lastPayload(pref.action);
    assert.ok(payload, `${label}: bridge must receive the action`);
    assert.strictEqual(payload.scope, scope, `${label}: payload must carry the scope`);
    assert.strictEqual(payload.value, target, `${label}: typed enum payload`);
    assert.strictEqual(boardOf(scope)[field], target, `${label}: bridge state must change`);
    assert.strictEqual(await control.inputValue(), target, `${label}: value must persist after reload`);
    assert.strictEqual(await otherControl.inputValue(), otherBefore, `${label}: ${otherScope(scope)} scope must be untouched`);
  }

  async function exerciseBoardBoolPref(pref, scope) {
    const field = BOARD_ACTION_FIELD[pref.action];
    const control = page.locator(`input[type="checkbox"][data-setting="${pref.action}"][data-scope="${scope}"]`);
    assert.ok(await control.count() >= 1, `${pref.key} (${scope}): rendered checkbox must exist`);
    const otherControl = page.locator(`input[type="checkbox"][data-setting="${pref.action}"][data-scope="${otherScope(scope)}"]`);
    const otherBefore = await otherControl.isChecked();

    const before = await control.isChecked();
    const target = !before;
    await control.setChecked(target);
    await reloadSettings();

    const label = `${pref.key} (${pref.action}, ${scope})`;
    const payload = lastPayload(pref.action);
    assert.ok(payload, `${label}: bridge must receive the action`);
    assert.strictEqual(payload.scope, scope, `${label}: payload must carry the scope`);
    assert.strictEqual(payload.value, target, `${label}: typed boolean payload`);
    assert.strictEqual(boardOf(scope)[field], target, `${label}: bridge state must change`);
    assert.strictEqual(await control.isChecked(), target, `${label}: value must persist after reload`);
    assert.strictEqual(await otherControl.isChecked(), otherBefore, `${label}: ${otherScope(scope)} scope must be untouched`);
  }

  for (const pref of BOARD_ENUM_PREFS) {
    for (const scope of ['todos', 'code-scanning']) {
      it(`persists board ${pref.key} in ${scope} scope with isolation`, async () => {
        try {
          await exerciseBoardEnumPref(pref, scope);
        } catch (error) {
          await captureDiagnostics(`board-${pref.action}-${scope}`);
          throw error;
        }
      });
    }
  }

  for (const pref of BOARD_BOOL_PREFS) {
    for (const scope of ['todos', 'code-scanning']) {
      it(`persists board ${pref.key} in ${scope} scope with isolation`, async () => {
        try {
          await exerciseBoardBoolPref(pref, scope);
        } catch (error) {
          await captureDiagnostics(`board-${pref.action}-${scope}`);
          throw error;
        }
      });
    }
  }

  // ---------------------------------------------------------------------
  // Per-status board preferences: hiddenCardFields, columnSorts, wipLimits,
  // and hiddenStatuses. Each is exercised independently for BOTH scopes; the
  // legacy todos-only tests above remain as additional coverage.
  // ---------------------------------------------------------------------

  for (const scope of ['todos', 'code-scanning']) {
    const other = otherScope(scope);
    const scopeLabel = scope === 'todos' ? 'todos' : 'code-scanning';

    it(`toggles card field visibility in ${scopeLabel} scope with isolation`, async () => {
      try {
        const control = page.locator(`input[data-setting="set-board-card-field-visibility"][data-scope="${scope}"][data-field="tags"]`);
        assert.strictEqual(await control.count(), 1, `${scopeLabel} should render a tags field checkbox`);
        const otherControl = page.locator(`input[data-setting="set-board-card-field-visibility"][data-scope="${other}"][data-field="tags"]`);
        const otherBefore = await otherControl.isChecked();

        // State-agnostic toggle: flip to the opposite of the current value.
        const before = await control.isChecked();
        const target = !before;
        if (target) await control.check(); else await control.uncheck();
        await reloadSettings();

        const label = `hiddenCardFields (set-board-card-field-visibility, ${scopeLabel})`;
        const payload = lastPayload('set-board-card-field-visibility');
        assert.ok(payload, `${label}: bridge must receive the action`);
        assert.strictEqual(payload.scope, scope, `${label}: payload scope`);
        assert.strictEqual(payload.field, 'tags', `${label}: payload field`);
        assert.strictEqual(payload.value, target, `${label}: typed boolean payload`);
        // Checked = visible = NOT hidden; unchecked = hidden.
        assert.strictEqual(boardOf(scope).hiddenCardFields.includes('tags'), !target, `${label}: bridge state must change`);
        assert.strictEqual(await control.isChecked(), target, `${label}: value must persist after reload`);
        assert.strictEqual(await otherControl.isChecked(), otherBefore, `${label}: ${other} scope must be untouched`);
      } catch (error) {
        await captureDiagnostics(`board-card-field-visibility-${scope}`);
        throw error;
      }
    });

    it(`sets column sort in ${scopeLabel} scope with isolation`, async () => {
      try {
        const control = page.locator(`select[data-setting="set-board-column-sort"][data-scope="${scope}"][data-status="pending"]`);
        assert.strictEqual(await control.count(), 1, `${scopeLabel} should render a pending column-sort select`);
        const otherControl = page.locator(`select[data-setting="set-board-column-sort"][data-scope="${other}"][data-status="pending"]`);
        const otherBefore = await otherControl.inputValue();

        const current = await control.inputValue();
        const target = current === 'title' ? 'global' : 'title';
        await control.selectOption(target);
        await reloadSettings();

        const label = `columnSorts (set-board-column-sort, ${scopeLabel})`;
        const payload = lastPayload('set-board-column-sort');
        assert.ok(payload, `${label}: bridge must receive the action`);
        assert.strictEqual(payload.scope, scope, `${label}: payload scope`);
        assert.strictEqual(payload.columnSort, target, `${label}: typed columnSort payload`);
        assert.strictEqual(boardOf(scope).columnSorts.pending, target, `${label}: bridge state must change`);
        assert.strictEqual(await control.inputValue(), target, `${label}: value must persist after reload`);
        assert.strictEqual(await otherControl.inputValue(), otherBefore, `${label}: ${other} scope must be untouched`);
      } catch (error) {
        await captureDiagnostics(`board-column-sort-${scope}`);
        throw error;
      }
    });

    it(`sets WIP limit in ${scopeLabel} scope with isolation`, async () => {
      try {
        const control = page.locator(`input[data-setting="set-board-wip-limit"][data-scope="${scope}"][data-status="pending"]`);
        assert.strictEqual(await control.count(), 1, `${scopeLabel} should render a pending WIP limit input`);
        const otherControl = page.locator(`input[data-setting="set-board-wip-limit"][data-scope="${other}"][data-status="pending"]`);
        const otherBefore = await otherControl.inputValue();

        // State-agnostic: pick a numeric value different from the current one.
        const current = Number(await control.inputValue());
        const target = current === 7 ? 8 : 7;
        await control.fill(String(target));
        await control.blur();
        await reloadSettings();

        const label = `wipLimits (set-board-wip-limit, ${scopeLabel})`;
        const payload = lastPayload('set-board-wip-limit');
        assert.ok(payload, `${label}: bridge must receive the action`);
        assert.strictEqual(payload.scope, scope, `${label}: payload scope`);
        assert.strictEqual(typeof payload.limit, 'number', `${label}: limit must be numeric`);
        assert.strictEqual(payload.limit, target, `${label}: limit value`);
        assert.strictEqual(boardOf(scope).wipLimits.pending, target, `${label}: bridge state must change`);
        assert.strictEqual(await control.inputValue(), String(target), `${label}: value must persist after reload`);
        assert.strictEqual(await otherControl.inputValue(), otherBefore, `${label}: ${other} scope must be untouched`);
      } catch (error) {
        await captureDiagnostics(`board-wip-limit-${scope}`);
        throw error;
      }
    });

    it(`toggles status visibility in ${scopeLabel} scope with isolation`, async () => {
      try {
        const control = page.locator(`input[data-setting="set-board-status-visibility"][data-scope="${scope}"][data-status="ready"]`);
        assert.strictEqual(await control.count(), 1, `${scopeLabel} should render a ready visibility checkbox`);
        const otherControl = page.locator(`input[data-setting="set-board-status-visibility"][data-scope="${other}"][data-status="ready"]`);
        const otherBefore = await otherControl.isChecked();

        const before = await control.isChecked();
        const target = !before;
        if (target) await control.check(); else await control.uncheck();
        await reloadSettings();

        const label = `hiddenStatuses (set-board-status-visibility, ${scopeLabel})`;
        const payload = lastPayload('set-board-status-visibility');
        assert.ok(payload, `${label}: bridge must receive the action`);
        assert.strictEqual(payload.scope, scope, `${label}: payload scope`);
        assert.strictEqual(payload.status, 'ready', `${label}: payload status`);
        assert.strictEqual(payload.value, target, `${label}: typed boolean payload`);
        // Checked = visible = NOT hidden; unchecked = hidden.
        assert.strictEqual(boardOf(scope).hiddenStatuses.includes('ready'), !target, `${label}: bridge state must change`);
        assert.strictEqual(await control.isChecked(), target, `${label}: value must persist after reload`);
        assert.strictEqual(await otherControl.isChecked(), otherBefore, `${label}: ${other} scope must be untouched`);
      } catch (error) {
        await captureDiagnostics(`board-status-visibility-${scope}`);
        throw error;
      }
    });
  }

  // ---------------------------------------------------------------------
  // statusOrder: move-button surface (posts the full ordered array).
  // Exercised independently for both scopes.
  // ---------------------------------------------------------------------

  for (const scope of ['todos', 'code-scanning']) {
    it(`reorders board status columns in ${scope} scope via move buttons and persists`, async () => {
      try {
        const list = page.locator(`.settings-order-list[data-setting="set-board-status-order"][data-scope="${scope}"]`);
        assert.strictEqual(await list.count(), 1, `${scope} should render a status order list`);
        const before = (await list.getAttribute('data-order')).split(',');
        const otherList = page.locator(`.settings-order-list[data-setting="set-board-status-order"][data-scope="${otherScope(scope)}"]`);
        const otherBefore = await otherList.getAttribute('data-order');
        // Move the second status down; the client swaps adjacent entries and
        // posts the full ordered array.
        const targetStatus = before[1];
        const moveDown = page.locator(`button[data-move="down"][data-scope="${scope}"][data-status="${targetStatus}"]`);
        await moveDown.click();
        await reloadSettings();

        const label = `statusOrder (set-board-status-order, ${scope})`;
        const payload = lastPayload('set-board-status-order');
        assert.ok(payload, `${label}: bridge must receive the action`);
        assert.strictEqual(payload.scope, scope, `${label}: payload scope`);
        assert.ok(Array.isArray(payload.statuses), `${label}: statuses must be an array`);
        assert.deepStrictEqual(boardOf(scope).statusOrder, payload.statuses, `${label}: bridge state must match the posted order`);
        assert.notDeepStrictEqual(payload.statuses, before, `${label}: order must actually change`);
        const after = (await list.getAttribute('data-order')).split(',');
        assert.deepStrictEqual(after, payload.statuses, `${label}: rendered order must reflect the persisted order`);
        assert.strictEqual(
          await otherList.getAttribute('data-order'),
          otherBefore,
          `${label}: ${otherScope(scope)} scope must be untouched`,
        );
      } catch (error) {
        await captureDiagnostics(`board-status-order-${scope}`);
        throw error;
      }
    });
  }

  // ---------------------------------------------------------------------
  // cardFieldOrder: move-button surface (posts the full ordered array of
  // known card fields). The host snapshot always carries the canonical
  // effective order, so the rendered list starts from it and the client
  // swaps adjacent entries. Exercised independently for both scopes.
  // ---------------------------------------------------------------------

  const DEFAULT_CARD_FIELD_ORDER = ['id', 'key', 'priority', 'group', 'blocked', 'tags', 'createdAt', 'updatedAt'];

  for (const scope of ['todos', 'code-scanning']) {
    it(`reorders card fields in ${scope} scope via move buttons and persists`, async () => {
      try {
        const list = page.locator(`.settings-order-list[data-setting="set-board-card-field-order"][data-scope="${scope}"]`);
        assert.strictEqual(await list.count(), 1, `${scope} should render a card field order list`);
        const before = (await list.getAttribute('data-order')).split(',');
        assert.deepStrictEqual(
          before,
          DEFAULT_CARD_FIELD_ORDER,
          `${scope} should render the canonical default field order until customized`,
        );
        const otherList = page.locator(`.settings-order-list[data-setting="set-board-card-field-order"][data-scope="${otherScope(scope)}"]`);
        const otherBefore = await otherList.getAttribute('data-order');

        // Move the second field down; the client swaps adjacent entries and
        // posts the full ordered array.
        const targetField = before[1];
        const moveDown = page.locator(`button[data-move="down"][data-scope="${scope}"][data-field="${targetField}"]`);
        await moveDown.click();
        await reloadSettings();

        const label = `cardFieldOrder (set-board-card-field-order, ${scope})`;
        const payload = lastPayload('set-board-card-field-order');
        assert.ok(payload, `${label}: bridge must receive the action`);
        assert.strictEqual(payload.scope, scope, `${label}: payload scope`);
        assert.ok(Array.isArray(payload.fields), `${label}: fields must be an array`);
        assert.deepStrictEqual(
          boardOf(scope).cardFieldOrder,
          payload.fields,
          `${label}: bridge state must match the posted order`,
        );
        assert.notDeepStrictEqual(payload.fields, before, `${label}: order must actually change`);
        const after = (await list.getAttribute('data-order')).split(',');
        assert.deepStrictEqual(after, payload.fields, `${label}: rendered order must reflect the persisted order`);
        assert.strictEqual(
          await otherList.getAttribute('data-order'),
          otherBefore,
          `${label}: ${otherScope(scope)} scope must be untouched`,
        );
      } catch (error) {
        await captureDiagnostics(`board-card-field-order-${scope}`);
        throw error;
      }
    });
  }

  it('refuses card field order edits when the board context is missing', async () => {
    // Degrade the host context the same way a rootless canvas would; the
    // bridge serves whatever `info` holds, so mutating it drives the reload.
    const savedHost = info.host;
    try {
      info.host = { extensionHost: false };
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#board-settings-heading');
      for (const scope of ['todos', 'code-scanning']) {
        const fieldset = page.locator(`fieldset:has(legend:has-text("${scope === 'todos' ? 'Todos board' : 'Code-scanning board'}"))`);
        const list = fieldset.locator('.settings-order-list[data-setting="set-board-card-field-order"]');
        assert.strictEqual(await list.count(), 0, `${scope}: field order must degrade to read-only without board capability`);
        const output = fieldset.locator('label.settings-control:has(span:has-text("Field order")) output.settings-readonly');
        assert.strictEqual(await output.count(), 1, `${scope}: read-only field order row must render`);
        assert.match(await output.textContent(), /Requires/, `${scope}: read-only row must explain why it cannot be edited`);
      }
    } finally {
      info.host = savedHost;
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForSelector('[data-setting]');
      pageTimeOrigin = await page.evaluate(() => performance.timeOrigin);
    }
  });

  // ---------------------------------------------------------------------
  // Documented surface gap: agendo.canvas.sectionOrder is edited through the
  // todo-page section reorder UI (assets/page.js), not the Settings page.
  // This test locks in that the Settings page renders no control for it.
  // ---------------------------------------------------------------------

  it('renders no settings-page control for agendo.canvas.sectionOrder', async () => {
    try {
      assert.strictEqual(
        await page.locator('[data-setting="set-section-order"]').count(),
        0,
        'sectionOrder has no Settings-page control; it is a todo-page surface',
      );
    } catch (error) {
      await captureDiagnostics('gap-section-order');
      throw error;
    }
  });
});
