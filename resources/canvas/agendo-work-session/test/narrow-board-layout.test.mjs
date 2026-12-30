// Browser-level regression for the board canvas at severe narrow widths.
// Asserts the narrow toolbar layout: nav left, actions right on the top row;
// the omnibox drops to a full-width second row only when the three parts
// cannot fit together. At widths where everything fits the v0.3.8 single-row
// behavior is preserved (nav left, omnibox center, actions right).
// CSS-level guards live in canvas.test.mjs and omnibox.test.mjs; this suite
// covers the rendered result on the board page specifically.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInstanceServer, listen, navigate } from '../server.mjs';

// 560px approximates the ~72-column user screenshot; 345px is the reported
// compact width where the omnibox must drop; 420px is the first width where
// the omnibox has enough usable width to stay on the single row. 72px
// exercises the smallest CSS viewport independently of terminal character
// dimensions.
const NARROW_WIDTHS = [72, 320, 345, 420, 560];

// Expected layout mode per viewport width, derived from measured component
// widths. The board toolbar uses a 3-column grid (nav, omnibox, actions) at
// ≤640px and a 2-column 2-row grid (nav+actions row1, omnibox row2) at
// ≤480px. At ≤100px it falls back to a vertical stack.
const EXPECTED_MODE = {
  72: 'vertical-stack',
  320: 'grid',
  345: 'grid',
  420: 'grid',
  560: 'grid',
};

// Action button label visibility per viewport width. Labels are hidden
// (screen-reader-only clip) when the canvas toolbar container is ≤360px.
// At 345px viewport the container is 305px (hidden); at 420px it is 380px
// (visible); at 560px it is 520px (visible).
const EXPECTED_LABELS = {
  72: false,
  320: false,
  345: false,
  420: true,
  560: true,
};

function fixture(root) {
  const dir = join(root, 'docs', 'todos');
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, '001-pending-p2-layout.md'),
    '---\nstatus: pending\npriority: p2\n---\n\n# Layout fixture\n'
  );
  const entry = createInstanceServer(root, {
    getBoardSnapshot: async () => ({
      scope: 'todos',
      columns: [
        { status: 'in-progress', label: 'Very long In Progress label', todos: [], totalCount: 0 },
        { status: 'ready', label: 'Ready', todos: [], totalCount: 0 },
      ],
      cardDensity: 'comfortable',
      columnWidth: 'standard',
      sort: 'default',
      descriptionPreview: 'hidden',
      hideEmptyColumns: false,
      showMetadataLabels: true,
      dateFormat: 'relative',
      tagLimit: 'all',
      titleWrapping: 'twoLines',
      missingValueBehavior: 'omit',
      cardAccent: 'priority',
      terminalCardLimit: 'all',
      grouping: 'none',
      cardFields: [
        { field: 'id', label: 'ID', visible: true },
        { field: 'key', label: 'Key', visible: true },
      ],
      columnSorts: {},
      wipLimits: {},
      sections: null,
      filtersActive: false,
    }),
    handleBoardMessage: async () => ({ success: true }),
  });
  navigate(entry, { kind: 'board', scope: 'todos' });
  return { entry, root, dir };
}

// Playwright's bundled Chromium revision may not be downloaded on a given
// machine; fall back to a system Chrome before giving up.
async function launchChromium() {
  const { chromium } = await import('playwright');
  if (existsSync(chromium.executablePath())) return chromium.launch();
  return chromium.launch({ channel: 'chrome' });
}

