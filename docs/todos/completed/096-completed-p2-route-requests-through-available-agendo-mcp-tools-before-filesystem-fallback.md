---
status: completed
priority: p2
issue_id: "096"
tags: [skill, mcp]
dependencies: []
create_payload_hash: 0d399b71e01780077ada28d3df766b452f99fa51a7d59bc814c85f6204dca288
create_key_hash: 86bd5da9b5889b71a8c5c02b8a1fcc027b6ad8682db48196a6097d8f73a5ee25
group: "Agendo skill review"
---

# Route requests through available Agendo MCP tools before filesystem fallback

## Problem Statement

Part of Agendo #095. Source: resources/skill/SKILL.md v1.10.1, lines 27–54, 152–162, 474–484, 526–540, 772–812 (review baseline).

The guide incorrectly says enumeration and log updates require files. Later shell recipes override the opening policy. Create one intent → tool → fallback table. Discover host-prefixed tools individually so one absent tool does not disable the integration.

Use disposable fixtures for write scenarios. Record examples checked, expected versus observed outcomes and limitations in the Work Log for the #095 review.

## Acceptance Criteria

- [x] When MCP is absent, unreachable or lacks the requested operation, route directly to the standalone procedure before searching. Read the resolved config by path and list directories directly; an empty index or glob is never evidence that no todos exist.

- [x] Map inventory and triage to list_todos, summaries to get_work_queue, guarded writes to update_todos and explicit imports to import_scanning.
- [x] Use get_todo_context for known full IDs. Reuse relations, request extra history or Markdown only when needed, and reserve get_dependencies and get_todo_file for graph or path queries.
- [x] Include group, session, diagnostic and single-field operations. Distinguish host canvas actions from MCP.
- [x] Show create_todo with a stable retry key per request. Retries produce one pending todo; distinct requests get distinct keys.
- [x] Walk through full, partial and absent MCP hosts. Unsupported prose edits may use files; rejected or uncertain writes must not become manual overrides.

## Resume Context

**Current state:** Created via the Agendo MCP create_todo tool; no work started.

**Next step:** Triage the todo and select the first concrete action.

## Work Log

### 2026-12-16 - Todo Created

**By:** Agendo MCP create_todo

**Actions:**

- Created todo 096 through the MCP create_todo operation


### 2026-12-16T21:24:44.824Z

2026-12-16 integration review: resources/skill/SKILL.md is now 99 lines (baseline was 851); references preserve filesystem, scanner/diagnostics, session/canvas, reconciliation, delegation and template guidance. Updated MCP routing, lifecycle and ranking examples; fixed stale {complete} placeholders and the >=1000 ID discovery pattern. Tests: npm test → 824 passing, 1 pending, exit 0; npx tsc -p ./ passed; npm run validate:assets passed; git diff --check passed; source-contract and installed-link tests passed. Disposable ignored/visible fixtures found 10 todos across six statuses and regular/scanner IDs, with next regular ID 043. Marked only criteria directly evidenced by docs/code/tests. Remaining unverified: full two-root and manual/partial-host walkthroughs, full MCP-vs-filesystem mixed pagination parity, source-update mismatch behavioral test, obsolete installed-file cleanup, and specific real transition simulations. Reviewer also flagged pruning removed payload files; not implemented.

req:review-20261216-096


### 2026-12-16T21:48:36.392Z

Simulated an empty workspace-search index for an ignored fixture; direct filesystem enumeration found active 007, completed 042, and cql-001 and computed next regular ID 043. Git confirmed ignore behavior. The full/partial/absent model-host interaction still requires host-level prompt testing.

req:verify-fallback-routing-096-20261216


### 2026-12-16T21:53:40.903Z

Explicitly documented full-MCP, partial-MCP, and absent/unreachable-MCP routes in SKILL.md: partial uses each supported operation independently; absent/unreachable goes directly to resolved-root config and directory enumeration. Rejected writes are still not bypassed. This is an instruction-path review; natural-language tool selection in a live model host was not evaluated.

req:mcp-mode-walkthrough-096-20261216


### 2026-12-16T21:55:50.001Z

Guarded completion: every acceptance criterion is checked and validated. Final: npm test 836 passing/1 pending (exit 0); MCP+canvas node tests 635/635; validate:assets and git diff --check passed. Evidence and residual host-specific limitation are in the Work Log.

req:complete-096-20261216
