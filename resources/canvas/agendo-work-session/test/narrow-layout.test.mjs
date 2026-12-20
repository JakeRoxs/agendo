// Browser-level regression for the acceptance-criteria layout: at narrow
// viewport widths the criteria text must wrap instead of forcing the document
// wider than the viewport. The CSS-level guard in canvas.test.mjs covers the
// declaration; this suite covers the rendered result.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInstanceServer, listen, navigate } from '../server.mjs';

// Unbroken so a flex child without `min-width: 0` cannot shrink it.
const LONG_TOKEN = 'agendo-criteria-layout-regression-0123456789abcdef0123456789abcdef';
const NARROW_WIDTH = 320;

function fixture(root) {
  const dir = join(root, 'docs', 'todos');
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, '001-in-progress-p1-narrow-layout.md'),
    [
      '---',
      'status: in-progress',
      'priority: p1',
      '---',
      '',
      '# Narrow layout fixture',
      '',
      '## Acceptance Criteria',
      '',
      `- [ ] Verify the long unbroken identifier renders and wraps: ${LONG_TOKEN}`,
      '- [x] Checkbox keeps a consistent size beside wrapped text',
      ''
    ].join('\n')
  );
  const entry = createInstanceServer(root);
  navigate(entry, '001');
  return { entry, root, dir };
}

// Playwright's bundled Chromium revision may not be downloaded on a given
// machine; fall back to a system Chrome before giving up.
async function launchChromium() {
  const { chromium } = await import('playwright');
  if (existsSync(chromium.executablePath())) return chromium.launch();
  return chromium.launch({ channel: 'chrome' });
}

test('narrow viewport keeps acceptance criteria text inside the document width', async t => {
  const root = mkdtempSync(join(tmpdir(), 'agendo-narrow-'));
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
  await page.setViewportSize({ width: NARROW_WIDTH, height: 800 });
  await page.goto(entry.url);
  await page.waitForSelector('.criteria-list');

  const metrics = await page.evaluate(() => {
    const span = document.querySelector('.criteria-list label span');
    const checkbox = document.querySelector('.criteria-list input[type="checkbox"]');
    const documentElement = document.documentElement;
    return {
      documentOverflow: documentElement.scrollWidth - documentElement.clientWidth,
      spanOverflow: span ? span.scrollWidth - span.clientWidth : null,
      spanWidth: span ? span.getBoundingClientRect().width : 0,
      checkboxWidth: checkbox ? checkbox.getBoundingClientRect().width : 0,
      text: span ? span.textContent : ''
    };
  });

  assert.match(metrics.text, new RegExp(LONG_TOKEN));
  assert.ok(
    metrics.documentOverflow <= 1,
    `Document is ${metrics.documentOverflow}px wider than the viewport at ${NARROW_WIDTH}px`
  );
  assert.ok(
    metrics.spanOverflow <= 1,
    `Criteria text overflows its flex child by ${metrics.spanOverflow}px`
  );
  assert.ok(metrics.spanWidth > 0, 'Criteria text region has no visible width');
  assert.ok(
    metrics.checkboxWidth >= 14,
    `Checkbox shrank to ${metrics.checkboxWidth}px instead of its 18px size`
  );
});