test('board toolbar uses gear icons for both settings buttons with coherent labels', () => {
  const html = readFileSync(new URL('../board.html', import.meta.url), 'utf8');
  // Card settings toggle retains the gear icon.
  assert.match(html, /settingsToggle\.innerHTML\s*=.*M12 8a4 4 0 1 0 0 8/);
  // Settings link now uses the same gear icon as the todo canvas (not info-circle).
  assert.match(html, /settingsLink\.innerHTML\s*=.*circle cx="12" cy="12" r="3"/);
  assert.doesNotMatch(html, /settingsLink\.innerHTML\s*=.*circle cx="12" cy="12" r="10"/);
  // Accessible name stays "Settings and About" for screen readers.
  assert.match(html, /settingsLink\.setAttribute\("aria-label", "Settings and About"\)/);
  // Visible label is "Settings" (matching the todo canvas), not "Settings and About".
  assert.match(html, /settingsLink\.innerHTML\s*=.*<span>Settings<\/span>/);
  assert.doesNotMatch(html, /settingsLink\.innerHTML\s*=.*<span>Settings and About<\/span>/);
  // The two icon assignments are on different elements.
  const gearIdx = html.indexOf('settingsToggle.innerHTML');
  const linkIdx = html.indexOf('settingsLink.innerHTML');
  assert.ok(gearIdx >= 0 && linkIdx >= 0, 'both toolbar buttons must exist');
  assert.notStrictEqual(gearIdx, linkIdx);
});

