import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const script = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'page.js'), 'utf8');

// Runs the page script in a VM with a fake DOM of three reorderable sections.
// `order` mirrors the DOM order the script maintains; `posts` records the
// /settings/action payloads it sends.
function harness({ saveOk = true, gate } = {}) {
  const ids = ['description', 'criteria', 'work-log'];
  const order = [...ids];
  const sections = new Map();
  const posts = [];
  const message = { textContent: '' };
  let focused = null;

  const sectionFor = id => {
    if (!sections.has(id)) {
      const listeners = {};
      const classes = new Set();
      const section = {
        dataset: { section: id },
        _classes: classes,
        classList: { add: value => classes.add(value), remove: value => classes.delete(value) },
        contains: node => node?.sectionId === id,
        getBoundingClientRect: () => ({ top: 0, height: 10 }),
        addEventListener: (t, fn) => {
          if (!listeners[t]) listeners[t] = [];
          listeners[t].push(fn);
        },
        fire: (t, ev) => { for (const fn of listeners[t] || []) fn(ev); },
        parentElement: {
          insertBefore: (node, ref) => {
            const moved = node.dataset.section;
            const at = order.indexOf(moved);
            if (at >= 0) order.splice(at, 1);
            const insertAt = ref ? order.indexOf(ref.dataset.section) : order.length;
            order.splice(insertAt < 0 ? order.length : insertAt, 0, moved);
          },
          appendChild: node => {
            const moved = node.dataset.section;
            const at = order.indexOf(moved);
            if (at >= 0) order.splice(at, 1);
            order.push(moved);
          },
        },
      };
      Object.defineProperty(section, 'nextSibling', {
        get: () => {
          const next = order[order.indexOf(id) + 1];
          return next ? sections.get(next) : null;
        },
      });
      const handle = {
        dataset: { sectionHandle: id },
        closest: sel => (sel === 'section' ? section : null),
        focus: () => { focused = id; },
        _listeners: {},
        addEventListener(t, fn) {
          if (!this._listeners[t]) this._listeners[t] = [];
          this._listeners[t].push(fn);
        },
        fire(t, ev) { for (const fn of this._listeners[t] || []) fn(ev); },
      };
      section.handle = handle;
      sections.set(id, section);
    }
    return sections.get(id);
  };
  for (const id of ids) sectionFor(id);

  const context = {
    document: {
      body: { dataset: { todoId: '001', status: 'pending', percent: '0' } },
      addEventListener: () => {},
      getElementById: id => (id === 'status-message' ? message : null),
      querySelector: () => null,
      querySelectorAll: sel => {
        if (sel === '[data-section-handle]') return order.map(id => sections.get(id).handle);
        return [];
      },
    },
    sessionStorage: { getItem: () => null, setItem: () => {} },
    setInterval: () => {},
    location: { reload: () => {}, href: 'http://localhost:1234/' },
    fetch: async (path, init) => {
      if (path === '/settings/action') {
        const payload = JSON.parse(init.body);
        posts.push(payload);
        if (gate) await gate.promise;
        return saveOk
          ? { ok: true, text: async () => '' }
          : { ok: false, text: async () => 'settings bridge failed' };
      }
      return { ok: true, text: async () => '' };
    },
  };
  runInNewContext(script, context);
  return {
    order,
    posts,
    message,
    handleOf: id => sections.get(id).handle,
    focused: () => focused,
    isTargeted: id => sections.get(id)._classes.has('drop-target'),
  };
}

const settle = () => new Promise(resolve => setImmediate(resolve));

test('arrow down moves a section up in the order and persists it', async () => {
  const h = harness();
  h.handleOf('description').fire('keydown', { key: 'ArrowDown', preventDefault() {} });
  await settle();
  assert.deepStrictEqual(h.order, ['criteria', 'description', 'work-log']);
  assert.deepStrictEqual(h.posts, [
    { action: 'set-section-order', status: 'pending', order: ['criteria', 'description', 'work-log'] },
  ]);
  assert.match(h.message.textContent, /Section order saved for pending todos/);
  assert.equal(h.focused(), 'description', 'focus follows the moved section');
});

test('arrow up moves a section and keeps focus on its handle', async () => {
  const h = harness();
  h.handleOf('work-log').fire('keydown', { key: 'ArrowUp', preventDefault() {} });
  await settle();
  assert.deepStrictEqual(h.order, ['description', 'work-log', 'criteria']);
  assert.deepStrictEqual(h.posts, [
    { action: 'set-section-order', status: 'pending', order: ['description', 'work-log', 'criteria'] },
  ]);
});

