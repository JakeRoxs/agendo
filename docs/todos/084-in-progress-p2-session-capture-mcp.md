---
status: in-progress
priority: p2
issue_id: "084"
tags: [mcp, sessions]
dependencies: []
---

# Add Session Capture and Recap to Agendo MCP

## Problem Statement

File-based session capture needs reliable naming and scoped recap when multiple agents work in the same Agendo root. Session notes also need a way to move older work out of default listings.

## Acceptance Criteria

- [ ] MCP can capture Markdown summaries under the selected Agendo root without overwriting concurrent captures.
- [ ] MCP can list sessions by topic or todo ID and retrieve a session by ID.
- [ ] The skill uses MCP first and supports file-based capture and recap.
- [ ] Add explicit archiving and verify concurrent capture, root isolation, and lookup of existing notes.

## Resume Context

**Current state:** Capture, list, retrieval, and explicit archiving are wired into MCP. The skill supports archived lookup and file fallback.

**Next step:** Verify concurrent captures, root selection, older notes, and archived lookup through the MCP entry point.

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
