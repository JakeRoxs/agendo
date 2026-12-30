---
status: pending
priority: p1
issue_id: "122"
group: "Marketplace remediation"
tags: [marketplace, privacy, documentation]
dependencies: []
---

# Draft an evidence-backed privacy policy and disclosure matrix

## Problem Statement

The 0.4.0 listing describes some local storage but has no dedicated policy. The [Publisher Agreement](https://aka.ms/vsmarketplace-agreement) §8(b)(ii) addresses Personal Data or a legal requirement; §8(b)(iii) separately addresses any data accessed, collected or transmitted to the publisher or a third party. Do not collapse these into one test. Start from completed 108 G3/G4, 113, 115 §3 and 116 F-4/F-5. The owner handles external publication and legal decisions.

## Recommended Action

1. Build a working table in this todo. Columns: feature, trigger/default, fields read/sent, purpose, recipient, transport/auth, storage, retention period or deletion event, sharing, destination/jurisdiction, anonymization, user control and source/test citation. Distinguish facts about Agendo, host behavior and unknown provider practices. Use current code, not promised changes. Keep a list of rows to revisit after 117–121.
2. Trace local Markdown, paths and identifiers, session history, scanner snapshots, diagnostics, logs/errors, clipboard, workspace settings/state, SecretStorage, Git ignore/history and user-level component files. Check `src/output.ts`, `src/todos/{scanningSnapshot,linkService}.ts`, `src/commandRegistration.ts`, `src/mcp/` and the MCP tool schemas. Include what persists after disabling a feature. Do not infer credential deletion on uninstall.
3. Trace manual and agent-triggered scanner calls separately: `gh`/GitHub CodeQL, direct or CLI SonarQube and FOSSA discovery/import. Name project/branch/path/revision data and credential recipients; distinguish retrieving results from submitting source. Cover component metadata and payload requests, external links, README badges vs runtime, and local IPC/stdio versus downstream model processing. Verify current defaults with mock fixtures; never send real data or query live accounts.
4. Draft a public-facing English `PRIVACY.md` or equivalent stable tracked page. Include who operates the extension, how to contact the publisher privately, scope, effective date for owner approval, purpose, choices and realistic removal steps. Use simple examples without real identifiers. Explain when destinations depend on the user's server or host. Do not invent a country, retention duration, anonymization guarantee, support address or absence of Personal Data. Flag unresolved facts privately to the owner; keep placeholders out of a release.
5. Prepare short and long disclosure text for 123 covering §8(b)(iii) items 1–5 and any actual additional details requested under item 6. Record “no additional request known” internally if appropriate. A policy link alone is not evidence that the description and README requirement is satisfied. Recheck the latest agreement and note revision/date. Keep approvals and external actions separate from drafting.

## Verification

Have a second reader map every public claim to a matrix cell and source citation. Walk through a synthetic local-only user, an enabled agent and a configured scanner. Check relative links, language, removal steps and lack of sensitive examples. Record unresolved owner questions for 125; no personal correspondence in the repo.

## Acceptance Criteria

- [ ] Each known local, automatic, explicit and host-mediated flow is covered with a source reference and a retention/control disposition
- [ ] Draft policy and two disclosure drafts distinguish recipients, data scope, jurisdictions, retention and anonymization without unsupported assurances
- [ ] §8(b)(ii) and (iii) have separate review outcomes or explicit questions; item 6 is tied to actual requests
- [ ] Owner review checklist identifies publication URL/contact, factual unknowns and later behavior rechecks; no publication claimed

## Resume Context

**Current state:** Pending. Draft against current behavior now; 123 must refresh it before packaging.

**Next step:** Copy the flow categories from completed 113 into the working table, starting with the MCP scanner path.

## Work Log

### 2026-12-30 - Created

Separated preparation of public text from owner approval and final listing integration.
