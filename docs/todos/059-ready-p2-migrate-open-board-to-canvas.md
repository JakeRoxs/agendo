---
status: ready
priority: p2
issue_id: "059"
tags: [board, canvas, migration]
group: canvas
dependencies: [043]
---

# Migrate Open Board Commands to Canvas

## Problem Statement

The board opens in a separate VS Code webview panel, duplicating the board rendering that already exists in the canvas. The board should open in the canvas to provide a unified workspace experience.

## Acceptance Criteria

- [x] `agendo.openBoard` command opens the board in the canvas instead of a standalone webview panel
- [x] `agendo.codeScanning.openBoard` command opens the code scanning board in the canvas
- [x] Board interactions work correctly in the canvas: status filtering hides sections outside the active filter and temporarily reveals matching sections even if manually hidden; the Clear Filters button appears only while filters are active; clearing filters reapplies saved visibility; card actions work correctly
- [x] At narrow widths, toolbar actions compact before the omnibox wraps to another row
- [x] The board toolbar uses the shared omnibox for search and does not render a duplicate Search button
- [x] "Return to board" from canvas todo view works correctly via shared canvas history navigation
- [x] Extension compiles cleanly
- [x] All extension tests pass
- [x] Lint passes
- [x] Extension bundles successfully
- [ ] Rebuilt-extension smoke check verifies both board scopes, filters, card actions, return navigation, and narrow-width layout in the installed VS Code host

## Resume Context

**Current state:** Board and digest commands route through the canvas viewer. Status filters hide nonmatching sections and temporarily reveal matching sections even if manually hidden; clearing filters reapplies saved visibility. Clear Filters only appears while a filter is active. Board toolbar uses the shared omnibox without a duplicate Search button, and toolbar actions compact before the omnibox wraps. Automated coverage is in place; installed-extension verification remains outstanding.

**Next step:** Rebuild/reload the extension used by VS Code and smoke test both board scopes with real workspace data: status filtering, Clear Filters visibility, saved hidden sections, card actions, return-to-board, and narrow-width toolbar behavior. Browser-fixture tests do not verify the user's installed extension.

## Work Log

### 2026-12-22 - Reconcile implementation and verification status

**By:** Agent

**Actions:**

- Checked off the interaction, responsive-toolbar, and return-navigation criteria covered by
  automated/browser-fixture tests; expanded the Playwright suite to cover board-scope routing,
  filter lifecycle, saved visibility, and narrow-width toolbar layout.
- Re-ran `npm run test:e2e` (10 passed) and
  `AGENTO_UI_E2E=1 xvfb-run -a npm test` (889 passing, 1 pending; native TreeView UI 1 passed).
- Kept the todo `ready` with one explicit remaining item: smoke test the rebuilt extension in the
  installed VS Code host for both board scopes.

### 2026-12-10 - Make status filters reveal manually hidden sections

**By:** Kilo

**Actions:**

- Changed board snapshot rendering so an active status filter temporarily overrides the hidden state of selected sections without changing the saved preference.
- Added regression coverage showing a manually hidden matching section appears during filtering and is hidden again after clearing.
- `npm test`: compile, lint, and all 639 tests passed; `git diff --check` clean.

**Learnings:**

- Effective section visibility is the combination of the active filter and saved visibility; the filter override must remain in-memory so clearing restores the user's preference.

### 2026-12-10 - Fix filtered board sections and responsive toolbar

**By:** Kilo

**Actions:**

- Board snapshots now include only status sections selected by an active status filter; clearing the filter restores normally visible sections without changing persisted hidden-status preferences.
- Clear Filters renders only when any filter criterion is active.
- The shared canvas toolbar compacts action labels and spacing at narrow widths before the omnibox wraps; added CSS regression coverage.
- Added status-filter, manual-visibility restoration, Clear Filters, and multi-status canonical-order regression coverage.
- Added no-op timeout stubs to the existing browser-script VM fixture so the uncommitted omnibox timer handlers can run in that test.
- `npm run test:canvas`: 383 passed, 0 failed; `npm test`: 638 passed, 0 failed; compile and lint passed; `git diff --check` clean.

