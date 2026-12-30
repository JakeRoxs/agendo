---
status: pending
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

- [ ] Documented off state creates no listening endpoint or live registration and does not break local todo use
- [ ] Enabling, disabling, restarting and upgrading match the migration table without silent permission changes
- [ ] Config commands, status/help and bridge errors accurately explain unavailable features; tests verify isolation and cleanup
- [ ] Record remaining automatic writes and exact default/setting scopes for the privacy and listing tasks

## Resume Context

**Current state:** Pending. Existing integration compatibility needs explicit attention.

**Next step:** Trace how discovery resolves roots with the current setting disabled before editing defaults.

## Work Log

### 2026-12-30 - Created

Separated local bridge control from client launch and provider authentication.
