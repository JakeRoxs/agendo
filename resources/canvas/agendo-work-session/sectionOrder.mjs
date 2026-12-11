// The section universe and per-status default render order for the
// work-session canvas, shared by the renderer (page.mjs). The TypeScript
// mirror in src/todos/sectionOrder.ts must stay in sync; the parity test in
// src/test/sectionOrderSync.test.ts asserts they agree.

export const SECTION_IDS = ['scanner', 'description', 'triage', 'deps', 'criteria', 'resume', 'work-log'];

export const DEFAULT_SECTION_ORDERS = {
  pending: ['scanner', 'description', 'triage', 'deps', 'criteria', 'resume', 'work-log'],
  'in-progress': ['resume', 'criteria', 'deps', 'work-log', 'scanner', 'description', 'triage'],
  ready: ['criteria', 'resume', 'work-log', 'deps', 'scanner', 'description', 'triage'],
  backlogged: ['scanner', 'description', 'triage', 'deps', 'criteria', 'resume', 'work-log'],
  completed: ['description', 'scanner', 'work-log', 'criteria', 'triage', 'deps', 'resume'],
  cancelled: ['description', 'scanner', 'work-log', 'deps', 'criteria', 'triage', 'resume'],
};

// Membership guard mirroring the TS mirror's status set: an inherited property
// name like "toString" or "constructor" must never resolve to a default order.
const LIFECYCLE_STATUSES = new Set(Object.keys(DEFAULT_SECTION_ORDERS));

/**
 * Merge a saved order into a usable per-status order. Known sections keep
 * their saved positions (deduplicated, first occurrence wins), unknown ids are
 * dropped, and any missing section is appended in default order. An unknown
 * status or a malformed saved value falls back to the pending default, so
 * stale, partial, or duplicate layouts still render every section once.
 */
export function normalizeSectionOrder(status, order) {
  const fallback = LIFECYCLE_STATUSES.has(status)
    ? DEFAULT_SECTION_ORDERS[status]
    : DEFAULT_SECTION_ORDERS.pending;
  if (!Array.isArray(order)) return [...fallback];
  const result = [];
  const seen = new Set();
  for (const id of order) {
    if (typeof id !== 'string' || !SECTION_IDS.includes(id) || seen.has(id)) continue;
    seen.add(id);
    result.push(id);
  }
  for (const id of fallback) {
    if (!seen.has(id)) result.push(id);
  }
  return result;
}