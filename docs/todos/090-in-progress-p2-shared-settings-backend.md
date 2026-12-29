---
status: in-progress
priority: p2
issue_id: "090"
tags: [settings, configuration, canvas, architecture, ux]
dependencies: ["066"]
group: canvas
---

# Share Agendo Settings Across VS Code and Canvas

## Problem Statement

Agendo settings are presented in VS Code Settings and the work-session canvas, but the surfaces
are maintained separately. The canvas has its own settings service and board preferences, while
VS Code settings are declared in `package.json` and use VS Code configuration storage. This can
lead to settings appearing in only one place, duplicated validation/defaults, and inconsistent
scope or persistence behavior.

Users should be able to discover and manage Agendo settings from either surface wherever the
host supports editing them. The implementation should share setting definitions and behavior
without flattening meaningful differences such as global, workspace, per-board, and host-only
state into one inappropriate storage scope.

## Findings

- Todo 066 consolidated many settings and board-column controls in the canvas but did not establish
  a shared settings catalog or make canvas-specific board preferences available in VS Code
  Settings.
- `package.json` currently contributes 22 settings; `src/configuration.ts` mirrors their keys,
  but no test checks manifest/enum parity. Most settings are workspace-scoped; two are
  application-scoped.
- `resources/canvas/agendo-work-session/settings.mjs` hand-authors the settings page. Existing
  `SettingsService` has per-action reads/writes and validators rather than a metadata catalog.
- `src/todos/settingsService.ts` currently maps canvas action names to configuration updates and
  board-provider state. `src/configuration.ts` wraps VS Code configuration access.
- `BoardViewProvider` persists 19 board-preference keys per board scope in workspace state;
  code-scanning board settings use a parallel key prefix. These are separate from VS Code
  settings, and the current canvas payload exposes them without a VS Code Settings adapter.
- Board providers read preferences synchronously from `workspaceState` mementos, including in
  the host-less canvas. Keep the memento as the runtime source of truth and expose settings as
  an adapter view; making VS Code configuration canonical would require async read-path changes
  and break existing reset semantics.
- The rootless/settings-only canvas intentionally filters out most workspace- and board-scoped
  actions. Such controls must remain unavailable where no workspace or host adapter exists.
- VS Code setting definitions must be present in the extension manifest. Keep the shared registry
  and manifest synchronized, preferably with generation or a regression test. There is currently
  a parity precedent for section-order data but no settings-manifest parity test.
- Some canvas controls are actions or host-only capabilities rather than settings. A standalone
  canvas without its VS Code host cannot update VS Code configuration; it must clearly indicate
  unavailable or read-only controls instead of implying a successful save.

## Recommended Action

Implement in stages to avoid a broad behavior rewrite:

- First add typed catalog metadata for the existing contributed settings and board preferences,
  plus bidirectional manifest parity tests; preserve all current keys/defaults/scopes and runtime
  behavior in this slice.
- Then make runtime consumers, including `BoardViewProvider`, use the catalog's keys, defaults,
  and enum domains while leaving board state in mementos. Route settings reads/writes through
  catalog-driven validation and keep extension, application, workspace, folder, and per-board
  persistence distinct.
- Finally make the canvas consume shared metadata and expose all 19 preferences for both Todos
  and Code Scanning through a bidirectional VS Code adapter. Keep mementos canonical, preserve
  reset semantics, and do not migrate, merge, or silently reset existing values.

Keep secrets in SecretStorage and out of catalog values and UI payloads. Preserve current keys
where practical and make host/root limitations explicit rather than presenting unsupported edits.

## Technical Details

- `package.json` — VS Code setting contributions
- `src/configuration.ts` — typed access and scope-aware updates
- `src/todos/settingsService.ts` — shared catalog consumer, validation, effective values, and
  settings actions
- `src/todos/boardViewProvider.ts` — current per-board persistence and migration
- `src/todos/settingsCatalog.ts` — staged typed metadata catalog
- `src/test/settingsCatalogParity.test.ts` — manifest/catalog and board-preference parity checks
- `src/todos/canvasViewer.ts` — settings host/availability behavior
- `resources/canvas/agendo-work-session/settings.mjs` and `assets/settings.js` — catalog-driven
  canvas controls and updates
- `resources/canvas/agendo-work-session/test/settings.test.mjs`,
  `src/test/settingsService.test.ts`, and applicable settings/board tests
