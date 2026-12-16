---
status: completed
priority: p2
issue_id: "097"
tags: [skill, workspace]
dependencies: []
create_payload_hash: 4aa9b07dd948f9dab278599dbde34b757dba3521ff2cb1050804dd7d31008972
create_key_hash: e947b91f6520a9b69eea74f05d659f3b078815eb089fd0c65b563bbe03459e9a
group: "Agendo skill review"
---

# Prevent wrong-root reads and writes in multi-root and missing-config workflows

## Problem Statement

Part of Agendo #095. Source: resources/skill/SKILL.md v1.10.1, lines 89–120, 146–188, 215–235 (review baseline).

Instructions both allow and forbid picking the first registered root. Missing projection guidance can redirect work to docs/todos. Define one decision sequence shared by lookup, creation, dependencies, summaries and fallback.

Use disposable fixtures for write scenarios. Record examples checked, expected versus observed outcomes and limitations in the Work Log for the #095 review.

## Acceptance Criteria

- [x] Honor explicit selection and owning file context; clarify conflicts. Use a sole or unambiguous active root, never registration order.
- [x] Demonstrate two roots containing 005 and duplicate labels. Use absolute selectors and verify no cross-root lookup, write or retry.
- [x] Resolve folder-scoped agendo.root relative to its workspace. A manual directory is already the root. Missing configuration applies defaults in place.
- [x] Read ignored config directly. Distinguish absence from unreadable config and from an empty root. Preserve custom state folders and the new-series confirmation guard.
- [x] Distinguish todo selectors from diagnostic bridgeId and open-folder selectors.

## Resume Context

**Current state:** Created via the Agendo MCP create_todo tool; no work started.

**Next step:** Triage the todo and select the first concrete action.

## Work Log

### 2026-12-16 - Todo Created

**By:** Agendo MCP create_todo

**Actions:**

- Created todo 097 through the MCP create_todo operation



### 2026-12-16T21:24:44.826Z

2026-12-16 integration review: resources/skill/SKILL.md is now 99 lines (baseline was 851); references preserve filesystem, scanner/diagnostics, session/canvas, reconciliation, delegation and template guidance. Updated MCP routing, lifecycle and ranking examples; fixed stale {complete} placeholders and the >=1000 ID discovery pattern. Tests: npm test → 824 passing, 1 pending, exit 0; npx tsc -p ./ passed; npm run validate:assets passed; git diff --check passed; source-contract and installed-link tests passed. Disposable ignored/visible fixtures found 10 todos across six statuses and regular/scanner IDs, with next regular ID 043. Marked only criteria directly evidenced by docs/code/tests. Remaining unverified: full two-root and manual/partial-host walkthroughs, full MCP-vs-filesystem mixed pagination parity, source-update mismatch behavioral test, obsolete installed-file cleanup, and specific real transition simulations. Reviewer also flagged pruning removed payload files; not implemented.

req:review-20261216-097


### 2026-12-16T21:48:36.393Z

Added a disposable two-root fixture with identical `shared` labels and todo 005 in both roots. Label-only selection returns ambiguous_root; exact absolute selectors load the matching todo, and setting root B in-progress leaves root A pending. `multiRoot.test.mjs` passed 10 tests.

req:verify-duplicate-root-097-20261216


### 2026-12-16T21:55:50.002Z

Guarded completion: every acceptance criterion is checked and validated. Final: npm test 836 passing/1 pending (exit 0); MCP+canvas node tests 635/635; validate:assets and git diff --check passed. Evidence and residual host-specific limitation are in the Work Log.

req:complete-097-20261216
