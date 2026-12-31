---
status: in-progress
priority: p1
issue_id: "123"
group: "Marketplace remediation"
tags: [marketplace, listing, documentation]
dependencies: ["117", "118", "119", "120", "121", "122", "129"]
---

# Align the packaged description, README and guides with final behavior

## Problem Statement

Completed 115 compares the exact 0.4.0 listing with implementation. Its proposed wording is historical, not approved copy. Recheck each behavior after the linked changes; do not describe an old default as current or claim a future implementation already shipped. Use 116 §4E to distinguish executable installation from other material side effects.

## Recommended Action

1. Read the six dependency outcomes, including cancelled work, then rerun the feature/trigger matrix against current `src/extension.ts`, `src/commandRegistration.ts`, component managers, `src/mcp/` and settings contributions. Reconcile 122's draft policy with the actual defaults. Check `README.md`, `package.json`, `docs/{configuration,skill,mcp,mcp-reference,code-scanning}.md` and bundled skill references for contradictions.
2. In getting started, distinguish VS Code's internal views from optional user-level installs. Name `~/.copilot/extensions/agendo-work-session/` and `~/.agents/skills/agendo/`, responsible host, install prompt, bundled upgrade/repair, preservation and removal. Do not describe configured-source checks or migration for retired settings/commands. Explain actual startup writes, workspace `.agendo-config.json` and conditional `.gitignore` changes. Use the final behavior from 117/118/128/129, not blanket promises.
3. Explain when Agendo copies its Node server, when a local socket/pipe and discovery records exist, and how to disable them. The configured agent host launches Node. Describe tool read/write scope, diagnostic exposure, filesystem-only use and host-controlled approvals/model sharing. Include the actual setting keys and steps to verify the off state.
4. Replace vague “refresh an existing scanner import” text with the saved configuration, workspace trust and credential preconditions. State that a host tool can initiate third-party requests without an additional Agendo prompt where still true. Distinguish Git branch/remote discovery, GitHub CLI and Sonar CLI from direct HTTP calls. Include the token removal instructions from 121 and the notice reference from 119.
5. Integrate accurate English data disclosures in **both** `package.json` description and README. Check all §8(b)(iii) items against 122, including extra details if requested, and link the approved policy separately. If the description field cannot accommodate required content, record the actual constraint and request owner/Microsoft guidance via 125. Do not silently rely on a link, truncate text or claim no personal data. Keep product purpose clear.
6. Follow `AGENTS.md`: durable user instructions in README, detail in guides, no trailing punctuation on README bullets. Do not bump versions, change publisher ID or edit generated manifests. If owner-supplied text, contact or URL is missing, keep the affected criterion open.

## Verification

Run `npm run validate:assets`, `npm run package:vsix` and `npm run validate:assets -- .artifacts/agendo-<version>.vsix`. Inspect `extension/package.json`, `extension.vsixmanifest`, `extension/readme.md`, policy/notice assets and rewritten links. Compare rendered meaning, not keyword counts (a screenshot filename already contains `agendo-work-session`). Check destinations resolve to the intended public revision or record what remains unverified.

## Acceptance Criteria

- [x] Before/after matrix maps each 115 omission to accurate packaged wording, verified behavior change or justified non-applicability
- [x] All executable installs, host launches, optional connections, automatic effects and scanner triggers are described with controls and paths
- [ ] Both packaged fields are checked item by item against data disclosures; policy, notices, support and guide links work or blockers remain open
- [x] Archive digest and evidence are logged; approval, live rendering and publication are not inferred from local validation

## Resume Context

**Current state:** The package description summarizes the optional data flows, and the README details when they occur, what is sent, and where to find the public privacy notice. Both were verified in the local 0.4.1 VSIX. Marketplace-side display and whether the short summary is sufficient are unconfirmed.

**Next step:** Confirm Marketplace-side acceptance of the description/README split when following up with Microsoft, and conduct candidate work once authorized.

## Work Log

### 2026-12-30 - Disclosure added and verified in local package

Updated `package.json.description` and added the README data-flow table and public privacy notice link. The README covers triggers, data categories, recipients, local retention and credential removal, destination variability, and lack of anonymization; the description is a summary and does not duplicate each detail. No additional Microsoft disclosure request is known, and the sufficiency of the split and Marketplace rendering remain unverified.

`npm run package:vsix` and `npm run validate:assets -- .artifacts/agendo-0.4.1.vsix` passed. Inspected the 395-character summary in both packaged manifests without truncation and verified the disclosure and privacy URL in the packaged README. Local artifact SHA-256: `04bc3c209cf97223b74705861e4cf30661261f75c95e9341a4f1fe5aa5688b10`. No publication, submission, or outreach.

### 2026-12-30 - Description placement checked