- Todo 066 is the existing canvas-consolidation baseline

## Acceptance Criteria

- [x] Inventory all existing contributed settings and board preferences with their type, default,
      effective scope, storage source, and both board scopes
- [x] Record host/root requirements per setting and expose unavailable settings as read-only or
       unsupported in rootless/hostless canvas contexts
- [x] Add a shared typed settings catalog as the canonical metadata source and test manifest
      parity; use catalog keys/defaults/enums and simple type/enum metadata in runtime consumers
- [x] Make every user-editable setting available from both VS Code Settings and the workspace-aware
       canvas, including canvas-originated board preferences
- [x] Keep global, application, workspace, folder, and per-board scopes distinct and show the
       effective value and scope in the canvas
- [x] Keep board mementos as the runtime source of truth; expose each Todos and Code Scanning
       board preference through a bidirectional settings adapter without overwriting existing
       values, merging the two scopes, or changing established memento keys
- [x] Preserve reset semantics across the adapter: deleted memento values resolve to catalog
       defaults, malformed stored values remain safely defaulted, and adapter initialization is
       idempotent
- [x] Validate all writes centrally and ensure invalid values cannot be persisted through either
       surface
- [x] Keep credentials in SecretStorage and out of settings UI payloads, logs, and agent-visible
      configuration
- [x] Add tests for manifest/catalog parity and structural board-provider/catalog parity
- [ ] Add end-to-end parity tests for every setting across the VS Code and canvas surfaces
- [x] Run settings, board, canvas, extension, lint, and asset-validation suites with no unresolved
       validation failures

**Remaining human-only validation:** Validate behavior in an installed VS Code extension/profile,
including contributed Settings UI persistence and actual workspace/global scope resolution. The
Playwright suites exercise production canvas code through an injected host bridge; they do not
claim to validate an installed extension profile.

## Resume Context


**Current state:** Todo 066 is completed and its dependency is satisfied. The catalog/runtime metadata slice remains verified (22 contributed settings, 19 preferences in both board scopes, manifest/provider parity; mementos remain canonical). The bidirectional adapter and canvas controls cover both board scopes, including editable status order, and rootless settings-only mode explains that board preferences require the workspace-aware canvas. Lead-reviewed real-markup defects in WIP limit and per-column sort were fixed; collision-mode projections now read canonical hidden-status and terminal-limit values rather than snapshot overrides. Integrated validation passes: `npm test` (1,043), `npm run test:canvas` (517), `node scripts/run-native-tests.mjs` (679), `npm run test:e2e` (12), `npm run validate:assets`, and `git diff --check`. Per-setting host/root availability metadata and comprehensive cross-surface parity remain open; this todo is not complete.

**Next step:** Map the remaining acceptance criteria to implementation and tests. Keep the availability-metadata and comprehensive parity criteria open unless independently verified; current E2E tests edit the Todos-scope WIP limit and column sort, then verify persistence and that Code Scanning remains unchanged. They do not yet perform edits in both scopes or cover every setting.

### 2026-12-29 - Board settings integration and review

**By:** Agent

**Actions:**

- Completed the board-settings adapter and canvas slices for both Todos and Code Scanning scopes while preserving canonical memento storage and existing keys.
- Exposed all 19 board preferences in VS Code Settings and the workspace-aware canvas; status order now uses accessible move controls and is checked against persisted provider state.
- Added a rootless settings-only explanation for unavailable board preferences.
- Independent review found missing rendered WIP-limit and column-sort payload attributes that synthetic tests did not catch. Fixed the markup and client payload conversion; real-browser round-trip tests now verify typed payloads, persistence after reload, and scope isolation for both controls.
- Corrected collision-mode settings projection to use canonical hidden-status and terminal-limit values rather than snapshot display overrides.
- Latest integrated validation passed: `npm test` (1,043); `npm run test:canvas` (517); `node scripts/run-native-tests.mjs` (679); `npm run test:e2e` (12); `npm run validate:assets`; and `git diff --check`.

**Learnings:**

- Synthetic client tests missed missing DOM dataset attributes; rendered-browser round-trip coverage caught and now guards those controls.
- The board snapshot intentionally substitutes collision-safe presentation values. Settings projection and write verification must read persisted preference values separately.

## Work Log

### 2026-12-29 - Availability and parity integration

