---
status: completed
priority: p2
issue_id: "103"
tags: [skill, workflow]
dependencies: []
create_payload_hash: c5fca9849a0fa5756c438888c54708b710b4094dc2fa297f1f6e45bbac437cec
create_key_hash: 5f87dc71078cde8ff7ab06d39c4d472a862eb32f92497fa694e77bacefb4db38
group: "Agendo skill review"
---

# Put a concise execution contract and request boundaries at the top of SKILL.md

## Problem Statement

Part of Agendo #095. Source: resources/skill/SKILL.md v1.10.1, lines 12–75, 518–524, 707–759, 839–851 (review baseline).

Operating rules are scattered across setup, execution and completion. An agent may act on a simple fix instead of recording a requested todo or mutate a task during a query. State the core decisions before detailed workflows and link to authoritative procedures.

Use disposable fixtures for write scenarios. Record examples checked, expected versus observed outcomes and limitations in the Work Log for the #095 review.

## Acceptance Criteria

- [x] Require root resolution, supported MCP operations, existing context before edits and blocker checks before implementation.
- [x] Differentiate tracking, implementation, read-only summaries, advisory reconciliation and session capture. An explicit create request wins over the 15-minute heuristic.
- [x] Require meaningful progress updates: concise current state and one actionable next step, with validation, attempts and outcomes in the Work Log.
- [x] Require evidence before marking criteria or completion, preserve concurrent edits and verify uncertain writes before retrying.
- [x] Keep commits, pushes and PRs conditional on explicit requests. Walk through create, resume, complete and review-all prompts against the contract.

## Resume Context

**Current state:** Created via the Agendo MCP create_todo tool; no work started.

**Next step:** Triage the todo and select the first concrete action.

## Work Log

### 2026-12-16 - Todo Created

**By:** Agendo MCP create_todo

**Actions:**

- Created todo 103 through the MCP create_todo operation



### 2026-12-16T21:24:44.816Z

2026-12-16 integration review: resources/skill/SKILL.md is now 99 lines (baseline was 851); references preserve filesystem, scanner/diagnostics, session/canvas, reconciliation, delegation and template guidance. Updated MCP routing, lifecycle and ranking examples; fixed stale {complete} placeholders and the >=1000 ID discovery pattern. Tests: npm test → 824 passing, 1 pending, exit 0; npx tsc -p ./ passed; npm run validate:assets passed; git diff --check passed; source-contract and installed-link tests passed. Disposable ignored/visible fixtures found 10 todos across six statuses and regular/scanner IDs, with next regular ID 043. Marked only criteria directly evidenced by docs/code/tests. Remaining unverified: full two-root and manual/partial-host walkthroughs, full MCP-vs-filesystem mixed pagination parity, source-update mismatch behavioral test, obsolete installed-file cleanup, and specific real transition simulations. Reviewer also flagged pruning removed payload files; not implemented.

req:review-20261216-103


### 2026-12-16T21:53:40.905Z

Reviewed create/resume/complete/review-all examples against the contract: explicit create is durable pending work; resume resolves the selected root and reads context/evidence/blockers; complete reads and verifies before guarded completion; audit is read-only/reconciliation and does not silently repair. Commits/pushes/PRs remain gated on explicit user requests.

req:prompt-contract-walkthrough-103-20261216


### 2026-12-16T21:55:50.011Z

Guarded completion: every acceptance criterion is checked and validated. Final: npm test 836 passing/1 pending (exit 0); MCP+canvas node tests 635/635; validate:assets and git diff --check passed. Evidence and residual host-specific limitation are in the Work Log.

req:complete-103-20261216
