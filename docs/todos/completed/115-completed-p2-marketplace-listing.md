---
status: completed
priority: p2
issue_id: "115"
group: "Marketplace compliance review"
tags: [marketplace, compliance, listing]
dependencies: ["108", "109", "110", "111", "112", "113", "114"]
---

# Compare the packaged Marketplace listing with verified behavior

## Problem Statement

Review what a prospective user sees before installing, especially executable behavior under §8(d). A valid archive is not proof that the listing is complete. Use the final shipped Markdown and manifest rather than relying on the current GitHub landing page.

## Recommended Action

1. Reconcile publisher ID jakeroxs, name agendo, display name, version, engine, platforms, category, keywords, icon, pricing, license, repository, support and homepage. Verify public destinations, rewritten image and guide links, HTTPS and SVG provider rules. Check names, logos, screenshots, trademark usage, affiliation claims, sample data and keyword relevance.
2. Cross-reference each automatic or optional action from the other reviews with the exact wording visible before install. Include startup, generated files, installed assets, upgrades, third-party host configuration, Node execution, bridge capabilities, scanner credentials and external transfers. Mark each claim accurate, omitted, ambiguous, outdated or unsupported.
3. Distinguish direct disclosures from linked guides, defaults from opt-ins, user actions from extension actions and standalone use from VS Code use. Determine whether a reasonable reader could anticipate each executable effect. Check support contact, privacy notice, license and usage requirements against the policy matrix.
4. For every gap propose concise wording and placement with supporting evidence. Separate mandatory corrections from optional clarity improvements. Do not silently remove features, alter metadata, claim approval or edit the listing during this review.

## Evidence and scope

Review only. Record findings here or link a shared review report. Cite the clause, revision, file and line or archive entry, expected versus observed result, and any limitations. Use isolated fixtures, not the project's real todos. Keep private correspondence, personal details, secrets and private service addresses out of evidence. Do not modify product behavior or publish during the review.

## Resources

