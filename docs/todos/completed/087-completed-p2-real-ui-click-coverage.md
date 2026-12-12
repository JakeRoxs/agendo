---
status: completed
priority: p2
issue_id: "087"
tags: [testing, e2e, ui]
dependencies: []
---

# Add end-to-end coverage for real UI interactions

## Problem Statement

Handler calls and markup assertions alone can't catch a button that's obscured, a click that's never wired up, or a view that fails to refresh. Add a small regression suite that drives Agendo's rendered UI in VS Code the way a user does.

## Acceptance Criteria

- [x] Launch the real VS Code extension with an isolated fixture workspace and drive the rendered workbench and webviews with actual pointer clicks and keyboard input. Calling commands or handlers directly does not count as UI coverage.
- [x] Cover a small set of core flows: open a todo from the tree or board, navigate between the board and work session, and toggle a criterion in the work session. Assert visible outcomes, and verify the criterion stays checked after reopening the todo and is saved to the fixture Markdown.
- [x] Include an interaction regression that would fail if a rendered control stopped responding or the UI stopped updating after a click.
- [x] Document a repeatable local command, run the smoke suite in CI, and retain screenshots or equivalent UI diagnostics on failure. Keep fixtures isolated from developer data.

## Resume Context

**Current state:** Canvas and native workbench UI smoke tests are implemented, integrated into CI, and validated.

**Next step:** None.

## Work Log

### 2026-12-11 - Todo Created

**By:** Kilo

**Actions:**

- Recorded the initial UI smoke-test scope and what qualifies as real interaction coverage.

### 2026-12-11 - Test harness investigation

**By:** Kilo

**Actions:**

- Confirmed `src/test/runTest.ts` launches isolated VS Code user-data directories, while `src/test/suite/index.ts` runs tests inside extension host with no workbench DOM.
- Confirmed CI already runs VS Code tests under Xvfb (`.github/workflows/ci.yml`) and the canvas work-session is a local HTTP page embedded in a webview iframe (`src/todos/canvasViewer.ts`).
- Delegated implementation of browser-driven canvas clicks and a separate read-only investigation of TreeView interaction selectors.
- Confirmed the native TreeView leaf label includes todo ID/title and its click opens the Markdown preview through `Command.OpenPreview` (`src/todos/todoTreeProvider.ts`, `src/commandRegistration.ts`); a CDP/Playwright click can assert the opened editor through the VS Code API.
- Mapped stable canvas selectors: board todo cards use `[data-todo-id]`, criteria use `input[data-index]`, and the return control uses `[data-return-board]`. `/toggle` updates fixture Markdown and re-rendered checkbox state (`resources/canvas/agendo-work-session/{board.html,page.mjs,server.mjs,todos.mjs}`).

**Learnings:**

- Extension-host tests alone cannot satisfy real pointer interaction requirements. A dedicated UI driver is required for the native workbench/tree.
- The canvas server already provides browser-bound `/toggle`, `/open`, and `/return-board` routes, allowing actual rendered controls to be clicked against an isolated fixture.
- `@vscode/test-electron` injects `--disable-workspace-trust`; the native UI phase therefore writes only to its generated fixture without requiring user workspace trust configuration.

### 2026-12-11 - Canvas browser smoke

**By:** Kilo

**Actions:**

- Added a Playwright smoke test that drives the production canvas board and work-session page with actual browser clicks against a temporary fixture (`test/e2e/board-smoke.test.mjs`).
- Test clicks a board card, checks a criterion, verifies the fixture Markdown mutation, returns to the board, and reopens the todo to verify the checkbox remains checked.
- Added `npm run test:e2e`, Playwright dependency, CI browser installation, and failure-diagnostic artifact upload.
- Independently reran `npm run test:e2e`: 1 passed, 0 failed.
- Added README instructions for the one-time Chromium install, `npm run test:e2e`, and failure diagnostics.
- Hardened the browser smoke setup failure diagnostics and server cleanup using `closeServer`; reran `npm run test:e2e`: 1 passed, 0 failed.
- Added an opt-in second VS Code launch to `src/test/runTest.ts`; its isolated fixture phase connects Playwright to Electron CDP and clicks the native tree row.
- Added `src/test/treeUiClick.test.ts` with failure screenshots under `reports/ui-failures/`.
- Wired the native UI phase into CI under Xvfb; CI installs Chromium first and uploads both UI diagnostic directories on failure.

### 2026-12-12 - Integrated UI validation

**By:** Kilo

**Actions:**

- Ran `env AGENTO_UI_E2E=1 npm run test:coverage`: 639 extension tests passed, the default-mode TreeView UI test was pending in phase A, and the isolated phase B native TreeView pointer-click test passed; command exited 0.
- Ran `npm run lint`: Biome checked 79 files with no fixes.
- Ran `npm run test:e2e`: 1 canvas browser smoke passed, 0 failed, including pointer click and Space-key checkbox interaction with saved Markdown assertions.
- Ran the integrated CI test command without the unavailable local Xvfb wrapper: `env AGENTO_UI_E2E=1 npm run test:coverage` exited 0 with 639 suite tests passing, 1 expected gated skip in phase A, and 1 native TreeView click passing in isolated phase B.
- Confirmed CI installs Chromium before UI tests under Xvfb and uploads both `reports/e2e/` and `reports/ui-failures/`.

**Learnings:**

- A real browser interaction plus a file-backed assertion validates UI wiring and persistence without invoking the action handler directly.
- The native TreeView click and the canvas page interactions are tested separately because the existing extension-host test suite cannot open a workspace fixture without affecting other tests.
- This local environment has no `xvfb-run`, so the CI command could not be run with its Xvfb wrapper; the integrated suite passed on the available display.

### 2026-12-12 - Todo completed

**By:** Kilo

**Actions:**

- Marked all four acceptance criteria met after integrated browser, native TreeView, lint, and coverage validations.
- Moved todo 087 to `completed/` through Agendo status management.
