/**
 * Real-browser smoke test for the Agendo work-session canvas board and todo page.
 *
 * Unlike the extension-host suites, this drives the production canvas stack
 * (server.mjs, board.html, page.mjs, assets/page.js, todos.mjs) in an actual
 * Chromium browser: every interaction is a rendered DOM click, and criterion
 * persistence is verified both on screen and in the fixture Markdown file.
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

// Minimal host bridge: the production board.html consumes this snapshot shape.
function buildBoardSnapshot(scope, root) {
  const all = [...listTodoSummaries(root).values()];
  const columns = STATUS_ORDER.map(status => {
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
    filtersActive: false,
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
}

describe('canvas board browser smoke', () => {
  let root;
  let entry;
  let browser;
  let page;
  const consoleLines = [];

  before(async () => {
    // Clear stale diagnostics so CI only uploads this run's failures.
    rmSync(REPORTS_DIR, { recursive: true, force: true });
    try {
      root = mkdtempSync(join(tmpdir(), 'agendo-e2e-'));
      const todosRoot = join(root, 'docs', 'todos');
      mkdirSync(todosRoot, { recursive: true });
      writeFileSync(
        join(todosRoot, `${FIXTURE_ID}-ready-p2-browser-smoke.md`),
        [
          '---',
          'status: ready',
          'priority: p2',
          '---',
          '',
          '# Browser smoke fixture',
          '',
          '## Acceptance Criteria',
          '',
          `- [ ] ${FIXTURE_CRITERION}`,
          '- [ ] Criterion two remains unchecked',
          '',
          '## Work Log',
          '',
          '### 2026-12-11T00:00:00Z',
          '- Seeded fixture for the e2e smoke test.',
          '',
        ].join('\n'),
        'utf-8',
      );

      entry = createInstanceServer(root, {
        getBoardSnapshot: async scope => buildBoardSnapshot(scope, root),
        handleBoardMessage: async (_scope, message) => {
          // The board's only mutating interaction in this test is opening a todo.
          if (message?.type === 'open' && typeof message.todoId === 'string') {
            navigate(entry, message.todoId);
          }
        },
      });
      await listen(entry);
      // Harness setup: put the instance on the board before the browser opens it,
      // mirroring the extension host bridge. UI interactions below are all clicks.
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

  it('uses pointer and keyboard interactions through board, criteria, and reopen', async () => {
    const card = page.locator(`.card[data-todo-id="${FIXTURE_ID}"]`);
    const cardTitle = card.locator('.card-title');
    const criterion = page.locator('input[data-index="0"]');
    const secondCriterion = page.locator('input[data-index="1"]');

    try {
      // Board renders from the host snapshot bridge; wait for the card.
      await card.waitFor({ timeout: 15_000 });
      assert.ok(await cardTitle.isVisible(), 'board card title should be visible');

      // Real click on the rendered card opens the todo through /board-message.
      await cardTitle.click();
      await page.locator(`body[data-todo-id="${FIXTURE_ID}"]`).waitFor({ timeout: 15_000 });

      // The ready profile opens the criteria section by default.
      await criterion.waitFor({ timeout: 15_000 });
      assert.strictEqual(await criterion.isChecked(), false, 'criterion starts unchecked');

      // Real checkbox click triggers page.js -> POST /toggle -> file write -> reload.
      await criterion.click();
      await page.locator('input[data-index="0"]:checked').waitFor({ timeout: 15_000 });
      assert.strictEqual(await criterion.isChecked(), true, 'criterion renders checked after reload');

      // Persistence in the fixture Markdown.
      const filePath = join(root, 'docs', 'todos', `${FIXTURE_ID}-ready-p2-browser-smoke.md`);
      const markdown = readFileSync(filePath, 'utf-8');
      assert.match(markdown, new RegExp(`- \\[x\\] ${FIXTURE_CRITERION.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`), 'markdown criterion is checked');
      assert.match(markdown, /- \[ \] Criterion two remains unchecked/, 'untouched criterion stays unchecked');

      // Return to the board through the ordinary Back control; the dedicated
      // return link was removed as redundant with history navigation.
      const backButton = page.locator('[data-nav="back"]');
      await backButton.click();
      await card.waitFor({ timeout: 15_000 });

      // Reopen the same todo from the board, then send Space to a rendered
      // checkbox to verify keyboard accessibility and persistence.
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
});
