---
status: completed
priority: p1
issue_id: "117"
group: "Marketplace remediation"
tags: [marketplace, canvas, consent]
dependencies: []
---

# Require explicit installation of the user-level Copilot canvas

## Problem Statement

At `63db9ed` activation can install executable canvas files in `~/.copilot/extensions/agendo-work-session/` without a request. This is separate from rendering the bundled canvas inside VS Code. See completed reviews 111 (A3/A6), 115 and 116 §4E. The goal is predictable installation, not a claim about Microsoft's rejection.

## Recommended Action

1. Trace `src/extension.ts` startup preparation, `src/todos/canvasManager.ts` (`ensureBundledInstalled`, completeness checks, install, `removeLegacyCopy`) and every caller, including refresh, configuration changes and workspace changes. Compare `skillManager.ts` and `componentVersions.ts`. Record which paths can create, repair, replace or delete files before changing them.
2. Start with a failing disposable-home test. For a missing external canvas follow the skill's `installMissing: false` behavior. Do not change the shared default for unrelated consumers. Check early directory creation, obsolete-file pruning, notification and legacy cleanup paths as well as the final copy. Opening the internal viewer must not require an external install.
3. Keep `agendo.manageCanvas` and `agendo.installCanvas` working. Route picker and direct calls through the same explicit choice in `src/commandRegistration.ts`. Show the resolved destination, which host can execute the files, replacement behavior and future update policy before writing. Cancel/dismiss must do nothing. Avoid prompting at startup or treating a status check as consent.
4. Existing copies may have been installed automatically in 0.4.0. Do not infer prior consent from existence alone. Recommended migration: leave them usable and unchanged until explicit adoption; offer bundled update/repair through Manage. If retaining automatic maintenance, require a recorded user-level choice scoped to the destination; never silently downgrade, overwrite unknown metadata or recreate a removed copy. Explain the chosen policy in `docs/configuration.md`.
5. Move any legacy removal off automatic paths. Prefer preserving the workspace copy and documenting manual cleanup. If retaining a cleanup action, require explicit confirmation of the exact path and a verified successful replacement; preserve unknown/newer or edited content. Never delete a real workspace fixture.

## Verification

Use `src/test/canvasWorkspace.test.ts`, `skillBundledUpdate.test.ts`, `componentCommands.test.ts`, `componentRefresh.test.ts` and notification tests under `src/test/` as starting points. Inject temporary roots and mock fetches. Compare before/after trees for missing, legacy-only, older, equal incomplete, newer, malformed, cancelled and failed install cases. Simulate reactivation and user removal. Run `npm test`; run `npm run validate:assets` and canvas tests if payload files change. Do not use the force-install build task.

## Acceptance Criteria

- [x] Clean activation, refresh, viewer open and reactivation leave an absent external installation absent, without network installation or prompts
- [x] Direct and picker install show the same effects, cancellation writes nothing, and successful install produces the expected complete payload and metadata
- [x] Upgrade, repair, removal and legacy cases have tests proving the documented preservation policy; failed copies cannot advertise a successful new version
- [x] Internal canvas and skill flows still work; record commands, outcomes and exact user-facing behavior for the listing task

## Resume Context

**Current state:** Completed. User-level canvas writes now occur only after an explicit bundled install or source update command; the bundled VS Code viewer remains independent.

**Next step:** Todo 123 should incorporate the confirmed installation paths, confirmation text, replacement behavior and manual legacy cleanup policy.

## Work Log

### 2026-12-30 - Created

Split the external installation lifecycle from remote update integrity and listing work.

### 2026-12-30 - Started implementation

- Confirmed todo root `docs/todos`, empty dependency list, and IDs through 126.
- Read prior 111/115/116 review context; checked existing canvas dashboard and code-scanning consent work to avoid conflating external canvas installation with in-editor viewing.
- Confirmed `activate()` invokes `canvas.ensureBundledInstalled()` and the method currently uses `installMissing: true`; no target code edits existed before this task.
- Removed canvas provisioning from activation. The internal viewer still reads extension-bundled resources.
- Removed automatic workspace legacy-copy deletion and obsolete-file pruning. Existing user-level copies now remain untouched on activation; explicit bundled install does not delete unrelated paths or legacy workspace copies.
- Added modal confirmation for the direct bundled install command (also the picker destination), including resolved path, Copilot execution warning and replacement behavior.
- Updated configuration and troubleshooting guidance for explicit installation and preserved legacy copies.

### 2026-12-30 - Completed

- Added tests for confirmation content and destination, cancellation, successful payload copy, preserved unrelated/legacy files, and failed-copy metadata behavior.
- Updated the activation test to prove a missing user-level install remains absent while existing internal viewer and skill activation paths continue to work.
- Verification: `npm test` passed (1,051 tests); `npm run compile` passed; `git diff --check` passed.
- No canvas payload files changed; asset validation was not needed. No publication, release, or Microsoft contact was performed.
