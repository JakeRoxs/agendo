---
status: completed
priority: p2
issue_id: "116"
group: "Marketplace compliance review"
tags: [marketplace, compliance, decision]
dependencies: ["108", "109", "110", "111", "112", "113", "114", "115"]
---

# Consolidate Marketplace findings and define verification before resubmission

## Problem Statement

Give the maintainer a defensible assessment of jakeroxs.agendo 0.4.0 and a prioritized remediation plan. Local results cannot establish why Microsoft rejected the submission or guarantee future approval. Keep review completion distinct from release readiness.

## Recommended Action

1. Reconcile coverage clause by clause against the verified artifact. Resolve conflicting observations by checking revision, host, settings and trigger. For each row use supported, confirmed gap, uncertain, not tested or not applicable with rationale. Keep legal interpretation, engineering recommendations and support-only unknowns distinct.
2. For each gap record priority, user impact, affected version, clause, exact path/behavior, sanitized evidence, proposed fix, owner and regression check. Consolidate overlapping findings. Identify which issues block a recommendation and which are discretionary. Do not misrepresent plausible risks as Microsoft's determination.
3. Define verification for a later authorized candidate: record commit and SHA-256, compare the full VSIX and listing to baseline, rerun affected scenarios in isolated profiles, and select npm test, npm run test:canvas, node scripts/run-native-tests.mjs, npm run test:e2e and npm run validate:assets -- <vsix> as applicable. Specify evidence needed for each gap to close; explain skips.
4. Prepare a short maintainer decision: hold, needs clarification, or ready for owner consideration. Include residual risks, unanswered questions, any publisher attestations and a sanitized factual summary suitable for support. Do not send messages, create a new publisher, upload, publish or trigger a release.

## Evidence and scope

Review only. Record findings here or link a shared review report. Cite the clause, revision, file and line or archive entry, expected versus observed result, and any limitations. Use isolated fixtures, not the project's real todos. Keep private correspondence, personal details, secrets and private service addresses out of evidence. Do not modify product behavior or publish during the review.

## Resources

