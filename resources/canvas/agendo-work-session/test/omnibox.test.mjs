import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { renderNavigation } from '../page.mjs';

const script = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'page.js'), 'utf8');

const navFixture = () => ({
  canBack: true,
  canForward: true,
  recent: [],
  back: [
    { index: 0, kind: 'todo', todoId: '001', title: 'First <script>alert(1)</script>', status: 'pending' },
    { index: 1, kind: 'group', groupName: 'team & co', title: '' },
    { index: 2, kind: 'board', scope: 'code-scanning' },
    { index: 3, kind: 'digest', scope: 'todos', title: 'Todos digest' },
  ],
  forward: [
    { index: 4, kind: 'todo', todoId: 'sq-002', title: 'Finding: x' },
  ],
});

test('navigation renders an accessible omnibox combobox', () => {
  const html = renderNavigation(navFixture());
  assert.match(html, /data-omnibox-input/);
  assert.match(html, /role="combobox"/);
  assert.match(html, /aria-haspopup="listbox"/);
  assert.match(html, /aria-expanded="false"/);
  assert.match(html, /aria-controls="omnibox-listbox"/);
  assert.match(html, /aria-autocomplete="list"/);
  assert.match(html, /aria-label="Search todos or run commands"/);
  assert.match(html, /placeholder="Search todos or type &gt; for commands"/);
  assert.match(html, /id="omnibox-listbox" role="listbox"[^>]*hidden/);
});

test('navigation renders directional history menus with escaped labels', () => {
  const html = renderNavigation(navFixture());
  assert.match(html, /data-history-menu="back" role="menu" aria-label="Back history" hidden/);
  assert.match(html, /data-history-menu="forward" role="menu" aria-label="Forward history" hidden/);
  assert.match(html, /data-history-index="0"[^>]*data-open="001"/);
  assert.match(html, /data-open-group="team &amp; co"/);
  assert.match(html, /data-open-board="code-scanning"/);
  assert.match(html, /data-open-digest="todos"/);
  assert.ok(!html.includes('<script>alert'), 'menu labels are escaped, not raw');
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /data-open="sq-002"/, 'forward entries render in the forward menu');
});

test('navigation tolerates missing back/forward lists and keeps one-step buttons', () => {
  const html = renderNavigation({ canBack: false, canForward: false, recent: [] });
  assert.match(html, /data-nav="back"[^>]*disabled/);
  assert.match(html, /data-nav="forward"[^>]*disabled/);
  assert.match(html, /data-history-menu="back"[^>]*hidden><\/div>/);
  assert.ok(!html.includes('data-toggle-recent'), 'no recent pill strip');
  assert.ok(!html.includes('recent-dropdown'), 'no recent dropdown');
  assert.ok(!html.includes('current-todo-title'), 'no current-view title dropdown');
});

test('board and digest history jumps reload after their throwing post helper succeeds', () => {
  for (const file of ['board.mjs', 'digest.mjs']) {
    const source = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', file), 'utf8');
    assert.match(source, /await post\('\/nav', \{ index: Number\(item\.dataset\.historyIndex\) \}\);\s*location\.reload\(\);/);
    assert.doesNotMatch(source, /const response = await post\('\/nav', \{ index: Number\(item\.dataset\.historyIndex\) \}\);/);
  }
});

// ---------------------------------------------------------------------------
// Client behavior: run assets/page.js in a VM with a fake DOM.
// ---------------------------------------------------------------------------
class TestElement {}

function fakeElement(dataset = {}) {
  const el = new TestElement();
  el.hidden = false;
  el.id = '';
  el.className = '';
  el.textContent = '';
  el.value = '';
  el.dataset = dataset;
  el.attributes = {};
  el.listeners = {};
  el.children = [];
  el.setAttribute = (k, v) => { el.attributes[k] = String(v); };
  el.removeAttribute = k => { delete el.attributes[k]; };
  el.getAttribute = k => el.attributes[k] ?? null;
  el.addEventListener = (t, fn) => {
    if (!el.listeners[t]) el.listeners[t] = [];
    el.listeners[t].push(fn);
  };
  el.fire = (t, ev = {}) => {
    ev.target ??= el;
    ev.currentTarget ??= el;
    for (const fn of el.listeners[t] || []) fn(ev);
  };
  el.append = (...nodes) => { el.children.push(...nodes); };
  el.querySelectorAll = () => [];
  el.querySelector = () => null;
  el.closest = () => null;
  el.classList = { toggle() {}, add() {}, remove() {} };
  el.scrollIntoView = () => {};
  el.focus = () => {};
  return el;
}

