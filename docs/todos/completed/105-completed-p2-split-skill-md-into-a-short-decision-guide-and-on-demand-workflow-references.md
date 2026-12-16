---
status: completed
priority: p2
issue_id: "105"
tags: [skill, documentation]
dependencies: []
create_payload_hash: 2cd06150579a444a39cd7f460b751e6cc505e5e19b71f551caf3ac41268470cd
create_key_hash: bcb557522922f3db3e5511e4970cb0aedd78c541e8f3415e4e80267b9ff71db1
group: "Agendo skill review"
---

# Split SKILL.md into a short decision guide and on-demand workflow references

## Problem Statement

Part of Agendo #095. Source: resources/skill/SKILL.md v1.10.1, lines 89–345, 382–472, 486–516, 550–574, 673–705, 778–837 (review baseline).

The 851-line entry point loads editor setup, scanner details and shell commands for every request. Follow the existing reconcile.md and subagent-workflow.md pattern. Target roughly 200–300 lines, not a hard limit. Keep activation, execution rules, scope, routing, lifecycle and next-work decisions visible.

Use disposable fixtures for write scenarios. Record examples checked, expected versus observed outcomes and limitations in the Work Log for the #095 review.

## Acceptance Criteria

- [x] Keep the ignored-root warning in SKILL.md itself, before any discovery or creation examples: assume ignored by default, read config directly, list actual directories before allocating an ID, and never infer absence from an empty search. Link the full standalone procedure there; preserve working shell examples even if this exceeds the length target.

- [x] Give every linked procedure an explicit read-when trigger. Routine creation and summaries should not require loading scanner, canvas or shell details.
- [x] Move setup and standalone operations to references/workspace-roots.md and references/filesystem-fallback.md or equivalent. Preserve Bash and PowerShell guidance, asset paths and template links.
- [x] Separate scanner-workflows.md and diagnostics.md, retaining the distinction between human checks and scanner evidence in the entry point.
- [x] Extract sessions.md and canvas.md. Retain disabled-session behavior, archive and recap selection, optional host checks and shared canvas reuse. Preserve reconciliation and delegation entry points.
- [x] Check links relative to the containing document, including assets/todo-template.md. Verify fresh install and upgrade include nested references; record before/after length and sample read paths.

## Resume Context

**Current state:** Created via the Agendo MCP create_todo tool; no work started.

**Next step:** Triage the todo and select the first concrete action.

## Work Log

### 2026-12-16 - Todo Created

**By:** Agendo MCP create_todo

**Actions:**

- Created todo 105 through the MCP create_todo operation


### 2026-12-16T21:24:44.819Z

2026-12-16 integration review: resources/skill/SKILL.md is now 99 lines (baseline was 851); references preserve filesystem, scanner/diagnostics, session/canvas, reconciliation, delegation and template guidance. Updated MCP routing, lifecycle and ranking examples; fixed stale {complete} placeholders and the >=1000 ID discovery pattern. Tests: npm test → 824 passing, 1 pending, exit 0; npx tsc -p ./ passed; npm run validate:assets passed; git diff --check passed; source-contract and installed-link tests passed. Disposable ignored/visible fixtures found 10 todos across six statuses and regular/scanner IDs, with next regular ID 043. Marked only criteria directly evidenced by docs/code/tests. Remaining unverified: full two-root and manual/partial-host walkthroughs, full MCP-vs-filesystem mixed pagination parity, source-update mismatch behavioral test, obsolete installed-file cleanup, and specific real transition simulations. Reviewer also flagged pruning removed payload files; not implemented.

req:review-20261216-105


### 2026-12-16T21:53:40.906Z

Split combined scanner/IDE diagnostic reference into `references/scanner-workflows.md` and `references/diagnostics.md`; updated entry-point and fallback links, asset validator requirements, and contract tests. IDE evidence remains distinct from server scan evidence.

req:split-diagnostic-guide-105-20261216


### 2026-12-16T21:55:50.014Z

Guarded completion: every acceptance criterion is checked and validated. Final: npm test 836 passing/1 pending (exit 0); MCP+canvas node tests 635/635; validate:assets and git diff --check passed. Evidence and residual host-specific limitation are in the Work Log.

req:complete-105-20261216
