import { describe, it } from 'node:test';
import assert from 'node:assert';
import { renderCanvas } from '../page.mjs';
import { DEFAULT_SECTION_ORDERS, SECTION_IDS, normalizeSectionOrder } from '../sectionOrder.mjs';

// A todo with content in every section so each section renders and its
// position in the page reflects the effective order.
const richTodo = {
  id: '001',
  title: 'Test Todo',
  status: 'pending',
  priority: 'p3',
  criteria: [{ text: 'First criterion', met: false }],
  workLog: [{ date: '2026-01-01', content: 'Started work' }],
  description: 'Something to fix',
  scannerEvidence: 'Scanner found a problem in src/index.ts',
  resumeContext: 'Pick up here',
  triage: [{ heading: 'Question', text: 'Is this real?' }],
  dependencies: [],
  scan: { source: undefined, scope: undefined, grouping: undefined, target: undefined, refreshedAt: undefined, reviewRequired: false }
};

// The order of data-section ids as they appear in the rendered page.
function renderedOrder(html) {
  return [...html.matchAll(/data-section="([^"]+)"/g)].map(match => match[1]);
}

// One open dependency so the deps section renders like every other section.
const relations = {
  blocked: true,
  dependencies: [{ id: '002', title: 'Second todo', status: 'pending', priority: 'p3', satisfied: false }],
  dependents: []
};

describe('Section order defaults', () => {
  it('defines a default order for every lifecycle status', () => {
    for (const status of ['pending', 'in-progress', 'ready', 'backlogged', 'completed', 'cancelled']) {
      const order = DEFAULT_SECTION_ORDERS[status];
      assert.ok(Array.isArray(order), `${status} has a default order`);
      assert.deepStrictEqual([...order].sort(), [...SECTION_IDS].sort(), `${status} covers every section once`);
    }
  });

  it('renders the default order when no layout is saved', () => {
    const html = renderCanvas(richTodo, relations, null, {}, { groups: [] });
    assert.deepStrictEqual(renderedOrder(html), DEFAULT_SECTION_ORDERS.pending);
  });

  it('keeps per-status defaults independent', () => {
    const html = renderCanvas({ ...richTodo, status: 'completed' }, relations, null, {}, { groups: [] });
    assert.deepStrictEqual(renderedOrder(html), DEFAULT_SECTION_ORDERS.completed);
  });
});

describe('Saved layouts', () => {
  it('renders a saved order for the todo status', () => {
    const saved = { pending: ['work-log', 'criteria', 'description', 'scanner', 'triage', 'deps', 'resume'] };
    const html = renderCanvas(richTodo, relations, null, {}, { savedOrders: saved });
    assert.deepStrictEqual(renderedOrder(html), saved.pending);
  });

  it('isolates orders per status', () => {
    const saved = {
      pending: ['work-log', 'criteria', 'description', 'scanner', 'triage', 'deps', 'resume'],
      completed: ['resume', 'work-log', 'criteria', 'description', 'scanner', 'triage', 'deps']
    };
    const pending = renderCanvas(richTodo, relations, null, {}, { savedOrders: saved });
    const completed = renderCanvas({ ...richTodo, status: 'completed' }, relations, null, {}, { savedOrders: saved });
    assert.deepStrictEqual(renderedOrder(pending), saved.pending);
    assert.deepStrictEqual(renderedOrder(completed), saved.completed);
  });

  it('ignores another status saved layout', () => {
    const saved = { completed: ['resume', 'work-log', 'criteria', 'description', 'scanner', 'triage', 'deps'] };
    const html = renderCanvas(richTodo, relations, null, {}, { savedOrders: saved });
    assert.deepStrictEqual(renderedOrder(html), DEFAULT_SECTION_ORDERS.pending);
  });
});

describe('normalizeSectionOrder', () => {
  it('drops unknown section ids', () => {
    const order = normalizeSectionOrder('pending', ['nope', 'criteria', 'description']);
    assert.deepStrictEqual(order, ['criteria', 'description', 'scanner', 'triage', 'deps', 'resume', 'work-log']);
  });

  it('deduplicates, keeping the first occurrence', () => {
    const order = normalizeSectionOrder('pending', ['criteria', 'criteria', 'description']);
    assert.deepStrictEqual(order, ['criteria', 'description', 'scanner', 'triage', 'deps', 'resume', 'work-log']);
  });

  it('appends missing sections in default order', () => {
    const order = normalizeSectionOrder('pending', ['work-log']);
    assert.deepStrictEqual(order, ['work-log', 'scanner', 'description', 'triage', 'deps', 'criteria', 'resume']);
  });

  it('falls back to the default for a malformed saved value', () => {
    assert.deepStrictEqual(normalizeSectionOrder('pending', 'not-an-array'), DEFAULT_SECTION_ORDERS.pending);
    assert.deepStrictEqual(normalizeSectionOrder('pending', null), DEFAULT_SECTION_ORDERS.pending);
    assert.deepStrictEqual(normalizeSectionOrder('pending', undefined), DEFAULT_SECTION_ORDERS.pending);
  });

  it('falls back to the pending default for an unknown status', () => {
    assert.deepStrictEqual(normalizeSectionOrder('archived', ['work-log']), [
      'work-log',
      ...DEFAULT_SECTION_ORDERS.pending.filter(id => id !== 'work-log')
    ]);
  });

  it('treats inherited property names as unknown statuses', () => {
    for (const status of ['toString', 'constructor', 'valueOf', 'hasOwnProperty', '__proto__']) {
      const order = normalizeSectionOrder(status, ['work-log']);
      assert.deepStrictEqual(order, [
        'work-log',
        ...DEFAULT_SECTION_ORDERS.pending.filter(id => id !== 'work-log'),
      ], `${status} falls back to the pending default`);
      assert.deepStrictEqual(
        normalizeSectionOrder(status, undefined),
        DEFAULT_SECTION_ORDERS.pending,
        `${status} with no saved order falls back to the pending default`,
      );
    }
  });

  it('handles a stale layout from an older section universe', () => {
    // An old saved layout missing a newer section still renders every section.
    const order = normalizeSectionOrder('pending', ['description', 'scanner', 'work-log']);
    assert.deepStrictEqual(order, ['description', 'scanner', 'work-log', 'triage', 'deps', 'criteria', 'resume']);
  });
});

describe('Accessible reorder handles', () => {
  it('renders a labeled, draggable handle per top-level section', () => {
    const html = renderCanvas(richTodo, relations, null, {}, { groups: [] });
    assert.ok(html.includes('data-section-handle="criteria"'), 'criteria handle exists');
    assert.ok(html.includes('draggable="true"'), 'handles are draggable');
    assert.ok(/aria-label="Reorder Acceptance Criteria section"/.test(html), 'handle has an accessible label');
    assert.match(
      html,
      /<section class="reorderable-section"[^>]*><details[^>]*><summary>[\s\S]*?<\/summary>[\s\S]*?<\/details><button[^>]*class="section-handle"/,
      'the grab handle sits alongside, after the section content instead of above it',
    );
    const handleCount = [...html.matchAll(/data-section-handle="/g)].length;
    // Only sections with content render; every rendered section gets exactly one handle.
    assert.strictEqual(handleCount, renderedOrder(html).length, 'one handle per rendered section');
  });

  it('does not add handles to nested or non-section content', () => {
    const html = renderCanvas(richTodo, relations, null, {}, { groups: [] });
    // The work-log toggle and triage headings are inside sections, not handles.
    assert.ok(!html.includes('data-section-handle="toggle-log"'), 'no handle for inner controls');
  });
});
