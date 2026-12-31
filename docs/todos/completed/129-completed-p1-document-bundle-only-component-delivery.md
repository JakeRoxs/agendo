---
status: completed
priority: p1
issue_id: "129"
group: "Marketplace remediation"
tags: [marketplace, components, privacy, documentation]
dependencies: ["128"]
---

# Update the 0.4.1 documentation for bundled-only components

## Problem Statement

The current documentation, privacy notice, and 0.4.1 release notes describe optional component requests to configured HTTPS sources. Once 128 removes those requests, update the user instructions and Marketplace disclosure to match the shipped behavior.

## Acceptance Criteria

- [x] README, configuration and troubleshooting guides describe how extension updates deliver new bundles and how users can install, repair, or replace the user-level copies
- [x] `PRIVACY.md`, packaged description and README accurately reflect the removal of component-source requests while preserving scanner and MCP disclosures
- [x] The 0.4.1 changelog describes the removal and upgrade path; maintainer guidance no longer assumes source installs exist
- [x] No documentation retains a migration or compatibility path for retired source settings/commands
- [x] Source and packaged asset validation pass before the work is handed off to candidate verification

## Resume Context

**Current state:** Complete. User docs, privacy notice, changelog, and maintainer guidance match bundle-only delivery. Package description did not contain a component-source claim and was left unchanged. Active Marketplace todo drafts were also aligned; historical completed records remain unchanged.

**Next step:** Candidate verification only; no release, upload, or external submission is authorized.

## Work Log

### 2026-12-30 - Captured

Queued the documentation and disclosure follow-up for 0.4.1. No documentation or runtime changes were started.

### 2026-12-30 - Documentation surface mapped and owner scope clarified

Read-only review identified stale public claims in `README.md`, `PRIVACY.md`, `docs/configuration.md`, `docs/troubleshooting.md`, `CHANGELOG.md`, `package.json`, and `AGENTS.md`. Scanner and MCP data-flow disclosures, bundled skill upgrade behavior, explicit canvas consent, and in-editor canvas independence remain accurate and must be retained. Historical changelog entries should remain historical. Owner accepts breaking removal with no migration or compatibility path. See worker return in session history for the detailed path/line map; implementation has not started.

### 2026-12-31 - Documentation and package validation complete

- Updated `README.md`, `PRIVACY.md`, `docs/configuration.md`, `docs/troubleshooting.md`, the 0.4.1 `CHANGELOG.md` section, and the Marketplace guidance in `AGENTS.md`. Retained scanner/MCP disclosures, explicit skill install, opted-in bundled skill upgrades, confirmed user-level canvas install/repair, and in-editor canvas independence.
- Updated active privacy/listing planning records `docs/todos/122-ready-p1-marketplace-privacy-policy.md` and `docs/todos/123-in-progress-p1-marketplace-listing-disclosures.md` to remove obsolete source-request assumptions. Historical completed todo records were not rewritten.
- Validation: `npm test` — 1,034 passing, 1 pending; `node scripts/run-native-tests.mjs` — 697 passing; `npm run validate:assets`, `git diff --check`, `npm run package:vsix`, and `npm run validate:assets -- .artifacts/agendo-0.4.1.vsix` passed. `npm run test:e2e` was not run because Playwright Chromium is unavailable.
- Built artifact SHA-256: `44cda579168cf1161ed69f10d70188b45aeba7daa24274900870401574cfb6fa`. Artifact is local only; no upload or release.
