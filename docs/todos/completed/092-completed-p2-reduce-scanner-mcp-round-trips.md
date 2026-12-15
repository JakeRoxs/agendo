---
status: completed
priority: p2
issue_id: "092"
tags: [mcp, code-scanning, developer-experience]
dependencies: []
---

# Reduce MCP round trips for scanner todo verification

## Problem Statement

In a CodeQL and SonarQube verification session, the agent listed files and made 14 concurrent todo-context calls to assemble an overview. Parallel calls avoided sequential waits but still required 14 MCP invocations. Criterion updates and dependent status changes took separate batches, and recording evidence required a direct Markdown edit.

## Recommended Action

Start with a bounded, root-scoped `list_todos` read for scanner triage. Then add a structured `update_todos` write for explicit IDs, combining criterion changes, work-log evidence, optional Resume Context updates, and a guarded transition from `ready` to `completed`. Keep atomicity per todo, not across the batch.

Prioritize a filtered `get_work_queue` summary and version-checked bulk updates. Share root resolution, filtering, and pagination between the work queue and scanner listing. Add a field selector to `get_todo_context` rather than a separate tool for each section.

Coordinate scanner reconciliation with [#091](091-pending-p2-mcp-scanning-import.md). Reuse Agendo's existing importer with the saved configuration and return structured per-todo outcomes: finding states (`resolved`, `open`, `unknown`), evidence timestamps, completion eligibility, and the actual lifecycle outcome. It retrieves existing scan results; it does not start a new analysis. Do not create a second reconciliation endpoint here. The reads and structured updates can ship independently of #091.

Defer a generic bulk context fetch and separate bulk status or log tools until real usage shows the listing and structured update are insufficient.

## Acceptance Criteria

- [x] One filtered listing can include active and completed CodeQL and SonarQube todos in the selected root. Return IDs, status, criteria progress, finding counts, retrieval timestamp, and analysis time or revision when known.
- [x] A root-scoped work-queue summary returns active todos, blockers, next steps, and status counts in one call. Scanner todos are optional. Document the scope of the counts so consumers can distinguish filtered totals from counts on the current page.
- [x] Both reads support bounded cursor pagination with deterministic ordering and filters for source, status, priority, and group. Do not silently reuse a cursor for a different root or filter set.
- [x] `get_todo_context` can return only the selected sections: criteria, Resume Context, scanner evidence, or work logs. Preserve the default response when no field selection is requested.
- [x] A structured batch can apply criterion changes, append shared or per-todo work-log evidence, and optionally update Resume Context without disturbing scanner-managed blocks.
- [x] Dry-run validates the batch with no writes and returns proposed changes and item revisions. Apply rechecks those revisions. Use explicit desired-state criterion updates and a retry mechanism that cannot duplicate work-log entries or overwrite concurrent edits.
- [x] Each requested completion validates the expected revision and the resulting criteria before transitioning a `ready` todo. Open or uncertain findings and unverified scanner criteria block completion; passing tests and a recent retrieval alone do not prove a fix was analyzed.
- [x] Apply changes atomically per todo and return a result for every requested ID. Use stable machine-readable reasons such as `todo_not_found`, `stale_revision`, and `unmet_criterion`. One failed item does not hide or roll back successful items; targeted retries leave prior successes intact.
- [x] Confirm a representative replay can replace the 14 context calls with one listing when its results fit, and replace dependent criterion/status writes with one guarded batch. Include a mixed-result batch and a todo whose fix has not yet been scanned.
- [x] Agree on the per-todo reconciliation outcome contract with #091 without duplicating scanner reconciliation logic. Scanner-reported resolution and full todo verification must remain distinct.

## Resume Context

**Current state:** Implemented and validated. `list_todos` and `get_work_queue` provide bounded, root/filter/tool-bound cursor reads; `get_todo_context` supports selective sections; and `update_todos` provides dry-run plus revision-checked per-todo atomic updates. Scanner-owned finding rows remain protected. Completion requires ready status, met human criteria, and a persisted snapshot with no open or uncertain findings. The importer/outcome contract is integrated with #091 without duplicating scanner reconciliation.

**Validation:** `node --test resources/mcp/test/*.test.mjs` — 112 passing; `npm run test:canvas` — 386 passing; `npm run mcp:compile` — passed; `node --check` on the touched MJS modules and `git diff --check` — passed.

## Work Log

### 2026-12-13 - Todo created

**By:** Agent

**Actions:**

- Captured the observed 14 parallel context calls, dependent write batches, and manual evidence edit.
- Scoped the new work to listing and guarded updates, with scanner reconciliation coordinated through #091.

### 2026-12-13 - Expanded MCP acceptance criteria

**By:** Agent

**Actions:**

- Added work-queue summaries, selective context, stable pagination, dry-run and retry behavior, and machine-readable batch outcomes.
- Clarified the structured reconciliation contract with #091.
- Completed `import_scanning` through #091, exposing the agreed per-todo reconciliation outcome from the existing importer. #092 continues to read persisted snapshots and does not run a second reconciliation pass.
- Independently reviewed the integrated completion gate, generated criteria protection, snapshot-based reads, and cursor binding after #091 landed.
- Aligned `list_todos` scanner finding counts with #091's `resolved` / `open` / `unknown` / `clearedByAbsence` semantics while preserving existing fields; the scanner completion blocker now describes both open and unknown findings accurately.
- Added coverage for unknown scanner findings in both listing counts and the guarded completion path.
- Re-ran the full MCP suite (112/112), canvas suite (386/386), and MCP bundle build successfully.

### 2026-12-13 - Implementation started

**By:** Agent

**Actions:**

- Mapped existing MCP root resolution, todo parsing, revision checks, and test conventions.
- Started implementation of filtered/paginated read tools and selective context; structured updates remain next.
- Implemented `list_todos`, `get_work_queue`, selective context, and revision-checked `update_todos`.
- MCP tests passed (89/89) and canvas tests passed (386/386); independent review identified generated-finding checklist handling, cross-tool cursor reuse, and lifecycle move atomicity for correction.
- Corrected those review findings; added scanner checklist, pagination-domain, and representative 14-item listing coverage. The guarded batch test now combines criterion changes and completion in one request.

**Validation:**

- `node --test resources/mcp/test/*.test.mjs` — 93 passed, 0 failed.
- `npm run test:canvas` — 386 passed, 0 failed.
- `node --check` on MCP server and todo helper; MCP bundle compiled with esbuild to `/tmp/kilo2`.

**Learnings:**

- MCP tools operate directly on todo Markdown; scanner reconciliation itself remains in the extension importer and must not be duplicated.
- Generated scanner finding rows use `### Findings` markers inside Acceptance Criteria, so they need separate treatment from human verification criteria.
- MCP reads persisted scanner snapshots and gates completion; scanner import/reconciliation remains owned by the #091 extension integration.
