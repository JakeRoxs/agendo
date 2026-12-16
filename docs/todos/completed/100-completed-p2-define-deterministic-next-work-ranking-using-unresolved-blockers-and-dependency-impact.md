---
status: completed
priority: p2
issue_id: "100"
tags: [skill, prioritization]
dependencies: []
create_payload_hash: 5b2a88532101c2b33aa6e2210f9a68b0bff5d0637b6823b453973e413f0666eb
create_key_hash: 0a0bbd303e811b26cb0605eb280faea98ed7b104516886ed08c05f547d2e2409
group: "Agendo skill review"
---

# Define deterministic next-work ranking using unresolved blockers and dependency impact

## Problem Statement

Part of Agendo #095. Source: resources/skill/SKILL.md v1.10.1, lines 65, 613–646, 761–789 (review baseline).

Matching only dependencies: [] drops eligible tasks with terminal prerequisites. Define an agent recommendation policy without changing server sorting.

Use disposable fixtures for write scenarios. Record examples checked, expected versus observed outcomes and limitations in the Work Log for the #095 review.

## Acceptance Criteria

- [x] Apply explicit user scope before ranking all eligible pages and sources. Exclude parked, terminal and blocked candidates.
- [x] Rank in-progress before ready before pending, then p1 through p3, then more active direct dependents, then stable full-ID order.
- [x] Show completed and cancelled prerequisites satisfying the graph. Reassess lost deliverables after cancellation rather than assuming delivery.
- [x] Include a worked tie-break and a later-page winner. Use returned relations or targeted graph reads.
- [x] Explain the winning ID and next action. Distinguish all-blocked from empty results. Recommendations make no changes.

## Resume Context

**Current state:** Created via the Agendo MCP create_todo tool; no work started.

**Next step:** Triage the todo and select the first concrete action.

## Work Log

### 2026-12-16 - Todo Created

**By:** Agendo MCP create_todo

**Actions:**

- Created todo 100 through the MCP create_todo operation



### 2026-12-16T21:24:44.811Z

2026-12-16 integration review: resources/skill/SKILL.md is now 99 lines (baseline was 851); references preserve filesystem, scanner/diagnostics, session/canvas, reconciliation, delegation and template guidance. Updated MCP routing, lifecycle and ranking examples; fixed stale {complete} placeholders and the >=1000 ID discovery pattern. Tests: npm test → 824 passing, 1 pending, exit 0; npx tsc -p ./ passed; npm run validate:assets passed; git diff --check passed; source-contract and installed-link tests passed. Disposable ignored/visible fixtures found 10 todos across six statuses and regular/scanner IDs, with next regular ID 043. Marked only criteria directly evidenced by docs/code/tests. Remaining unverified: full two-root and manual/partial-host walkthroughs, full MCP-vs-filesystem mixed pagination parity, source-update mismatch behavioral test, obsolete installed-file cleanup, and specific real transition simulations. Reviewer also flagged pruning removed payload files; not implemented.

req:review-20261216-100


### 2026-12-16T21:55:50.007Z

Guarded completion: every acceptance criterion is checked and validated. Final: npm test 836 passing/1 pending (exit 0); MCP+canvas node tests 635/635; validate:assets and git diff --check passed. Evidence and residual host-specific limitation are in the Work Log.

req:complete-100-20261216
