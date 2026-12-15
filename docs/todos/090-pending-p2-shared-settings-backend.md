---
status: pending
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
- VS Code setting declarations live in `package.json`; the canvas UI is hand-authored in
  `resources/canvas/agendo-work-session/settings.mjs`.
- `src/todos/settingsService.ts` currently maps canvas action names to configuration updates and
  board-provider state. `src/configuration.ts` wraps VS Code configuration access.
- Board preferences are persisted by `BoardViewProvider` in workspace state, independently of
  VS Code configuration.
- VS Code setting definitions must be present in the extension manifest. Keep the shared registry
  and manifest synchronized, preferably with generation or a regression test.
- Some canvas controls are actions or host-only capabilities rather than settings. A standalone
  canvas without its VS Code host cannot update VS Code configuration; it must clearly indicate
  unavailable or read-only controls instead of implying a successful save.

## Recommended Action

Introduce a shared, typed settings catalog covering extension settings and canvas/board
preferences. Each entry should declare its stable key, type, default, validation, scope,
description, and UI grouping. Use one settings service/API for reading effective values and
applying validated updates from the canvas; keep VS Code `package.json` contributions
generated from or verified against the same catalog.

Retain storage adapters appropriate to each setting:

- VS Code configuration for global, application, workspace, and workspace-folder settings
- Per-workspace/per-board persistence for board-specific preferences, with an adapter that also
  exposes them through VS Code Settings
- SecretStorage for credentials; never surface secret values in the catalog or canvas

Migrate existing board preferences without data loss, preserve old setting keys where practical,
and document settings whose capabilities are inherently host-only.

## Technical Details

- `package.json` — VS Code setting contributions
- `src/configuration.ts` — typed access and scope-aware updates
- `src/todos/settingsService.ts` — shared catalog consumer, validation, effective values, and
  settings actions
- `src/todos/boardViewProvider.ts` — current per-board persistence and migration
- `src/todos/canvasViewer.ts` — settings host/availability behavior
- `resources/canvas/agendo-work-session/settings.mjs` and `assets/settings.js` — catalog-driven
  canvas controls and updates
- `resources/canvas/agendo-work-session/test/settings.test.mjs`,
  `src/test/settingsService.test.ts`, and applicable settings/board tests
- Todo 066 is the existing canvas-consolidation baseline

## Acceptance Criteria

- [ ] Inventory every VS Code setting and canvas/board preference, documenting its type, default,
      effective scope, storage adapter, and whether it requires the VS Code host
- [ ] Add a shared typed settings catalog as the canonical source for metadata and validation;
      keep VS Code manifest contributions synchronized and tested
- [ ] Make every user-editable setting available from both VS Code Settings and the workspace-aware
      canvas, including canvas-originated board preferences
- [ ] Keep global, application, workspace, folder, and per-board scopes distinct and show the
      effective value and scope in the canvas
- [ ] Preserve current values during any board-preference migration; migration is idempotent and
      tested against existing workspace state
- [ ] Validate all writes centrally and ensure invalid values cannot be persisted through either
      surface
- [ ] Keep credentials in SecretStorage and out of settings UI payloads, logs, and agent-visible
      configuration
- [ ] Make settings-only/rootless and non-VS-Code canvas behavior explicit for settings that need
      a workspace or VS Code host
- [ ] Add parity tests that fail when a contributed setting or canvas preference is missing from
      either applicable surface
- [ ] Run settings, board, canvas, extension, lint, and asset-validation suites

## Resume Context

**Current state:** Todo 066 provides the canvas settings baseline. A first shared MCP result-format
setting and missing session/diagnostics toggles were added to the canvas, but settings definitions
and board preference storage are not yet unified.

**Next step:** Triage against todo 066, then inventory every contributed setting and board
preference with its actual storage scope before choosing the registry and migration design.

## Work Log

### 2026-12-13 - Todo Created

**By:** Kilo

**Actions:**

- Recorded the request for a shared settings backend and cross-surface settings parity
- Inspected existing canvas consolidation todo 066 and current settings/catalog/storage boundaries

**Learnings:**

- Todo 066 covers the canvas settings UI and board-column controls, while this follow-up addresses
  cross-surface metadata, storage adapters, and parity