**Learnings:**

- Status filtering is view-only and must not overwrite the separately persisted hidden-status preferences.
- Automated tests do not replace the remaining installed-extension smoke test for both board scopes, card actions, return navigation, and narrow-width layout.

### 2026-10-27 - Repair board regression and verify migration boundary

**By:** Kilo

**Actions:**

- Confirmed `registerBoardCommands` routes both scopes to `CanvasViewer.open` rather than the legacy board panel
- Traced the unstyled screenshot to removed board CSS and an HTTP CSP blocking the replacement stylesheet
- Repaired shared stylesheet loading for HTTP and native fallback without broadening native CSP permissions; added actual HTTP stylesheet/CSP regression tests for both scopes
- `npm test`: compile and lint passed, 364 extension tests passed
- All canvas `*.test.mjs` suites passed: 297 tests
- `npm run bundle`: extension and MCP bundles succeeded
- Browser-tested a read-only fixture at 1206px and 800px: grid/cards, card settings, work-session navigation to real todo 059, return to board, recent-menu open/Escape dismissal

**Learnings:**

- Shared HTML alone does not establish presentation parity; both hosts must receive shared CSS under their own CSP rules
- VS Code test cache is now available and the extension-host suite ran successfully, superseding the earlier environment limitation
- Browser-fixture validation does not replace checking the rebuilt extension's real command/filter wiring; retain ready rather than completed

### 2026-10-26 - Implementation

**By:** Copilot

**Actions:**

- Passed `canvasViewer` to `CommandServices` in `commandRegistration.ts`
- Updated `registerBoardCommands` to call `canvasViewer.open(root, { kind: "board", scope })` instead of `boardViewProvider.open()`
- Passed `canvasViewer` from `extension.ts` into the command services
- Verified extension compiles cleanly
- All 322 extension tests pass
- Lint passes
- Extension bundles successfully
- Extension reinstalled via VSIX

**Learnings:**

- Board rendering already exists in the canvas, so this is a routing change rather than a new feature

### 2026-10-27 - Verification

**By:** Kilo

**Actions:**

- Verified all implementation changes described in resume context are present in code (`commandRegistration.ts`, `extension.ts`, `workspaceNavigation.ts`, `canvasViewer.ts`, `server.mjs`, `digest.mjs`).
- `npm run compile` (tsc): clean.
- `npm run lint` (biome): 55 files, no issues.
- `npm run test:canvas`: 254 pass / 0 fail / 41 suites (includes digest canvas server flow, board navigation, digest navigation via history pill).
- `npm run bundle` (esbuild): extension + MCP server bundle successfully.

**Remaining:** Live VS Code testing that both board and digest open in the canvas and interactions work correctly; cannot be performed in this environment (no VS Code test cache available).

### 2026-10-26 - Task Digest Migration

**By:** Copilot

**Actions:**

- Added `digest` view kind to `WorkspaceView` type in `workspaceNavigation.ts`
- Created `digest.mjs` renderer with polling for `/digest-snapshot` endpoint
- Added `digest` view kind support in `server.mjs` (normalizeView, assertViewSupported, route handling)
- Added `getDigest` action to `CanvasViewer` interface and `extension.ts` implementation
- Updated `ShowDigest` command in `commandRegistration.ts` to open canvas with `{ kind: "digest", scope }`
- Removed old temp-file markdown preview approach and unused imports (`buildTodoDigest`, `os`)
- Updated tests: digest concurrent-runs test now verifies canvas open, extension activation test adjusted for new digest flow
- All 323 tests pass, lint passes, bundles successfully

**Learnings:**

- Digest migration followed the same pattern as board: add view kind, create renderer, wire action, update command
- The digest renderer polls for updates every 5 seconds, similar to the board's refresh pattern
