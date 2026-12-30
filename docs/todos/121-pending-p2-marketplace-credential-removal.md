---
status: pending
priority: p2
issue_id: "121"
group: "Marketplace remediation"
tags: [marketplace, privacy, scanners]
dependencies: []
---

# Let users forget saved scanner tokens and explain data removal

## Problem Statement

Completed 113 and 116 R-7/R-8 found direct token storage but no extension delete path. SonarQube keys are scoped to server and FOSSA keys to project, so removing one may affect several workspaces. Removing a secret does not revoke a provider credential or erase imported evidence.

## Recommended Action

1. Trace every `context.secrets.get/store` in `src/commandRegistration.ts`, including interactive setup, failed discovery, refresh and `import_scanning`. Map key normalization, `workspaceState`, setting defaults, CLI login and environment fallback. Check the minimum VS Code API before relying on key enumeration. Never inspect real secrets.
2. Add a clearly named forget-credential command using `src/commands.ts`, `src/commandRegistration.ts` and matching `package.json` command/menu contributions. Resolve the owning workspace/source explicitly. Reuse the same key builders on save/read/delete. Allow an exact target for stale credentials no longer referenced by saved preferences, without indexing secret values in settings or files.
3. Present a safe identifier and shared-scope warning, then confirm before deletion. On cancel, ambiguous selection or invalid input do nothing. Delete only the selected Agendo SecretStorage key; handle already absent and storage errors accurately. Never print tokens, raw secret keys, private URLs or provider response bodies. Preserve other credentials, imported Markdown, scanner snapshots and preferences.
4. Verify subsequent direct-token refresh cannot reuse the removed value. Noninteractive MCP must fail safely when authentication is unavailable; an explicit interactive setup may choose a new credential. Distinguish environment tokens and `gh`/`sonar` sessions. Do not log out external tools, revoke provider access, automatically import or change unrelated roots.
5. Update `docs/code-scanning.md` with setup, removal, what remains and provider-side revocation. Explain how to locate findings, snapshots and sessions, back up human notes, and remove local copies deliberately. Cover Git history, other clones, clipboard and provider retention. Do not promise automatic removal on uninstall or implement bulk deletion here.

## Verification

Use mocked SecretStorage, UI and transports in `src/test/codeScanning.test.ts` and related FOSSA/MCP suites. Exercise two distinct keys, shared key across roots, stale key, cancel, absent, failed deletion, CLI/environment and post-removal refresh. Assert sentinel values do not enter output, errors, state, files or MCP responses. Run `npm test`; if shared MCP logic changes, also `node scripts/run-native-tests.mjs`.

## Acceptance Criteria

- [ ] Confirmed removal targets exactly one normalized key and explains shared scope; other credentials and evidence remain unchanged
- [ ] Cancel, absent, error and subsequent interactive/noninteractive behavior pass isolated tests for both providers
- [ ] Guide distinguishes forgetting, revoking, external authentication and deleting local/history copies
- [ ] Work log includes sanitized checks and residual limitations, never credentials or real findings

## Resume Context

**Current state:** Pending. Coordinate edits in command registration with other tasks.

**Next step:** Make the storage key and fallback table, then test removal against an in-memory store.

## Work Log

### 2026-12-30 - Created

Captured a scoped removal control and retention guidance without authorizing live account operations.