test('board toolbar keeps nav and actions on the top row; omnibox drops only when needed', async t => {
  const root = mkdtempSync(join(tmpdir(), 'agendo-narrow-board-'));
  const { entry } = fixture(root);
  await listen(entry);
  t.after(async () => {
    await new Promise(resolve => entry.server.close(resolve));
    rmSync(root, { recursive: true, force: true });
  });

  const browser = await launchChromium().catch(() => null);
  if (!browser) {
    t.skip('No Chromium browser available to Playwright (run `npx playwright install chromium`)');
    return;
  }
  t.after(() => browser.close());

  for (const width of NARROW_WIDTHS) {
    const page = await browser.newPage();
    await page.setViewportSize({ width, height: 800 });
    await page.goto(entry.url);
    await page.waitForSelector('[data-omnibox-input]');

    const metrics = await page.evaluate(() => {
      const toolbar = document.querySelector('.canvas-toolbar');
      const toolbarEl = document.querySelector('.board-page #toolbar');
      const navButtons = [...document.querySelectorAll('.history-controls>button[data-nav]')];
      const navRect = navButtons[0]?.getBoundingClientRect();
      const _lastNavRect = navButtons[navButtons.length - 1]?.getBoundingClientRect();
      const toolbarRect = toolbarEl?.getBoundingClientRect();
      const canvasToolbarRect = toolbar?.getBoundingClientRect();
      const omnibox = document.querySelector('[data-omnibox-input]');
      const omniboxRect = omnibox?.getBoundingClientRect();
      const hideButtons = [...document.querySelectorAll('.column .hide-column')];
      const controls = document.querySelector('.history-controls');
      const isGrid = toolbar && getComputedStyle(toolbar).display === 'grid';
      const isVerticalStack = toolbar && getComputedStyle(toolbar).flexDirection === 'column';

      return {
        navButtonsVisible: navButtons.length === 2 && navButtons.every(button => button.getBoundingClientRect().width > 0),
        hideButtonsContained: hideButtons.length > 0 && hideButtons.every(button => {
          const column = button.closest('.column').getBoundingClientRect();
          const rect = button.getBoundingClientRect();
          return rect.left >= column.left - 1 && rect.right <= column.right + 1;
        }),
        isGrid,
        isVerticalStack,
        // Actions on same row as nav (top edges align within tolerance)
        actionsOnNavRow: navRect && toolbarRect && Math.abs(navRect.top - toolbarRect.top) < 20,
        // Action group reaches the right edge of the canvas toolbar
        actionsRightAligned: toolbarRect && canvasToolbarRect && Math.abs(toolbarRect.right - canvasToolbarRect.right) < 2,
        // Omnibox on same row as nav (fits case)
        omniboxOnNavRow: navRect && omniboxRect && Math.abs(navRect.top - omniboxRect.top) < 20,
        // Omnibox horizontally within the toolbar, between nav and actions
        omniboxWithinToolbar: navRect && toolbarRect && omniboxRect &&
          omniboxRect.left >= navRect.left - 2 && omniboxRect.right <= toolbarRect.right + 2,
        // Omnibox on a separate row below the nav/action row (drop case)
        omniboxOnSeparateRow: navRect && omniboxRect && omniboxRect.top >= navRect.bottom - 2,
        // Omnibox spans the full toolbar width (drop case)
        omniboxFullWidth: omniboxRect && canvasToolbarRect &&
          Math.abs(omniboxRect.left - canvasToolbarRect.left) < 4 &&
          Math.abs(omniboxRect.right - canvasToolbarRect.right) < 4,
        // No horizontal overflow of the action group beyond the canvas toolbar
        noToolbarOverflow: toolbarRect && canvasToolbarRect && toolbarRect.right <= canvasToolbarRect.right + 2,
        // Context-menu anchors retain a positioned box at narrow widths
        historyMenuPositioningContext: getComputedStyle(controls).position === 'relative',
        // Action button labels visible (not clipped to screen-reader-only)
        actionLabelsVisible: (() => {
          const span = toolbarEl?.querySelector('button span');
          return span ? span.getBoundingClientRect().width > 2 : false;
        })(),
        // Omnibox input width (for ≥120px assertion at fits widths)
        omniboxInputWidth: (() => {
          const input = document.querySelector('.omnibox-input');
          return input ? Math.round(input.getBoundingClientRect().width) : 0;
        })(),
      };
    });

    assert.ok(
      metrics.navButtonsVisible,
      `Back and Forward should remain visible at ${width}px`
    );
    assert.ok(
      metrics.hideButtonsContained,
      `Hide buttons should remain inside their columns at ${width}px`
    );

    // Assert the expected layout mode for this width
    const expectedMode = EXPECTED_MODE[width];
    if (expectedMode === 'vertical-stack') {
      assert.ok(
        metrics.isVerticalStack,
        `Expected vertical-stack mode at ${width}px but got display=${metrics.isGrid ? 'grid' : 'flex'}`
      );
    } else if (expectedMode === 'grid') {
      assert.ok(
        metrics.isGrid,
        `Expected grid mode at ${width}px but got display=flex`
      );
    } else {
      assert.ok(
        !metrics.isGrid && !metrics.isVerticalStack,
        `Expected flex mode at ${width}px but got display=${metrics.isGrid ? 'grid' : 'column'}`
      );
    }

    if (!metrics.isVerticalStack) {
      assert.ok(
        metrics.actionsOnNavRow,
        `Toolbar actions are not on the same row as nav buttons at ${width}px`
      );
      assert.ok(
        metrics.actionsRightAligned,
        `Toolbar actions are not right-aligned at ${width}px`
      );
      assert.ok(
        metrics.noToolbarOverflow,
        `Toolbar actions overflow the canvas toolbar at ${width}px`
      );
    }
    assert.ok(
      metrics.historyMenuPositioningContext,
      `History menus lost their positioning context at ${width}px`
    );
    assert.strictEqual(
      metrics.actionLabelsVisible,
      EXPECTED_LABELS[width],
      `Action labels ${EXPECTED_LABELS[width] ? 'should be visible' : 'should be hidden'} at ${width}px`
    );
    // At flex/3-column-grid widths the omnibox must be at least 120px wide
    if (!metrics.isVerticalStack && !metrics.omniboxOnSeparateRow) {
      assert.ok(
        metrics.omniboxInputWidth >= 120,
        `Omnibox input is only ${metrics.omniboxInputWidth}px at ${width}px (needs ≥120px)`
      );
    }

    if (metrics.isVerticalStack) {
      // Extreme-narrow fallback: vertical stack, no row-alignment expectations
    } else if (metrics.omniboxOnSeparateRow) {
      // 2-column 2-row grid (≤480px): omnibox on its own full-width row below nav+actions
      assert.ok(
        metrics.omniboxFullWidth,
        `Omnibox is not full-width at ${width}px`
      );
    } else if (metrics.isGrid) {
      // 3-column grid (≤640px): omnibox in middle column, same row as nav and actions
      assert.ok(
        metrics.omniboxOnNavRow,
        `Omnibox is not on the same row as nav buttons at ${width}px`
      );
      assert.ok(
        metrics.omniboxWithinToolbar,
        `Omnibox is not within the toolbar bounds at ${width}px`
      );
    } else {
      // Flex fallback (should not occur at narrow widths)
      assert.ok(
        metrics.omniboxOnNavRow,
        `Omnibox is not on the same row as nav buttons at ${width}px`
      );
      assert.ok(
        metrics.omniboxWithinToolbar,
        `Omnibox is not within the toolbar bounds at ${width}px`
      );
    }

    await page.close();
  }
});

