---
status: pending
priority: p1
issue_id: "123"
group: "Marketplace remediation"
tags: [marketplace, listing, documentation]
dependencies: ["117", "118", "119", "120", "121", "122"]
---

# Align the packaged description, README and guides with final behavior

## Problem Statement

Completed 115 compares the exact 0.4.0 listing with implementation. Its proposed wording is historical, not approved copy. Recheck each behavior after the linked changes; do not describe an old default as current or claim a future implementation already shipped. Use 116 §4E to distinguish executable installation from other material side effects.

## Recommended Action

1. Read the six dependency outcomes, including cancelled work, then rerun the feature/trigger matrix against current `src/extension.ts`, `src/commandRegistration.ts`, component managers, `src/mcp/` and settings contributions. Reconcile 122's draft policy with the actual defaults. Check `README.md`, `package.json`, `docs/{configuration,skill,mcp,mcp-reference,code-scanning}.md` and bundled skill references for contradictions.
2. In getting started, distinguish VS Code's internal views from optional user-level installs. Name `~/.copilot/extensions/agendo-work-session/` and `~/.agents/skills/agendo/`, responsible host, install prompt, upgrade/repair, source checks, migration, preservation and removal. Explain actual startup writes, workspace `.agendo-config.json` and conditional `.gitignore` changes. Use the final behavior from 117/118, not blanket promises.
3. Explain when Agendo copies its Node server, when a local socket/pipe and discovery records exist, and how to disable them. The configured agent host launches Node. Describe tool read/write scope, diagnostic exposure, filesystem-only use and host-controlled approvals/model sharing. Include the actual setting keys and steps to verify the off state.
4. Replace vague “refresh an existing scanner import” text with the saved configuration, workspace trust and credential preconditions. State that a host tool can initiate third-party requests without an additional Agendo prompt where still true. Distinguish Git branch/remote discovery, GitHub CLI and Sonar CLI from direct HTTP calls. Include the token removal instructions from 121 and the notice reference from 119.
5. Integrate accurate English data disclosures in **both** `package.json` description and README. Check all §8(b)(iii) items against 122, including extra details if requested, and link the approved policy separately. If the description field cannot accommodate required content, record the actual constraint and request owner/Microsoft guidance via 125. Do not silently rely on a link, truncate text or claim no personal data. Keep product purpose clear.
6. Follow `AGENTS.md`: durable user instructions in README, detail in guides, no trailing punctuation on README bullets. Do not bump versions, change publisher ID or edit generated manifests. If owner-supplied text, contact or URL is missing, keep the affected criterion open.

## Verification

Run `npm run validate:assets`, `npm run package:vsix` and `npm run validate:assets -- .artifacts/agendo-<version>.vsix`. Inspect `extension/package.json`, `extension.vsixmanifest`, `extension/readme.md`, policy/notice assets and rewritten links. Compare rendered meaning, not keyword counts (a screenshot filename already contains `agendo-work-session`). Check destinations resolve to the intended public revision or record what remains unverified.

## Acceptance Criteria

- [ ] Before/after matrix maps each 115 omission to accurate packaged wording, verified behavior change or justified non-applicability
- [ ] All executable installs, host launches, optional connections, automatic effects and scanner triggers are described with controls and paths
- [ ] Both packaged fields are checked item by item against data disclosures; policy, notices, support and guide links work or blockers remain open
- [ ] Archive digest and evidence are logged; approval, live rendering and publication are not inferred from local validation

## Resume Context

**Current state:** Pending completion of behavior, licensing and policy drafts. Coordinate with owner review 125 without waiting on its final candidate sign-off.

**Next step:** Build the before/after table from 115 §2 and the actual dependency work logs.

## Work Log

### 2026-12-30 - Created

Reserved the final cross-feature listing pass for after the implementation tasks.
