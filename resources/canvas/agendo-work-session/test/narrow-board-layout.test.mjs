// Browser-level regression for the board canvas at severe narrow widths.
// Covers the command/search bar (shared omnibox) getting a full-width row,
// column header containment, and distinct toolbar icons for Card Settings vs
// Settings/About. CSS-level guards live in canvas.test.mjs; this suite covers
// the rendered result on the board page specifically.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInstanceServer, listen, navigate } from '../server.mjs';

// 600px approximates the ~72-column user screenshot; 72px also exercises the
// smallest CSS viewport independently of terminal character dimensions.
const NARROW_WIDTHS = [72, 320, 420, 600];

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
      cardFields: [],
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

test('narrow board layout CSS stacks the toolbar and contains column headers', () => {
  const css = readFileSync(new URL('../assets/page.css', import.meta.url), 'utf8');
  // Extend the board's stacking breakpoint to the reported ~600px desktop
  // viewport as well as common phone widths.
  assert.match(css, /@media\s*\(max-width:\s*640px\)/);
  // Board page stacks vertically at narrow viewport widths.
  assert.match(
    css,
    /@media\s*\(max-width:\s*640px\)\s*\{[^}]*\.board-page\s+\.canvas-toolbar\s*\{[^}]*flex-direction:\s*column/
  );
  // The severe-width padding reduction must not affect unrelated canvas pages.
  assert.match(css, /@media\s*\(max-width:\s*120px\)\s*\{\s*body\.board-page\s*\{\s*padding:\s*4px/);
  // Column header clips overflow so the Hide button stays inside the column.
  assert.match(css, /\.board-page\s+\.column-header\s*\{[^}]*overflow:\s*hidden/);
  // Column actions (count + Hide) do not shrink below their natural size.
  assert.match(css, /\.board-page\s+\.column-actions\s*\{[^}]*flex-shrink:\s*0/);
});

test('board toolbar uses distinct icons for Card Settings vs Settings and About', () => {
  const html = readFileSync(new URL('../board.html', import.meta.url), 'utf8');
  // Card settings toggle retains the gear icon.
  assert.match(html, /settingsToggle\.innerHTML\s*=.*M12 8a4 4 0 1 0 0 8/);
  // Settings/About link uses an info-circle icon, not the same gear.
  assert.match(html, /settingsLink\.innerHTML\s*=.*circle cx="12" cy="12" r="10"/);
  assert.match(html, /settingsLink\.setAttribute\("aria-label", "Settings and About"\)/);
  // The two icon assignments are on different elements.
  const gearIdx = html.indexOf('settingsToggle.innerHTML');
  const infoIdx = html.indexOf('settingsLink.innerHTML');
  assert.ok(gearIdx >= 0 && infoIdx >= 0, 'both toolbar buttons must exist');
  assert.notStrictEqual(gearIdx, infoIdx);
});

test('omnibox input spans the full viewport width at severe narrow widths', async t => {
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
      const omnibox = document.querySelector('[data-omnibox-input]');
      const toolbar = document.querySelector('.canvas-toolbar');
      const hideButtons = [...document.querySelectorAll('.column .hide-column')];
      const navButtons = [...document.querySelectorAll('.history-controls>button[data-nav]')];
      return {
        omniboxWidth: omnibox ? omnibox.getBoundingClientRect().width : -1,
        toolbarWidth: toolbar ? toolbar.getBoundingClientRect().width : -1,
        navButtonsVisible: navButtons.length === 2 && navButtons.every(button => button.getBoundingClientRect().width > 0),
        hideButtonsContained: hideButtons.length > 0 && hideButtons.every(button => {
          const column = button.closest('.column').getBoundingClientRect();
          const rect = button.getBoundingClientRect();
          return rect.left >= column.left - 1 && rect.right <= column.right + 1;
        }),
      };
    });

    assert.ok(
      metrics.omniboxWidth >= metrics.toolbarWidth - 2,
      `Omnibox width ${metrics.omniboxWidth}px is less than toolbar width ${metrics.toolbarWidth}px at ${width}px`
    );
    assert.ok(
      metrics.hideButtonsContained,
      `Hide buttons should remain inside their columns at ${width}px`
    );
    assert.ok(
      metrics.navButtonsVisible,
      `Back and Forward should remain visible at ${width}px`
    );

    await page.close();
  }
});
