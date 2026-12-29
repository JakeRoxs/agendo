/**
 * Real-browser smoke test for the consolidated Settings canvas page
 * (resources/canvas/agendo-work-session/settings.mjs + assets/settings.js,
 * served by server.mjs /settings and /settings/action).
 *
 * The production settings renderer, client script, and HTTP routing are real;
 * the extension host is represented by an injected bridge that mimics
 * SettingsService persistence. This verifies that settings changes round-trip
 * through the rendered page and survive reload, and that per-board column
 * visibility is isolated between the Todos and Code Scanning boards. The
 * SettingsService validation itself is covered by the extension suites.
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

const INITIAL_INFO = {
  extensionVersion,
  workspace: {
    root: 'docs/todos',
    gitignored: true,
    backloggedFolder: 'backlogged',
    cancelledFolder: 'cancelled',
    completedFolder: 'completed',
  },
  viewOptions: { viewMode: 'default', groupBy: 'status', sortByDate: false },
  defaults: { root: 'docs/todos', priority: 'p3', viewMode: 'default' },
  boards: [
    { scope: 'todos', hiddenStatuses: [], wipLimits: { pending: 5 }, columnSorts: { pending: 'global' } },
    { scope: 'code-scanning', hiddenStatuses: [] },
  ],
  skill: { known: true, installed: true, installedVersion: '1.5.1', bundledVersion: '1.5.1' },
  canvas: { known: true, installed: true, installedVersion: '0.1.6', bundledVersion: '0.1.6' },
};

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
      default:
        break;
    }
  }

  async function captureDiagnostics(name) {
    mkdirSync(REPORTS_DIR, { recursive: true });
    await page.screenshot({ path: join(REPORTS_DIR, `${name}-failure.png`), fullPage: true });
    writeFileSync(join(REPORTS_DIR, `${name}-console.log`), consoleLines.join('\n'), 'utf-8');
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
      await page.waitForLoadState('load');
      await page.waitForSelector('select[data-setting="set-group-by"]');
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
      await page.waitForLoadState('load');
      await page.waitForSelector('#set-root');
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
      await page.waitForLoadState('load');
      await page.waitForSelector('select[data-setting="set-default-priority"]');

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
      await page.waitForLoadState('load');
      await page.waitForSelector('input[data-setting="set-board-status-visibility"][data-scope="todos"]');

      assert.strictEqual(await todosReady.isChecked(), false, 'todos Ready should be hidden after unchecking');
      assert.strictEqual(await scanningReady.isChecked(), true, 'code-scanning Ready must stay visible (scope isolation)');
      assert.deepStrictEqual(
        info.boards.find(board => board.scope === 'todos').hiddenStatuses,
        ['ready'],
        'host bridge should isolate the hidden status to the todos scope',
      );
      assert.deepStrictEqual(
        info.boards.find(board => board.scope === 'code-scanning').hiddenStatuses,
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
      await page.waitForLoadState('load');
      await page.waitForSelector('input[data-setting="set-board-wip-limit"][data-scope="todos"][data-status="pending"]');

      // Assert bridge received numeric limit in the correct scope and status.
      const wipPayload = actionPayloads.filter(p => p.action === 'set-board-wip-limit').at(-1);
      assert.ok(wipPayload, 'bridge should have received a WIP limit action');
      assert.strictEqual(wipPayload.scope, 'todos', 'limit must be in todos scope');
      assert.strictEqual(wipPayload.status, 'pending', 'limit must be for pending status');
      assert.strictEqual(typeof wipPayload.limit, 'number', 'limit must be numeric, not a string');
      assert.strictEqual(wipPayload.limit, 10, 'limit value must be 10');

      // Assert persistence through the bridge and re-rendered page.
      assert.strictEqual(await todosLimit.inputValue(), '10', 'changed WIP limit should persist after reload');
      assert.strictEqual(info.boards.find(b => b.scope === 'todos').wipLimits.pending, 10, 'bridge state should reflect the new limit');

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
      // The column-sort select does not carry data-status in the current
      // markup; pending is the second status in the STATUSES render order.
      const todosSort = page.locator('select[data-setting="set-board-column-sort"][data-scope="todos"]').nth(1);
      assert.strictEqual(await todosSort.inputValue(), 'global', 'todos pending column sort should start at global');

      await todosSort.selectOption('priority');
      await page.waitForLoadState('load');
      await page.waitForSelector('select[data-setting="set-board-column-sort"][data-scope="todos"]');

      // Assert bridge received a defined columnSort (not undefined) in the
      // correct scope. This is the data-attribute bug the review found.
      const sortPayload = actionPayloads.filter(p => p.action === 'set-board-column-sort').at(-1);
      assert.ok(sortPayload, 'bridge should have received a column sort action');
      assert.strictEqual(sortPayload.scope, 'todos', 'column sort must be in todos scope');
      assert.ok(typeof sortPayload.columnSort === 'string', 'columnSort must be a defined string, not undefined');
      assert.strictEqual(sortPayload.columnSort, 'priority', 'columnSort value must be priority');

      // Assert persistence through the bridge and re-rendered page.
      assert.strictEqual(await todosSort.inputValue(), 'priority', 'changed column sort should persist after reload');
      assert.strictEqual(info.boards.find(b => b.scope === 'todos').columnSorts.pending, 'priority', 'bridge state should reflect the new column sort');

      // Assert scope isolation: the other scope is untouched.
      const scanningSort = page.locator('select[data-setting="set-board-column-sort"][data-scope="code-scanning"]').nth(1);
      assert.strictEqual(await scanningSort.inputValue(), 'global', 'code-scanning pending column sort should be untouched');
    } catch (error) {
      await captureDiagnostics('settings-column-sort');
      throw error;
    }
  });
});
