---
status: completed
priority: p2
issue_id: "094"
tags: [mcp, todos, workflow, safety]
dependencies: []
group: mcp
---

# Create Todos Through the Agendo MCP

## Problem Statement

Agendo exposes MCP operations for listing, reading, and updating todos, but no operation for creating one. Agents therefore fall back to editing todo files directly, which can bypass root conventions and allocate an ID already used in an archive or another status directory. A root-scoped MCP creation operation should validate the request, choose a collision-free ID, and create the todo using Agendo's canonical format.

## Findings

- The exposed Agendo MCP tools include `list_todos`, `get_todo_context`, and `update_todos`, but no todo-creation operation.
- Todo IDs are unique across lifecycle directories: completed todos may remain under `docs/todos/completed/` while active todos are stored at the root.
- A direct file addition using the next apparent ID collided with existing completed todos 091 and 092; this was corrected to ID 093 after discovering the archive.
- Creation should be available only for authorized, registered roots and should not write scanner-managed todos, which are owned by scanner import.

## Recommended Action

Add a root-scoped MCP todo-creation tool that uses the repository's canonical todo model and filename conventions. ID uniqueness is scoped to the selected workspace/manual root and must check all configured todo locations, lifecycle folders, and scanner-specific folders within it. Initial status is always `pending`; scanner and terminal statuses are not caller-selectable. Allocate IDs safely across concurrent requests, publish atomically without overwriting, return the created ID/path/revision, validate caller fields and dependency references, and make retries idempotent.

## Acceptance Criteria

- [x] Add a documented MCP tool for creating a regular (non-scanner) todo in a selected registered root
- [x] Validate title, priority, pending-only status behavior, tags, dependencies, and bounded Markdown sections using existing todo rules
- [x] Allocate a unique ID after checking every todo location for the selected root, including lifecycle and scanner folders
- [x] Ensure concurrent requests cannot overwrite files and same-key retries cannot create duplicate todos
- [x] Write the canonical frontmatter and todo structure atomically; reject scanner-managed ID prefixes
- [x] Return structured success details and stable machine-readable validation/conflict errors
- [x] Add tests for duplicate IDs in completed folders, invalid input, unknown dependencies, concurrent allocation, retry behavior, and write failures
- [x] Document tool behavior and safety boundaries in the MCP skill/server documentation
- [x] Run MCP, extension, canvas, asset validation, and diff checks

## Technical Details

- `resources/mcp/server.mjs` — MCP tool registration and request validation
- `resources/canvas/agendo-work-session/todos.mjs` — root-scoped todo file conventions and lifecycle lookup used by MCP
- `resources/mcp/test/` — tool contract, ID allocation, and atomic-write tests
- `resources/skill/SKILL.md` — agent guidance for creating todos through MCP
- Completed todo records remain discoverable under `docs/todos/completed/`

## Resume Context

**Current state:** The root-scoped `create_todo` MCP operation is implemented and validated. Atomic per-ID claim files permanently reserve IDs, and existing claims are pre-scanned so accumulated abandoned claims do not exhaust the bounded retry loop.

**Implementation note:** Final code inspection identified and fixed an idempotency matching edge case: an unkeyed request could adopt an explicitly keyed record with identical content, and a matching explicit key could be missed after another key's record. Matching now respects key mode and continues scanning past records with distinct keys. Regression coverage was added. Independent review confirmed that the original `linkSync` no-overwrite publication alone did not serialize allocation when different titles generated different filenames.

**Concurrency and recovery tradeoff:** Claims atomically store the idempotency identity. A matching retry converges on a published todo or fails closed with `create_in_progress`; a different request skips a claimed ID. Claims are permanent reservations, including after a process crash. A stale claim can block that ID indefinitely and an identical retry may remain in progress until an operator confirms no creator is active and manually removes the abandoned claim. Allocation scans existing claims up front so abandoned claims do not consume one bounded retry each. This deliberately trades automatic recovery for duplicate-ID safety.

## Work Log

### 2026-12-16 - Todo Created

**By:** Kilo

**Actions:**

- Recorded the missing MCP todo-creation capability and the collision discovered while creating Todo 093
- Scoped the follow-up to safe, root-scoped creation of regular todos

### 2026-12-16 - MCP Creation Implemented and Validated

**By:** Kilo

**Actions:**

- Added the root-scoped `create_todo` MCP operation with validated canonical content, selected-root ID scanning, no-overwrite atomic publication, dependency checks, idempotency, and optimistic revision output
- Added 15 focused creation tests, including concurrent allocation, completed-folder collisions, scanner-prefix handling, dependency validation, retry matching, and revision compatibility
- Updated MCP skill guidance to prefer `create_todo`; regenerated the MCP bundle
- Corrected idempotency matching so unkeyed requests do not reuse keyed records and explicit-key retries match only their own key

**Validation:**

- `node --test resources/mcp/test/*.test.mjs` — 127 passed before the idempotency regression was added
- `node --test resources/mcp/test/createTodo.test.mjs` — 15 passed after the regression fix
- `npm test` — 818 passing, 1 pending
- `npm run test:canvas` — 414 passed
- `npm run validate:assets` — passed
- `npm run mcp:compile`, `node --check` on changed MJS sources, and `git diff --check` — passed

### 2026-12-16 - Independent Review Found Allocation Race

**By:** Kilo independent review

**Findings:**

- Concurrent processes can select the same next ID while creating different titles, because their final filenames differ. Both may publish and both may detect/rollback the duplicate, repeatedly selecting the same ID until bounded retries fail; review reproduced this in 3/8 runs.
- Some concurrent paths can leak an `invalid_input: Ambiguous todo ID` error, and exhausted EEXIST retries may include absolute filesystem paths.
- Manual-root behavior and concurrent creates with distinct payloads were not covered.
- Same-idempotency-identity retries can time out the 250ms winner poll and allocate a second ID before the first todo is visible; this is being corrected by identifying claim identity and failing closed while that claim is in flight.
- TTL-based claim takeover can revoke a live creator's reservation if it is descheduled; without fencing, two different filenames can then be published with the same numeric ID. Automatic stale-claim stealing was removed; all extant claims now permanently reserve their IDs.

**Next step:** None; the creation tool is implemented, reviewed, and validated.

### 2026-12-16 - Claim Reservation Review and Final Validation

**By:** Kilo

**Actions:**

- Replaced unsafe stale-claim takeover with permanent fail-closed reservations to preserve ID uniqueness
- Added a one-pass scan of existing canonical claim files so accumulated abandoned claims do not consume the bounded retry budget
- Documented that abandoned claims require operator inspection and manual cleanup

**Validation:**

- `node --test resources/mcp/test/*.test.mjs` — 136 passed, 0 failed
- `node --test resources/canvas/agendo-work-session/test/*.test.mjs` — 427 passed, 0 failed
- `npm test` — 818 passing, 1 pending, exit 0
- `npm run mcp:compile`, `node --check resources/mcp/server.bundle.mjs`, `npm run validate:assets`, and `git diff --check` — passed
- Independent read-only review verified claim ownership, no-overwrite publication, root scoping, and stale-claim fail-closed behavior; the multi-claim retry-exhaustion finding was addressed and covered by a regression test.