The [Publisher Agreement](https://aka.ms/vsmarketplace-agreement) resolves to CDN revision `M283_20261213.2`, effective October 2026. Section 8(b)(iii) specifies both the package or extension description and the packaged README when the data-flow condition applies. The [VS Code manifest reference](https://code.visualstudio.com/api/references/extension-manifest) identifies `package.json.description` as the short description; local VSCE 3.6.2 copies it into `extension.vsixmanifest` and packages the README separately. No link-only exception or Marketplace-side length limit was established by these sources. The description has not been changed.

### 2026-12-30 - Contact update

The owner selected GitHub Issues for public support, tested both contact aliases, and opened [the privacy notice](https://github.com/JakeRoxs/agendo/blob/main/PRIVACY.md) while signed out. The Marketplace listing has not been updated or verified.

### 2026-12-30 - Created

Reserved the final cross-feature listing pass for after the implementation tasks.

### 2026-12-30 - Behavior and README alignment

**Evidence base:** 115's source report was built against the canonical 0.4.0 release archive at commit `63db9ed` (digest recorded in 115). Current engineering changes remain uncommitted and are not that archive or a release candidate. Readme and component/MCP/scanner guides were rechecked against completed 117–121 and the 122 source matrix.

| 115 omission / behavior | Current verified behavior and placement | Result / remaining work |
| --- | --- | --- |
| User-level canvas provision on activation | 117 changed it to an explicit confirmed install; bundled in-editor viewer remains independent. README **Files and components** and `docs/configuration.md` state the destination and action. | Old automatic behavior no longer applies. No external install or runtime candidate verified here. |
| MCP bundle copy and local listener | Bundle copy only on explicit Show MCP Configuration; listener is application-scoped, default-off, and User-setting opt-in. README MCP paragraph and `docs/mcp.md` describe separate host launch. | Updated and tested in todo 120. |
| Root `.agendo-config.json` and `.gitignore` projection | Activation/config changes keep these projections synchronized; `agendo.gitignoreTodos` defaults true. README states the writes and Git consequences; configuration guide gives exact rule. | Updated; root path is selected by user/workspace. |
| Legacy canvas migration deletion | Current canvas behavior explicitly says it does not remove the legacy workspace copy; user may review/remove manually. `docs/configuration.md` explains. | No automatic deletion claim. |
| Skill user-level destination and upgrades | First skill installation is explicit; after opt-in, older installed copies can upgrade on activation at `~/.agents/skills/agendo/`. README and configuration guide describe this. | Updated; this is executable content copied to the user-level agent path. |
| Explicit source-update fetches | Source metadata/payload actions are explicit and exact byte/version checked; source requests and limits are in `docs/configuration.md`. | No listing claim beyond linked detail; privacy/disclosure matrix includes requests. |
| FOSSA origin lookup | Scanner guide describes project discovery; README's scanner table identifies sources and now states MCP saved-config trigger. | Detailed guide remains the primary workflow; no scan was run. |
| Direct scanner token and settings behavior | VS Code SecretStorage tokens; forget command removes one selected Agendo entry, not provider credential or findings. `docs/code-scanning.md` and README describe. | Updated; imported Markdown/snapshots/history remain separate. |
| Agent initiated `import_scanning` without UI prompt | README states the configured MCP host can initiate an import from saved configuration/credentials without a second extension prompt. `docs/mcp.md` explains host-controlled call approval and prerequisites. | Updated, tested headless path from 120; no external request made. |
| Agent downstream model transmission | Draft notice and MCP guide distinguish local Agendo transport from host/provider processing. | Third-party host practices/jurisdictions remain unknown; avoid blanket no-sharing assertions. |
| §8(b)(iii) items in package description and README | README now includes clear triggers/data/storage/recipients and points to details, but no approved public privacy URL. `package.json.description` remains the historical short product-purpose sentence. | **Open:** legal applicability, exact required fields and whether a link/reference fits description need owner/Microsoft guidance; a README link alone is not treated as satisfying description disclosure. |
| Third-party notices | Root `THIRD-PARTY-NOTICES.txt` is generated and validated from bundle/license inputs; README License section links it. | Engineering notice inventory done in 119; legal clearance not claimed. |
| Support/privacy links and exact package | Support `bugs.url` points to repository issues. The publisher verified the public policy URL and both contact aliases. Current `package.json`, README badge, and locally built archive are all 0.4.1. | **Open:** Marketplace link placement and rendering remain unverified. |

No generated manifest, publisher ID, extension version, support field, or policy URL was changed. No release or external contact occurred. Local archive inspection confirmed packaged version 0.4.1, historical short description, support URL, README length/content, and notice inclusion; the VSIX integrity validator passed. Marketplace link resolution/rendering is not established by local file checks.

### 2026-12-30 - Local archive and final checks

- Rebuilt `.artifacts/agendo-0.4.1.vsix` from the current working tree, validated it with `npm run validate:assets -- .artifacts/agendo-0.4.1.vsix`, and inspected packaged `package.json`, `extension.vsixmanifest`, `readme.md`, and notice presence. Archive has 88 entries; digest is recorded in completed todo 124.
- `node scripts/run-native-tests.mjs` passed (697 tests); `git diff --check` passed. `npm test` had passed earlier in this turn after the integrity fixture additions; the final remaining validator/code changes are covered by the focused packaging-integrity run and archive validation.
- Listing disclosure acceptance remains open because no approved privacy URL/contact or owner/legal interpretation of Marketplace description requirements is available. A local package pass is not publication approval.
- A subsequent privacy-source review corrected nonexistent/incorrect citations, narrowed the environment-token statement to SonarQube, and changed “folder-scoped” to describe the setting as resolved for the active root. The 0.4.1 changelog now contains the user-visible component-consent, MCP default, credential-removal, and notices changes; previous release and component metadata were checked before editing. The rebuilt archive digest in todo 124 includes that changelog.