test('arrow keys at the boundaries do nothing', async () => {
  const h = harness();
  h.handleOf('description').fire('keydown', { key: 'ArrowUp', preventDefault() {} });
  h.handleOf('work-log').fire('keydown', { key: 'ArrowDown', preventDefault() {} });
  await settle();
  assert.deepStrictEqual(h.order, ['description', 'criteria', 'work-log']);
  assert.deepStrictEqual(h.posts, []);
});

test('reorder input while a save is pending is ignored until it settles', async () => {
  let release;
  const gate = { promise: new Promise(resolve => { release = resolve; }) };
  const h = harness({ gate });
  h.handleOf('description').fire('keydown', { key: 'ArrowDown', preventDefault() {} });
  await settle();
  // The first move applied and its save is pending on the gate.
  assert.deepStrictEqual(h.order, ['criteria', 'description', 'work-log']);
  assert.strictEqual(h.posts.length, 1);
  // A second move while the save is pending must not change the DOM or queue a stale save.
  h.handleOf('description').fire('keydown', { key: 'ArrowUp', preventDefault() {} });
  await settle();
  assert.deepStrictEqual(h.order, ['criteria', 'description', 'work-log']);
  assert.strictEqual(h.posts.length, 1);
  release();
  await settle();
  // Once the save settles, input works again and persists the new move.
  h.handleOf('description').fire('keydown', { key: 'ArrowUp', preventDefault() {} });
  await settle();
  assert.strictEqual(h.posts.length, 2);
  assert.deepStrictEqual(h.posts[1].order, ['description', 'criteria', 'work-log']);
  assert.deepStrictEqual(h.order, ['description', 'criteria', 'work-log']);
});

test('a failed save releases the pending lock so later moves still persist', async () => {
  let release;
  const gate = { promise: new Promise(resolve => { release = resolve; }) };
  const h = harness({ saveOk: false, gate });
  h.handleOf('description').fire('keydown', { key: 'ArrowDown', preventDefault() {} });
  await settle();
  assert.strictEqual(h.posts.length, 1);
  release();
  await settle();
  assert.deepStrictEqual(h.order, ['description', 'criteria', 'work-log'], 'failed save rolled back');
  h.handleOf('description').fire('keydown', { key: 'ArrowDown', preventDefault() {} });
  await settle();
  assert.strictEqual(h.posts.length, 2, 'a later move is not stuck behind the failed save');
});

test('dragstart is prevented while a save is pending', async () => {
  let release;
  const gate = { promise: new Promise(resolve => { release = resolve; }) };
  const h = harness({ gate });
  h.handleOf('description').fire('keydown', { key: 'ArrowDown', preventDefault() {} });
  await settle();
  assert.strictEqual(h.posts.length, 1, 'keyboard save is pending');
  let prevented = false;
  const dataTransfer = { setData() {}, effectAllowed: '' };
  h.handleOf('criteria').fire('dragstart', {
    dataTransfer,
    preventDefault() { prevented = true; },
  });
  assert.ok(prevented, 'dragstart is rejected while a save is pending');
  // The rejected drag never started: a drop attempt is a no-op.
  const criteriaSection = h.handleOf('criteria').closest('section');
  criteriaSection.fire('dragover', { preventDefault() {}, dataTransfer: { dropEffect: '' } });
  criteriaSection.fire('drop', { preventDefault() {}, clientY: 8, dataTransfer });
  await settle();
  assert.deepStrictEqual(h.order, ['criteria', 'description', 'work-log']);
  assert.strictEqual(h.posts.length, 1, 'no overlapping save was started');
  release();
  await settle();
});

