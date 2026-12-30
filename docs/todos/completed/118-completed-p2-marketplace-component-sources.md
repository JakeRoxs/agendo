---
status: completed
priority: p2
issue_id: "118"
group: "Marketplace remediation"
tags: [marketplace, updates, integrity]
dependencies: ["117"]
---

# Prevent unverified remote skill and canvas payload installation

## Problem Statement

Matching a version string does not establish that downloaded files match the reviewed bundle. In 0.4.0 the canvas can install JavaScript and the skill can install agent instructions from configurable sources. See completed 110, 113 and 116 R-6. Retain the useful bundled and offline workflows.

## Recommended Action

1. Map the **status check** and **payload install** paths separately. Start at `src/commandRegistration.ts` (`runExplicitComponent`, Manage picker, direct update commands), `src/todos/{skillManager,canvasManager,componentVersions}.ts`, `package.json` source settings and `src/commands.ts`. Include entry points invoked outside menus. Check workspace overrides, redirect handling and what URLs reach errors/output.
2. Preferred design: install only the shipped bundle. Keep an explicit, clearly labelled metadata check if useful; show how to obtain a newer bundle via a normal extension update. Do not silently make a command labelled “from source” write different content. Preserve existing IDs with an explanatory migration action, update labels/settings descriptions and document deprecated settings. If compatibility requires keeping source installation, confirm that choice with the maintainer first.
3. For the compatibility path only: require an explicit trusted source choice and verify every downloaded file against the **local shipped content** before writing. Use the local file list, not a remote manifest. A digest supplied by the same remote does not establish trust. Reject mismatches, missing files and unexpected destinations without modifying installed files. Apply to both components, including nested skill references. Preserve HTTPS, credential rejection, size, timeout and redirect bounds; avoid logging private URL components.
4. Check that activation, opening a board and bundled installs work offline. Review whether Manage contacts a source before the user selects a check; separate that action if necessary. Update `docs/configuration.md` with actual request triggers, source settings, fallback and upgrade steps. Do not edit generated bundles.

## Verification

Extend `src/test/{componentVersions,componentCommands,componentRefresh,skillBundledUpdate}.test.ts` with mocked transport and isolated install trees. Test same-version altered content, malformed version, failed fetch, cancel, disabled/empty source, direct command and picker, both components. For bundle-only behavior assert zero payload requests and unchanged installed bytes after a declined migration. Run `npm test` and `npm run validate:assets`.

## Acceptance Criteria

- [x] No command can install remote content on the strength of a version match alone
- [x] Rejected or cancelled updates preserve installed content, metadata and legacy files; successful bundled install works offline
- [x] Existing IDs/settings have deliberate migration behavior, with no misleading menu actions or stale guide instructions
- [x] Record the selected design, network triggers, negative-test results and remaining limitations for 122 and 123

## Resume Context

**Current state:** Completed. Source install remains a compatibility path, but only after an explicit action and exact byte comparison with the extension's local bundle. The panel no longer contacts the source before the user selects a check/install action.

**Next step:** Todo 123 should use the network-trigger and integrity disclosures recorded below.

## Work Log

### 2026-12-30 - Created

Captured the bundle-only recommendation and the minimum evidence for a retained mirror workflow.

### 2026-12-30 - Completed

- Kept existing command IDs and source settings for compatibility. The Manage panels show installed/bundled status without a remote request; **Check configured source** explicitly fetches metadata only, and explicit source-install commands fetch payload files.
- Source installs require valid, byte-identical metadata and byte-identical content for every bundled payload file, including recursively discovered skill references. The source cannot provide its own payload manifest or expand the destination list. All payload fetches and comparisons complete before writes begin; the installed copy is unchanged when metadata, a payload file, or a fetch fails.
- Bundled installs remain offline and canvas installation remains explicit/confirmed. Cleared/empty source settings disable source checks and installs; existing defaults remain configurable. Updated setting descriptions and `docs/configuration.md` with request triggers, guard behavior, safe upgrade path, and network limits.
- Tests: new skill and canvas same-version/altered-content cases confirm no installed bytes or metadata change; existing tests cover malformed/mismatched metadata, failed fetch, nested skill files, cancellation, explicit source check, source-update command, and offline bundled installation.
- `npm run compile`, `npm test` (1,055 passing), and `git diff --check` passed. `npm test` includes lint. Asset/archive validation is repeated with the listing/integrity tasks.
- No network request occurs on activation or opening the component panels. A user-selected source check requests only component metadata. A user-selected source install requests metadata plus the bundle's fixed payload list. Requests require HTTPS, reject URL credentials, cap responses at 5 MB, time out at 15 seconds, and follow at most three redirects with each target revalidated.
- Integrity is relative to the local extension bundle, not a publisher signature or independent authenticity claim. The source-install compatibility path cannot install bytes that differ from that bundle. No owner decision, legal clearance, marketplace publication, or release is asserted.