function clientHarness(searchResponse = async () => [{ id: '001', title: 'Test todo', status: 'pending' }]) {
  const input = fakeElement();
  const list = fakeElement();
  const backMenu = fakeElement();
  const forwardMenu = fakeElement();
  backMenu.hidden = true;
  forwardMenu.hidden = true;
  const backButton = fakeElement({ nav: 'back' });
  const forwardButton = fakeElement({ nav: 'forward' });
  const backItems = [0, 1].map(index => fakeElement({ historyIndex: String(index) }));
  const forwardItems = [2].map(index => fakeElement({ historyIndex: String(index) }));
  backMenu.querySelectorAll = sel => (sel === '[data-history-index]' ? backItems : []);
  forwardMenu.querySelectorAll = sel => (sel === '[data-history-index]' ? forwardItems : []);
  const backItem = { closest: sel => (sel === '[data-history-menu]' ? backMenu : null) };
  backItems[0].closest = backItem.closest;

  const message = { textContent: '' };
  const posts = [];
  const searchCalls = [];
  let reloads = 0;
  const location = { reload: () => { reloads++; }, href: 'http://localhost:1234/' };
  const docListeners = {};

  const context = {
    Element: TestElement,
    document: {
      body: { dataset: { todoId: '001', status: 'pending', percent: '0' } },
      getElementById: id => (id === 'status-message' ? message : null),
      addEventListener: (t, fn) => {
        if (!docListeners[t]) docListeners[t] = [];
        docListeners[t].push(fn);
      },
      querySelector: sel => {
        if (sel === '[data-omnibox-input]') return input;
        if (sel === '[data-omnibox-list]') return list;
        if (sel === '[data-history-menu="back"]') return backMenu;
        if (sel === '[data-history-menu="forward"]') return forwardMenu;
        return null;
      },
      querySelectorAll: sel => {
        if (sel === '[data-history-menu]') return [backMenu, forwardMenu];
        if (sel === '[data-nav]') return [backButton, forwardButton];
        return [];
      },
      createElement: () => fakeElement(),
    },
    sessionStorage: { getItem: () => null, setItem: () => {} },
    setInterval: () => {},
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout: id => clearTimeout(id),
    AbortController,
    location,
    fetch: async (path, init) => {
      if (path === '/search') {
        searchCalls.push(JSON.parse(init.body));
        return { ok: true, json: searchResponse };
      }
      posts.push({ path, payload: JSON.parse(init.body) });
      return { ok: true, text: async () => '', json: async () => ({}) };
    },
  };
  runInNewContext(script, context);
  return {
    input, list, message, posts, searchCalls, location,
    reloads: () => reloads,
    backMenu, forwardMenu, backButton, backItems, forwardItems,
    fireDoc: (t, ev) => { for (const fn of docListeners[t] || []) fn(ev); },
  };
}

const settle = () => new Promise(resolve => setTimeout(resolve, 300));

test('compact-width CSS gives the omnibox its own row so quick-action labels stay whole', () => {
  const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'page.css'), 'utf8');
  // Base rule: the omnibox keeps a low px basis so it can still participate in
  // the primary row at wide widths.
  const omniboxRule = css.match(/\.omnibox\{position:relative;([^}]*)\}/);
  assert.ok(omniboxRule, 'base .omnibox rule exists');
  const flex = omniboxRule[1].match(/flex:\s*\d+\s+\d+\s+(\d+)px/);
  assert.ok(flex, '.omnibox declares an explicit px flex basis');
  assert.ok(Number(flex[1]) < 200, `omnibox basis ${flex[1]}px must be below 200px`);
  assert.match(omniboxRule[1], /min-width:0/, 'omnibox can shrink below its basis');
  // .toolbar-actions must be shrinkable (not flex:0 0 auto / flex-shrink:0).
  const actionsRule = css.match(/\.toolbar-actions\{([^}]*)\}/);
  assert.ok(actionsRule, '.toolbar-actions rule exists');
  assert.doesNotMatch(actionsRule[1], /flex:\s*0\s+0\s+auto|flex-shrink:\s*0/);
  // Label compaction rules exist at both tiers.
  assert.match(css, /@container \(max-width: 900px\)\{\.toolbar-actions \.edit-button>span\{display:none;\}/);
  assert.match(css, /@container \(max-width: 560px\)\{[^@]*\.history button\[data-nav\]\{padding:4px 8px/);
});

test('compact-tier omnibox rules stay inside the 560px container query', () => {
  // Regression: at compact canvas widths the suggestion list inherited the
  // squeezed omnibox width, so long command labels broke character by
  // character ("O p e n   S e t t i n g s"). The compact tier must give the
  // omnibox its own full-width row and hide the redundant per-option detail
  // chip so each label has the whole row to itself.
  const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'page.css'), 'utf8');
  const compactStart = css.indexOf('@container (max-width: 560px){');
  assert.ok(compactStart > -1, 'compact tier present');
  const compactEnd = css.indexOf('\n}', compactStart);
  const block = css.slice(compactStart, compactEnd);
  assert.ok(block.includes('.omnibox{flex:1 1 100%;}'),
    'omnibox claims the full row instead of sharing it with the nav buttons');
  assert.ok(block.includes('.history-controls{grid-column:1/-1;}'),
    'history controls span the subgrid so the omnibox gets real width');
  assert.ok(block.includes('.omnibox-option-detail{display:none;}'),
    'the redundant "Command" chip is dropped so labels keep the full width');
  // The overrides must come after the base .omnibox rule; equal-specificity
  // container rules lose to later declarations otherwise.
  assert.ok(css.indexOf('.omnibox{position:relative;flex:1 1 120px;min-width:0;}') < compactStart,
    'base .omnibox rule precedes the compact tier so the overrides win');
  // Long todo titles still need mid-word breaking at the narrowest widths;
  // only the option row layout changes, not the text-wrapping policy.
  assert.match(css, /\.omnibox-option\{[^}]*overflow-wrap:anywhere;/,
    'option labels keep overflow-wrap:anywhere for long todo titles');
  // Nothing outside the block re-enables the detail chip at desktop widths.
  const after = css.slice(compactEnd);
  assert.doesNotMatch(after, /\.omnibox-option-detail\{display:(block|inline)/);
});