// Wide-width regression: the board omnibox must fill the flexible middle
// column between navigation and actions, and the card settings panel must
// span the full content width instead of a 400px cap.
test('board omnibox fills the middle column and settings panel spans full width at wide viewports', async t => {
  const root = mkdtempSync(join(tmpdir(), 'agendo-wide-board-'));
  const { entry } = fixture(root);
  await listen(entry);
  t.after(async () => {
    await new Promise(resolve => entry.server.close(resolve));
    rmSync(root, { recursive: true, force: true });
  });

  const browser = await launchChromium().catch(() => null);
  if (!browser) {
    t.skip('No Chromium browser available to Playwright (run `npx playwright install chromium`)');
    return;
  }
  t.after(() => browser.close());

  const page = await browser.newPage();
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(entry.url);
  await page.waitForSelector('[data-omnibox-input]');

  const metrics = await page.evaluate(() => {
    const toolbar = document.querySelector('.canvas-toolbar');
    const navButtons = [...document.querySelectorAll('.history-controls>button[data-nav]')];
    const navRect = navButtons[0]?.getBoundingClientRect();
    const omnibox = document.querySelector('[data-omnibox-input]');
    const omniboxRect = omnibox?.getBoundingClientRect();
    const toolbarEl = document.querySelector('.board-page #toolbar');
    const toolbarRect = toolbarEl?.getBoundingClientRect();
    const settingsPanel = document.querySelector('.settings-panel');
    const settingsStyle = settingsPanel ? getComputedStyle(settingsPanel) : null;
    const isGrid = toolbar && getComputedStyle(toolbar).display === 'grid';
    const gridCols = toolbar ? getComputedStyle(toolbar).gridTemplateColumns.split(' ').length : 0;

    return {
      isGrid,
      gridColCount: gridCols,
      omniboxInputWidth: omniboxRect ? Math.round(omniboxRect.width) : 0,
      omniboxOnNavRow: navRect && omniboxRect && Math.abs(navRect.top - omniboxRect.top) < 20,
      omniboxWithinToolbar: navRect && toolbarRect && omniboxRect &&
        omniboxRect.left >= navRect.left - 2 && omniboxRect.right <= toolbarRect.right + 2,
      settingsPanelMaxWidth: settingsStyle ? settingsStyle.maxWidth : 'none',
      viewportWidth: document.documentElement.clientWidth,
    };
  });

  assert.ok(metrics.isGrid, `Board toolbar should use grid at 1280px`);
  assert.strictEqual(metrics.gridColCount, 3, `Board toolbar should have 3 grid columns at 1280px`);
  assert.ok(
    metrics.omniboxOnNavRow,
    `Omnibox is not on the same row as nav buttons at 1280px`
  );
  assert.ok(
    metrics.omniboxWithinToolbar,
    `Omnibox is not within the toolbar bounds at 1280px`
  );
  // The omnibox should fill most of the middle column at wide widths.
  assert.ok(
    metrics.omniboxInputWidth > 200,
    `Omnibox is only ${metrics.omniboxInputWidth}px at 1280px (should fill middle column)`
  );
  // The settings panel should have no max-width cap.
  assert.notStrictEqual(
    metrics.settingsPanelMaxWidth,
    '400px',
    `Settings panel still has max-width: 400px at 1280px`
  );

  await page.close();
});

// CSS-level guard: the settings panel must use width: 100% (not max-width: 400px)
// so it spans the available content width.
test('settings panel CSS spans full content width without a 400px cap', () => {
  const css = readFileSync(new URL('../assets/page.css', import.meta.url), 'utf8');
  assert.match(
    css,
    /\.board-page \.settings-panel\s*\{[^}]*width:\s*100%/,
    'Settings panel should have width: 100%'
  );
  assert.doesNotMatch(
    css,
    /\.board-page \.settings-panel\s*\{[^}]*max-width:\s*400px/,
    'Settings panel should not have max-width: 400px'
  );
});

