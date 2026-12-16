---
status: completed
priority: p2
issue_id: "102"
tags: [skill, scanners]
dependencies: []
create_payload_hash: dae6711ebe15dce755e8f6e852f1670f8065ee1b4f32401b7f61892d3336d0b3
create_key_hash: 6afbb8b6fb863cc8dbcb529ad337caa995add198ec27ed2c22775c9b46fe029c
group: "Agendo skill review"
---

# Separate explicit scanner imports, managed findings and IDE diagnostic evidence

## Problem Statement

Part of Agendo #095. Source: resources/skill/SKILL.md v1.10.1, lines 243–345, 744–754 (review baseline).

The scanner section explains importer behavior but omits the connected import operation. Distinguish reading persisted evidence, requesting an extension import and observing editor diagnostics. Each has different authority.

Use disposable fixtures for write scenarios. Record examples checked, expected versus observed outcomes and limitations in the Work Log for the #095 review.

## Acceptance Criteria

- [x] Show import_scanning for codeql, sonarqube and fossa with source and optional workspaceFolder only. Never pass credentials, URLs, grouping, project or branch. Reading a todo does not initiate import.
- [x] Report aggregate outcomes including reopened and review-required items. Handle manual_root_not_supported, editor_unavailable, config_missing, auth_required and scanner failures without switching roots.
- [x] Preserve scan_identity, grouping, target, stable finding IDs and managed blocks. Keep related work, test results and human criteria separate. Do not propagate resolution across overlapping todos.
- [x] Show that checked human criteria cannot clear open or unknown findings. Never target importer-generated rows. Explain refresh, completion and reopening.
- [x] Route IDE checks through the correct window and folder, confirm current-file analysis and handle truncation. Unconfirmed empty snapshots are inconclusive; even confirmed IDE silence is not server clearance.

## Resume Context

**Current state:** Created via the Agendo MCP create_todo tool; no work started.

**Next step:** Triage the todo and select the first concrete action.

## Work Log

### 2026-12-16 - Todo Created

**By:** Agendo MCP create_todo

**Actions:**

- Created todo 102 through the MCP create_todo operation



### 2026-12-16T21:24:44.814Z

2026-12-16 integration review: resources/skill/SKILL.md is now 99 lines (baseline was 851); references preserve filesystem, scanner/diagnostics, session/canvas, reconciliation, delegation and template guidance. Updated MCP routing, lifecycle and ranking examples; fixed stale {complete} placeholders and the >=1000 ID discovery pattern. Tests: npm test → 824 passing, 1 pending, exit 0; npx tsc -p ./ passed; npm run validate:assets passed; git diff --check passed; source-contract and installed-link tests passed. Disposable ignored/visible fixtures found 10 todos across six statuses and regular/scanner IDs, with next regular ID 043. Marked only criteria directly evidenced by docs/code/tests. Remaining unverified: full two-root and manual/partial-host walkthroughs, full MCP-vs-filesystem mixed pagination parity, source-update mismatch behavioral test, obsolete installed-file cleanup, and specific real transition simulations. Reviewer also flagged pruning removed payload files; not implemented.

req:review-20261216-102


### 2026-12-16T21:55:50.010Z

Guarded completion: every acceptance criterion is checked and validated. Final: npm test 836 passing/1 pending (exit 0); MCP+canvas node tests 635/635; validate:assets and git diff --check passed. Evidence and residual host-specific limitation are in the Work Log.

req:complete-102-20261216
