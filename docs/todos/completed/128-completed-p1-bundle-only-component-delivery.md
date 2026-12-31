---
status: completed
priority: p1
issue_id: "128"
group: "Marketplace remediation"
tags: [marketplace, components, skill, canvas]
dependencies: []
---

# Deliver skill and canvas updates through the VS Code extension

## Problem Statement

For 0.4.1, retire the separate configured-source installer and update checker. Exact-match validation already limits remote installs to copies of the local bundle, so keeping a second delivery path adds maintenance for little value. Microsoft has not confirmed that remote component delivery contributed to the earlier rejection.

## Recommended Action

Remove configured-source settings, commands, managers, notifications, and their UI. Do not retain dead compatibility code or migration warnings; the publisher is the only user and accepts breaking changes. Do not repurpose old command IDs as bundled installers. Keep local version status, bundled install and repair, and the existing bundled skill upgrade behavior after opt-in. Keep the in-editor canvas independent of the user-level Copilot install; replacing the user-level copy still requires confirmation.

## Acceptance Criteria

- [x] Configured-source settings, commands, and update UI are removed; no migration/dead compatibility path remains
- [x] Normal activation and version checks perform no component source requests
- [x] Settings, command palette, and canvas settings offer only supported actions and explain how to get a newer bundle
- [x] First install, bundled repair, opted-in skill upgrades, and explicit Copilot canvas installation work offline; cancellation leaves the user-level copy unchanged
- [x] Relevant extension, canvas, and asset checks pass; review component version implications if bundled payloads change

## Resume Context

**Current state:** Complete. Source checks, settings, and commands are gone; bundled-only lifecycle remains. Extension and native tests passed. No bundled payload changed.

**Next step:** Apply the documentation follow-up in todo 129.

## Work Log

### 2026-12-30 - Captured

Owner chose extension-only delivery for 0.4.1 and asked to defer implementation.

### 2026-12-30 - Started

Owner authorized implementation for 0.4.1. Runtime/test scope is assigned separately from documentation work; no release or support contact is authorized.

### 2026-12-31 - Bundle-only implementation verified

- Removed the two configured-source commands/settings, source fetch/version helpers, source status fields, canvas source actions, and related UI. No compatibility shims or migration code remain; old unknown settings are not consumed by the extension.
- Preserved local installed-vs-bundled status, first-time bundled skill opt-in, automatic bundled skill upgrade after opt-in, and explicit confirmation for user-level Copilot canvas install. No bundled payload versions changed.
- Lead verification: `npm test` passed (1,034 passing, 1 pending); `node scripts/run-native-tests.mjs` passed (697 tests, 90 suites). Worker also reports compile/lint/assets checks passed. `npm run test:e2e` not run (Playwright Chromium unavailable); the changed smoke test was syntax-checked.
- Remaining docs are tracked in dependent todo 129. No release, upload, or Microsoft contact.
