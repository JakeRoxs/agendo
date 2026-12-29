---
status: completed
priority: p2
issue_id: "084"
tags: [mcp, sessions]
dependencies: []
---

# Add Session Capture and Recap to Agendo MCP

## Problem Statement

File-based session capture needs reliable naming and scoped recap when multiple agents work in the same Agendo root. Session notes also need a way to move older work out of default listings.

## Acceptance Criteria

- [x] MCP can capture Markdown summaries under the selected Agendo root without overwriting concurrent captures.
- [x] MCP can list sessions by topic or todo ID and retrieve a session by ID.
- [x] The skill uses MCP first and supports file-based capture and recap.
- [x] Add explicit archiving and verify concurrent capture, root isolation, and lookup of existing notes.

## Resume Context


**Current state:** All four acceptance criteria are verified. Source and regressions cover atomic concurrent capture (8 concurrent captures, unique IDs, all retrievable), topic/todo filtering, selected-root isolation, retrieval by ID including archived notes, explicit archive/idempotent archive behavior, and skill MCP-first/file fallback. `node --test resources/mcp/test/sessions.test.mjs` passed 13/13; complete MCP tests passed 162/162; native canvas/MCP tests passed 665/665; `git diff --check` passed.

**Next step:** Move this todo to ready after the current release integration is reviewed; no remaining implementation or user validation is identified.

## Work Log

### 2026-12-05 - Implemented MCP capture and lookup

- Added root-aware capture, listing, and retrieval with atomic publication of complete Markdown files.
- Updated the skill to use MCP when available and select recaps by session ID, topic, or todo.
- Explicit archiving and end-to-end verification remain open.

### 2026-12-05 - Added explicit session archiving

- Added archive operations for selected session IDs and kept archived notes accessible by ID.
- Added opt-in archive listings and documented age-based selection in the skill.
- Checked JavaScript syntax and diff whitespace. End-to-end verification remains open.

### 2026-12-05 - Added a session setting

- Added the enabled-by-default `agendo.sessions.enabled` setting and projected opt-outs to each registered todo root.
- Made MCP session tools and the skill fallback honor the opt-out without removing saved notes.


### 2026-12-28T23:41:36.660Z

Verified all session capture/list/retrieve/archive criteria and added regression tests for eight concurrent captures, topic/todo filtering, and root isolation. Targeted session tests 13/13, all MCP tests 162/162, native canvas/MCP suite 665/665; diff check clean.

req:sessions-mcp-verified-2026-12-28


### 2026-12-28T23:42:08.781Z

All four acceptance criteria verified. Concurrency/root-isolation/filter/archive regressions pass: session tests 13/13, MCP tests 162/162, native canvas/MCP tests 665/665; diff check clean.

req:sessions-mcp-complete-2026-12-28
