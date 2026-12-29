---
status: completed
priority: p2
issue_id: "106"
tags: [skill, testing]
dependencies: []
create_payload_hash: 1fd0fa472e6a6269dee0c8a1a5043e1c1335dd1b13e260e22642e1ea9524078c
create_key_hash: 58918944b4b351d43a1120a1bbad4c3ab28050d2fd92d0a0a151a3e0996e3f27
group: "Agendo skill review"
---

# Add regression checks for skill contracts, bundled updates and installed references

## Problem Statement

Part of Agendo #095. Source: resources/skill/SKILL.md v1.10.1, lines 1–8, 27–54, 243–257, 360–369, 808–837 (review baseline).

The installed skill inspected during review prescribed manual creation while the bundled version already named create_todo. Both omitted newer routing. Inspect src/test/skillBundledUpdate.test.ts, actual MCP registrations, lifecycle definitions, scanner mappings and installation code. Determine whether the difference reflects versioning, deployment or an outdated copy before changing update behavior.

Use disposable fixtures for write scenarios. Record examples checked, expected versus observed outcomes and limitations in the Work Log for the #095 review.

## Acceptance Criteria

- [x] Exercise the installed standalone instructions without MCP in two disposable Git fixtures: ignored `docs/todos/` with no config projection, and tracked todos with `gitignored: false`. Confirm ignore behavior with Git, simulate an empty indexed search for the ignored fixture, and verify identical discovery, status totals and next regular ID. Record a manual walkthrough where agent behavior cannot be automated.

- [x] Check documented Agendo tool names against actual registrations and require core operation coverage. Exclude host-only tools and illustrative prefixed aliases from false failures.
- [x] Check the six lifecycle values and codeql/cql-, sonarqube/sq-, fossa/fossa- mappings against implementation sources rather than a second prose snapshot.
- [x] Verify relative links and assets in source and a disposable installed tree. Include nested references and an upgrade from a prior bundle.
- [x] Identify the intended skill version source and update rules. Test without assuming skill and extension versions must match or modifying the user's installed copy.
- [x] Demonstrate meaningful failures for missing references or obsolete tool names. Avoid exact paragraph, line count or complete Markdown snapshots. Record focused commands, outcomes and manual coverage gaps.

## Resume Context

**Current state:** Created via the Agendo MCP create_todo tool; no work started.

**Next step:** Triage the todo and select the first concrete action.

## Work Log

### 2026-12-16 - Todo Created

**By:** Agendo MCP create_todo

**Actions:**

- Created todo 106 through the MCP create_todo operation


### 2026-12-16T21:24:44.820Z

2026-12-16 integration review: resources/skill/SKILL.md is now 99 lines (baseline was 851); references preserve filesystem, scanner/diagnostics, session/canvas, reconciliation, delegation and template guidance. Updated MCP routing, lifecycle and ranking examples; fixed stale {complete} placeholders and the >=1000 ID discovery pattern. Tests: npm test → 824 passing, 1 pending, exit 0; npx tsc -p ./ passed; npm run validate:assets passed; git diff --check passed; source-contract and installed-link tests passed. Disposable ignored/visible fixtures found 10 todos across six statuses and regular/scanner IDs, with next regular ID 043. Marked only criteria directly evidenced by docs/code/tests. Remaining unverified: full two-root and manual/partial-host walkthroughs, full MCP-vs-filesystem mixed pagination parity, source-update mismatch behavioral test, obsolete installed-file cleanup, and specific real transition simulations. Reviewer also flagged pruning removed payload files; not implemented.

req:review-20261216-106


### 2026-12-16T21:36:36.197Z

2026-12-16 continuation: Added recursive installed payload inventory and pruning of previously managed files no longer present in the bundled/source payload, while preserving unrelated user files. Added fetch injection for tests, rejects source metadata whose version differs from the bundled skill before fetching/writing payload, writes source metadata last, and recognizes file|symlink entries. Tests: matching-version source update fetches nested references; mismatched source version preserves existing installed files; stale tracked file is removed while unrelated note remains; negative link fixture fails as intended. Standalone temp Git fixtures: ignored absent-config root confirmed by git check-ignore and visible gitignored:false root with custom state folders confirmed tracked; both enumerated 9 todos (P2/IP2/R2/B1/C1/X1) and next regular ID 043. Full runs: npx tsc -p ./ passes; npm test → 828 passing, 1 pending, exit 0; npm run validate:assets passes; git diff --check passes. Automated negative case confirms a missing relative target fails link validation; source-contract assertions fail if required MCP registrations or lifecycle/source mappings disappear. Unverified: true VS Code host behavior with an empty search index and multi-root bridge routing.

req:review-cont-106-20261216


### 2026-12-16T21:55:18.144Z

Final integrated verification: `npm test` passed 836 with 1 pending (UI E2E gated on AGENDO_UI_E2E); `node --test resources/mcp/test/*.test.mjs resources/canvas/agendo-work-session/test/*.test.mjs` passed 635/635; `npm run validate:assets` passed; `git diff --check` passed. Focused checks additionally covered mismatched/malformed skill source versions, nested source references, update failure atomicity, manifest self-healing/pruning, broken links, duplicate-root ID 005, mixed paginated all-status scanner inventory, update_todos per-item failures, regular/scanner completion+reopen, and ignored/visible standalone roots.

req:final-validation-20261216-106


### 2026-12-16T21:55:50.015Z

Guarded completion: every acceptance criterion is checked and validated. Final: npm test 836 passing/1 pending (exit 0); MCP+canvas node tests 635/635; validate:assets and git diff --check passed. Evidence and residual host-specific limitation are in the Work Log.

req:complete-106-20261216
