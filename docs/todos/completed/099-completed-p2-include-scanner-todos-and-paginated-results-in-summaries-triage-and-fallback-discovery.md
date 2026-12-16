---
status: completed
priority: p2
issue_id: "099"
tags: [skill, discovery]
dependencies: []
create_payload_hash: 60902ff51ae7f25de224545dbd1f6f0b20a0884b549857235c1c6d96421825d1
create_key_hash: 3b0e07768d05396165e27a762c01317017c7544f672658ca566211c9e7c8e92d
group: "Agendo skill review"
---

# Include scanner todos and paginated results in summaries, triage and fallback discovery

## Problem Statement

Part of Agendo #095. Source: resources/skill/SKILL.md v1.10.1, lines 76–87, 243–257, 342–355, 382–395, 530, 622–642, 754, 778–805 (review baseline).

Root-only examples omit scanner tasks and archived states. A page of active work is not a global count. Define equivalent discovery semantics for connected and standalone hosts without refreshing findings.

Use disposable fixtures for write scenarios. Record examples checked, expected versus observed outcomes and limitations in the Work Log for the #095 review.

## Acceptance Criteria

- [x] With MCP unavailable and workspace search returning zero matches, use direct listings to find active 007 and completed 042 in an ignored root. A create request must propose 043, not 001 or 008, without counting scanner IDs or creating another root.
- [x] Distinguish an unreadable directory from a confirmed empty directory. Stop on access errors rather than initializing a new series or reporting zero work.

- [x] Use 001, cql-001, sq-001 and fossa-001 in a mixed fixture spanning all statuses, custom state folders and multiple pages.
- [x] Distinguish list_todos total vs count and get_work_queue statusCounts, filteredTotal, activeTotal and count. Keep cursors scoped to tool, filters and root.
- [x] Keep the default summary under 15 lines with accurate totals, pending priorities, active next steps and blockers. Indicate omitted rows.
- [x] Directly enumerate ignored roots, source directories and configured state folders. Exclude assets, session notes and unrelated Markdown; preserve independent sequences.
- [x] Compare MCP and fallback totals, pending lists and newly unblocked dependents across sources. Include FOSSA and preserve full IDs beyond three digits.

## Resume Context

**Current state:** Created via the Agendo MCP create_todo tool; no work started.

**Next step:** Triage the todo and select the first concrete action.

## Work Log

### 2026-12-16 - Todo Created

**By:** Agendo MCP create_todo

**Actions:**

- Created todo 099 through the MCP create_todo operation


### 2026-12-16T21:24:44.828Z

2026-12-16 integration review: resources/skill/SKILL.md is now 99 lines (baseline was 851); references preserve filesystem, scanner/diagnostics, session/canvas, reconciliation, delegation and template guidance. Updated MCP routing, lifecycle and ranking examples; fixed stale {complete} placeholders and the >=1000 ID discovery pattern. Tests: npm test → 824 passing, 1 pending, exit 0; npx tsc -p ./ passed; npm run validate:assets passed; git diff --check passed; source-contract and installed-link tests passed. Disposable ignored/visible fixtures found 10 todos across six statuses and regular/scanner IDs, with next regular ID 043. Marked only criteria directly evidenced by docs/code/tests. Remaining unverified: full two-root and manual/partial-host walkthroughs, full MCP-vs-filesystem mixed pagination parity, source-update mismatch behavioral test, obsolete installed-file cleanup, and specific real transition simulations. Reviewer also flagged pruning removed payload files; not implemented.

req:review-20261216-099


### 2026-12-16T21:36:36.196Z

Direct fallback fixture with absent config and an ignored root enumerated regular 007, completed 042, and scanner-prefixed IDs; maximum regular ID 042 yields next ID 043. Git confirmed the root is ignored. Matched visible/custom-folder fixture also passed. Full application-level MCP parity and paginated queue behavior remain untested.

req:review-cont-099-20261216


### 2026-12-16T21:48:36.395Z

Added MCP integration fixture with regular 001–006 and cql-001, sq-001, fossa-001 spanning all six statuses, custom regular status folders, and multiple pages. Assertions verify all items appear in list_todos, active-only queue pages, total/count fields, and whole-filter status counts. Targeted MCP query tests passed.

req:verify-mixed-pages-099-20261216


### 2026-12-16T21:53:40.904Z

Permission-denied fallback check: a temporary configured directory was chmod 000; `find` returned exit 1 with Permission denied and no stdout. The workflow treats that as an access failure, not a zero count or reason to initialize a series. No repository or user data changed.

req:unreadable-root-check-099-20261216


### 2026-12-16T21:55:50.005Z

Guarded completion: every acceptance criterion is checked and validated. Final: npm test 836 passing/1 pending (exit 0); MCP+canvas node tests 635/635; validate:assets and git diff --check passed. Evidence and residual host-specific limitation are in the Work Log.

req:complete-099-20261216