**By:** Agent

**Actions:**

- Added typed per-setting host/root requirements and canvas edit-surface metadata, with manifest,
  catalog, and renderer-mirror parity checks.
- Added typed `SettingsInfo.host` capabilities for extension host, workspace root, board context,
  and SecretStorage. Rootless canvas retains global settings while withholding root/board edits;
  standalone/no-bridge and settings-info bridge failures fail closed.
- Made the canvas honor explicit host capability flags even when a snapshot contains board data.
  Board status order and card-field order now use the same capability gate as other board controls.
- Added accessible field-order controls for both Todos and Code Scanning scopes, with typed writes,
  persistence, and scope-isolation browser tests. Added real-browser `sectionOrder` coverage on the
  todo-page reorder surface and a negative Settings-page assertion.
- Updated scope badges for board checkbox controls and repaired canvas assertions to scope order
  button counts to the appropriate list.
- Independent review found and helped close the renderer/host capability divergence and surfaced
  the need to fail closed on a thrown settings-info bridge. The broader review found no remaining
  correctness defects; legacy payloads without host metadata intentionally retain compatibility.

**Validation:**

- `npm test`: 1,056 passing, exit 0.
- `npm run test:canvas`: 528 passing, exit 0.
- `npm run test:e2e`: 74 passing across 2 suites, exit 0.
- `npm run validate:assets`: passed.
- `git diff --check`: passed.
- `node scripts/run-native-tests.mjs`: pending final result at this update.

**Still open:** Installed-extension/profile validation is human-only and was not performed. Keep the
end-to-end cross-surface criterion open until the actual VS Code Settings UI and scope behavior are
verified with the installed extension.

### 2026-12-22 - Start triage

**By:** Agent

**Actions:**

- Started the requested work and moved todo 090 to `in-progress`.
- Confirmed todo 066 is still `ready` with an installed-extension smoke check outstanding.
- Launched read-only settings-contract and canvas/persistence inventories before choosing an
  implementation boundary.
- Chose a no-runtime-change catalog/parity slice before routing settings or migrating board state.
- Independent review confirmed the manifest inventory and surfaced two corrections: include
  FOSSA SecretStorage key patterns and preserve effective scope/enum parity in tests.
- Adapter review confirmed memento must remain runtime-canonical because `getSnapshot()` is
  synchronous, rootless canvas uses memento, and reset currently deletes memento keys.
- Wired `BoardViewProvider` preference keys, defaults, and enum domains directly to typed catalog
  constants; added structural tests for default snapshots, both memento namespaces, reset, and
  validation.
- Routed simple SettingsService boolean and enum checks through catalog metadata while retaining
  domain-specific validation and existing action/write behavior.
- Final `npm test` after both integrations passed: 889 passing, 1 pending.
- Scope review confirmed 066 covers the Settings canvas UI and is a baseline prerequisite, while
  090 covers shared catalog/runtime metadata and future bidirectional settings exposure; keep both.
- `npm run test:canvas`: 498 passed, 0 failed. `npm run validate:assets` fails because the top
  CHANGELOG section is 0.3.9 while `package.json` is 0.3.10; unrelated to 090 and not changed here.

**Learnings:**

- The 066 dependency is not terminal. Preserve its verification state and do not claim 090
  complete until dependency and acceptance criteria are satisfied.
- The actual board-settings surface is substantially larger than status visibility: 19 persisted
  preference keys per scope exist and require inventory before a complete catalog or adapter.
- All 19 preferences each serve both Todos and Code Scanning; future settings exposure will need
  38 distinct VS Code keys, derived from the catalog's `boardScopes` metadata.

### 2026-12-13 - Todo Created

**By:** Kilo

**Actions:**

- Recorded the request for a shared settings backend and cross-surface settings parity
- Inspected existing canvas consolidation todo 066 and current settings/catalog/storage boundaries

**Learnings:**

- Todo 066 covers the canvas settings UI and board-column controls, while this follow-up addresses
  cross-surface metadata, storage adapters, and parity


### 2026-12-28T23:39:17.452Z

Verified current worktree with npm test (995), node scripts/run-native-tests.mjs (661), npm run test:e2e (10), npm run validate:assets, and git diff --check. Updated resume context for 076 and 090; external/manual validation is still explicitly unverified.

req:release-readiness-2026-12-28