// CSS-level guard: the settings panel must size its columns dynamically with
// auto-fit/minmax rather than a fixed column count.
test('settings panel uses auto-fit minmax columns without a fixed column count', () => {
  const css = readFileSync(new URL('../assets/page.css', import.meta.url), 'utf8');
  assert.match(
    css,
    /\.board-page \.settings-panel\s*\{[^}]*grid-template-columns:\s*repeat\(auto-fit,\s*minmax\(min\(\d+px,\s*100%\),\s*1fr\)\)/,
    'Settings panel should use repeat(auto-fit, minmax(min(Npx, 100%), 1fr))'
  );
  assert.doesNotMatch(
    css,
    /\.board-page \.settings-panel\s*\{[^}]*grid-template-columns:\s*repeat\(\d+/,
    'Settings panel should not hard-code a column count'
  );
});

// Responsive grid regression: the Card settings panel must flow setting
// controls and metadata rows into parallel auto-fit columns at wide widths
// and collapse to a single column at narrow widths, without horizontal
// overflow. Headings, hints, and the reset action span all columns at both
// widths.
test('settings panel flows controls into parallel columns when wide and collapses to one column when narrow', async t => {
  const root = mkdtempSync(join(tmpdir(), 'agendo-settings-grid-'));
  const { entry } = fixture(root);
  await listen(entry);
  t.after(async () => {
    await new Promise(resolve => entry.server.close(resolve));
    rmSync(root, { recursive: true, force: true });
  });

  const browser = await launchChromium().catch(() => null);
  if (!browser) {
    t.skip('No Chromium browser available to Playwright (run `npx playwright install chromium`)');
    return;
  }
  t.after(() => browser.close());

  async function measureAt(width) {
    const page = await browser.newPage();
    await page.setViewportSize({ width, height: 800 });
    await page.goto(entry.url);
    await page.waitForSelector('[data-omnibox-input]');
    // Open the Card settings panel (toggle label is "Card settings" while closed).
    await page.locator('button[aria-label="Card settings"]').click();
    await page.locator('.settings-panel:not([hidden])').waitFor({ timeout: 5_000 });

    const metrics = await page.evaluate(() => {
      const panel = document.querySelector('.settings-panel');
      const panelRect = panel.getBoundingClientRect();
      const colCount = getComputedStyle(panel).gridTemplateColumns.split(' ').filter(Boolean).length;
      const controls = [...panel.querySelectorAll('.setting-control')].map(el => el.getBoundingClientRect());
      const rows = [...panel.querySelectorAll('.setting-row')].map(el => el.getBoundingClientRect());
      const titles = [...panel.querySelectorAll('.settings-section-title')].map(el => el.getBoundingClientRect());
      const reset = panel.querySelector('.reset-settings')?.getBoundingClientRect();
      // Spanned items align to the grid content box (inside border + padding),
      // not the panel's border-box edge.
      const cs = getComputedStyle(panel);
      const contentLeft = panelRect.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft);
      const contentRight = panelRect.right - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight);
      const parallel = controls.some((a, i) =>
        controls.slice(i + 1).some(b => Math.abs(a.top - b.top) < 2 && Math.abs(a.left - b.left) > 2));
      const stacked = controls.length > 1
        && controls.every(r => Math.abs(r.left - controls[0].left) < 2)
        && new Set(controls.map(r => Math.round(r.top))).size > 1;
      const spansFull = rect => rect
        && Math.abs(rect.left - contentLeft) < 2
        && Math.abs(rect.right - contentRight) < 2;
      return {
        colCount,
        panelWidth: Math.round(panelRect.width),
        controlCount: controls.length,
        rowCount: rows.length,
        parallel,
        stacked,
        titleSpans: titles.length > 0 && titles.every(spansFull),
        resetSpans: spansFull(reset),
        rowsFlow: rows.length > 0 && rows.every(r => r.width < panelRect.width - 4),
        overflow: panel.scrollWidth - panel.clientWidth,
      };
    });
    await page.close();
    return metrics;
  }

  const wide = await measureAt(1280);
  assert.ok(wide.controlCount > 4, 'fixture should render many setting controls');
  assert.ok(wide.rowCount >= 2, 'fixture should render metadata rows');
  assert.ok(
    wide.colCount >= 2,
    `Wide panel (${wide.panelWidth}px) should use multiple columns, got ${wide.colCount}`
  );
  assert.ok(
    wide.parallel,
    `Wide panel: setting controls should occupy parallel columns (${wide.colCount} columns)`
  );
  assert.ok(
    wide.rowsFlow,
    'Wide panel: metadata rows should flow into columns instead of spanning'
  );
  assert.ok(
    wide.titleSpans,
    'Wide panel: section headings should span all columns'
  );
  assert.ok(
    wide.resetSpans,
    'Wide panel: reset button should span all columns'
  );
  assert.ok(
    wide.overflow <= 1,
    `Wide panel overflows horizontally by ${wide.overflow}px`
  );

  const narrow = await measureAt(480);
  assert.strictEqual(
    narrow.colCount,
    1,
    `Narrow panel (${narrow.panelWidth}px) should collapse to one column, got ${narrow.colCount}`
  );
  assert.ok(
    narrow.stacked,
    'Narrow panel: controls should stack in a single column'
  );
  assert.ok(
    narrow.titleSpans,
    'Narrow panel: section headings should span the single column'
  );
  assert.ok(
    narrow.resetSpans,
    'Narrow panel: reset button should span the single column'
  );
  assert.ok(
    narrow.overflow <= 1,
    `Narrow panel overflows horizontally by ${narrow.overflow}px`
  );
});

