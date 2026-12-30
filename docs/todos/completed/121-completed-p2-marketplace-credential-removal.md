---
status: completed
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

- [x] Confirmed removal targets exactly one normalized key and explains shared scope; other credentials and evidence remain unchanged
- [x] Cancel, absent, error and subsequent interactive/noninteractive behavior pass isolated tests for both providers
- [x] Guide distinguishes forgetting, revoking, external authentication and deleting local/history copies
- [x] Work log includes sanitized checks and residual limitations, never credentials or real findings

## Resume Context

**Current state:** Completed. A separate explicit command confirms one exact server/project key before deleting it from SecretStorage; it does not alter import preferences or evidence.

**Next step:** Todo 122 should state that local imported findings and host/provider copies require separate removal.

## Work Log

### 2026-12-30 - Created

Captured a scoped removal control and retention guidance without authorizing live account operations.

### 2026-12-30 - Implemented and verified

- Added **Agendo: Forget Saved Scanner Credential…** with provider selection, exact identifier entry, SonarQube URL validation/canonicalization, and modal confirmation. It deletes only `agendo.sonarqube:<normalized-server>` or `agendo.fossa:<project-locator>` from SecretStorage. No secret-key enumeration or credential values are exposed in messages.
- Shared-scope warning explains that workspaces using the same provider scope may need to authenticate again. Confirmation/cancellation is explicit. Already-absent and storage-error outcomes have separate sanitized messages. Import preferences, external CLI sessions, environment tokens, provider credentials and imported data are untouched.
- Existing headless import coverage verifies missing FOSSA SecretStorage credentials fail safely; interactive import/refresh paths request a new token when the saved value is absent. The isolated command test verifies both normalized key forms, cancellation, already-absent handling, storage errors, and that a sentinel secret never appears in user-facing messages. A live SecretStorage or provider operation was not performed.
- Added credential-forgetting and local/history/provider retention guidance to `docs/code-scanning.md`. Deletion does not revoke credentials, delete todos/snapshots, clear Git history, remove other clones/backups, or promise uninstall cleanup.
- Verification: `npm test` passed, **1,057 tests**. `git diff --check` and command manifest parity are pending in the overall remediation pass.
- Residual: VS Code SecretStorage is not enumerable by this command, so stale credentials require the user to supply the exact identifier. Provider-side retention and host/provider downstream data practices are outside Agendo's control. SecretStorage failure cannot guarantee removal.
