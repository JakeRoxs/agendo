---
status: pending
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

- [ ] Add `import_scanning` MCP tool with source enum input and optional root selector
- [ ] Tool reads saved scanning config from `workspaceState` and runs the import headlessly (no dialogs)
- [ ] Tool returns only a summary (source, branch, todo count created/updated); no raw config, URLs, or tokens exposed
- [ ] The extension's headless path is factored out of the UI-driven `runCodeScanningImport` flow
- [ ] Tests cover the headless path with a saved config, missing config, and invalid source

## Resume Context

**Current state:** Not started. The saved-config plumbing exists (`readSavedScanningImport`, `validateSavedScanningImport`) but only feeds the UI prompt flow.

**Next step:** Factor `runScanningImport` into a headless callable that takes resolved config rather than showing quickpicks.

## Work Log

### 2026-12-13 - Todo created

**By:** Agent

**Actions:**

- Captured the headless MCP import idea with last-config-only constraint and the security rationale (no free-form server/branch input from agent).