test('omnibox shows curated commands when focused with empty input', () => {
  const h = clientHarness();
  h.input.fire('focus');
  assert.equal(h.list.hidden, false);
  assert.equal(h.list.children.length, 6, 'all six commands are offered');
  assert.equal(h.input.getAttribute('aria-expanded'), 'true');
  const labels = h.list.children.map(option => option.children[0].textContent);
  assert.ok(labels.includes('Open Settings'));
  assert.ok(labels.includes('Open Task Digest'));
});

test('leading > filters commands and Enter executes the selected one once', async () => {
  const h = clientHarness();
  h.input.value = '>Open Todos';
  h.input.fire('input');
  assert.equal(h.list.children.length, 1);
  assert.equal(h.list.children[0].children[0].textContent, 'Open Todos Board');
  h.input.fire('keydown', { key: 'ArrowDown', preventDefault() {} });
  h.input.fire('keydown', { key: 'Enter', preventDefault() {} });
  await settle();
  assert.deepStrictEqual(h.posts, [
    { path: '/open', payload: { view: { kind: 'board', scope: 'todos' } } },
  ]);
  assert.equal(h.reloads(), 1, 'selection executes exactly once and reloads');
  assert.equal(h.list.hidden, true, 'menu closes after selection');
});

test('ordinary text debounces a search and renders todo results', async () => {
  const h = clientHarness();
  h.input.value = 'test';
  h.input.fire('input');
  assert.equal(h.searchCalls.length, 0, 'no request before the debounce elapses');
  await settle();
  assert.deepStrictEqual(h.searchCalls, [{ query: 'test' }]);
  assert.equal(h.list.children.length, 1);
  assert.equal(h.list.children[0].children[0].textContent, '#001 Test todo');
  h.input.fire('keydown', { key: 'ArrowDown', preventDefault() {} });
  h.input.fire('keydown', { key: 'Enter', preventDefault() {} });
  await settle();
  assert.deepStrictEqual(h.posts, [{ path: '/open', payload: { todoId: '001' } }]);
  assert.equal(h.reloads(), 1);
});

test('switching to command mode prevents a stale search from replacing commands', async () => {
  let resolveSearch;
  const h = clientHarness(() => new Promise(resolve => { resolveSearch = resolve; }));
  h.input.value = 'test';
  h.input.fire('input');
  await settle();
  assert.equal(h.searchCalls.length, 1);

  h.input.value = '>';
  h.input.fire('input');
  assert.ok(h.list.children.length > 0, 'commands render immediately');
  resolveSearch([{ id: '001', title: 'Stale todo', status: 'pending' }]);
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(h.list.children[0].children[0].textContent, 'Open Settings');
});

test('Escape closes the omnibox and outside click closes it too', () => {
  const h = clientHarness();
  h.input.fire('focus');
  assert.equal(h.list.hidden, false);
  h.input.fire('keydown', { key: 'Escape', preventDefault() {}, stopPropagation() {} });
  assert.equal(h.list.hidden, true);
  h.input.fire('focus');
  const outside = new TestElement();
  outside.closest = () => null;
  h.fireDoc('click', { target: outside });
  assert.equal(h.list.hidden, true);
});

test('right-click on Back opens only the back menu and a selection POSTs /nav with the index', async () => {
  const h = clientHarness();
  h.backButton.fire('contextmenu', { preventDefault() {} });
  assert.equal(h.backMenu.hidden, false);
  assert.equal(h.forwardMenu.hidden, true, 'the forward menu stays closed');
  h.backItems[1].fire('click');
  await settle();
  assert.deepStrictEqual(h.posts, [{ path: '/nav', payload: { index: 1 } }]);
  assert.equal(h.reloads(), 1);
  assert.equal(h.backMenu.hidden, true, 'menu closes after selection');
});
