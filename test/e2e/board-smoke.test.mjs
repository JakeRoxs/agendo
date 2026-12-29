/**
 * Real-browser smoke tests for the Agendo work-session canvas board and todo page.
 *
 * Unlike the extension-host suites, these drive the production canvas stack
 * (server.mjs, board.html, board.mjs, page.mjs, assets/page.js, assets/page.css,
 * assets/settings.js, settings.mjs, todos.mjs) in an actual Chromium browser:
 * every interaction is a rendered DOM click, and persistence is verified both
 * on screen and in the fixture Markdown files.
 *
 * The extension host is represented by an injected bridge (the same shape the
 * VS Code host supplies): `getBoardSnapshot` and `handleBoardMessage`. The board
 * renderer, toolbar, scoped-command routing, stylesheets, and HTTP server are
 * production code. Checks that live entirely inside the host (FilterService
 * semantics, SettingsService validation, installed VS Code profile behavior)
 * remain covered by the extension suites and are noted as gaps.
 *
 * Failure diagnostics (screenshot + console log) are written under
 * reports/e2e/ for CI artifact upload.
 */
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { closeServer, createInstanceServer, listen, navigate } from '../../resources/canvas/agendo-work-session/server.mjs';
import { DEFAULT_SECTION_ORDERS, SECTION_IDS, normalizeSectionOrder } from '../../resources/canvas/agendo-work-session/sectionOrder.mjs';
import { listTodoSummaries } from '../../resources/canvas/agendo-work-session/todos.mjs';

const FIXTURE_ID = '901';
const FIXTURE_CRITERION = 'Criterion one is verifiable';
const REPORTS_DIR = fileURLToPath(new URL('../../reports/e2e/', import.meta.url));

const STATUS_ORDER = ['pending', 'in-progress', 'ready', 'backlogged', 'completed', 'cancelled'];
const STATUS_LABEL = {
  pending: 'Pending',
  'in-progress': 'In Progress',
  ready: 'Ready',
  backlogged: 'Backlog',
  completed: 'Complete',
  cancelled: 'Cancelled',
};

// Minimal fixtures so a status filter visibly changes the rendered columns.
const FIXTURES = [
  { id: '901', status: 'ready', priority: 'p2' },
  { id: '902', status: 'pending', priority: 'p1' },
  { id: '903', status: 'completed', priority: 'p3' },
  { id: '904', status: 'cancelled', priority: 'p1' },
];

function seedFixtures(todosRoot) {
  mkdirSync(todosRoot, { recursive: true });
  for (const fixture of FIXTURES) {
    writeFileSync(
      join(todosRoot, `${fixture.id}-${fixture.status}-${fixture.priority}-browser-smoke.md`),
      [
        '---',
        `status: ${fixture.status}`,
        `priority: ${fixture.priority}`,
        '---',
        '',
        `# Browser smoke fixture ${fixture.id}`,
        '',
        '## Acceptance Criteria',
        '',
        '- [ ] Criterion one is verifiable',
        '- [ ] Criterion two remains unchecked',
        '',
        '## Problem Statement',
        '',
        'The board needs a real-browser test for the section-order edit surface.',
        '',
        '## Resume Context',
        '',
        '- Current state: section order coverage is missing from the browser suite.',
        '- Next step: prove the rendered order persists through a host reload.',
        '',
        '## Work Log',
        '',
        '### 2026-12-11T00:00:00Z',
        '- Seeded fixture for the e2e smoke test.',
        '',
      ].join('\n'),
      'utf-8',
    );
  }
}

/**
 * Stateful injected host bridge. Mirrors the board-view contract: the renderer
 * shows "Clear Filters" only while a filter is active, scoped toolbar commands
 * carry the per-scope command prefix (`agendo` vs `agendo.codeScanning`), and a
 * saved hidden status preference persists independently of the active filter.
 *
 * Bridge-vs-host semantics: the real host (FilterService + BoardViewProvider +
 * SettingsService) owns the saved `hiddenStatuses` preference, the filter logic,
 * and the per-status canvas section order. This bridge reproduces only the
 * observable contracts the renderer consumes, so the tests prove the renderer
 * restores saved visibility (not all statuses) after clearing and re-reads a
 * saved section order after reload — without exercising host-side validation.
 */
