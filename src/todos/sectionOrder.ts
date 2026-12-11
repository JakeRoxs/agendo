import { TODO_STATUSES, type TodoStatus } from "./todoModel";

/**
 * TypeScript mirror of the canvas's `sectionOrder.mjs`: the section universe
 * and per-status default render order. The parity test in
 * src/test/sectionOrderSync.test.ts asserts the two stay in sync.
 */
export const SECTION_IDS = [
  "scanner",
  "description",
  "triage",
  "deps",
  "criteria",
  "resume",
  "work-log",
] as const;

export type SectionId = (typeof SECTION_IDS)[number];

export const DEFAULT_SECTION_ORDERS: Record<TodoStatus, readonly SectionId[]> = {
  pending: ["scanner", "description", "triage", "deps", "criteria", "resume", "work-log"],
  "in-progress": ["resume", "criteria", "deps", "work-log", "scanner", "description", "triage"],
  ready: ["criteria", "resume", "work-log", "deps", "scanner", "description", "triage"],
  backlogged: ["scanner", "description", "triage", "deps", "criteria", "resume", "work-log"],
  completed: ["description", "scanner", "work-log", "criteria", "triage", "deps", "resume"],
  cancelled: ["description", "scanner", "work-log", "deps", "criteria", "triage", "resume"],
};

/** Every lifecycle status has a default order. */
const STATUS_WITH_DEFAULTS = new Set<string>(TODO_STATUSES);

/**
 * Merge a saved order into a usable per-status order. Known sections keep
 * their saved positions (deduplicated, first occurrence wins), unknown ids are
 * dropped, and any missing section is appended in default order. An unknown
 * status or a malformed saved value falls back to the pending default, so
 * stale, partial, or duplicate layouts still render every section once.
 */
export function normalizeSectionOrder(status: string, order: unknown): SectionId[] {
  const defaults = DEFAULT_SECTION_ORDERS as Record<string, readonly SectionId[]>;
  const fallback = STATUS_WITH_DEFAULTS.has(status)
    ? defaults[status]
    : defaults.pending;
  if (!Array.isArray(order)) return [...fallback];
  const result: SectionId[] = [];
  const seen = new Set<string>();
  for (const id of order) {
    if (typeof id !== "string" || !(SECTION_IDS as readonly string[]).includes(id) || seen.has(id)) {
      continue;
    }
    seen.add(id);
    result.push(id as SectionId);
  }
  for (const id of fallback) {
    if (!seen.has(id)) result.push(id);
  }
  return result;
}