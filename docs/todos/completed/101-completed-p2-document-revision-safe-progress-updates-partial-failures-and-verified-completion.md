---
status: completed
priority: p2
issue_id: "101"
tags: [skill, concurrency]
dependencies: []
create_payload_hash: 2f89d4ae8cc6b783619658370eb989dd2a8734693a657a179f1fa12a15545c85
create_key_hash: 3c4d70aeb267c80523ab208a41b1310da9ed6a3edaa2d6ae883c64fa2d47c79f
group: "Agendo skill review"
---

# Document revision-safe progress updates, partial failures and verified completion

## Problem Statement

Part of Agendo #095. Source: resources/skill/SKILL.md v1.10.1, lines 45–54, 648–671, 707–759, 839–845 (review baseline).

Independent edits can overwrite concurrent changes or leave criteria, logs and status inconsistent. Provide a worked get_todo_context → update_todos sequence for progress and guarded completion. Distinguish per-item atomicity from batch success.

Use disposable fixtures for write scenarios. Record examples checked, expected versus observed outcomes and limitations in the Work Log for the #095 review.

## Acceptance Criteria

- [x] Show explicit IDs, expectedRevision.content and .path, zero-based human criterion indices with desired met values, an idempotent log key and two-field Resume Context.
- [x] Explain optional dryRun, revision recheck on apply and path changes after a rename.
- [x] Simulate success, stale_revision and update_failed in one batch. Inspect every result; preserve successes, reread affected items and reconcile before retrying.
- [x] Verify uncertain delivery before retrying with the same logical log key. Never duplicate history or overwrite intervening edits.
- [x] Require evidence, ready status and confirmed functionality for complete:true. Explain not_ready, unmet_criterion and unverified_scanner_findings. Record the outstanding check when verification is unavailable.

## Resume Context

**Current state:** Created via the Agendo MCP create_todo tool; no work started.

**Next step:** Triage the todo and select the first concrete action.

## Work Log

### 2026-12-16 - Todo Created

**By:** Agendo MCP create_todo

**Actions:**

- Created todo 101 through the MCP create_todo operation



### 2026-12-16T21:24:44.813Z

2026-12-16 integration review: resources/skill/SKILL.md is now 99 lines (baseline was 851); references preserve filesystem, scanner/diagnostics, session/canvas, reconciliation, delegation and template guidance. Updated MCP routing, lifecycle and ranking examples; fixed stale {complete} placeholders and the >=1000 ID discovery pattern. Tests: npm test → 824 passing, 1 pending, exit 0; npx tsc -p ./ passed; npm run validate:assets passed; git diff --check passed; source-contract and installed-link tests passed. Disposable ignored/visible fixtures found 10 todos across six statuses and regular/scanner IDs, with next regular ID 043. Marked only criteria directly evidenced by docs/code/tests. Remaining unverified: full two-root and manual/partial-host walkthroughs, full MCP-vs-filesystem mixed pagination parity, source-update mismatch behavioral test, obsolete installed-file cleanup, and specific real transition simulations. Reviewer also flagged pruning removed payload files; not implemented.

req:review-20261216-101


### 2026-12-16T21:48:36.398Z

Extended the mixed update_todos batch to include applied, stale_revision, invalid_index, and (Linux-only deterministic /proc destination failure) update_failed results. Verified successful file/log change remains, stale/invalid items remain unchanged, and ready todo remains ready after update_failed. Targeted MCP test passed.

req:verify-partial-update-101-20261216


### 2026-12-16T21:55:50.008Z

Guarded completion: every acceptance criterion is checked and validated. Final: npm test 836 passing/1 pending (exit 0); MCP+canvas node tests 635/635; validate:assets and git diff --check passed. Evidence and residual host-specific limitation are in the Work Log.

req:complete-101-20261216
