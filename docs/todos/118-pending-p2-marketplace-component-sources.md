---
status: pending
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

- [ ] No command can install remote content on the strength of a version match alone
- [ ] Rejected or cancelled updates preserve installed content, metadata and legacy files; successful bundled install works offline
- [ ] Existing IDs/settings have deliberate migration behavior, with no misleading menu actions or stale guide instructions
- [ ] Record the selected design, network triggers, negative-test results and remaining limitations for 122 and 123

## Resume Context

**Current state:** Pending the canvas consent contract. Reassess if 117 is cancelled.

**Next step:** Inventory both managers' fetch call sites and write the same-version/different-content regression case.

## Work Log

### 2026-12-30 - Created

Captured the bundle-only recommendation and the minimum evidence for a retained mirror workflow.