function createBridge(root, getEntry) {
  // Seeded saved hidden preference for the todos scope, mirroring what the host
  // would persist. reset() intentionally keeps this: it is a saved preference,
  // not transient filter state.
  const state = {
    hidden: { todos: ['backlogged'], 'code-scanning': [] },
    filters: { todos: false, 'code-scanning': false },
    commands: [],
    // Per-status canvas section orders, the workspace-scoped
    // `agendo.canvas.sectionOrder` object the host persists. Seeded with one
    // custom layout so per-status independence is observable. reset() keeps it:
    // it is a saved preference, not transient state.
    sectionOrders: { pending: ['work-log', 'criteria', 'description'] },
    actions: [],
  };
  return {
    state,
    reset() {
      state.filters.todos = false;
      state.filters['code-scanning'] = false;
      state.commands.length = 0;
    },
    /** Mirrors SettingsService.getSectionOrders(): malformed entries are skipped. */
    getSectionOrders: async () => ({ ...state.sectionOrders }),
    /**
     * Mirrors SettingsService.handleSectionOrder(): the status must be a known
     * lifecycle status and the order an array of section ids. Only the moved
     * status is written, so other statuses keep their own orders.
     */
    handleSettingsAction: async payload => {
      state.actions.push(structuredClone(payload));
      if (payload?.action !== 'set-section-order') return { success: true, reload: false };
      const { status, order } = payload;
      if (!Object.hasOwn(DEFAULT_SECTION_ORDERS, status)) {
        throw new TypeError('Unknown section order status');
      }
      if (!Array.isArray(order) || order.some(id => typeof id !== 'string')) {
        throw new TypeError('Missing or invalid section order');
      }
      state.sectionOrders[status] = normalizeSectionOrder(status, order);
      return { success: true, reload: false };
    },
    getBoardSnapshot: async scope => {
      const all = [...listTodoSummaries(root).values()];
      const active = state.filters[scope] === true;
      const hidden = state.hidden[scope] ?? [];
      // Mirror production buildColumns: an active filter narrows to the single
      // matching column (temporarily overriding saved visibility); clearing
      // restores the saved hidden preference rather than every status.
      const statuses = active ? ['ready'] : STATUS_ORDER.filter(status => !hidden.includes(status));
      const columns = statuses.map(status => {
        const todos = all
          .filter(todo => todo.status === status)
          .map(todo => ({
            id: todo.id,
            title: todo.title,
            summary: '',
            status: todo.status,
            priority: todo.priority,
            tags: [],
            blocked: false,
          }));
        return { status, label: STATUS_LABEL[status], icon: '', todos, totalCount: todos.length };
      });
      return {
        scope,
        columns,
        filtersActive: active,
        cardFields: [{ field: 'id', label: 'ID', visible: true }],
        cardDensity: 'comfortable',
        sort: 'default',
        descriptionPreview: 'hidden',
        hideEmptyColumns: false,
        showMetadataLabels: false,
        dateFormat: 'relative',
        tagLimit: 'all',
        titleWrapping: 'oneLine',
        missingValueBehavior: 'omit',
        cardAccent: 'none',
        columnWidth: 'standard',
        terminalCardLimit: 'all',
        columnSorts: {},
        grouping: 'none',
        wipLimits: {},
      };
    },
    handleBoardMessage: async (scope, message) => {
      if (message?.type === 'open' && typeof message.todoId === 'string') {
        navigate(getEntry(), message.todoId);
        return;
      }
      if (message?.type === 'scopedCommand' && typeof message.command === 'string') {
        state.commands.push({ scope, command: message.command });
        const match = /^agendo(?:\.codeScanning)?\.(filter|clearFilters)$/.exec(message.command);
        if (match) {
          if (match[1] === 'filter') state.filters[scope] = true;
          if (match[1] === 'clearFilters') state.filters[scope] = false;
        }
      }
    },
  };
}

