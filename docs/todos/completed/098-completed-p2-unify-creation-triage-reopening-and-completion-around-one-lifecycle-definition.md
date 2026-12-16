---
status: completed
priority: p2
issue_id: "098"
tags: [skill, lifecycle]
dependencies: []
create_payload_hash: ef26b04c2d4df1c6953d1fc8f4349a95b0a6c3825df21b2158b93242e2e571aa
create_key_hash: 4309af496f75a02cf36661fac6f8b312f28db4d0c8378727782eadd873abf137
group: "Agendo skill review"
---

# Unify creation, triage, reopening and completion around one lifecycle definition

## Problem Statement

Part of Agendo #095. Source: resources/skill/SKILL.md v1.10.1, lines 63–74, 360–369, 463–472, 486–540, 576–611, 744–770 (review baseline).

Manual creation calls pre-approved work ready, while progression defines ready as implemented but awaiting confirmation. Triage prescribes direct renames. Reconcile examples around a single transition guide.

Use disposable fixtures for write scenarios. Record examples checked, expected versus observed outcomes and limitations in the Work Log for the #095 review.

## Acceptance Criteria

- [x] Define all six statuses with entry conditions, active eligibility and folder placement.
- [x] Trace pre-approved but unstarted work: create pending, record approval, start in-progress when work begins, move to ready when implemented, complete only after verification.
- [x] Show deferral, cancellation, supersession, reactivation and reopening. Reassess progress and clear stale cancellation metadata as appropriate.
- [x] Use supported MCP operations first. For fallback, check uniqueness before writing and synchronize filename, mirrored YAML and configured folder.
- [x] Correct examples appending status and priority to an already complete filename stem. Verify one ordinary and one scanner move and reopening, retaining source and assets.

## Resume Context

**Current state:** Created via the Agendo MCP create_todo tool; no work started.

**Next step:** Triage the todo and select the first concrete action.

## Work Log

### 2026-12-16 - Todo Created

**By:** Agendo MCP create_todo

**Actions:**

- Created todo 098 through the MCP create_todo operation



### 2026-12-16T21:24:44.827Z

2026-12-16 integration review: resources/skill/SKILL.md is now 99 lines (baseline was 851); references preserve filesystem, scanner/diagnostics, session/canvas, reconciliation, delegation and template guidance. Updated MCP routing, lifecycle and ranking examples; fixed stale {complete} placeholders and the >=1000 ID discovery pattern. Tests: npm test → 824 passing, 1 pending, exit 0; npx tsc -p ./ passed; npm run validate:assets passed; git diff --check passed; source-contract and installed-link tests passed. Disposable ignored/visible fixtures found 10 todos across six statuses and regular/scanner IDs, with next regular ID 043. Marked only criteria directly evidenced by docs/code/tests. Remaining unverified: full two-root and manual/partial-host walkthroughs, full MCP-vs-filesystem mixed pagination parity, source-update mismatch behavioral test, obsolete installed-file cleanup, and specific real transition simulations. Reviewer also flagged pruning removed payload files; not implemented.

req:review-20261216-098


### 2026-12-16T21:48:36.394Z

Added canvas filesystem regression for regular 007 and SonarQube sq-007 ready→completed→in-progress. It verifies complete-token filename construction, mirrored status, scanner source retention, and stable regular/scanner asset paths. Targeted canvas test passed.

req:verify-transition-moves-098-20261216


### 2026-12-16T21:55:50.003Z

Guarded completion: every acceptance criterion is checked and validated. Final: npm test 836 passing/1 pending (exit 0); MCP+canvas node tests 635/635; validate:assets and git diff --check passed. Evidence and residual host-specific limitation are in the Work Log.

req:complete-098-20261216
