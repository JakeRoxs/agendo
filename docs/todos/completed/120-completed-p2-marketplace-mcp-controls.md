---
status: completed
priority: p2
issue_id: "120"
group: "Marketplace remediation"
tags: [marketplace, mcp, consent]
dependencies: []
---

# Make the local MCP bridge an explicit, reversible user choice

## Problem Statement

The 0.4.0 extension prepares a server bundle and starts a local bridge even when the user never configures an MCP client. A separate host launches Node. The bridge also supports discovery and scanner refresh, not just Problems. See completed 112 and 116 R-5; check ongoing 076 and 090 for overlapping settings work.

## Recommended Action

1. Trace `src/extension.ts` startup, result-format updates and disposal; `src/mcp/{installServer,ipcBridge,workspaceDiscovery}.ts`; both config commands in `src/commandRegistration.ts`; and `resources/mcp/{discovery,ipc,server}.mjs`. Make a table separating local filesystem tools, live editor capabilities, bundle installation and agent-host launch. Check which workflows need registration before choosing defaults.
2. Recommend default-off bridge for new users. Confirm migration policy for existing users before changing defaults. Inspect `agendo.mcp.problems.enabled` in `package.json` and `IpcBridge.isEnabled()` including fallback, scope and setting-change listeners. Do not let a workspace silently grant user-wide access. Preserve explicit opt-out and existing IDs; if splitting a setting, document precedence and migration. Do not infer permission from an old copied bundle.
3. Explain local discovery, diagnostic data and possible saved-credential scanner calls at setup. Offer a deliberate enable action and a clear way to turn it off. Merely viewing/copying either config must not silently enable permissions, edit client settings or launch a process. Decide whether to defer bundle copy until setup; if deferred, provide a safe upgrade path for configured clients pointing to the stable path. Never strand them on stale code.
4. Disable must close listeners, clear owned registrations, prevent late async publication and reject new bridge requests. Re-enable once without duplicates. Preserve trust/manual-root restrictions and remote/web behavior. Do not silently select another workspace when the requested bridge is unavailable. Keep filesystem-only use functional where supported.
5. Update `docs/mcp.md`, `docs/mcp-reference.md` and relevant settings help. Include Node PATH/absolute interpreter, startup and teardown, unavailable errors, trust, per-call approval ownership and scanner preconditions. Align `resources/skill/SKILL.md` with actual tool availability if affected. Keep diagnostics off stdout.

## Verification

Use `src/test/mcpConfig.test.ts`, `mcpProblems.test.ts`, `mcpNamedPipe.test.ts` and native MCP fixtures. Cover clean/explicit true/false, workspace override, old generated config, setup cancellation, rapid toggles, disconnect, remote host, two roots with duplicate IDs and import with missing config. Stub imports; no live APIs. Run `npm test`, `node scripts/run-native-tests.mjs`, and `npm run mcp:compile` before testing the installed server. Validate assets if skill changes.

## Acceptance Criteria

- [x] Documented off state creates no listening endpoint or live registration and does not break local todo use
- [x] Enabling, disabling, restarting and upgrading match the migration table without silent permission changes
- [x] Config commands, status/help and bridge errors accurately explain unavailable features; tests verify isolation and cleanup
- [x] Record remaining automatic writes and exact default/setting scopes for the privacy and listing tasks

## Resume Context

**Current state:** Completed with user-selected migration: the bridge is application-scoped and default-off. Explicit User Settings opt-in starts it; workspace-level values cannot grant access. Existing explicit application-level opt-ins remain explicit, while absent values now resolve to off.

**Next step:** Todo 122/123 should reuse the behavior and automatic-write inventory below. No setup wizard was added; the user asked to hold that idea.

## Work Log

### 2026-12-30 - Created

Separated local bridge control from client launch and provider authentication.

### 2026-12-30 - Completed

- User chose default-off for everyone going forward and asked to hold the possible setup screen. Kept the existing setting key and made `agendo.mcp.problems.enabled` application-scoped with default `false`; workspace settings cannot enable the local bridge. An explicit existing User setting `true` is still an opt-in.
- Removed MCP server bundle copying from activation. Both existing **Show MCP Configuration** commands still prepare/update the bundle at the stable global-storage path only when invoked, then display configuration text. They neither edit client settings nor launch a process; messages explain the separate bridge opt-in. Existing client entries keep the stable path and are refreshed by rerunning the command after an Agendo update.
- When off, bridge startup creates no socket/pipe or discovery record and does not break the extension's local todo, canvas, or standalone MCP file workflows. Enabling starts the endpoint and publishes current roots; disabling disposes registrations, closes the listener and connected sockets; re-enable uses the single bridge and republishes once. Async startup checks the current setting before discovery publication.
- Updated MCP setup/reference and configuration docs with owner/trigger boundaries: filesystem MCP tools are local server functions; the extension bridge supplies live workspace discovery and diagnostics and accepts explicit scanner-import requests; MCP client owns tool-call approval; remote/web hosts have no bridge; scanner imports require trusted workspace, saved configuration, and SecretStorage credentials where applicable.
- Test evidence: added default-off assertion for absent endpoint and registrations; existing bridge tests cover explicit opt-in/out, re-enable, discovery cleanup, and disposal. Existing fixtures cover remote/web restrictions, roots with duplicate IDs, missing saved scanner configuration, and trust. Config command tests assert no client setting/process mutation. `npm test` passed (1,056 tests); `node scripts/run-native-tests.mjs` passed (697); `npm run mcp:compile`, `npm run validate:assets`, and `git diff --check` passed.
- Remaining automatic writes: activation may create/update skill files only after prior user opt-in; root config/gitignore projections remain existing extension behavior; the MCP bundle is now copied only by the explicit config-preparation commands; bridge discovery records exist only while the application setting is true; the user-level canvas remains manual/confirmed. No setup wizard, process launch, client-settings write, external scan, marketplace publication, or release occurred.