// Browser regression for the todo-detail canvas toolbar. The shared toolbar
// grid must place the action group (Edit / Copy Context / Settings) in its own
// right-hand column so it never intersects the omnibox, regardless of page
// type. Covers the widths from the reported screenshot: 345px (labels hidden,
// omnibox dropped), 420px (labels back), 560px (omnibox drops early to give
// the full-label action group breathing room).
const TODO_WIDTHS = [72, 320, 345, 420, 560];
const TODO_DROPPED_OMNIBOX_WIDTHS = [320, 345, 420, 560];

function todoFixture(root) {
  const dir = join(root, 'docs', 'todos');
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, '001-pending-p2-layout.md'),
    '---\nstatus: pending\npriority: p2\n---\n\n# Layout fixture\n'
  );
  const entry = createInstanceServer(root, {
    edit: async () => {},
    handleBoardMessage: async () => ({ success: true }),
  });
  navigate(entry, { kind: 'todo', todoId: '001' });
  return { entry, root, dir };
}

test('todo-detail toolbar actions render and never intersect the omnibox', async t => {
  const root = mkdtempSync(join(tmpdir(), 'agendo-narrow-todo-'));
  const { entry } = todoFixture(root);
  await listen(entry);
  t.after(async () => {
    await new Promise(resolve => entry.server.close(resolve));
    rmSync(root, { recursive: true, force: true });
  });

  const browser = await launchChromium().catch(() => null);
  if (!browser) {
    t.skip('No Chromium browser available to Playwright (run `npx playwright install chromium`)');
    return;
  }
  t.after(() => browser.close());

  for (const width of TODO_WIDTHS) {
    const page = await browser.newPage();
    await page.setViewportSize({ width, height: 800 });
    await page.goto(entry.url);
    await page.waitForSelector('[data-omnibox-input]');

    const metrics = await page.evaluate(() => {
      const toolbar = document.querySelector('.canvas-toolbar');
      const actions = document.querySelector('.toolbar-actions');
      const actionButtons = [...document.querySelectorAll('.toolbar-actions button')];
      const navButtons = [...document.querySelectorAll('.history-controls>button[data-nav]')];
      const navRect = navButtons[0]?.getBoundingClientRect();
      const canvasRect = toolbar?.getBoundingClientRect();
      const actionsRect = actions?.getBoundingClientRect();
      const omnibox = document.querySelector('[data-omnibox-input]');
      const omniboxRect = omnibox?.getBoundingClientRect();
      const isGrid = toolbar && getComputedStyle(toolbar).display === 'grid';
      const isStacked = toolbar && getComputedStyle(toolbar).gridTemplateColumns.split(' ').length === 1;

      return {
        toolbarVisible: !!toolbar && canvasRect.width > 0,
        navVisible: navButtons.length === 2 && navButtons.every(b => b.getBoundingClientRect().width > 0),
        // Every action button has a measurable box (not collapsed/overlapped away)
        actionsRendered: actionButtons.length === 3 && actionButtons.every(b => {
          const r = b.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        }),
        // All action buttons share one row (no flex-wrap)
        actionsSingleRow: actionButtons.length === 3 && (() => {
          const tops = actionButtons.map(b => Math.round(b.getBoundingClientRect().top));
          return Math.max(...tops) - Math.min(...tops) <= 2;
        })(),
        actionsRightAligned: actionsRect && canvasRect && Math.abs(actionsRect.right - canvasRect.right) < 2,
        // Omnibox and actions must not overlap: either separated horizontally
        // (same row) or vertically in either order (dropped row / stack).
        omniboxClearOfActions: omniboxRect && actionsRect &&
          (omniboxRect.right <= actionsRect.left + 1 ||
           omniboxRect.left >= actionsRect.right - 1 ||
           omniboxRect.top >= actionsRect.bottom - 1 ||
           omniboxRect.bottom <= actionsRect.top + 1),
        omniboxOnSeparateRow: omniboxRect && actionsRect && omniboxRect.top >= actionsRect.bottom - 1,
        omniboxFullWidth: omniboxRect && canvasRect &&
          Math.abs(omniboxRect.left - canvasRect.left) < 4 &&
          Math.abs(omniboxRect.right - canvasRect.right) < 4,
        omniboxOnNavRow: navRect && omniboxRect && Math.abs(navRect.top - omniboxRect.top) < 20,
        noOverflow: canvasRect && toolbar && toolbar.getBoundingClientRect().right <= canvasRect.right + 2,
        historyMenuPositioningContext: (() => {
          const controls = document.querySelector('.history-controls');
          return controls ? getComputedStyle(controls).position === 'relative' : false;
        })(),
        actionLabelsVisible: (() => {
          const span = actions?.querySelector('button span');
          return span ? span.getBoundingClientRect().width > 2 : false;
        })(),
        omniboxInputWidth: (() => {
          const input = document.querySelector('.omnibox-input');
          return input ? Math.round(input.getBoundingClientRect().width) : 0;
        })(),
        isGrid,
        isStacked,
      };
    });

    assert.ok(metrics.toolbarVisible, `Toolbar should render at ${width}px`);
    assert.ok(metrics.navVisible, `Back/Forward should remain visible at ${width}px`);
    assert.ok(metrics.actionsRendered, `Action buttons should be visible at ${width}px`);
    if ([345, 420, 560].includes(width)) {
      assert.ok(
        metrics.actionsSingleRow,
        `Action buttons wrapped onto multiple rows at ${width}px (must stay one row)`
      );
    }
    assert.ok(
      metrics.omniboxClearOfActions,
      `Omnibox intersects the action group at ${width}px`
    );
    assert.ok(
      metrics.noOverflow,
      `Toolbar overflows the canvas at ${width}px`
    );
    assert.ok(
      metrics.historyMenuPositioningContext,
      `History menus lost their positioning context at ${width}px`
    );

    if (!metrics.isStacked) {
      assert.ok(
        metrics.actionsRightAligned,
        `Actions are not right-aligned at ${width}px`
      );
    }

    assert.strictEqual(
      metrics.actionLabelsVisible,
      EXPECTED_LABELS[width],
      `Action labels ${EXPECTED_LABELS[width] ? 'should be visible' : 'should be hidden'} at ${width}px`
    );

    if (metrics.omniboxOnSeparateRow) {
      assert.ok(
        metrics.omniboxFullWidth,
        `Omnibox is not full-width on its dropped row at ${width}px`
      );
    } else if (metrics.isGrid && !metrics.isStacked) {
      assert.ok(
        metrics.omniboxOnNavRow,
        `Omnibox is not on the same row as nav at ${width}px`
      );
      assert.ok(
        metrics.omniboxInputWidth >= 120,
        `Omnibox input is only ${metrics.omniboxInputWidth}px at ${width}px (needs ≥120px)`
      );
    }
    if (TODO_DROPPED_OMNIBOX_WIDTHS.includes(width)) {
      assert.ok(
        metrics.omniboxOnSeparateRow,
        `Omnibox should drop below the nav/actions row at ${width}px`
      );
    }

    await page.close();
  }
});
