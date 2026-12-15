---
status: completed
priority: p2
issue_id: "086"
tags: [tree-view, settings, layout, ux]
dependencies: []
---

# Add Settings Buttons and Balance Tree View Space

Expose a dedicated Settings button in the Code Scanning tree toolbar alongside the existing Todos Settings button, and give the two views equal initial vertical space in the Agendo container.

## Problem Statement

Users should be able to open Agendo Settings directly from either tree view's title toolbar. The Todos view already has a dedicated Settings button, but Code Scanning does not. The tree container's initial size weights also give the two views unequal space, making Code Scanning appear disproportionately large after the Skills view was removed.

## Acceptance Criteria

- [x] The existing Todos title-toolbar Settings button remains in place and preserves Todos scope for return navigation.
- [x] The Code Scanning title toolbar has a dedicated Settings button that preserves Code Scanning scope for return navigation.
- [x] Neither view adds a duplicate Settings action to its three-dot overflow menu.
- [x] Newly initialized Agendo tree containers assign equal initial vertical space to Todos and Code Scanning.
- [x] Existing user-resized view sizes remain respected; changing initial weights does not override persisted VS Code layout.
- [x] Tests verify both view/title toolbar contributions, scopes, absence of overflow duplicates, and equal initial sizing.

## Resume Context

**Current state:** The existing Todos Settings button is preserved, and Code Scanning has a matching scoped toolbar button. Newly initialized containers use equal initial weights. Automated tests pass; saved user sizes remain unchanged.

**Next step:** Manually verify the toolbar buttons and 50:50 split in a fresh Agendo view layout. Existing saved VS Code view sizes are not changed.

## Work Log

### 2026-12-10 - Todo Created and Implementation Started

**By:** Kilo

**Actions:**

- Recorded the request to expose Settings in the tree view toolbars and balance the initial Todos/Code Scanning split after removal of the Skills view.
- Started implementing the manifest and regression-test changes.
- Kept the existing inline Todos Settings button, removed the planned overflow menu entries after user clarification, and added a matching inline button for Code Scanning.
- Passed both `todos` and `code-scanning` scope arguments so Settings returns to the corresponding board view.
- Changed the fresh-layout weights to 1:1; existing persisted user sizes remain respected.
- Ran `npm run test:canvas` (356 passed), `npm test` (637 passed, 0 pending), `npm run lint`, `node scripts/validate-assets.mjs`, and `git diff --check`; all passed.
- Moved this todo to `ready` after automated validation; only fresh-layout visual confirmation remains.

**Learnings:**

- The current `initialSize` values produce an approximately 62:38 Todos-to-Code-Scanning split on fresh layouts. Existing saved user sizes take precedence and cannot be reset by an extension contribution change.

### 2026-12-10 - Reconciliation verification

**By:** Kilo

**Actions:**

- Completed after reconciliation audit; all 6 acceptance criteria were checked and the focused tree-view manifest test passed.
- Changed status through Agendo and verified the completed status, file path, and checked criteria through Agendo MCP.
