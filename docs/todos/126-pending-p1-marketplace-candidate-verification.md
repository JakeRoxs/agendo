---
status: pending
priority: p1
issue_id: "126"
group: "Marketplace remediation"
tags: [marketplace, verification, packaging]
dependencies: ["123", "125"]
---

# Verify the exact remediation candidate and report remaining release blockers

## Problem Statement

The review baseline and proposed remedies are not release approval. Evaluate one owner-authorized candidate against completed 109 and 116 and the actual work logs for 117–125. The suggested next version is not authorization to bump, tag, publish or install into a personal profile.

## Recommended Action

1. Confirm the intended revision, version, scope and build authorization with the owner. Check dependency outcomes including cancellations. Review optional 124 if available; otherwise perform the content checks manually. Use a clean isolated checkout, Node 24, `npm ci`, temporary HOME, extension and user-data directories and synthetic workspaces. Never use this repo's real todo data, personal Copilot installation, credentials or live scanners.
2. Record commit, clean state, tool versions and CI result for that revision. Run `npm test`, `node scripts/run-native-tests.mjs` (canvas and MCP), `npm run validate:assets`; run `npm run test:e2e` for changed browser interactions and `AGENDO_UI_E2E=1 npm test` for changed native TreeView behavior. Record skips, failures and baseline comparisons. Use `npm run mcp:compile` before testing the installed server.
3. Package last with `npm run package:vsix`, never the force-install task. Record exact filename, SHA-256 and byte size. Run `npm run validate:assets -- .artifacts/agendo-<version>.vsix` using the actual version and matching build outputs. Keep the same bytes throughout testing. A changed size is neither necessary nor sufficient proof of a fix.
4. Compare entry names and digests to the verified GitHub v0.4.0 release from 109. Explain all additions, removals and changes, including generated files, version updates and vsce link rewriting. Check for duplicate paths, private files, stale bundles, missing notice/license text and mismatched metadata. Inspect the packaged description, manifest and README side by side with 122/123. Do not assume a live Marketplace render was tested.
5. Exercise the candidate in disposable profiles. Snapshot the home and workspace before/after clean activation, reactivation, opening the internal viewer, cancelled and successful external setup, upgrade from a simulated 0.4.0 copy, removal and legacy migration. Include offline and failed-source cases. Verify the observed file and network effects match the listing.
6. Test bridge disabled/enabled/disabled, reconnect, both generated config formats, two roots sharing a todo ID, manual root and untrusted workspace. Use stub scanner transports for missing/saved configuration, authenticated refresh, credential removal and failure redaction. Confirm which process launches Node and what the host receives. Never attach raw logs or private test data.
7. Deliver a concise table in this todo: finding, evidence, expected/observed result, pass/fail/not tested, owner and next step. Record unresolved policy questions, optional deferrals and an explicit recommendation to hold or present for owner consideration. A failed required check stays open; rebuilding requires a new digest and revalidation. No support message, upload, release workflow or tag.

## Acceptance Criteria

- [ ] One authorized artifact is tied to a revision, toolchain, test results, digest and explained archive comparison
- [ ] Packaged notices, policy links, data disclosures and listing claims match actual candidate behavior and owner decisions
- [ ] Isolated lifecycle, bridge, workspace and credential scenarios have sanitized evidence; required failures or missing checks block readiness
- [ ] Final handoff identifies residual risks and explicitly distinguishes local verification from Microsoft approval

## Resume Context

**Current state:** Pending listing integration and owner decisions. Automated archive hardening 124 is optional; manual comparison is required either way.

**Next step:** Review completed and cancelled prerequisites, then confirm the candidate revision and build authorization before running anything.

## Work Log

### 2026-12-30 - Created

Defined the final evidence gate separately from any release or resubmission.
