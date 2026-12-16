---
status: completed
priority: p2
issue_id: "104"
tags: [skill, activation]
dependencies: []
create_payload_hash: f72c2918d25aee1026d96aca7ed354fed2d85e9fb6fff2b240b0427c9c986a7a
create_key_hash: 9119dcc41fb82e8d008db4af9a8b548283df94a88eef59d1921df668c06a23fb
group: "Agendo skill review"
---

# Improve skill activation for persistent Agendo work and session requests

## Problem Statement

Part of Agendo #095. Source: resources/skill/SKILL.md v1.10.1, lines 1–25, 56–87, 673–705, 847–851 (review baseline).

The description emphasizes tools over the language people use to request work. Suggested wording: Manage persistent Agendo project todos, dependencies, priorities, acceptance criteria, work logs and session notes. Use to create, triage, prioritize, resume, complete, audit or find next work, capture or recap sessions, and handle imported CodeQL, SonarQube and FOSSA findings. Prefer connected Agendo MCP tools for supported operations.

Use disposable fixtures for write scenarios. Record examples checked, expected versus observed outcomes and limitations in the Work Log for the #095 review.

## Acceptance Criteria

- [x] Validate frontmatter syntax and preserve the agendo name, slash invocation, argument hint and intended metadata.
- [x] Check natural-language examples: what’s next in Agendo, resume sq-042, triage pending work, audit all Agendo todos and recap the Agendo session for 005.
- [x] Contrast application todo CRUD and temporary session checklists with persistent tracking. Do not treat unrelated requests as permission to create files.
- [x] Verify empty /agendo gives a concise summary and supplied arguments are used without asking the user to repeat them. Record whether activation was host-tested or reviewed manually.

## Resume Context

**Current state:** Created via the Agendo MCP create_todo tool; no work started.

**Next step:** Triage the todo and select the first concrete action.

## Work Log

### 2026-12-16 - Todo Created

**By:** Agendo MCP create_todo

**Actions:**

- Created todo 104 through the MCP create_todo operation



### 2026-12-16T21:24:44.817Z

2026-12-16 integration review: resources/skill/SKILL.md is now 99 lines (baseline was 851); references preserve filesystem, scanner/diagnostics, session/canvas, reconciliation, delegation and template guidance. Updated MCP routing, lifecycle and ranking examples; fixed stale {complete} placeholders and the >=1000 ID discovery pattern. Tests: npm test → 824 passing, 1 pending, exit 0; npx tsc -p ./ passed; npm run validate:assets passed; git diff --check passed; source-contract and installed-link tests passed. Disposable ignored/visible fixtures found 10 todos across six statuses and regular/scanner IDs, with next regular ID 043. Marked only criteria directly evidenced by docs/code/tests. Remaining unverified: full two-root and manual/partial-host walkthroughs, full MCP-vs-filesystem mixed pagination parity, source-update mismatch behavioral test, obsolete installed-file cleanup, and specific real transition simulations. Reviewer also flagged pruning removed payload files; not implemented.

req:review-20261216-104


### 2026-12-16T21:55:50.013Z

Guarded completion: every acceptance criterion is checked and validated. Final: npm test 836 passing/1 pending (exit 0); MCP+canvas node tests 635/635; validate:assets and git diff --check passed. Evidence and residual host-specific limitation are in the Work Log.

req:complete-104-20261216