- [Publisher Agreement](https://aka.ms/vsmarketplace-agreement) · [Terms of Use](https://aka.ms/vsmarketplace-ToU)
- [Publishing requirements](https://code.visualstudio.com/api/working-with-extensions/publishing-extension) · [Security and trust background](https://developer.microsoft.com/blog/security-and-trust-in-visual-studio-marketplace)
- [GitHub release](https://github.com/JakeRoxs/agendo/releases/tag/v0.4.0) — `agendo-0.4.0.vsix`, recorded SHA-256 `57bf36416819dbc171ee8a7dda0816490c7d5e7b3fa40da96e940d5cf4afd4b2`

## Acceptance Criteria

- [x] A field-by-field listing checklist cites the packaged content and applicable publishing requirements.
- [x] Each significant behavior maps to a quote or documented omission, with a reasoned §8(d) assessment.
- [x] Links, badges, brand rights, support and privacy details have explicit results, including any unavailable checks.
- [x] Proposed changes include location, wording, reason and the evidence needed to verify the next packaged listing.

## Resume Context

**Current state:** Listing audit complete against the canonical release artifact. All four acceptance criteria satisfied with evidence. No product, metadata or listing edits made; proposed wording is recorded below for owner decision. No rejection cause is known or inferred.

**Next step:** Todo 116 consolidates this audit with 110–114 findings for the owner decision.

## Work Log

### 2026-12-30 - Todo created

Captured review scope, evidence requirements and handoff steps. No compliance conclusion yet.

### 2026-12-30 - Listing audit completed

**Baseline.** Canonical artifact: `/tmp/kilo2/artifact-audit/agendo-0.4.0-release.vsix`, SHA-256 `57bf36416819dbc171ee8a7dda0816490c7d5e7b3fa40da96e940d5cf4afd4b2` (re-verified this session), built from commit `63db9ed` per todo 109. Extracted to `/tmp/kilo2/todo115/extracted/`. All citations below are to packaged files, not the working tree or GitHub landing page. The packaged README differs from the repo README only by vsce link rewriting (relative paths → absolute `github.com/JakeRoxs/agendo/...` URLs); all other content is byte-identical.

#### 1. Field-by-field listing checklist

Source: `extension/package.json` and `extension.vsixmanifest` from the canonical archive. Parity check: every key field in the packaged `package.json` is identical to the repo `package.json` at `63db9ed` (verified by field comparison script; `name`, `displayName`, `version`, `publisher`, `license`, `description`, `icon`, `engines`, `categories`, `keywords`, `repository`, `bugs`, `homepage`, `galleryBanner` all IDENTICAL).

| Field | Packaged value | Requirement / clause | Result |
| --- | --- | --- | --- |
| Extension ID / publisher | `agendo` / `jakeroxs` (manifest `Identity`, line 4) | Agreement §2; Terms of Use §10(b) | **Accurate.** Changelog documents the ID change from `jakemorgeson.agendo`; README's `@id:jakeroxs.agendo` (line 38) is consistent. |
| Display name | `Agendo` (package.json:3; manifest:5) | Terms of Use §10(b) | **Accurate.** Original name; README "About the name" (line 222) explains it. No Microsoft/GitHub marks in name, keywords, or description. |
| Version | `0.4.0` (package.json:6; manifest:4) | Agreement §3(d) | **Accurate.** Matches changelog heading `## [0.4.0] - 2026-12-29` and README badge (line 16). |
| Short description | "Markdown todos, Kanban boards, code-scanning imports, and MCP workflows for developers and AI agents." (package.json:5; manifest:6) | Participation Policies §3(a); Agreement §10(f) | **Accurate but minimal.** Every claimed capability is verified by todos 111–112. Omits all data-handling and automatic-provisioning behavior (see §8(b)(iii) and §8(d) below). Not inaccurate; incomplete. |
| License | `MIT` (package.json:8); `<License>extension/LICENSE.txt</License>` (manifest:34); `Content.License` asset (manifest:45) | Agreement §4(c); Terms of Use §1 | **Accurate.** `LICENSE.txt` ships ("Copyright (c) 2026 Jake Morgeson"). README links to it (line 226). No conflicting election of Microsoft Standard Agreement. **Gap:** no third-party notices for the 11 bundled components (todo 110 F1); README claims only "licensed under the MIT License" without mentioning bundled third-party code. |
| Repository / source / GitHub links | `https://github.com/JakeRoxs/agendo.git` (package.json:11; manifest:21,23) | Participation Policies §3(a) | **Accurate.** HTTPS, public repo exists at the tagged commit. |
| Homepage / Learn link | `https://github.com/JakeRoxs/agendo#readme` (package.json:16; manifest:25) | Participation Policies §3(a) | **Accurate.** Resolves to the packaged README content. |
| Support link | `https://github.com/JakeRoxs/agendo/issues` (package.json:14; manifest:24) | Participation Policies §3(a) (recommended support link) | **Present and accurate.** No support email disclosed; Agreement §2(a)/A3 permits Microsoft to display contact info. No obligation violated. |
| Engine | `vscode: ^1.103.0` (package.json:18; manifest:12) | Agreement §3(a) | **Accurate.** README "Development and packaging" (line 195) states "VS Code 1.103 or later" consistently. |
| Categories | `Visualization`, `Other` (package.json:20-23; manifest:8) | Exhibit A §2 | **Reasonable.** Extension provides visualization (board/canvas) and utility features; no category conflict. |
| Keywords | 9 keywords (package.json:24-34; manifest:7) | Participation Policies §3(a) | **Relevant.** `todo`, `markdown`, `tasks`, `kanban`, `task management`, `MCP`, `AI agents`, `code scanning`, `agendo`. No keyword stuffing or unrelated terms. |
| Icon | `resources/images/agendo-icon.png` (package.json:4; manifest:35,46) | Marketplace requirements | **Accurate.** PNG ships (65,064 bytes); SVG used for activity bar icon (package.json:49). Original artwork, no third-party trademark. |
| Pricing | `Content.Pricing = Free` (manifest:29) | Agreement §7 | **Accurate.** Free offering; no billing fields. |
| Extension kind | `workspace` (manifest:15) | Marketplace metadata | **Informational.** The extension provisions user-level components (`~/.agents`, `~/.copilot`), which the `workspace` kind does not contradict, but a reader cannot infer this from the kind alone. |
| `ExecutesCode` | `true` (manifest:19) | Agreement §8(d) context | **Consistent** with actual behavior; no false claim either way. |
| Markdown flavor | `GitHubFlavoredMarkdown = true` (manifest:28) | — | **Consistent.** README contains a mermaid diagram (lines 104–120) that Marketplace can render. |
| Manifest assets | package.json, readme.md, changelog.md, LICENSE.txt, icon (manifest:42-46) | Agreement §4(c) | **Complete.** All five declared assets exist in the archive. |
| Changelog | `## [0.4.0] - 2026-12-29` (changelog.md:5) | AGENTS.md release rules | **Accurate.** Heading matches extension version; `Includes` line lists skill 1.11.3 and canvas 0.1.28, both matching the bundled metadata files (`.skill-meta.json` version `1.11.3`, `.canvas-meta.json` version `0.1.28`) and the README badges (lines 17–18). |
| Screenshots | 4 images, all `docs/images/*.png` | Participation Policies §3(a) | **Accurate.** All four files exist in the repo at `63db9ed`. README discloses "The screenshots use fictional demo data" (line 76) — sample-data disclosure present. |
| Brand / trademark claims | None found | Terms of Use §10(b); Agreement §4(d) | **No violation.** No Microsoft or GitHub marks in name, description, keywords, or branding color. |
| Affiliation claims | None found | Terms of Use §10(b) | **No violation.** README states the name origin only. |

#### 2. Behavior-to-listing mapping with §8(d) assessment

Sources: todo 111 trigger-to-effect matrix and §8(d) gap assessment; todo 112 process ownership; todo 113 data-flow table. Clause: Agreement §8(d) — "Offering must not install or launch executable code on the user's environment beyond what is identified in or may reasonably be expected from the Listing Information." (Publisher Agreement text retained at `/tmp/kilo2/ms-policy/publisher-agreement.txt`, lines 491–497.)

Only behaviors that install or launch **executable code** are assessed against §8(d). Behaviors that write data files, start listeners, or watch the filesystem are not "executable code" under the clause and are assessed instead under Participation Policies §3(a) (detailed offer information must be accurate and up to date) and Agreement §10(f) (information provided is true, accurate, current, and complete). The "may reasonably be expected" limb remains an unresolved legal question (todo 108 question 3); this table does not resolve it.

| Behavior (verified) | Listing quote or omission | Assessment |
| --- | --- | --- |
| Canvas auto-installs to `~/.copilot/extensions/agendo-work-session/` on first activation, no consent (111 A3) | **Omitted.** README describes the canvas as "an interactive dashboard" (line 81) and links setup docs, but never mentions auto-provisioning or the destination path. | **§8(d) exposure.** Executable JavaScript modules are installed at user level; a reasonable reader cannot anticipate this from the listing. Whether this breaches §8(d) depends on the unresolved "expected" question. |
| Skill source update fetches component payloads from a configured HTTPS source (110 lead correction; 111 P2) | **Omitted from listing;** documented in `docs/configuration.md` (linked, not quoted). | **§8(d) exposure (conditional).** Explicit user command required, so consent exists, but destination and trust limits are not in the listing. Relevant only if a reader who never opens the linked docs is the intended audience. |
| MCP bundle copied to extension storage every activation (111 A1, 112) | **Omitted.** README says "The optional Agendo MCP connection" (line 69) — accurate about user action, silent on automatic provisioning. | **Listing-accuracy gap (§3(a)/§10(f)), not §8(d).** The extension never launches the server; the host does when the user pastes config. A copy within the extension's own storage is not "install or launch executable code on the user's environment" in the §8(d) sense. The undisclosed automatic provisioning is still an accuracy omission. |
| IPC bridge starts on a local socket every activation, default-on (111 A9) | **Omitted entirely.** No listing file mentions the bridge. | **Listing-accuracy gap (§3(a)/§10(f)).** A local listener is not executable code and does not "install or launch" anything under §8(d). Undisclosed, but not a §8(d) matter. |
| File watchers on all registered roots (111 A11) | **Omitted.** | **Listing-accuracy gap (§3(a)/§10(f)), minor.** Background behavior expected from a file-management extension but not stated; no executable code involved. |
| Config projection writes `.agendo-config.json` and `.gitignore` to todo root every activation (111 A8) | **Partially disclosed.** README "Privacy and Git" (lines 162–165) describes the gitignore behavior and default, but not the config-file write. | **Listing-accuracy gap (§3(a)/§10(f)), partial.** The most visible write is disclosed; the config projection is not. Data files, not executable code. |
| Canvas legacy migration deletes `<workspaceFolder>/.github/extensions/agendo-work-session/` (111 A6) | **Omitted.** | **Listing-accuracy gap (§3(a)/§10(f)).** File deletion in the user's workspace is not anticipated by any listing text; deletion is not "install or launch executable code". |
| `git remote get-url origin` child process during FOSSA discovery (111) | **Omitted from listing;** presumably in `docs/code-scanning.md` (linked). | **Listing-accuracy gap (§3(a)/§10(f)), minor.** User-initiated import only; a pre-installed system tool invoked with fixed arguments, not code installed by Agendo. |
| Skill destination `~/.agents/skills/agendo/` (111 P1) | **Omitted from listing;** documented in linked `docs/configuration.md`. | **Listing-accuracy gap (§3(a)/§10(f)).** Destination disclosure, not executable-code installation. Opt-in first install is correctly implied by "choose Install bundled" (README line 51). |
| Scanner credentials in VS Code SecretStorage (113) | **Disclosed.** README lines 169–170: "Agendo stores direct scanner tokens in VS Code SecretStorage." | **Accurate.** |
| SonarQube URL omitted from generated links (113) | **Disclosed.** README lines 167–169. | **Accurate.** |
| Code-scanning imports are optional, manual, retrieve existing results (113) | **Disclosed.** README lines 140–142: "Code scanning is optional and manual… An import retrieves existing results; it doesn't run a new scan." | **Accurate.** |
| MCP `import_scanning` can trigger scanner requests from an agent-host call without a per-call UI prompt (112) | **Omitted.** README line 71 says "refresh an existing scanner import" without the saved-config precondition (todo 112 M4) and without noting the agent can trigger it. | **Inaccuracy under §3(a)/§10(f).** Not false, but a listing-only reader cannot anticipate that an MCP call can initiate an external scanner request. |
| Agendo calls no AI-provider API; agent host may transmit separately (113) | **Not stated either way.** README implies agents work with Agendo but never says who transmits what. | **Omission.** Neutral, but leaves the reader unable to distinguish publisher-controlled from user-selected third parties. |
| No telemetry (113: inspected source, not proof) | **Claimed in skill docs only** (`docs/skill.md:46`), not in the listing. | **Accurate where stated;** the listing makes no telemetry claim, so nothing is false. |
| "Refresh an existing scanner import" (README line 71) | **Outdated/imprecise.** `import_scanning` returns `config_missing` without a saved config (112 M4). | **Inaccuracy** under Participation Policies §3(a) and Agreement §10(f). Minor, user-visible. |

**Reasoned assessment (engineering-level, not legal):** Two behaviors engage §8(d) on the face of the clause — canvas auto-provisioning of executable modules at user level, and the explicit source-update payload fetch. Both are omitted from the listing. The remaining automatic effects (MCP bundle copy into extension storage, IPC bridge listener, file watchers, config projection writes, legacy-migration deletion) are disclosure and accuracy omissions under Participation Policies §3(a) and Agreement §10(f), not §8(d) violations, because none of them installs or launches executable code on the user's environment. This audit records the omissions; it does not conclude that any clause was breached, and it does not infer a Microsoft rejection cause. The unresolved question is whether the undisclosed effects fall within what a reasonable reader "may reasonably be expected" to encounter (todo 108 question 3).

#### 3. §8(b)(iii) six-disclosure comparison

Clause: if the Offering accesses/collects/transmits any data, six disclosures must appear in **both** the package description and the README. Todo 108 question 2 leaves the personal-data trigger unresolved; todo 113 traced the flows. This audit compares the packaged text against the six items regardless of trigger determination:

| # | Required disclosure | Packaged description (package.json:5) | Packaged README (lines 160–170) | Result |
| --- | --- | --- | --- | --- |
| 1 | Actions/conditions triggering access | Absent | Partial: "Import Code-Scanning Todos" is user-initiated (line 140); MCP import trigger not stated | **Missing/partial** |
| 2 | Categories and scope of data | Absent | Partial: scanner findings, tokens, work logs implied but not enumerated | **Partial** |
| 3 | Use, storage, retention, sharing, third parties | Absent | Partial: SecretStorage named; retention duration and third-party recipients not stated | **Partial** |
| 4 | Destinations and jurisdictions | Absent | Absent (scanner hosts are user-configured; not named) | **Missing** |
| 5 | Whether personal data is anonymized | Absent | Absent | **Missing** |
| 6 | Other details Microsoft may request | Absent | Absent | **Missing** |

Neither the short description nor the README is a complete six-item disclosure. Todo 113 recorded the same initial comparison; this audit confirms it against the exact packaged files. **Applicability remains an unresolved legal question (todo 108 question 2), not an established violation.** The privacy-policy requirement (§8(b)(ii)) is likewise conditional and unresolved; no formal privacy policy is linked anywhere in the packaged listing (verified by grep for "privacy policy", "privacy statement", "data protection" across all four listing files: zero hits).

#### 4. Explicit results and limits: links, badges, brand, support, privacy

- **Links:** All 23 distinct link targets in the packaged README were extracted (21 external HTTPS targets plus 2 in-page anchors). Every target is HTTPS (`github.com`, `img.shields.io`, `app.fossa.io`) or an in-page anchor. No `http://` URLs. All six referenced doc files (`code-scanning.md`, `configuration.md`, `development.md`, `mcp.md`, `skill.md`, `troubleshooting.md`), `LICENSE`, and all four screenshot PNGs exist in the repo at `63db9ed`. **Limit:** link *reachability* on the live Marketplace was not checked (read-only inspection scope; no live external requests were made beyond what prior audits performed). Rewritten links use `blob/HEAD` and `raw/HEAD`, which float with the default branch — a future repo move or rename would silently break them; noted, not a 0.4.0 defect.
- **Badges:** Five shields.io badges plus one FOSSA badge. Versions in badges (extension 0.4.0, skill 1.11.3, canvas 0.1.28) match the bundled metadata files exactly. Badge image requests are Marketplace-rendered, not extension runtime (todo 113 separation). The FOSSA badge URL embeds the public project locator `git+github.com/JakeRoxs/agendo` — public information, no private address exposed. **Limit:** badge rendering on the Marketplace page was not observed.
- **Brand rights:** No Microsoft, GitHub, or third-party marks in extension name, display name, keywords, description, or gallery branding. No affiliation or endorsement claims. Terms of Use §10(b) satisfied.
- **Support:** GitHub Issues link present in both package.json (`bugs.url`) and manifest (`Links.Support`). Accurate and functional as a destination. No support email; permitted, not required. Participation Policies §3(a) "support link" recommendation satisfied.
- **Privacy:** No privacy policy or privacy statement linked or referenced in any packaged listing file. `docs/skill.md:46` claims "creates no telemetry" but that is a claim in linked docs, not a policy, and not part of the listing. Todo 113's open questions (retention duration, Settings Sync semantics, absence of `context.secrets.delete`) remain open; this audit adds no new evidence on them.

#### 5. Proposed remedies (wording only; no edits made)

Mandatory-class gaps (listing inaccuracy or required disclosure if the conditional clauses apply):

| # | Location | Proposed wording | Reason | Verification for next package |
| --- | --- | --- | --- | --- |
| R1 | README, new subsection under "Install and get started" | "On first activation Agendo copies its bundled work-session canvas to `~/.copilot/extensions/agendo-work-session/` and writes `.agendo-config.json` and `.gitignore` into your todo root. The bundled skill is only installed when you choose **Install bundled**. See the configuration guide for removal steps." | Closes todo 111 gaps 1 and 6 (canvas auto-provisioning and workspace writes). **Does not** close gap 8 (skill destination `~/.agents/skills/agendo/`) — that is addressed separately by O2. | `grep -c "agendo-work-session" extension/readme.md` ≥ 1; confirm `docs/configuration.md` documents the same paths. |
| R2 | README "Connect your agent with MCP" paragraph | "Agendo copies the MCP server into its own storage and starts a local diagnostic bridge when the extension activates. Your agent host launches the server only after you paste the configuration. Set `agendo.mcp.problems.enabled` to `false` to stop the bridge." | Closes todo 111 gap 3 and todo 112's undisclosed automatic bridge; distinguishes extension action from host action. | Grep for "bridge" in packaged README; confirm `docs/mcp.md` matches the wording. |
| R3 | README line 71 | Replace "refresh an existing scanner import" with "refresh a scanner import you set up earlier" | Fixes todo 112 M4 inaccuracy (Participation Policies §3(a), Agreement §10(f)). | Import without saved config; confirm `config_missing` and matching doc wording. |
| R4 | README "Privacy and Git" → rename "Privacy, data, and Git" | Add: "Agendo does not call any AI-provider or telemetry API. Scanner imports contact only the services you configure, using credentials you provide. Findings are stored as local Markdown until you remove them." | Gives a listing-only reader the publisher-controlled vs user-selected third-party distinction (todo 113 flow table). Only needed verbatim if §8(b)(iii) applies; harmless otherwise. | Compare each clause against todo 113's flow table; no new network endpoints introduced. |
| R5 | README Privacy section | If the §8(b)(ii) trigger is confirmed by counsel: add a privacy-policy URL and submit the policy for display. If not confirmed: add "Agendo collects no personal data and publishes no privacy policy; see the data-handling notes above." Either way, one of the two must appear. | Resolves todo 113's open question without asserting a legal conclusion. | Grep for "privacy policy" OR "no privacy policy" in packaged README; exactly one present. |
| R6 | Package root + manifest Assets | Add `THIRD-PARTY-NOTICES` listing the 11 bundled components with versions and full license texts (todo 110 F1); reference it from the README License section. | Agreement §4(b)/§6(a): permissive licenses require retaining copyright notices in redistributions. | `unzip -l <vsix> \| grep -i notice` returns the file; `grep -c 'Copyright (c)'` per bundled package ≥ 1 in that file. |

Optional clarity improvements (not compliance-mandatory):

| # | Location | Proposed wording | Reason |
| --- | --- | --- | --- |
| O1 | README "Code scanning" section | Note that `import_scanning` via MCP uses the saved configuration and requires workspace trust. | Pre-empts todo 112's "agent can trigger scanner requests" surprise. |
| O2 | README "Work with agents" | Name the skill destination: "installs to `~/.agents/skills/agendo/`". | Helps users who inspect their home directory. |
| O3 | package.json description | No change required; optionally expand to mention "local-first" if counsel confirms §8(b)(iii) applies and a short description must carry disclosure 3. | Short descriptions cannot hold six disclosures; a link to the README section is the acceptable format per todo 108's matrix note on G4. |

#### 6. Limitations

1. No live Marketplace page inspection was performed; all evidence is from the extracted canonical archive and the repo at `63db9ed`. Link reachability on the live listing is unverified.
2. Badge rendering, screenshot display, and mermaid diagram support on the Marketplace page were not observed.
3. The §8(b)(ii)/(iii) applicability determinations remain legal questions (todo 108 questions 2–3); this audit documents omissions, not conclusions.
4. No per-file content comparison of the packaged README against the repo README was re-run here; todo 110 already established byte-identity modulo link rewriting, and the link-rewrite diff was re-verified this session (only URL forms changed).
5. The "no telemetry" claim is source-inspection evidence from todo 113, not runtime proof.

## Acceptance Criteria

- [x] A field-by-field listing checklist cites the packaged content and applicable publishing requirements.
- [x] Each significant behavior maps to a quote or documented omission, with a reasoned §8(d) assessment.
- [x] Links, badges, brand rights, support and privacy details have explicit results, including any unavailable checks.
- [x] Proposed changes include location, wording, reason and the evidence needed to verify the next packaged listing.

## Resume Context

**Current state:** Listing audit complete. Field checklist, behavior mapping, disclosure comparison, and six proposed remedies recorded. No product edits. No rejection cause inferred.

**Next step:** Todo 116 consolidates findings R1–R6 and O1–O3 into the owner decision; the legal questions (todo 108 questions 2–3) must be resolved before R5's final wording is chosen.

## Work Log

### 2026-12-30 - Todo created

Captured review scope, evidence requirements and handoff steps. No compliance conclusion yet.

### 2026-12-30 - Lead review

Verified field parity between packaged and repo `package.json`, re-verified the canonical digest, and confirmed the README link-rewrite diff. All four acceptance criteria met with evidence. No listing or metadata edits made; proposed wording recorded for owner decision.