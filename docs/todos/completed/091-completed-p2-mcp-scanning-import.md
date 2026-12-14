---
status: completed
priority: p2
issue_id: "091"
tags: [mcp, code-scanning, security, agent]
dependencies: []
---

# Expose code-scanning import through MCP (last-config only)

## Problem Statement

Code-scanning import is currently VS Code UI-driven only (`showQuickPick` dialogs). An agent with MCP access cannot trigger an import, so it can't refresh scanner todos or kick off a new scan on its own. The import flow requires human selection of source, branch, and grouping each time.

## Recommended Action

Add a headless MCP tool `import_scanning` that accepts only a source enum (`codeql`, `sonarqube`, `fossa`) and optionally a root selector. It reads the saved `agendo.codeScanningImportBySource` config from `workspaceState` and runs the import without any UI dialogs. No free-form params (no URLs, project names, or tokens from the agent).

Later, named profiles can be stored in `workspaceState` or a root-local config file. The agent picks by name; the extension validates against stored config and runs it.

## Acceptance Criteria

- [x] Add `import_scanning` MCP tool with source enum input and optional root selector
- [x] Tool reads saved scanning config from `workspaceState` and runs the import headlessly (no dialogs)
- [x] Tool returns only a safe summary (source, branch, todo counts created/updated); no raw config, URLs, findings, or tokens exposed
- [x] Return a sanitized per-todo outcome with finding states/counts (`resolved`, `open`, `unknown`), evidence timestamps/revision when known, completion eligibility, and actual lifecycle outcome. Scanner resolution and full todo verification remain distinct.
- [x] The extension's headless path is factored out of the UI-driven `runCodeScanningImport` flow
- [x] Tests cover saved/missing config, invalid source, missing FOSSA credentials, and mixed per-todo outcomes

## Findings

- The extension can serve the import over its existing MCP IPC bridge, but that bridge currently handles only `get_problems` and `list_workspace_folders`. Add a source-limited `import_scanning` request and dispatch it in the extension host; do not let the MCP server call scanner APIs or access workspace state directly.
- Factor a headless runner from `runScanningImport` in `src/commandRegistration.ts`. Reuse `readSavedScanningImport`, `validateSavedScanningImport`, `importScanningFindings`, and the existing scanner API clients. Keep `withProgress`, dialogs, and result notifications in the existing UI adapter.
- Resolve the selected workspace to the same root ID used by saved configuration. The saved key is `agendo.codeScanningImportBySource.<rootId>.<source>` (with the legacy key fallback), while MCP root resolution primarily supplies paths; map through the root registry rather than assuming path and root ID are interchangeable.
- The importer fetches existing scanner results; it does not start a new analysis. Update the Problem Statement's “kick off a new scan” wording so it does not imply that `import_scanning` triggers analysis.
- `ScanningImportResult` currently contains aggregate counts and `reviewRequired` IDs, not per-todo outcomes. For the contract shared with #092, return sanitized per-todo entries such as `{todoId, findingCounts: {resolved, open, unknown, clearedByAbsence}, retrievedAt, analyzedAt?, revision?, completionEligible, lifecycle: {before, after, action}}`. Keep raw findings, URLs, config, and credentials out of the MCP response. Generate these entries from the existing reconciliation decision; do not add a second reconciliation pass.
- FOSSA credentials are read from `context.secrets` (`agendo.fossa:<project>`). A headless call must return a structured auth-required error if the secret is absent; it must never prompt or expose the credential.
- `resources/mcp/ipc.mjs` uses a 5-second client timeout, but scanner requests perform network fetches and the extension bridge allows 30 seconds. Set a bounded, import-specific timeout that covers normal scanner calls. Keep the response compact under the bridge's 1 MiB cap.
- Preserve the existing trust and filesystem guards: imports require a trusted local source-code workspace; manual todo roots have no associated workspace and must be rejected explicitly.

## Resume Context

**Current state:** Implemented. `import_scanning` accepts only a source enum and optional root selector, then the extension resolves the registered workspace root, saved root-scoped config, and SecretStorage credentials. The extension-host headless runner reuses the existing scanner clients and `importScanningFindings`; no scan is started and reconciliation is not duplicated. The bridge enforces registered workspace identity, rejects manual roots, preserves typed error codes, and uses a 120-second bounded import timeout. Per-todo outcomes contain only safe identifiers, counts, timestamps/revision, eligibility, and lifecycle state; the IPC response truncates outcome detail within the 1 MiB cap.

**Validation:** `npm test` → 721 passing, 1 pending, exit 0 (includes compile and lint pretest); `node --test resources/mcp/test/*.test.mjs` → 111/111 passing; `npm run test:canvas` → 386/386 passing. `npm run compile` passed after adding explicit typed import-error propagation in the bridge. No SonarQube automatic-analysis or file-analysis tools were exposed in the available tool catalog.

## Work Log

### 2026-12-13 - Todo created

**By:** Agent

**Actions:**

- Captured the headless MCP import idea with last-config-only constraint and the security rationale (no free-form server/branch input from agent).

### 2026-12-13 - Import pathway investigation

**By:** Agent

**Actions:**

- Traced MCP request handling through `resources/mcp/ipc.mjs` and `src/mcp/ipcBridge.ts` to the extension host.
- Mapped saved-config lookup, source validation, and UI-coupled import flow in `src/commandRegistration.ts`.
- Confirmed `importScanningFindings` in `src/todos/codeScanningService.ts` returns aggregate counts only; per-todo reconciliation decisions remain internal.
- Recorded root mapping, timeout, response-size, workspace-trust, and FOSSA secret constraints.
- Added a shared TypeScript request/result/error contract in `src/mcp/scanningImportContract.ts`.
- Factored `executeScanningImport` from the UI adapter and added `runScanningImportForMcp`, which resolves configuration by the root registry's canonical root ID and uses `context.secrets` without dialogs.
- Added `import_scanning` to `resources/mcp/server.mjs` and the IPC client/bridge; the MCP schema exposes only `source` and optional `workspaceFolder`.
- Added safe outcomes to `importScanningFindings` using its existing reconciliation decisions, plus coverage for created, refreshed, updated, completed, reopened, cancelled, unknown, cleared-by-absence, and verification-pending cases.
- Verified MCP/canvas suites and the extension suite; corrected the bridge to serialize `ScanningImportError` as its stable code/message instead of `INTERNAL`.

### 2026-12-13 - Headless MCP import implementation

**By:** Agent

**Actions:**

- Added the source-limited `import_scanning` MCP tool and extension IPC dispatch with a 120-second method-specific timeout and 1 MiB response bounding.
- Reused saved root-scoped scanner configuration and SecretStorage credentials in a dialog-free extension-host runner; manual roots and untrusted workspaces fail safely.
- Added per-todo sanitized outcomes from the existing reconciliation pass; the response excludes raw finding/config/URL/token data.
- Added headless runner, bridge error propagation, transport schema/dispatch, outcome classification, and truncation tests.

**Validation:**

- `npm test` — 721 passing, 1 pending, 0 failing (includes TypeScript compilation and lint)
- `node --test resources/mcp/test/*.test.mjs` — 111/111 passing
- `npm run test:canvas` — 386/386 passing
- `npm run compile` — passed after typed import-error propagation
- `git diff --check` — passed

**Learnings:**

- The extension host can execute the import for MCP, but a new bridge method is required because the current bridge is diagnostics-only.
- The per-todo outcome contract should be emitted by the existing reconciliation pass and distinguish scanner state from human verification and actual lifecycle transitions.