- [Publisher Agreement](https://aka.ms/vsmarketplace-agreement) · [Terms of Use](https://aka.ms/vsmarketplace-ToU)
- [Publishing requirements](https://code.visualstudio.com/api/working-with-extensions/publishing-extension) · [Security and trust background](https://developer.microsoft.com/blog/security-and-trust-in-visual-studio-marketplace)
- [GitHub release](https://github.com/JakeRoxs/agendo/releases/tag/v0.4.0) — `agendo-0.4.0.vsix`, recorded SHA-256 `57bf36416819dbc171ee8a7dda0816490c7d5e7b3fa40da96e940d5cf4afd4b2`

## Acceptance Criteria

- [x] Every applicable clause links to evidence or a specific open question; missing and cancelled reviews are accounted for.
- [x] The report separates confirmed noncompliance, unresolved risks, optional improvements and unsupported rejection theories.
- [x] Each remediation has a priority and measurable follow-up verification; no unresolved blocker is labeled cleared.
- [x] The maintainer can decide next steps without the original conversation, and no external submission is made.

## Resume Context

**Current state:** Not started. Microsoft has not identified a specific violation.

**Next step:** Collect the policy matrix, baseline identity and evidence from all preceding reviews; reassess any cancelled dependencies.

## Work Log

### 2026-12-30 - Todo created

Captured review scope, evidence requirements and handoff steps. No compliance conclusion yet.

### 2026-12-30 - Consolidated assessment

This report consolidates todos 108–115. All eight dependencies completed; none cancelled or missing. Independent re-verification of the canonical artifact and load-bearing claims is recorded in §9. Six factual errors found during independent review were reconciled in this report and the source reports 108–115 were updated with the corresponding factual/citation corrections. No product code, build script, listing text or metadata was changed.

### 2026-12-30 - Independent review corrections applied

An independent review identified two decision-critical errors in this report's first pass. Both are corrected above:

1. **§8(d) was applied too broadly.** The clause's operative limb governs installing or launching executable code, not every undisclosed behavior. Of the five undisclosed automatic default-on effects, only canvas auto-provisioning remains §8(d)-relevant. The other four (MCP bundle copy into extension storage, IPC bridge listener, config data writes, legacy-migration deletion) are not §8(d) matters; neither are the undisclosed file watchers. Those four non-code effects and file watchers are listing accuracy/completeness issues under Participation Policies §3(a) and Agreement §10(f). See §4E. Explicit component payload updates also install executable code and remain §8(d)-relevant, but are user-triggered; counsel should assess them separately from activation-time provisioning.
2. **The external-process inventory was incomplete and misattributed.** Four launch sites exist across three binaries, not three sites. `git` is launched from two independent call sites with different triggers: `gitBranch.ts:25` runs automatically inside an MCP `import_scanning` call, while `commandRegistration.ts:606` runs only on explicit user action. The earlier "all inside explicitly user-initiated code-scanning imports" attribution was wrong for the first. See §8-D.

The file-family counts were also corrected (§8-F, §2): 109's breakdown summed to 83 against a stated total of 87. Correct counts: 45 out, 20 canvas, 9 skill, 5 mcp, 2 images, 4 root metadata, 2 manifest/XML.

The decision posture is unchanged. No confirmed contractual violation and no rejection cause is asserted anywhere in this report; §1.1 separates verified engineering observations from the legal characterizations they do not settle.

---

## 1. Decision

**Status: NEEDS CLARIFICATION.**

The review is complete. No confirmed contractual violation of the Publisher Agreement or Participation Policies is established by the available evidence. One **verified artifact deficiency** exists — F-1, incomplete third-party notice material — but whether that engages §4(b) as a *contractual breach* requiring Microsoft action is a legal question, not an engineering one. See §1.1. What remains undetermined overall is *legal characterization*, not engineering:

| Question | Blocks a defensible resubmission position? | Resolvable by engineering? |
| --- | --- | --- |
| 108-Q2: does the §8(b)(ii) privacy-policy trigger apply? | **Yes** — determines whether R5's wording is mandatory or optional | No — legal interpretation |
| 108-Q3: does §8(d) "install or launch executable code … beyond what is identified in or may reasonably be expected from the Listing Information" reach automatic default-on provisioning of bundled executable modules and explicit user-triggered component payload updates? | **Yes** — determines whether the two omitted executable-code behaviors are violations or prudent-practice disclosures | No — legal interpretation |
| 108-Q1: §4(c) election (MIT link vs Microsoft Standard Agreement) | No — both permitted; affects only what Listing Information states | Owner decision |
| 108-Q5: documented resubmission/appeal path for a declined initial submission | No — but determines whether resubmission is even the right action | No — Microsoft confirmation |
| Publisher-only attestations (108 §"Publisher-only attestations", 9 items) | No, but each must be confirmed by the owner | No — publisher-only |

### 1.1 What the evidence does and does not establish

§8(d)'s operative limb is narrow: the Offering must not **install or launch executable code** on the user's environment beyond what is identified in or **may reasonably be expected from** the Listing Information. It is not a general disclosure requirement.

**Verified by engineering evidence (not legal conclusions):**

- **Missing third-party copyright notices (F-1).** Ten of eleven bundled components ship with no copyright notice or license text anywhere in or alongside the archive. This is a factual observation about the artifact. Whether it breaches §4(b) as a contract term is a legal characterization this report does not make.
- **One imprecise README statement (F-2).** "Refresh an existing scanner import" omits the saved-config precondition that `import_scanning` enforces. Factual; the §3(a)/§10(f) accuracy question is legal.
- **Five undisclosed automatic effects (F-3).** Factual omissions from the listing. Their clause classification is split in §4E.

**Not established:** that any of the above is a violation of the Agreement, that any of them caused the decline, or that Microsoft relied on any of them. No review in this set identified a Microsoft trigger.

**Why not "hold":** nothing is waiting on an external event. No appeal process, no pending Microsoft response, no blocked dependency.

**Why not "ready for owner consideration":** the owner cannot state a defensible compliance position for jakeroxs.agendo 0.4.0 without resolving 108-Q2 and 108-Q3. Presenting the omissions as confirmed violations, or as confirmed non-violations, would both misrepresent the evidence.

**Escalation rule:** if counsel confirms either 108-Q2 or 108-Q3 applies, the posture escalates to **HOLD and remediate** before any resubmission, because the affected clauses would then carry confirmed noncompliance. If counsel confirms neither, the posture becomes **ready for owner consideration** with the disclosure remedies applied as prudence, not compliance.

---

## 2. Baseline and review accounting

**Canonical artifact.** GitHub release asset `agendo-0.4.0.vsix`, SHA-256 `57bf36416819dbc171ee8a7dda0816490c7d5e7b3fa40da96e940d5cf4afd4b2`, 945,878 bytes, built from commit `63db9ed66b180c2a4a6b54fd236802f785e0eb74` (HEAD of `main`) via workflow run at 00:44:54Z. Re-verified independently in this review (§9). Remote tag `v0.4.0` resolves to this commit; the local tag reference is stale.

**Local divergence.** `.artifacts/agendo-0.4.0.vsix` (SHA-256 `1a429ca0f49cd6c95e19b9e751b770c3caf903a9e9a620fce0a5094053777f34`, 945,886 bytes) was built four minutes before `63db9ed`. Exactly 2 of 87 files differ (`page.js` code style; `todo-template.md` line endings). Re-verified in this review. Not a content or security issue; a build-timing artifact. It is **not** the artifact Microsoft received.

**Canonical file-family inventory (87 total, re-counted here).** This supersedes the family breakdown in 109, which was internally inconsistent (its listed families summed to 83, not 87).

| Family | Count | Source |
| --- | --- | --- |
| `extension/out/**` | 45 | compiled TypeScript from `src/**` |
| `extension/resources/canvas/**` | 20 | canvas runtime |
| `extension/resources/skill/**` | 9 | skill docs |
| `extension/resources/mcp/**` | 5 | MCP server sources |
| `extension/resources/images/**` | 2 | icons |
| Extension root metadata (`package.json`, `readme.md`, `changelog.md`, `LICENSE.txt`) | 4 | repo root |
| Archive manifest/XML (`extension.vsixmanifest`, `[Content_Types].xml`) | 2 | generated by vsce |
| **Total** | **87** | |

**Review accounting.**

| Todo | Scope | Status |
| --- | --- | --- |
| 108 | Policy/Terms clause mapping | Completed |
| 109 | Artifact provenance and inventory | Completed |
| 110 | Bundle reviewability, licenses, dependency risk | Completed |
| 111 | Activation, filesystem effects, §8(d) disclosure gaps | Completed |
| 112 | MCP execution, agent permissions, bridge boundaries | Completed |
| 113 | Network traffic, credentials, personal data | Completed |
| 114 | Canvas/webview/command trust boundaries | Completed |
| 115 | Packaged listing vs verified behavior | Completed |
| 116 | This consolidation | This report |

No dependency was cancelled. No review was skipped. Every clause row in §3 names the review that produced its outcome, or names an open question that no review could close.

**Scope limits carried forward.** No isolated rebuild from the tag was performed (109). No live VS Code host, live Marketplace page, live scanner call, or network interception was used (111, 112, 113, 115). Evidence is source-backed at `63db9ed` plus synthetic fixtures. `npm test` (1,064 passing, extension host exit 0) was run by 113 and is carried forward; it was **not** re-run here because it is not affected by any finding in this consolidation. The two native suites that *are* affected were re-run (§9).

---

## 3. Consolidated clause status

Legend: **Supported** = verified by evidence in a completed review. **Confirmed gap** = observed omission or inaccuracy against a requirement. **Uncertain** = applicability depends on an unresolved legal question. **Not tested** = no evidence obtainable within scope. **N/A** = excluded with reason. **Publisher-only** = cannot be verified from code.

Full clause text and citations remain in `108-completed-p2-marketplace-policy.md`; this table consolidates outcomes only.

### Binding requirements with an engineering outcome

| Clause | Requirement (short) | Outcome | Evidence |
| --- | --- | --- | --- |
| §6(d) E7 | Offering submitted in reviewable form; no obfuscation/concealment | **Supported** | 110: both bundles unminified, per-module path comments, no packing; 402 of 74,060 lines >200 chars are data tables |
| §4(b) C5 | Publisher responsible for OSS license compliance | **Confirmed gap** | 110 F1: no THIRD-PARTY-NOTICES file; 10 of 11 bundled components have no surviving notice (see §8-A) |
| §8(b)(iii) G4 | Six disclosures in package description and README if any data is accessed/collected/transmitted | **Uncertain** | 115: neither file is a complete six-item disclosure; applicability unresolved (108-Q2) |
| §8(b)(ii) G3 | Privacy policy required and linked if Personal Data trigger applies | **Uncertain** | 115: zero hits for "privacy policy" across all four listing files; trigger unresolved (108-Q2) |
| §8(d) G8 | Must not **install or launch executable code** beyond what is identified in or **may reasonably be expected from** Listing Information | **Confirmed gap** (observed omission; legal characterization open) | Of the five undisclosed automatic effects, one installs executable code at user level: canvas auto-provisioning of executable modules to `~/.copilot/extensions/`. Explicit component payload updates also install executable code but are user-triggered, not automatic. The other four undisclosed effects are **not** §8(d) matters — see §4E |
| §8(d) G8 (non-code limb) | — | **Not applicable** | MCP bundle copy into the extension's own storage, the IPC bridge listener, file watchers, `.agendo-config.json`/`.gitignore` data writes, and legacy-migration deletion are none of them installing or launching executable code. Reclassified under §3(a)/§10(f) |
| §3(a) P10 | Detailed offer information accurate and up to date | **Confirmed gap** | 115: README line 71 "refresh an existing scanner import" is imprecise (112 M4) |
| §10(f) I6 | Information provided is true, accurate, current, and **complete** | **Confirmed gap** | Same as P10, plus four undisclosed non-code effects (MCP bundle copy, bridge listener, config data writes, migration deletion) that affect completeness but are not §8(d) matters |
| §3(a) P8 | Technical documentation provided or linked from listing | **Supported** | 115: all six referenced doc files exist at `63db9ed`; README links them |
| §3(a) P3(a) support link | Support link present and accurate | **Supported** | 115: `bugs.url` and manifest `Links.Support` both point to GitHub Issues |
| ToU §10(b) O9 | No Microsoft/GitHub marks or affiliation claims | **Supported** | 115: none found in name, description, keywords, or branding |
| §4(c) C6 | License terms or link in Listing Information | **Supported** | 115: MIT declared, `LICENSE.txt` shipped, README links it; no conflicting Standard Agreement election |
| Exhibit A §2 N1 | VS Code extension category | **Supported** | 108: category match confirmed |
| §1(d) P4 | Notifications marked as from publisher, not Microsoft | **Supported** (verified here) | `src/extension.ts:648-651` emits "Agendo …" text; no Microsoft branding in any user-facing string |
| §1(h) P7 | No dependency on unsupported or commercially unavailable products | **Supported** (verified here) | Declared deps are three public npm packages; only external product dependency is VS Code `^1.103.0`, a supported release |
| §6(a) E1 | Compliance with Agreement, Policies, Documentation as revised | **Supported** | 108: all three incorporated documents retrieved and current |
| §3(e) B6 | Code must remain reviewable over time | **Supported** | 110: source-to-output trail for all 87 archive entries |

### Binding requirements requiring owner/legal input

| Clause | Requirement | Status | Open question |
| --- | --- | --- | --- |
| §8(b)(ii) | Privacy policy if Personal Data trigger applies | **Uncertain** | 108-Q2 |
| §8(b)(iii) | Six disclosures if any data trigger applies | **Uncertain** | 108-Q2 |
| §8(d) | Whether "install or launch executable code … beyond what is identified in or **may reasonably be expected from the Listing Information**" reaches automatic canvas provisioning and explicit source-update payload installation | **Uncertain** | 108-Q3; assess the distinct automatic and user-triggered behaviors separately |
| §8(d) | Whether copying the MCP JS bundle into the extension's own storage is an installation on the user's environment | **Not treated as a §8(d) exposure in this engineering assessment** | The extension does not launch the bundle and the copy remains in extension storage; see §4E. Counsel may revisit if interpreting “install” differently |
| §4(b) | Whether missing third-party copyright notices (F-1) is a contractual breach or only a license-term compliance matter | **Uncertain** | 108-Q1 adjacency; see §1.1 |
| §4(c) | Which license governs customer use | **Owner decision** | 108-Q1 |
| — | Resubmission/appeal path | **No documented process** | 108-Q5 |

### Excluded with reason (108 matrix, unchanged)

B8 (§3(f) paid-removal notice), C5/D1-D2 (Codespaces), E5 (§6(c) paid support), F1-F3 (§7 billing/taxes), K4-K5 (Service Offering wind-down, API License), P6/P13 (paid offerings), N2/N3 (Catalog-Only, Service Offerings). All excluded because Agendo is a free, direct-distribution VS Code extension that is not a Service Offering.

### Not tested within scope

| Item | Why not testable |
| --- | --- |
| Live Marketplace page rendering (badges, screenshots, mermaid) | Read-only inspection scope; no external requests beyond prior audits |
| Link reachability on the live listing | Same |
| Live VS Code activation with disposable user data | 111 limitation 1; source-backed instead |
| Live scanner API calls | 112/113 limitation; code and tests instead |
| Real MCP client handshake | 112 limitation 3; synthetic fixture instead |
| `npm audit` advisories published after 2026-12-30 | Database snapshot at audit time |

### Publisher-only attestations (cannot be verified from code)

A1 (account opened/approved), A2 (no shared/compromised credentials), A4 (no prior violations), B13 (no incentivized reviews), E2 (no regulatory conflicts), I4 (no conflicting agreements; consents obtained), L1 (no controlled technology; no restricted destinations), M2 (contact designated in Portal), P15 (security reporting channel acknowledged). **All nine remain unconfirmed.** The owner must attest to each; none can be cleared by engineering evidence.

---

## 4. Findings register

Four categories, kept distinct. A finding appears in exactly one category.

### 4A. Confirmed artifact/listing gaps (contractual effect unresolved where noted)

These are observed against a requirement, with evidence. None is labeled "the rejection cause."

| ID | Clause | Finding | Affected version | Evidence |
| --- | --- | --- | --- | --- |
| **F-1** | §4(b), §6(a) | No `THIRD-PARTY-NOTICES` file ships. Ten of eleven bundled components have no surviving copyright notice or license text anywhere in or alongside the archive. The eleventh (domino) survives only as its Google LLC notice on one derived file, not as the component's own notice. Agendo's own notice does not survive either | 0.4.0 | 110 F1, re-verified here: `grep -c 'Copyright (c)'` = 0 in `server.bundle.mjs`; `out/extension.js` preserves one third-party notice and has zero Agendo copyright lines; archive contains only Agendo's own `LICENSE.txt` |
| **F-2** | §3(a) P10, §10(f) I6 | README line 71 says "refresh an existing scanner import" but `import_scanning` returns `config_missing` without a saved config | 0.4.0 | 112 M4; `src/commandRegistration.ts:1251-1256` |
| **F-3** | §8(d) **and** §3(a)/§10(f) | Five automatic, default-on effects are omitted from the listing. One is §8(d)-relevant (canvas auto-provisioning of executable modules); four are listing-completeness matters only. Component payload updates are separately §8(d)-relevant but user-triggered. See §4E for the split | 0.4.0 | 111 §"§8(d) Disclosure Gap Assessment"; 115 behavior-mapping table; independent reclassification in this report |
| **F-4** | §8(b)(iii), if applicable | Neither the package description nor the packaged README contains a complete six-item disclosure | 0.4.0 | 115 §3; 113 initial comparison. **Confirmed as an omission; applicability unresolved (108-Q2)** |
| **F-5** | §8(b)(ii), if applicable | No privacy policy is linked or referenced in any packaged listing file | 0.4.0 | 115 §4: zero grep hits for "privacy policy", "privacy statement", "data protection" across `readme.md`, `package.json`, `changelog.md`, `extension.vsixmanifest`. **Applicability unresolved** |

**Note on F-1 severity.** All 11 bundled components are permissively licensed (MIT, BSD-2, BSD-3, ISC); no copyleft appears in the runtime closure. The artifact has incomplete notice material, but whether the surviving domino notice satisfies its license and whether the omissions breach §4(b) remain legal/license-application questions. This is distinct from a copyleft or source-code disclosure issue.

### 4B. Unresolved risks

Real, evidence-backed, but not established as violations.

| ID | Risk | Why unresolved |
| --- | --- | --- |
| **R-1** | §8(d) omissions may constitute installing code beyond what Listing Information identifies | Depends on 108-Q3 legal interpretation. Applies to canvas auto-provisioning; explicit component payload updates are §8(d)-relevant but user-triggered, so they turn on whether a user-commanded fetch is "install" at all. The four remaining undisclosed automatic effects are **not** §8(d) matters and carry no such risk. 115 records the omission, not a conclusion that Microsoft relied on it |
| **R-2** | §8(b)(iii) disclosures (F-4) may be mandatory | Depends on 108-Q2. The clause applies to *any* data, not only Personal Data, so the trigger may well apply — but no review can decide that |
| **R-3** | §8(b)(ii) privacy policy (F-5) may be mandatory | Same dependency on 108-Q2 |
| **R-4** | No documented resubmission or appeal path for a declined initial submission | 108 finding: neither the Agreement, the Terms, nor the Participation Policies describe one. Whether Microsoft has an undocumented process is unknown |
| **R-5** | `import_scanning` can trigger a configured scanner API request from an agent-host call with no per-call UI prompt | 112 finding; behaviorally correct and guarded (saved config, workspace trust, manual-root refusal), but a listing-only reader cannot anticipate it |
| **R-6** | Component source updates fetch payloads, not only version metadata; no per-file hash or signature verification | 110 lead correction; 113 confirmed. Remote metadata must match the bundled version, but file integrity is unverified. Explicit user command required, so consent exists |
| **R-7** | No `context.secrets.delete` call exists; scanner-token removal and retention guidance is undocumented | 113 finding. Not an assertion about VS Code's uninstall behavior |
| **R-8** | Data retention duration for generated Markdown is unspecified; Git-tracked todos may outlive local deletion | 113 finding |
| **R-9** | Standalone canvas has no trust gate | 114 R1. By design: loopback-only bind (`server.mjs:864`) plus Host-header check (`server.mjs:833`) prevent remote access. Documented difference, not a vulnerability |
| **R-10** | No dedicated test for the hostless settings fallback | 114 R2, low severity. Fail-safe behavior (`HOSTLESS_INFO`), but untested |
| **R-11** | `validate:assets` does not compare archive contents to source | 109/110 F3. Tooling coverage gap, **not** a defect in the 0.4.0 artifact |
| **R-12** | Extension `package.json` declares `@modelcontextprotocol/sdk` and `@toon-format/toon` but neither is bundled into `extension.js` | 110 F2. Cosmetic; no license or security consequence |

### 4C. Optional improvements

Not compliance-mandatory. Apply at owner discretion.

| ID | Improvement | Source |
| --- | --- | --- |
| **O-1** | Note in README "Code scanning" that `import_scanning` via MCP uses saved configuration and requires workspace trust | 115 O1; pre-empts R-5 surprise |
| **O-2** | Name the skill destination (`~/.agents/skills/agendo/`) in README "Work with agents" | 115 O2 |
| **O-3** | Reword `docs/mcp-reference.md:44` to name the projection path rather than the VS Code setting | 112 M1; behaviorally equivalent, doc names the wrong layer |
| **O-4** | Document the absolute-interpreter-path alternative for the generated MCP config | 112 M3; `command: "node"` relies on host PATH resolution |
| **O-5** | Add a diagnostics row to the skill preferred-operations table | 112 M2; table lists 18 of 20 tools |
| **O-6** | Extend `validate:assets` to hash-compare shipped files against the source tree | R-11 closure |
| **O-7** | Note that declared extension dependencies are build-time inputs bundled into `server.bundle.mjs` | 110 F2 documentation note |
| **O-8** | Prefer pinned doc references over `blob/HEAD` / `raw/HEAD` in rewritten links | 115 limitation: floating refs break silently on repo move or rename. Not a 0.4.0 defect |

### 4D. Unsupported rejection theories

Listed so the owner does not spend effort chasing explanations the evidence cannot support. **None of these is a finding.** Each is contradicted or unevidenced.

| Theory | Status | Contradicting evidence |
| --- | --- | --- |
| "Obfuscated or concealed code triggered §6(d)" | **Contradicted** | 110: unminified esbuild output, per-module path comments, no packing, no string encryption, no source maps needed because readable originals ship alongside |
| "A known vulnerability in shipped code triggered review" | **Contradicted** | 110: `npm audit` at lockfile = 1 moderate (minimatch DoS), build-only via `glob` devDependency; module-comment grep confirms absent from both shipped bundles. No advisory affects any of the 11 shipped components |
| "Copyleft contamination triggered §4(b)" | **Contradicted** | 110: all runtime-closure licenses are MIT, BSD-2, BSD-3, or ISC. No copyleft anywhere |
| "Missing license file triggered §4(c)/ToU §1" | **Contradicted** | 115: `LICENSE.txt` ships, manifest declares it as a `Content.License` asset, README links it |
| "Trademark or affiliation claim triggered ToU §10(b)" | **Contradicted** | 115: no Microsoft or GitHub marks in name, description, keywords, or branding; no affiliation claims |
| "Undeclared native binary or shell execution triggered §8(d)" | **Contradicted** | 112: the MCP server is plain JavaScript on the host's Node runtime; no native binary, no shell interpreter. Four CLI launch sites exist (see §8-D), all inside explicitly user-initiated code-scanning imports or read-only branch detection |
| "Malware false positive from the security blog's obfuscation detector" | **No evidence either way** | The blog is non-binding context (108 §Q). Agendo's bundle is unminified and fully traceable, which is the opposite of the blog's described trigger. But no scan result was available to confirm |
| "Missing technical documentation link (P8)" | **Contradicted** | 115: all six referenced doc files exist at `63db9ed` and the README links them |
| "Remote code execution beyond documented capabilities" | **No evidence** | 112: the MCP server makes no direct network call; `import_scanning` forwards a fixed three-field request over the IPC bridge and the extension host makes the scanner call. No AI-provider API is called by Agendo |

**The honest position:** Microsoft declined without identifying a clause or file. The only documented procedures for a declined submission are community reporting, notice-and-takedown, and security-event reporting. Nothing in the documents creates a right to request review of a decline. **No review in this set identified a Microsoft trigger, and none inferred one.** The theories above are speculative and are recorded only to be excluded.

### 4E. Clause reclassification of undisclosed effects (independent review)

An independent review determined that the earlier classification of all undisclosed effects as §8(d) matters was too broad. §8(d)'s operative limb is narrow: it governs **installing or launching executable code**, not every undisclosed behavior.

The five undisclosed automatic, default-on effects, reclassified:

| Undisclosed effect | Installs/launches executable code? | Correct clause | Classification |
| --- | --- | --- | --- |
| Canvas auto-provisioning of executable modules to `~/.copilot/extensions/agendo-work-session/` | **Yes** — copies 19 JS/MJS modules the Copilot host later loads | §8(d) | §8(d)-relevant, subject to 108-Q3 |
| MCP bundle copy into the extension's own storage | No — the extension never launches it; the agent host does, after the user pastes config | §3(a)/§10(f) | Listing completeness issue, **not** a confirmed violation |
| IPC bridge listener (local Unix socket / named pipe) | No — a listener, not an executable install | §3(a)/§10(f) | Listing completeness issue, **not** a confirmed violation |
| Config-projection writes (`.agendo-config.json`, `.gitignore`) | No — data files, not code | §3(a)/§10(f) | Listing completeness issue, **not** a confirmed violation |
| Legacy-migration deletion of a project-level directory | No | §3(a)/§10(f) | Listing completeness issue, **not** a confirmed violation |

Two further undisclosed effects fall outside the five but are classified the same way:

| Undisclosed effect | §8(d)-relevant? | Correct clause |
| --- | --- | --- |
| File watchers on all registered roots | No | §3(a)/§10(f) — completeness |
| Explicit component payload updates (`updateSkill`/`updateCanvas`) | **Yes** — fetches and writes executable module payloads, but requires an explicit user command | §8(d), subject to 108-Q3 |

**Consequence.** Of the five undisclosed automatic effects, exactly one remains §8(d)-relevant. The other four are potential listing accuracy/completeness issues under Participation Policies §3(a) and Agreement §10(f), which require information to be "accurate and up to date" and "true, accurate, current, and complete." Those clauses are about disclosure quality, not about executable code. No legal conclusion is drawn; the reclassification is engineering-level and depends on 108-Q3 for the §8(d) items.

**This supersedes** the classification in 111's §"§8(d) Disclosure Gap Assessment" and in 115's behavior-mapping table, both of which previously labeled all five automatic effects as §8(d) matters. The source reports now reflect the same narrow classification.

---

## 5. Prioritized remediation plan

Priority key: **P1** = blocks a defensible compliance position; **P2** = required only if a conditional clause is confirmed applicable; **P3** = listing accuracy, recommended; **P4** = optional clarity.

| ID | Priority | Owner | Remedy | Measurable verification |
| --- | --- | --- | --- | --- |
| **D-1** | P1 | Owner + counsel | Resolve 108-Q2 (§8(b)(ii)/(iii) applicability) and 108-Q3 (§8(d) narrow limb: assess both automatic canvas provisioning and explicit source-update payload installation against "install or launch executable code … beyond what is identified in or may reasonably be expected from the Listing Information") in writing | Written legal opinion on file, dated, naming both questions and distinguishing the two §8(d) triggers. Without it, F-4/F-5 cannot be classified and R-1 stays open |
| **D-2** | P1 | Owner | Confirm all nine publisher-only attestations (108 §"Publisher-only attestations") | Nine signed attestations, one per item, each naming the clause |
| **D-3** | P1 | Maintainer | Add `THIRD-PARTY-NOTICES` generated at build time, listing all 11 bundled components with exact versions and full license texts; reference it from the README License section | `unzip -l <vsix> \| grep -i notice` returns the file; `grep -c 'Copyright (c)' THIRD-PARTY-NOTICES` ≥ 1 per bundled package (11 entries expected) |
| **D-4** | P1 | Maintainer | Disclose all five undisclosed automatic default-on effects in the README. One is §8(d)-relevant per §4E; four are listing-completeness matters under §3(a)/§10(f). All five still need disclosure because §10(f) requires completeness | Three independent terms must each be present: `grep -c 'agendo-work-session' extension/readme.md` ≥ 2 **and** `grep -ic 'bridge' extension/readme.md` ≥ 1 **and** `grep -ic 'agendo-config.json' extension/readme.md` ≥ 1. See §8-E for why a single-term check is insufficient |
| **D-5** | P2 | Maintainer + counsel | Apply the §8(b)(iii) and §8(b)(ii) outcomes from D-1 independently. If §8(b)(iii) applies, put all six data-handling disclosures in both the package description and README. Separately, if §8(b)(ii) applies, provide and link a privacy policy; a no-policy statement does not substitute for §8(b)(iii)'s six disclosures | Counsel's written outcome names each trigger separately. If §8(b)(iii) applies, verify all six items in both packaged fields. If §8(b)(ii) applies, verify a policy URL in the listing; otherwise document that the trigger was not met, without treating that as closure of §8(b)(iii) |
| **D-6** | P2 | Maintainer | Fix README line 71 wording: "refresh a scanner import you set up earlier" | `grep -c 'refresh an existing scanner import' extension/readme.md` = 0; `grep -c 'set up earlier' extension/readme.md` = 1 |
| **D-7** | P3 | Maintainer | Add the saved-config precondition note for `import_scanning` (112 M4) | Doc grep for the precondition wording; behavioral check: import without saved config returns `config_missing` |
| **D-8** | P3 | Maintainer | Document the `node` PATH dependency and the absolute-path alternative (112 M3) | `grep -c 'absolute' docs/mcp.md` ≥ 1 |
| **D-9** | P3 | Maintainer | Add the diagnostics row to the skill preferred-operations table (112 M2) | Table lists 20 of 20 tools; `grep -c 'get_problems' resources/skill/SKILL.md` ≥ 1 in the table region |
| **D-10** | P3 | Maintainer | Reword `docs/mcp-reference.md:44` to name the projection path (112 M1) | `grep -c 'agendo-config.json' docs/mcp-reference.md` ≥ 1 |
| **D-11** | P4 | Maintainer | Add test for the hostless settings fallback (114 R2) | New test asserts `renderSettingsPage` output contains `host: { extensionHost: false }`; suite count increases by 1 |
| **D-12** | P4 | Maintainer | Extend `validate:assets` to hash-compare shipped files against source (110 F3) | Run against both 109 archives after the fix; the divergent local archive must **fail** |
| **D-13** | P4 | Maintainer | Optional clarity items O-1 through O-8 | Each has its own grep/doc check listed in §4C |

**Blocking vs discretionary.** D-1, D-2, D-3, D-4 block a defensible compliance position. D-5 and D-6 are conditional on D-1. D-7 through D-13 are discretionary. **No item in this table is labeled cleared.** Every P1 item requires the owner or counsel to act; none can be closed by engineering evidence alone.

---

## 6. Verification plan for a later authorized candidate

To be executed only after the owner authorizes a new build. This is a plan, not a record of work performed.

### 6.1 Identity capture

1. Record `git rev-parse HEAD` and the full commit SHA.
2. Build with the documented toolchain (Node 24, `npm ci`, `npx @vscode/vsce@3.6.2 package`, avoiding the force-install build task).
3. Record the new SHA-256 and byte size. **Both must differ from the 0.4.0 baseline**; identical output would mean no change was made.
4. Record the build command, toolchain versions, and the advisory-database date.

### 6.2 Baseline comparison

5. Extract both archives. Compare per-file digests. Expect differences **only** in files touched by the accepted remedies; every other file must be byte-identical to the 0.4.0 release.
6. Diff the packaged `package.json` against the repo `package.json` at the new commit; all key fields must be identical.
7. Diff the packaged README against the repo README; the only permitted differences are vsce link rewrites.
8. Confirm the archive inventory is still 87 files (or the documented new count), with no duplicate paths and no zip integrity errors.

### 6.3 Gap-closure evidence

| Gap | Evidence required to close it |
| --- | --- |
| F-1 (D-3) | `THIRD-PARTY-NOTICES` present in the archive; 11 component entries with versions; full license texts |
| F-2 (D-6) | Packaged README contains the corrected wording and not the old one |
| F-3 (D-4) | All five effects named in the packaged README with destination paths and controlling settings; canvas auto-provisioning named explicitly as an executable-module install |
| F-4 (D-5) | If §8(b)(iii) applies, all six required items appear in both the package description and packaged README |
| F-5 (D-5) | If §8(b)(ii) applies, a privacy policy is provided and linked; if not, document the counsel-confirmed non-applicability separately from F-4 |
| R-11 (D-12) | `validate:assets` fails against the divergent local archive from 109 |
| R-12 (O-7) | Module-comment grep on `out/extension.js` still shows only `turndown` and `@mixmark-io/domino` |

### 6.4 Test selection

| Suite | Command | Run when |
| --- | --- | --- |
| Extension and TypeScript | `npm test` | Always — covers the settings, config projection, and component-manager behavior that D-4 changes |
| Canvas | `npm run test:canvas` | Always if any canvas or listing wording changed; 535 tests, 76 suites |
| MCP / shared standalone | `node scripts/run-native-tests.mjs` | Always if `resources/mcp/**` changed; 162 tests, 14 suites |
| Browser / native TreeView | `npm run test:e2e` (canvas), `AGENDO_UI_E2E=1 npm test` (TreeView) | Only if a rendered surface changed |
| Assets | `npm run validate:assets -- <vsix>` | Always |

**Skips and why.** `test:e2e` is skipped unless a rendered surface changed, because D-3 through D-6 are text and packaging changes that cannot alter browser behavior. The TreeView E2E gate is skipped for the same reason. If D-12 lands, `validate:assets` becomes a blocking gate rather than informational.

### 6.5 Isolated-profile scenarios

Rerun in disposable VS Code user data, extension directories, home, and synthetic workspaces (never the project's real `docs/todos/`):

1. **First activation, empty window.** Assert canvas provisions to `~/.copilot/extensions/agendo-work-session/`, MCP bundle copies to extension storage, IPC bridge listens, config projection writes `.agendo-config.json` and `.gitignore`.
2. **Second activation, idle reload.** Assert idempotency: no duplicate writes, equal-version canvas untouched.
3. **Opt-in and decline.** Skill first install requires the explicit command; declining leaves no install.
4. **Disabled setting.** `agendo.mcp.problems.enabled = false` stops the bridge and keeps the config listener.
5. **Update over locally edited assets.** Equal-version complete install preserves user edits; incomplete install repairs.
6. **Disable and uninstall.** Record what survives; document the absence of `deactivate()` cleanup for `~/.agents/skills/` and `~/.copilot/extensions/`.
7. **Restricted workspace and multi-root.** Code-scanning import refuses; per-root isolation holds with repeated IDs.
8. **Remote/web host.** IPC bridge refuses to listen (`isLocalDesktopHost()`).

### 6.6 Evidence record

For each scenario: before/after filesystem snapshots, the controlling setting and its default, the trigger, the destination path by category, the overwrite policy, and the user-visible explanation. Never persist tokens, private service URLs, raw diagnostics, or real scanner evidence.

---

## 7. Sanitized support summary

Draft for the owner's use. **Not sent.** No message was composed, no support contact was made, and no publisher was created.

> **Subject:** Marketplace submission for Agendo 0.4.0 — factual summary of a local compliance review
>
> We submitted `jakeroxs.agendo` version 0.4.0 as a free, MIT-licensed VS Code extension. The submission was declined. No specific clause or file was identified in the response.
>
> We completed an internal review of the submitted artifact and its documentation against the Publisher Agreement (effective October 2026), the Marketplace/NuGet Terms of Use (last updated December 2026), and the Participation Policies (last updated June 2021). We are reporting our findings so that you can confirm whether any of them relate to the decline.
>
> **Artifact identity.** The submitted archive was built from commit `63db9ed` on `main`. SHA-256: `57bf36416819dbc171ee8a7dda0816490c7d5e7b3fa40da96e940d5cf4afd4b2`. 87 files, no duplicate paths, no zip integrity errors.
>
> **Reviewability (§6(d)).** Both shipped bundles are esbuild output without `--minify`, with per-module path comments preserving provenance. No source maps are shipped because readable originals ship alongside. Of 74,060 total lines across both bundles, 402 exceed 200 characters; all are data tables or generated schemas, not concealment. We found no obfuscated, encrypted, or packed code.
>
> **Licensing (§4(b)).** Eleven third-party components are bundled at runtime. All are permissively licensed (MIT, BSD-2, BSD-3, ISC); no copyleft license appears in the runtime closure, so no reciprocal-distribution obligation is triggered. However, the archive ships only the publisher's own `LICENSE.txt`. No `THIRD-PARTY-NOTICES` file is included, and copyright notices for ten of the eleven bundled components do not survive bundling. We verified this observation against the shipped artifact; whether it constitutes a breach of §4(b) or only of the individual component licenses is a legal question we have not resolved. We are adding a generated notices file regardless, since retaining notices is required by the component licenses in any case.
>
> **Dependencies.** `npm audit` at the release lockfile reports one moderate advisory (minimatch, superlinear compile-time CPU DoS). It enters only through a devDependency used by test scripts and is absent from both shipped bundles, verified by module-origin grep. No advisory affects any shipped runtime component.
>
> **Security and execution (§8(d)).** The extension executes in the VS Code extension host. The bundled MCP server is plain JavaScript run by the agent host's own Node runtime; the extension never launches it. The MCP server makes no direct network call. Four external CLI launch sites exist across three binaries: `git symbolic-ref` (read-only branch detection, runs automatically inside an MCP `import_scanning` call), `git remote get-url origin` (FOSSA project discovery), `gh` (CodeQL), and `sonar` (SonarQube). The last three are inside explicitly user-initiated code-scanning imports; the first is not gated on a user gesture, is read-only, and uses fixed arguments.
>
> **Documentation gaps we identified and are correcting.** The listing omits five automatic, default-on effects. One concerns executable code and we treat it as relevant to §8(d): the bundled work-session canvas is auto-provisioned to a user-level directory. The other four are listing-completeness matters rather than §8(d) matters: the MCP server bundle is copied into the extension's own storage, a local diagnostic bridge starts on activation, configuration files are projected into the todo root, and a legacy project-level directory is deleted during migration. We are disclosing all five regardless, because §10(f) requires listing information to be complete. Separately, the explicit component-update commands fetch executable module payloads, which we also treat as §8(d)-relevant. The README contains one imprecise statement about scanner import refresh, which we are correcting.
>
> **Questions we would appreciate guidance on.** (1) Does the decline relate to any specific clause? (2) Is there a documented resubmission or review-request process for a declined initial submission? The three incorporated documents describe community reporting, notice-and-takedown, and security-event reporting, but no appeal path for a declined publisher submission. (3) Which of the recommended listing fields does the Marketplace require versus merely recommend?
>
> **Publisher attestations we can provide on request.** Account ownership and approval, credential hygiene, no prior violations, no incentivized reviews, no regulatory conflicts, no conflicting third-party agreements, no controlled technology or restricted destinations, designated portal contact, and acknowledgment of the security-reporting channel.

---

## 8. Conflicts with source reports

Six factual errors were found by independent re-verification. This section records the basis for the corrections; the corresponding corrections have since been applied to the source reports 109–115, and the policy-matrix wording/statuses were updated in 108. The source reports and this consolidation now use the same corrected inventory, counts, and clause distinctions.

The basis for every correction below is the independent audit's own observations, recorded in §9, not the source reports' claims.

### A. Todo 110 F1 — wrong characterization of surviving notices

**Reported:** "`grep -c 'Copyright'` returns 0 hits in `server.bundle.mjs` (esbuild strips license comments) and the extension bundle contains only its own copyright line."

**Observed:** `grep -ic 'copyright'` on `server.bundle.mjs` = 0 (correct). But on `out/extension.js` it is **1**, and `grep -c 'Copyright (c)'` = **0**. The single surviving notice is the third-party one:

```
/*! Bundled license information:

@mixmark-io/domino/lib/style_parser.js:
  (**
   * @license
   * Copyright Google LLC All Rights Reserved.
   *
   * Use of this source code is governed by an MIT-style license that can be
   * found in the LICENSE file at https://angular.io/license
   *)
*/
```

**Resolution:** esbuild preserved one legal-comment block in the extension bundle and none in the MCP bundle. The extension bundle contains **no** Agendo copyright line and **one** third-party notice (`@mixmark-io/domino`, Google LLC). No `THIRD-PARTY-NOTICES` file ships; 10 of 11 bundled components have no surviving component notice or license text. The notice's sufficiency under the relevant license remains an open legal/license-application question. The source report was corrected to distinguish this artifact fact from a legal conclusion.

### B. Todo 112 M2 — wrong tool count

**Reported:** the skill preferred-operations table "lists 16 tools."

**Observed:** the table's preferred-operation column names **18** tools. Total registered tools is 20; the two absent are `get_problems` and `list_diagnostic_bridges`. 18 + 2 = 20, which is consistent with the report's own substance.

**Resolution:** the count is 18, not 16. The finding's substance is unaffected. D-9's verification now checks for 20 of 20.

### C. Todo 115 — wrong badge and link counts

**Reported:** "Six shields.io badges plus one FOSSA badge" and "All 24 distinct link targets in the packaged README were extracted."

**Observed:** **five** shields.io badge images plus one FOSSA badge = **six badges total**. Distinct link targets = **23** (21 external HTTPS + 2 in-page anchors).

**Resolution:** todo 115 overcounted on both. The README carries six badges, of which five are shields.io and one is FOSSA — not "six shields.io plus one FOSSA." The distinct link-target count is 23, not 24. Both are counting errors with no compliance consequence, but the §7 support summary quotes the corrected numbers so the owner does not repeat them.

### D. External-process launch inventory — four sites, not three

**Reported (111):** "No other external process launches were found in the codebase. The `exec` import in `commandRegistration.ts` is only used for `git remote get-url origin` during FOSSA discovery."

**Reported (112):** "The only child-process launches in the extension are `git` (branch detection, `git remote get-url origin`), `gh` (GitHub CLI for CodeQL), and `sonar` (SonarQube CLI) — all inside explicitly user-initiated code-scanning imports."

**Observed:** four launch sites exist, across three binaries. The phrase "only `git`/`gh`/`sonar`" is accurate about *binaries* but obscures that `git` is launched from two independent call sites with different triggers.

| # | Site | Binary / args | Trigger | User-initiated? |
| --- | --- | --- | --- | --- |
| 1 | `src/todos/gitBranch.ts:25` | `git symbolic-ref --short HEAD` | Headless MCP scanner-import path, via `selectMcpImportBranch` (`commandRegistration.ts:1155`); read-only branch detection with 10 s timeout | No — runs automatically inside an MCP `import_scanning` call |
| 2 | `src/todos/codeScanningService.ts:707` | `gh` (GitHub CLI) | Explicit CodeQL import or refresh | Yes |
| 3 | `src/todos/codeScanningService.ts:883` | `sonar` (SonarQube CLI) | Explicit SonarQube import or refresh; 120 s timeout | Yes |
| 4 | `src/commandRegistration.ts:606` | `git remote get-url origin` | FOSSA project discovery during explicit import; 10 s timeout | Yes |

**Resolution:** todo 112's binary list is accurate but its trigger attribution ("all inside explicitly user-initiated code-scanning imports") is wrong for site 1, which runs automatically inside an MCP tool call with no per-call UI prompt. Todo 111's inventory is incomplete. This report uses the four-site table above. No compliance consequence for any site, but the disclosure wording must not understate the launch surface or misattribute site 1's trigger.

**Note:** site 1 is the only launch site not gated on a user gesture. It is read-only and fixed-argument (the branch name is never interpolated into the command), and the caller falls back to the saved import configuration when detection returns `undefined`.

### E. Todo 115 R1 — non-discriminating verification criterion

**Reported:** verify D-4-equivalent wording with `grep -c "agendo-work-session" extension/readme.md` ≥ 1.

**Observed:** the packaged README **already** contains that string once, in a screenshot filename (`docs/images/agendo-work-session.png`, line 87). The proposed check would pass whether or not the remedy was applied.

**Resolution:** D-4's verification in §5 now requires three independent terms with a count of ≥ 2 for the canvas term, so a screenshot filename alone cannot satisfy it. This is the kind of false-positive check the "measurable verification" criterion exists to prevent.

### F. Todo 109 — file-family counts did not sum to the stated total

**Reported:** families listed as `extension/out/**` (44), canvas (19), skill (7), mcp (5), images (2), root metadata (4), manifest/XML (2).

**Observed:** the listed families sum to **83**, but the stated total is 87. The correct per-family counts, re-counted against the extracted canonical archive, are:

| Family | 109 reported | Actual |
| --- | --- | --- |
| `extension/out/**` | 44 | **45** |
| `extension/resources/canvas/**` | 19 | **20** |
| `extension/resources/skill/**` | 7 | **9** |
| `extension/resources/mcp/**` | 5 | 5 |
| `extension/resources/images/**` | 2 | 2 |
| Extension root metadata | 4 | 4 |
| Archive manifest/XML | 2 | 2 |
| **Total** | 83 (vs stated 87) | **87** |

**Resolution:** the total of 87 is correct and was independently confirmed (`find . -type f | wc -l` = 87). Three family counts were wrong. The corrected breakdown is recorded in §2 and used throughout this report. No compliance consequence — the total and the digest were both correct — but the family breakdown must not be quoted from 109.

### Non-conflicts noted

- **108-Q6 (digest mismatch)** was open when 108 was written and is resolved by 109. The 108 matrix still lists it; 109 supersedes it.
- **108 matrix "Pending" outcomes** for clauses owned by 110, 113, and 115 are stale. Those reviews completed afterward; §3 consolidates the final outcomes.
- **113's `npm test` total (1,064 passing)** is carried forward, not re-run here. It is not affected by any finding in this consolidation.
- **110's "402 of 74,060 lines >200 chars"** re-verified exactly. **110's "11 bundled components"** re-verified exactly (9 in the MCP bundle, 2 in the extension). **112's "20 tools"** re-verified exactly. **114's "535 canvas tests"** and **112's "162 MCP tests"** re-run and confirmed.
- **113's "no `context.secrets.delete` call"** re-verified: zero hits across `src/` and `resources/`.
- **113's "no telemetry"** re-verified as an inspected-source result; the only "telemetry" hits in the repo are claims in skill documentation, not implementations.

---

## 9. Independent re-verification performed here

Commands run read-only against the extracted canonical release tree and the repository at `63db9ed`. No product file was modified.

```
sha256sum agendo-0.4.0-release.vsix
# 57bf36416819dbc171ee8a7dda0816490c7d5e7b3fa40da96e940d5cf4afd4b2  ✓ matches recorded digest

unzip -qo agendo-0.4.0-release.vsix && find . -type f | wc -l
# 87  ✓ total matches todo 109; per-family counts corrected (§8-F)

find extension/out -type f | wc -l          # 45  (109 said 44)
find extension/resources/canvas -type f | wc -l   # 20 (109 said 19)
find extension/resources/skill -type f | wc -l     # 9  (109 said 7)
find extension/resources/mcp -type f | wc -l       # 5  ✓
find extension/resources/images -type f | wc -l    # 2  ✓
find extension -maxdepth 1 -type f | wc -l          # 4  ✓
find . -maxdepth 1 -type f | wc -l                  # 2  ✓

diff -rq <local .artifacts build> <release asset>
# exactly 2 files differ: page.js, todo-template.md  ✓ matches todo 109

grep -oE 'node_modules/(@[a-z0-9._-]+/)?[a-zA-Z0-9._-]+' out/extension.js | sort -u
# node_modules/@mixmark-io/domino, node_modules/turndown  (2 components)

grep -oE 'node_modules/...' resources/mcp/server.bundle.mjs | sort -u
# 9 components: @modelcontextprotocol/sdk, zod, ajv, ajv-formats,
#   fast-deep-equal, fast-uri, json-schema-traverse, zod-to-json-schema, @toon-format/toon

cat out/extension.js resources/mcp/server.bundle.mjs | wc -l
# 74060  ✓ matches todo 110
awk 'length>200' <both bundles> | wc -l
# 402  ✓ matches todo 110 exactly

for t in <20 tool names>; do grep -c "\"$t\"" server.bundle.mjs; done
# all 20 present  ✓ matches todo 112

grep -ic 'privacy policy\|privacy statement\|data protection' <4 listing files>
# 0  ✓ matches todo 115
grep -ic 'bridge' readme.md
# 0  ✓ confirms the undisclosed bridge
grep -c 'agendo-work-session' readme.md
# 1  — screenshot filename only, not a disclosure  (§8-E)

grep -rn 'secrets\.delete' src/ resources/
# no matches  ✓ matches todo 113
grep -rn 'fetch(' resources/mcp/*.mjs | grep -v test
# no matches  ✓ MCP server makes no direct network call
grep -c 'sourceMappingURL' <both bundles>
# 0  ✓ no source maps
find <archive> -name '*.map' | wc -l
# 0  ✓ .vscodeignore excludes out/**/*.map and **/*.map

node --test resources/mcp/test/*.test.mjs
# tests 162, suites 14, pass 162, fail 0, exit 0  ✓ matches todo 112
node /tmp/kilo2/todo112/fixture.mjs
# 10/10 passed, exit 0  ✓ matches todo 112
node --test resources/canvas/agendo-work-session/test/*.test.mjs
# tests 535, suites 76, pass 535, fail 0, exit 0  ✓ matches todo 114

npm audit --json
# total 1: minimatch moderate (GHSA-p9q2-3w37-w9wr), build-only  ✓ matches todo 110

grep -oE 'registerRootTool|server.registerTool' resources/mcp/server.mjs
# 20 unique tool names  ✓ matches todo 112
```

Component versions in the shipped register were cross-checked against `package-lock.json` at `63db9ed`: all eleven match exactly (`@modelcontextprotocol/sdk` 1.32.3, `zod` 4.6.7, `ajv` 8.20.0, `ajv-formats` 3.0.1, `fast-deep-equal` 3.1.3, `fast-uri` 3.1.9, `json-schema-traverse` 1.0.0, `zod-to-json-schema` 3.25.2, `@toon-format/toon` 4.4.0, `turndown` 7.2.5, `@mixmark-io/domino` 2.2.0).

Setting defaults cited by 111 and 112 were verified against `package.json`: `agendo.mcp.problems.enabled` = `true`, `agendo.mcp.resultFormat` = `"toon"`, `agendo.sessions.enabled` = `true`, `agendo.gitignoreTodos` = `true`, `agendo.skillUpdateCheck` = `true`.

**Not re-run:** `npm test` (extension suite, 1,064 passing per 113) and `npm run validate:assets`. Neither is affected by any finding in this consolidation; both are scheduled in §6.4 for the next candidate.

---

## 10. Residual risks after this review

1. **No legal determination was made anywhere in this review set.** Todos 111, 112, 113, 114, and 115 each explicitly deferred the §8(b)(ii), §8(b)(iii), and §8(d) questions. This consolidation cannot resolve them either. They remain the single largest gap between "review complete" and "defensible compliance position."
2. **Nine publisher-only attestations are unconfirmed.** No engineering evidence can close them.
3. **No isolated rebuild from the tag was performed.** The released artifact was verified by digest and by content comparison against a local build of the same commit, but the release pipeline itself was not independently reproduced.
4. **No live Marketplace inspection.** Link reachability, badge rendering, and screenshot display on the live listing page are unverified.
5. **`npm audit` reflects the advisory database as of 2026-12-30.** Later advisories are not covered.
6. **The "no telemetry" claim is source inspection, not runtime proof.** No network interception was performed.
7. **Participation Policies staleness (108-Q4).** The incorporated document is dated June 2021 and the CDN path has not changed. Whether a newer version exists is unknown.
8. **Retention, Settings Sync, and downstream host/provider processing** remain outside Agendo's control and unestablished.
9. **Source-report corrections are complete.** The process inventory, §8(d) classification, artifact counts, bundle-notice description, MCP citations, and listing counts were corrected in 109–115; 108's incorporation citation, §8(d) quote, and stale matrix context were also updated. `git diff --check` is clean. The review remains a documentation audit, not legal advice or an inference about Microsoft's reason.

---

## 11. Limitations of this consolidation

1. This report synthesizes eight prior reviews; it adds independent re-verification of load-bearing claims (§9) but does not re-derive their conclusions.
2. No new runtime observation was performed. The two native suites were re-run only to confirm the counts cited by 112 and 114.
3. The six conflicts in §8 were found by spot-checking specific numeric and grep-based claims. Other claims in the source reports were verified where they bear on a decision, but not exhaustively. The source reports were updated to address the identified conflicts; this does not constitute an exhaustive independent re-audit of every statement.
4. No legal opinion was obtained. §1's "needs clarification" status is an engineering judgment about what the evidence can and cannot support.
5. The sanitized support summary in §7 is a draft. It has not been reviewed by counsel and makes no compliance assertion; it reports findings and asks questions.

## Acceptance Criteria

- [x] Every applicable clause links to evidence or a specific open question; missing and cancelled reviews are accounted for. (§2 accounting table; §3 clause table with named review owner or open question per row)
- [x] The report separates confirmed noncompliance, unresolved risks, optional improvements and unsupported rejection theories. (§4A, §4B, §4C, §4D; clause reclassification in §4E)
- [x] Each remediation has a priority and measurable follow-up verification; no unresolved blocker is labeled cleared. (§5 with P1–P4 and a grep or count per item; explicit "no item is labeled cleared" statement)
- [x] The maintainer can decide next steps without the original conversation, and no external submission is made. (§1 decision table; §7 draft summary marked not sent; no publish, release, or support action taken)

## Resume Context

**Current state:** Consolidation and source-report corrections are complete. Decision is **needs clarification**, pending legal questions (108-Q2 and 108-Q3) and nine publisher-only attestations. The final reports distinguish observed artifact/listing gaps from unresolved legal characterizations. No product code, build script, listing text, or metadata was modified.

**Next step:** Owner resolves 108-Q2 and 108-Q3 and confirms the nine attestations. Then execute §6 against a newly authorized candidate build. No external submission has been made or planned.
