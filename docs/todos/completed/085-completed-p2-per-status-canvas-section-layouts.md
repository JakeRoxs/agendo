---
status: completed
priority: p2
issue_id: "085"
tags: [canvas, customization, settings, ux]
dependencies: []
---

# Customize Canvas Sections by Todo Status

Let users rearrange the sections on an individual todo canvas and save that section order as an Agendo setting for the todo's status/type. For example, users should be able to move Description above the other sections for in-progress todos without changing the layout for pending or completed todos.

## Problem Statement

The todo canvas currently chooses a fixed section order for each status. Users cannot adjust that order on the canvas, and the hard-coded profiles may not match how an individual prefers to work. Users should be able to grab a visible section handle, move the section directly on the canvas, and have that order remembered for todos of the same status.

## Acceptance Criteria

- [x] Todo canvas sections expose clear, accessible grab handles for direct reordering on the canvas.
- [x] Users can move a section to another position using pointer interaction; the interaction does not interfere with section collapse controls or todo content.
- [x] A section order is saved in Agendo settings scoped to the current todo status/type, not to an individual todo or browser session.
- [x] Opening another todo with the same status restores that status's saved section order; other statuses retain independent orders.
- [x] Existing status-specific default section orders remain the initial defaults when no customization has been saved.
- [x] Missing, duplicate, or newly introduced sections are handled safely, with a usable default order and no loss of content.
- [x] Reordering is keyboard accessible and communicates the available action and result to assistive technology.
- [x] Tests cover default ordering, reordering, persistence and status isolation, invalid/stale saved layouts, and accessible controls.

## Resume Context

**Current state:** Implementation and integration review are complete. The canvas persists section order per status in workspace settings, with accessible drag handles and keyboard controls. All automated checks pass.

**Next step:** Manually confirm the drag handles and layout in an embedded canvas if visual verification is desired.

## Work Log

### 2026-12-10 - Todo Created and Implementation Started

**By:** Kilo

**Actions:**

- Recorded the request for on-canvas section reordering with grab handles and independent saved layouts per todo status.
- Started implementing the feature after recording its acceptance criteria.
- Added normalized per-status section ordering, workspace-scoped persistence, draggable handles, and keyboard reordering with live save feedback.
- Preserved existing status-specific defaults and safely handled partial, stale, duplicate, malformed, and prototype-named status values.
- Added tests for render order, status isolation, persistence validation, accessible handles, drag and keyboard moves, failed saves, and save-in-flight input.
- Bumped the bundled canvas to 0.1.19 and synchronized its asset lists and README version badge.
- Ran `npm run test:canvas` (356 passed), `npm run compile`, `npm test` (633 passed, 1 pending), `npm run lint`, `node scripts/validate-assets.mjs`, and `git diff --check`; all passed.
- Independent review found no blocking integration issues. Prototype-key normalization and overlapping drag/keyboard save edge cases were corrected and covered by regression tests.
- Moved this todo to `ready` after integration review and final automated validation; only optional embedded-canvas visual confirmation remains.

**Learnings:**

- Embedded-canvas visual confirmation remains optional; automated behavior and accessibility checks pass.

### 2026-12-10 - Reconciliation verification

**By:** Kilo

**Actions:**

- Completed after reconciliation audit; all 8 acceptance criteria were checked and focused section-order tests passed.
- Changed status through Agendo and verified the completed status, file path, and checked criteria through Agendo MCP.