describe('canvas board browser smoke', () => {
  let root;
  let entry;
  let bridge;
  let browser;
  let page;
  const consoleLines = [];

  before(async () => {
    rmSync(REPORTS_DIR, { recursive: true, force: true });
    try {
      root = mkdtempSync(join(tmpdir(), 'agendo-e2e-'));
      seedFixtures(join(root, 'docs', 'todos'));
      bridge = createBridge(root, () => entry);
      entry = createInstanceServer(root, {
        getBoardSnapshot: bridge.getBoardSnapshot,
        handleBoardMessage: bridge.handleBoardMessage,
        getSectionOrders: bridge.getSectionOrders,
        handleSettingsAction: bridge.handleSettingsAction,
      });
      await listen(entry);
      navigate(entry, { kind: 'board', scope: 'todos' });

      browser = await chromium.launch();
      const context = await browser.newContext();
      page = await context.newPage();
      page.on('console', message => consoleLines.push(`[console:${message.type()}] ${message.text()}`));
      page.on('pageerror', error => consoleLines.push(`[pageerror] ${error.message}`));
      await page.goto(entry.url, { waitUntil: 'domcontentloaded' });
    } catch (error) {
      if (page) {
        await captureDiagnostics('board-smoke-setup');
      } else {
        mkdirSync(REPORTS_DIR, { recursive: true });
        writeFileSync(join(REPORTS_DIR, 'board-smoke-setup-console.log'), consoleLines.join('\n'), 'utf-8');
      }
      throw error;
    }
  });

  after(async () => {
    await browser?.close();
    if (entry?.server) await closeServer(entry.server);
    if (root) rmSync(root, { recursive: true, force: true });
    // reports/e2e/ is intentionally left in place for CI artifact upload.
  });

  async function captureDiagnostics(name) {
    mkdirSync(REPORTS_DIR, { recursive: true });
    await page.screenshot({ path: join(REPORTS_DIR, `${name}-failure.png`), fullPage: true });
    writeFileSync(join(REPORTS_DIR, `${name}-console.log`), consoleLines.join('\n'), 'utf-8');
  }

  async function gotoBoard(scope) {
    bridge.reset();
    navigate(entry, { kind: 'board', scope });
    // The previous view may still be self-reloading (the todo page reloads
    // after mutations), which aborts or interrupts our navigation. Retry on any
    // navigation error with a short settle delay until the card renders, which
    // is the stable signal that the board is up.
    let lastError;
    for (let attempt = 0; attempt < 8; attempt++) {
      try {
        await page.goto(entry.url, { waitUntil: 'domcontentloaded', timeout: 10_000 });
        await page.locator(`.card[data-todo-id="${FIXTURE_ID}"]`).waitFor({ timeout: 10_000 });
        return;
      } catch (error) {
        lastError = error;
        const message = String(error?.message ?? error);
        if (!/ERR_ABORTED|interrupted|Timeout/i.test(message)) throw error;
        await new Promise(resolve => setTimeout(resolve, 250));
      }
    }
    throw lastError;
  }

  const clearFiltersButton = () => page.locator('button[aria-label="Clear Filters"]');
  const filterButton = () => page.locator('button[aria-label="Filter"]');

  async function waitForClearFilters(present) {
    await page.waitForFunction(
      want => Boolean(document.querySelector('button[aria-label="Clear Filters"]')) === want,
      present,
      { timeout: 15_000 },
    );
  }

  it('uses pointer and keyboard interactions through board, criteria, and reopen', async () => {
    const card = page.locator(`.card[data-todo-id="${FIXTURE_ID}"]`);
    const cardTitle = card.locator('.card-title');
    const criterion = page.locator('input[data-index="0"]');
    const secondCriterion = page.locator('input[data-index="1"]');

    try {
      await card.waitFor({ timeout: 15_000 });
      assert.ok(await cardTitle.isVisible(), 'board card title should be visible');

      await cardTitle.click();
      await page.locator(`body[data-todo-id="${FIXTURE_ID}"]`).waitFor({ timeout: 15_000 });

      await criterion.waitFor({ timeout: 15_000 });
      assert.strictEqual(await criterion.isChecked(), false, 'criterion starts unchecked');

      await criterion.click();
      await page.locator('input[data-index="0"]:checked').waitFor({ timeout: 15_000 });
      assert.strictEqual(await criterion.isChecked(), true, 'criterion renders checked after reload');

      const filePath = join(root, 'docs', 'todos', `${FIXTURE_ID}-ready-p2-browser-smoke.md`);
      const markdown = readFileSync(filePath, 'utf-8');
      assert.match(markdown, new RegExp(`- \\[x\\] ${FIXTURE_CRITERION.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`), 'markdown criterion is checked');
      assert.match(markdown, /- \[ \] Criterion two remains unchecked/, 'untouched criterion stays unchecked');

      const backButton = page.locator('[data-nav="back"]');
      await backButton.click();
      await card.waitFor({ timeout: 15_000 });

      await cardTitle.click();
      await page.locator(`body[data-todo-id="${FIXTURE_ID}"]`).waitFor({ timeout: 15_000 });
      await criterion.waitFor({ timeout: 15_000 });
      assert.strictEqual(await criterion.isChecked(), true, 'criterion remains checked after reopening');
      assert.strictEqual(await secondCriterion.isChecked(), false, 'second criterion starts unchecked');
      await secondCriterion.press('Space');
      await page.locator('input[data-index="1"]:checked').waitFor({ timeout: 15_000 });
      assert.strictEqual(await secondCriterion.isChecked(), true, 'Space toggles the rendered checkbox');

      const reopenedMarkdown = readFileSync(filePath, 'utf-8');
      assert.match(reopenedMarkdown, /- \[x\] Criterion two remains unchecked/, 'keyboard toggle persists to fixture Markdown');
    } catch (error) {
      await captureDiagnostics('board-smoke');
      throw error;
    }
  });

  it('keeps board scope and scoped-command prefixes separate', async () => {
    try {
      await gotoBoard('todos');
      await filterButton().click();
      await waitForClearFilters(true);
      assert.deepStrictEqual(
        bridge.state.commands.at(-1),
        { scope: 'todos', command: 'agendo.filter' },
        'todos board posts the bare agendo prefix',
      );

      // Switch scope through the shared omnibox (real rendered interaction).
      const omnibox = page.locator('[data-omnibox-input]');
      await omnibox.click();
      await omnibox.fill('>Open Code Scanning Board');
      const scanningOption = page.locator('.omnibox-option', { hasText: 'Open Code Scanning Board' });
      await scanningOption.waitFor({ timeout: 5_000 });
      await scanningOption.click();
      await page.locator('#board[aria-label="Code-scanning task board"]').waitFor({ timeout: 15_000 });

      await filterButton().click();
      await waitForClearFilters(true);
      assert.deepStrictEqual(
        bridge.state.commands.at(-1),
        { scope: 'code-scanning', command: 'agendo.codeScanning.filter' },
        'code-scanning board posts the scoped code-scanning prefix',
      );

      // Filter state must not leak across scopes: returning to the todos board
      // keeps its own active filter while the scanning board is independent.
      await page.locator('[data-omnibox-input]').click();
      await page.locator('[data-omnibox-input]').fill('>Open Todos Board');
      const todosOption = page.locator('.omnibox-option', { hasText: 'Open Todos Board' });
      await todosOption.waitFor({ timeout: 5_000 });
      await todosOption.click();
      await page.locator('#board[aria-label="Agendo task board"]').waitFor({ timeout: 15_000 });
      assert.strictEqual(bridge.state.filters['code-scanning'], true, 'scanning filter stays active');
      assert.strictEqual(bridge.state.filters.todos, true, 'todos filter stays active');
    } catch (error) {
      await captureDiagnostics('board-scope-separation');
      throw error;
    }
  });

  it('restores a saved hidden column when filters are cleared, not every status', async () => {
    try {
      await gotoBoard('todos');
      const columns = () => page.locator('.column');
      const hiddenStatus = 'backlogged';
      const expectedColumns = STATUS_ORDER.filter(status => status !== hiddenStatus);

      // Seeded saved preference: the backlogged column is hidden, so only the
      // other five statuses render while no filter is active.
      await waitForClearFilters(false);
      assert.strictEqual(
        await columns().count(),
        expectedColumns.length,
        'saved hidden column stays hidden while unfiltered',
      );
      assert.strictEqual(
        await page.locator(`.column[data-status="${hiddenStatus}"]`).count(),
        0,
        'saved hidden column must not render unfiltered',
      );

      await filterButton().click();
      await waitForClearFilters(true);
      assert.strictEqual(await columns().count(), 1, 'active filter narrows to the matching column');
      assert.strictEqual(await page.locator('.column[data-status="ready"]').count(), 1);
      assert.strictEqual(await page.locator(`.card[data-todo-id="${FIXTURE_ID}"]`).count(), 1);

      await clearFiltersButton().click();
      await page.waitForFunction(() => !document.querySelector('button[aria-label="Clear Filters"]'), undefined, { timeout: 15_000 });
      // Clearing must reapply the saved visibility, not reset to all statuses.
      assert.strictEqual(
        await columns().count(),
        expectedColumns.length,
        'clearing restores the saved column visibility, not every status',
      );
      assert.strictEqual(
        await page.locator(`.column[data-status="${hiddenStatus}"]`).count(),
        0,
        'saved hidden column stays hidden after clearing filters',
      );
      assert.strictEqual(await page.locator('.column[data-status="ready"]').count(), 1, 'ready column renders after clearing');
      assert.deepStrictEqual(
        bridge.state.commands.at(-1),
        { scope: 'todos', command: 'agendo.clearFilters' },
        'clearing posts the scoped clearFilters command',
      );
    } catch (error) {
      await captureDiagnostics('board-filter-lifecycle');
      throw error;
    }
  });

  it('reorders a status section order from the todo page and persists it', async () => {
    try {
      await gotoBoard('todos');
      const card = page.locator(`.card[data-todo-id="${FIXTURE_ID}"]`);
      await card.waitFor({ timeout: 15_000 });
      await card.locator('.card-title').click();
      await page.locator(`body[data-todo-id="${FIXTURE_ID}"]`).waitFor({ timeout: 15_000 });

      const status = 'ready';
      const orderFromDom = () =>
        page.$$eval('[data-section-handle]', elements => elements.map(element => element.dataset.sectionHandle));
      const initial = await orderFromDom();
      assert.ok(initial.length >= 3, 'todo page should render several reorderable sections');
      // Sections that carry no content are omitted, so compare against the
      // default order restricted to what actually rendered.
      const rendered = new Set(initial);
      const expectedDefault = DEFAULT_SECTION_ORDERS[status].filter(id => rendered.has(id));
      assert.deepStrictEqual(initial, expectedDefault, 'sections start in the default order');

      // Real keyboard interaction on a focused reorder handle moves one section.
      const firstHandle = page.locator('[data-section-handle]').first();
      await firstHandle.press('ArrowDown');
      await page.waitForFunction(
        text => document.getElementById('status-message')?.textContent === text,
        `Section order saved for ${status} todos.`,
        { timeout: 15_000 },
      );

      const moved = [...initial];
      [moved[0], moved[1]] = [moved[1], moved[0]];
      assert.deepStrictEqual(await orderFromDom(), moved, 'DOM order reflects the move');

      // The POST carries the status and the full resulting order.
      const payload = bridge.state.actions.at(-1);
      assert.deepStrictEqual(payload, { action: 'set-section-order', status, order: moved });
      assert.ok(moved.every(id => SECTION_IDS.includes(id)), 'posted order uses known section ids');
      // The host normalizes the posted order before persisting: known ids keep
      // their positions and missing sections are appended in default order.
      assert.deepStrictEqual(
        bridge.state.sectionOrders[status],
        normalizeSectionOrder(status, moved),
        'host bridge persists the normalized order',
      );
      // Only the moved status is written; other statuses keep independent orders.
      assert.deepStrictEqual(Object.keys(bridge.state.sectionOrders), ['pending', status]);

      // Reload: the server re-renders from the persisted order, not the default.
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.locator(`body[data-todo-id="${FIXTURE_ID}"]`).waitFor({ timeout: 15_000 });
      assert.deepStrictEqual(await orderFromDom(), moved, 'saved order survives a reload');
      assert.deepStrictEqual(bridge.state.actions.length, 1, 'reloading must not re-post the order');

      // Isolation: a todo in another status renders its own seeded saved order,
      // not the order just written for `ready`. The pending default starts with
      // `scanner`, so a `work-log`-first order can only come from the seed.
      await page.locator('[data-nav="back"]').click();
      await card.waitFor({ timeout: 15_000 });
      await page.locator('.card[data-todo-id="902"] .card-title').click();
      await page.locator('body[data-todo-id="902"]').waitFor({ timeout: 15_000 });
      assert.deepStrictEqual(
        await orderFromDom(),
        ['work-log', 'criteria', 'description', 'resume'],
        'another status keeps its own saved order',
      );
      assert.deepStrictEqual(bridge.state.actions.length, 1, 'opening another todo must not post an order');
    } catch (error) {
      await captureDiagnostics('board-section-order');
      throw error;
    }
  });

  it('compacts toolbar actions without horizontal overflow at narrow widths', async () => {
    try {
      await gotoBoard('todos');
      await page.setViewportSize({ width: 420, height: 800 });
      await page.waitForFunction(() => document.querySelector('.board-page .canvas-toolbar') !== null);

      const metrics = await page.evaluate(() => {
        const toolbar = document.querySelector('.board-page .canvas-toolbar');
        const buttons = [...document.querySelectorAll('.board-page #toolbar button')];
        const viewportWidth = document.documentElement.clientWidth;
        return {
          toolbarOverflow: toolbar ? toolbar.scrollWidth - toolbar.clientWidth : -1,
          buttonsWithinViewport: buttons.every(button => button.getBoundingClientRect().right <= viewportWidth + 1),
          buttonCount: buttons.length,
          visibleButtons: buttons.filter(button => button.getBoundingClientRect().width > 0).length,
        };
      });

      assert.ok(metrics.toolbarOverflow <= 1, `board toolbar overflows by ${metrics.toolbarOverflow}px at 420px`);
      assert.ok(metrics.buttonsWithinViewport, 'a toolbar button extends past the viewport at 420px');
      assert.strictEqual(metrics.visibleButtons, metrics.buttonCount, 'a toolbar button collapsed to zero width');
      assert.ok(metrics.buttonCount >= 3, 'expected Refresh, Filter, and Settings controls');

      await page.setViewportSize({ width: 1280, height: 800 });
    } catch (error) {
      await captureDiagnostics('board-narrow-layout');
      throw error;
    }
  });

  it('shares the canvas toolbar structure and stylesheet with canvas views', async () => {
    try {
      await gotoBoard('todos');

      const boardInvariants = await page.evaluate(() => {
        const toolbar = document.querySelector('.board-page .canvas-toolbar');
        const button = document.querySelector('.board-page #toolbar button');
        const stylesheet = [...document.styleSheets].some(sheet => {
          try {
            return [...sheet.cssRules].some(rule => rule.selectorText?.includes('.board-page #toolbar button') && rule.style.minHeight === '32px');
          } catch {
            return false;
          }
        });
        return {
          hasCanvasToolbar: Boolean(toolbar),
          hasHistoryNav: Boolean(toolbar?.querySelector('.history')),
          stylesheetLoaded: stylesheet,
          buttonClass: button?.className ?? '',
          toolbarGap: toolbar ? getComputedStyle(toolbar).gap : '',
          buttonMinHeight: button ? getComputedStyle(button).minHeight : '',
          toolbarHeight: toolbar ? toolbar.getBoundingClientRect().height : 0,
        };
      });

      assert.ok(boardInvariants.hasCanvasToolbar, 'board top bar should use the shared .canvas-toolbar structure');
      assert.ok(boardInvariants.hasHistoryNav, 'board toolbar should contain the shared history navigation');
      assert.ok(boardInvariants.stylesheetLoaded, 'board should load the shared /page.css rules');
      assert.ok(/board-toolbar-button|settings-toggle/.test(boardInvariants.buttonClass), 'toolbar buttons should use shared board classes');
      assert.strictEqual(boardInvariants.toolbarGap, '8px', 'board toolbar grid gap should match the shared grid layout');
      assert.strictEqual(boardInvariants.buttonMinHeight, '32px', 'shared button min-height should apply');

      // Visual parity: the board toolbar should match the todo canvas toolbar height.
      const cardTitle = page.locator(`.card[data-todo-id="${FIXTURE_ID}"] .card-title`);
      await cardTitle.click();
      await page.locator(`body[data-todo-id="${FIXTURE_ID}"]`).waitFor({ timeout: 15_000 });
      const todoToolbarHeight = await page.evaluate(() => document.querySelector('.canvas-toolbar')?.getBoundingClientRect().height ?? 0);
      await page.locator('[data-nav="back"]').click();
      await page.locator(`.card[data-todo-id="${FIXTURE_ID}"]`).waitFor({ timeout: 15_000 });
      const boardToolbarHeight = boardInvariants.toolbarHeight;

      assert.ok(
        Math.abs(boardToolbarHeight - todoToolbarHeight) <= 6,
        `board toolbar (${boardToolbarHeight}px) should match todo canvas toolbar (${todoToolbarHeight}px)`,
      );
    } catch (error) {
      await captureDiagnostics('board-header-parity');
      throw error;
    }
  });
});