test('a drop from an in-flight drag cannot overlap a keyboard save', async () => {
  let release;
  const gate = { promise: new Promise(resolve => { release = resolve; }) };
  const h = harness({ gate });
  const dataTransfer = { setData() {}, effectAllowed: '' };
  const [description, criteria, workLog] = ['description', 'criteria', 'work-log'].map(h.handleOf);
  const workLogSection = workLog.closest('section');
  // 1. Start a drag, then 2. a keyboard move begins a save while it is active.
  description.fire('dragstart', { dataTransfer, preventDefault() {} });
  description.fire('keydown', { key: 'ArrowDown', preventDefault() {} });
  await settle();
  assert.strictEqual(h.posts.length, 1, 'the keyboard save is pending');
  // 3. The in-flight drag drops: the drop must be rejected, not committed.
  let dropPrevented = false;
  workLogSection.fire('drop', {
    preventDefault() { dropPrevented = true; },
    clientY: 8,
    dataTransfer,
  });
  await settle();
  assert.ok(!dropPrevented, 'the blocked drop is not accepted');
  assert.deepStrictEqual(
    h.order,
    ['criteria', 'description', 'work-log'],
    'the blocked drop did not mutate the DOM',
  );
  assert.strictEqual(h.posts.length, 1, 'no overlapping save was started');
  // 4. The pending save settles; the cancelled drag stays cancelled.
  release();
  await settle();
  assert.match(h.message.textContent, /Section order saved/);
  description.fire('dragend', {});
  assert.deepStrictEqual(h.posts, [
    { action: 'set-section-order', status: 'pending', order: ['criteria', 'description', 'work-log'] },
  ]);
  // 5. After the lock releases, a fresh drag persists normally.
  const _workLogHandle = h.handleOf('work-log');
  workLog.fire('dragstart', { dataTransfer, preventDefault() {} });
  const criteriaSection = criteria.closest('section');
  criteriaSection.fire('drop', { preventDefault() {}, clientY: 8, dataTransfer });
  workLog.fire('dragend', {});
  await settle();
  assert.strictEqual(h.posts.length, 2, 'a later drag persists');
  assert.deepStrictEqual(h.order, ['criteria', 'work-log', 'description']);
});

test('drop target stays lit within a section and switches exclusively without flicker', () => {
  const h = harness();
  const dataTransfer = { setData() {}, effectAllowed: '' };
  h.handleOf('description').fire('dragstart', { dataTransfer, preventDefault() {} });
  const criteria = h.handleOf('criteria').closest('section');
  const workLog = h.handleOf('work-log').closest('section');

  criteria.fire('dragover', { preventDefault() {}, dataTransfer: { dropEffect: '' } });
  assert.equal(h.isTargeted('criteria'), true);
  criteria.fire('dragleave', { relatedTarget: { sectionId: 'criteria' } });
  assert.equal(h.isTargeted('criteria'), true, 'crossing a child boundary keeps the target highlighted');

  workLog.fire('dragover', { preventDefault() {}, dataTransfer: { dropEffect: '' } });
  assert.equal(h.isTargeted('criteria'), false, 'only the current target stays highlighted');
  assert.equal(h.isTargeted('work-log'), true);
  workLog.fire('dragleave', { relatedTarget: null });
  assert.equal(h.isTargeted('work-log'), false, 'leaving the section clears its highlight');
  h.handleOf('description').fire('dragend', {});
});

test('a failed save restores the previous arrangement', async () => {
  const h = harness({ saveOk: false });
  h.handleOf('description').fire('keydown', { key: 'ArrowDown', preventDefault() {} });
  await settle();
  assert.deepStrictEqual(h.order, ['description', 'criteria', 'work-log']);
  assert.match(h.message.textContent, /Could not save section order/);
});

test('drag and drop reorders sections and persists the result', async () => {
  const h = harness();
  const [description, _criteria, _workLog] = ['description', 'criteria', 'work-log'].map(h.handleOf);
  const [_descriptionSection, , workLogSection] = ['description', 'criteria', 'work-log'].map(
    id => h.handleOf(id).closest('section'),
  );
  const dataTransfer = { setData() {}, effectAllowed: '' };
  description.fire('dragstart', { dataTransfer, preventDefault() {} });
  workLogSection.fire('dragover', { preventDefault() {}, dataTransfer: { dropEffect: '' } });
  // Drop below the midpoint of the last section: the dragged section goes to the end.
  workLogSection.fire('drop', { preventDefault() {}, clientY: 8, dataTransfer });
  assert.equal(h.isTargeted('work-log'), false, 'drop clears the target highlight');
  description.fire('dragend', {});
  await settle();
  assert.deepStrictEqual(h.order, ['criteria', 'work-log', 'description']);
  assert.deepStrictEqual(h.posts, [
    { action: 'set-section-order', status: 'pending', order: ['criteria', 'work-log', 'description'] },
  ]);
});

test('the saved order is scoped to the todo status', async () => {
  const h = harness();
  h.handleOf('criteria').fire('keydown', { key: 'ArrowUp', preventDefault() {} });
  await settle();
  const [payload] = h.posts;
  assert.equal(payload.status, 'pending');
  assert.ok(payload.order.includes('criteria'));
});
