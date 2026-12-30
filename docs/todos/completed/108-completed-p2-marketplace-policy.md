---
status: completed
priority: p2
issue_id: "108"
group: "Marketplace compliance review"
tags: [marketplace, compliance, policy]
dependencies: []
---

# Map Microsoft Marketplace requirements to Agendo review evidence

## Problem Statement

Microsoft declined jakeroxs.agendo 0.4.0 without identifying a clause or file. The first support message described a block/removal; the latest explicitly says no action against the publisher and declines further details. This is a first publication attempt, not a verified badge application. Establish what applies to a free, MIT-licensed VS Code extension without inferring a detection, a waiver or approval.

## Recommended Action

1. Start with the Publisher Agreement (October 2026 when supplied) and Marketplace/NuGet Terms of Use (December 2026 when supplied). Compare revisions if the live links change. Follow incorporated Participation Policies, documentation and product-specific rules. Record inaccessible or superseded material rather than silently substituting it.
2. Inventory publisher eligibility and accuracy (§2), submission/update and continuing obligations (§3), rights and hosted use (§§4–5), general requirements, support and reviewability (§6), commercial terms (§7), privacy/security (§8), warranties (§10) and remaining applicable provisions. Check the Terms separately for permitted use, content, access, branding and distribution. Distinguish rules for publishers from rules for users, paid offers, NuGet and optional verification.
3. Build a table: source/version, clause and short paraphrase, applicability and rationale, affected feature, evidence needed, assigned review, outcome. Include obligations only the publisher can attest to; request confirmation without collecting personal documents. Flag questions requiring legal interpretation.
4. Distinguish binding requirements from VSCE checks, security blog descriptions and prudent engineering practices. Check whether the documents actually describe resubmission, notice or appeal options for a refused initial submission. Do not infer permission from silence.

## Evidence and scope

Review only. Record findings here or link a shared review report. Cite the clause, revision, file and line or archive entry, expected versus observed result, and any limitations. Use isolated fixtures, not the project's real todos. Keep private correspondence, personal details, secrets and private service addresses out of evidence. Do not modify product behavior or publish during the review.

## Resources

- [Publisher Agreement](https://aka.ms/vsmarketplace-agreement) · [Terms of Use](https://aka.ms/vsmarketplace-ToU)
- [Publishing requirements](https://code.visualstudio.com/api/working-with-extensions/publishing-extension) · [Security and trust background](https://developer.microsoft.com/blog/security-and-trust-in-visual-studio-marketplace)
- [GitHub release](https://github.com/JakeRoxs/agendo/releases/tag/v0.4.0) — `agendo-0.4.0.vsix`, recorded SHA-256 `57bf36416819dbc171ee8a7dda0816490c7d5e7b3fa40da96e940d5cf4afd4b2`

## Acceptance Criteria

- [x] Each applicable requirement has a citation, evidence request and review owner; exclusions have a reason.
- [x] The matrix explicitly covers §6(d) reviewability and §8(b–d) privacy, data protection and expected execution, with the §1 definition of Listing Information.
- [x] Unclear obligations, unavailable documents and publisher-only confirmations are separated from engineering findings.
- [x] The next reviewer can locate the matrix and identify remaining coverage without access to the support thread.

## Resume Context

**Current state:** Policy/Terms mapping complete for the three incorporated documents and the non-binding security blog. The clause matrix below is the primary artifact. Its "Pending" outcomes for clauses owned by 109–115 were resolved by those reviews and consolidated in todo 116 §3; this matrix is retained as the clause-to-requirement mapping, not a live status record. Open questions 2 and 3 remain unresolved.

**Next step:** Owner resolves open questions 2 and 3 and confirms the nine publisher-only attestations. See todo 116 for the consolidated decision.

## Work Log

### 2026-12-30 - Todo created

Captured review scope, evidence requirements and handoff steps. No compliance conclusion yet.

### 2026-12-30 - Source retrieval and clause mapping

**Sources retrieved (accessed 2026-12-30):**

| Document | Revision | Pages | CDN asset path | Fetch URL |
| --- | --- | --- | --- | --- |
| Publisher Agreement | Effective October 2026 | 14 | `M283_20261213.2` | `https://aka.ms/vsmarketplace-agreement` → `cdn.vsassets.io/.../Visual-Studio-Marketplace-Publisher-Agreement.pdf` |
| Marketplace/NuGet Terms of Use | Last updated December 2026 | 8 | `M283_20261213.2` | `https://aka.ms/vsmarketplace-ToU` → `cdn.vsassets.io/.../Microsoft-Visual-Studio-Marketplace-Terms-of-Use.pdf` |
| Participation Policies | Last updated June 2021 | 3 | `M187_20210610.3` | `https://aka.ms/vsmarketplace-policies` → `cdn.vsassets.io/.../Visual-Studio-Marketplace-Participation-Policies.pdf` |
| Security and Trust blog (non-binding) | Published June 11, 2025 | n/a | n/a | `https://developer.microsoft.com/blog/security-and-trust-in-visual-studio-marketplace` |

The Participation Policies are binding on Agendo through two distinct clauses that must not be conflated. **§1(n) is the definition**, not the incorporation: it defines "Marketplace Participation Policies" as "the business policies and requirements for publishing in the Marketplace, as set forth at http://aka.ms/vsmarketplace-policies" (retained text at `/tmp/kilo2/ms-policy/publisher-agreement.txt:86-87`). **§6(a) is the actual incorporation**: "The Offering must comply with this Agreement, the Marketplace Participation Policies, and any Documentation, as any of these may be revised from time to time" (`publisher-agreement.txt:352-353`). The CDN path `M187_20210610.3` suggests the document has not been revised since June 2021; no newer version was found at the same URL. This staleness is recorded, not silently substituted.

The Security/Trust blog describes Microsoft's internal processes and publisher best practices. It is **not binding policy**; it is used only as context for understanding Microsoft's enforcement posture and the verified-publisher badge criteria.

**Commands used:**

```
curl -sIL https://aka.ms/vsmarketplace-agreement
curl -sIL https://aka.ms/vsmarketplace-ToU
curl -sIL https://aka.ms/vsmarketplace-policies
curl -sL <cdn-url> -o <file>.pdf
pdftotext -layout <file>.pdf <file>.txt
```

All three PDFs retrieved successfully. Full extracted text retained at `/tmp/kilo2/ms-policy/` (temporary; not committed).

**Repo facts gathered for mapping:**

- `package.json`: name `agendo`, version `0.4.0`, license `MIT`.
- Bundling: `esbuild` (no `--minify` flag in the bundle script; default esbuild behavior applies).
- README §"Privacy and Git": describes local-only todo storage, SonarQube server URL omission, SecretStorage for tokens. No formal privacy policy link found.
- `docs/skill.md`: explicitly states "creates no telemetry."
- No telemetry implementation found in `src/` or `package.json`.
- Local `.artifacts/agendo-0.4.0.vsix` SHA-256: `1a429ca0f49cd6c95e19b9e751b770c3caf903a9e9a620fce0a5094053777f34`. The todo records `57bf36416819dbc171ee8a7dda0816490c7d5e7b3fa40da96e940d5cf4afd4b2` for the GitHub release. The mismatch may indicate a local rebuild or a different build; flagged for todo 109 to resolve.

## Clause-Based Requirements Matrix

Legend: **Binding** = contractual obligation under the Publisher Agreement or incorporated Participation Policies. **Non-binding** = best-practice context only. **Review owner** = the todo that should verify the evidence.

### A. Publisher Account and Eligibility (Publisher Agreement §2)

| # | Clause | Requirement | Agendo applicability | Evidence needed | Review owner | Outcome |
| --- | --- | --- | --- | --- | --- | --- |
| A1 | §2 | Publisher Account must be opened through the Publishing Portal with all required information for approval. | Direct | Account exists; required fields completed. | 108 (this todo) | Pending — publisher-only attestation |
| A2 | §2 | Publisher is responsible for all activity under the account. | Direct | No shared or compromised credentials. | 108 | Pending — publisher-only attestation |
| A3 | §2 | Microsoft may display contact info (including email) for customer support. | Direct | Acceptable; no objection expected. | 108 | N/A — informational |
| A4 | §2 | Failure to maintain good standing may result in account revocation and offering removal. | Direct | No prior violations known (first submission). | 108 | Pending — publisher-only attestation |

### B. Submission, Approval, and Distribution (Publisher Agreement §3)

| # | Clause | Requirement | Agendo applicability | Evidence needed | Review owner | Outcome |
| --- | --- | --- | --- | --- | --- | --- |
| B1 | §3(a) | Offerings must extend In-Scope Products and Services (VS Code qualifies). | Direct — Agendo is a VS Code extension. | Exhibit A §2 category applies. | 108 | Confirmed by product type |
| B2 | §3(b) | Publisher, not Microsoft, is the distributor. | Direct | No action needed. | 108 | N/A — structural |
| B3 | §3(c) | Publisher must submit each Offering including assets and updates; solely responsible for delivery and support. | Direct | Support channel documented. | 115 | **Supported** — 115: GitHub Issues link present in `bugs.url` and manifest `Links.Support`; accurate destination |
| B4 | §3(c) | Microsoft approval does not constitute compliance confirmation. | Context | No inference of approval from silence. | 108 | Noted |
| B5 | §3(d) | Updates are subject to all requirements. | Direct for future updates. | Each update re-checked. | 108 | Noted |
| B6 | §3(e) | Microsoft may periodically test/evaluate Offerings post-publication. | Direct | Code must remain reviewable over time. | 110 | **Supported** — 110: source-to-output trail recorded for all 87 archive entries; both bundles unminified with per-module path comments |
| B7 | §3(e) | Microsoft may correct obvious typos in Listing Information. | Direct | No action needed. | 108 | N/A — informational |
| B8 | §3(f) | Removal of paid offerings requires 30 days' notice. | **Excluded** — Agendo is free. | N/A | 108 | Excluded: free offering |
| B9 | §3(g) | Microsoft may remove/suspend for any reason, including inconsistency with Listing Information. | Direct | Listing must match actual behavior. | 115 | Pending |
| B10 | §3(g) | Disablement if Offering causes harm, at customer request, or by legal order. | Direct | No known harm vectors. | 108 | Noted |
| B11 | §3(h) | Infringement claims via Notice and Takedown. | Direct | No known IP conflicts. | 108 | Noted |
| B12 | §3(i) | Microsoft has sole discretion over placement/promotion. | Direct | No action needed. | 108 | N/A — informational |
| B13 | §3(j) | No manipulation of rankings/ratings/comments. | Direct | No incentivized reviews. | 108 | Pending — publisher-only attestation |
| B14 | §3(k) | Microsoft may change/discontinue Marketplace at any time. | Direct | No action needed. | 108 | N/A — informational |

### C. Licensing and Support (Publisher Agreement §4)

| # | Clause | Requirement | Agendo applicability | Evidence needed | Review owner | Outcome |
| --- | --- | --- | --- | --- | --- | --- |
| C1 | §4(a)(i) | Publisher grants Microsoft worldwide non-exclusive rights to host, reproduce, display, distribute, and sign the Offering (including removing preexisting signatures). | Direct | Accepted at submission. | 108 | Confirmed by agreement acceptance |
| C2 | §4(a)(ii) | Publisher grants Microsoft right to display Publisher Marks. | Direct | Accepted. | 108 | Confirmed |
| C3 | §4(a)(iii) | Publisher grants marketing rights for Offering description and assets. | Direct | Accepted. | 108 | Confirmed |
| C4 | §4(a)(iv) | Covered Parties may deploy Offering for staging/testing; no fees, no customer relationship. | Direct | Accepted. | 108 | Confirmed |
| C5 | §4(b) | Publisher solely responsible for third-party/open-source license compliance; must ensure Microsoft has necessary rights. | Direct — Agendo bundles MIT-licensed code and third-party dependencies. | License inventory; MIT compatibility with grant. | 110, 113 | **Confirmed gap** — 110 F1: no `THIRD-PARTY-NOTICES` file ships; 10 of 11 bundled components have no surviving notice. All licenses are permissive, so no reciprocal-distribution obligation is triggered. |
| C6 | §4(c) | Publisher may provide own EULA or elect Microsoft Standard Agreement. If neither provided and not BYOL, Microsoft Standard Agreement applies. | **Decision needed** — does Agendo link its MIT license or elect the Standard Agreement? | Listing Information must include license terms or a link. | 115 | Open question |
| C7 | §4(d) | Microsoft grants publisher a revocable license to use Microsoft Marks for advertising. | Direct | No misuse of Microsoft logos in extension name/description. | 115 | **Supported** — 115: no Microsoft or GitHub marks in name, description, keywords, or branding; no affiliation claims |

### D. GitHub Codespaces (Publisher Agreement §5)

| # | Clause | Requirement | Agendo applicability | Evidence needed | Review owner | Outcome |
| --- | --- | --- | --- | --- | --- | --- |
| D1 | §5(a) | Publisher grants Codespaces Licensees rights to store/cache/host and feature the Offering. | Conditional — only if Agendo is offered via GitHub Codespaces. | No evidence Agendo is distributed via Codespaces. | 108 | Excluded: not a Codespaces offering |
| D2 | §5(b) | Codespaces use governed by publisher's Terms of Use. | Conditional | N/A if D1 excluded. | 108 | Excluded |

### E. Offering Requirements (Publisher Agreement §6)

| # | Clause | Requirement | Agendo applicability | Evidence needed | Review owner | Outcome |
| --- | --- | --- | --- | --- | --- | --- |
| E1 | §6(a) | Offering must comply with Agreement, Participation Policies, and Documentation as revised. | Direct | All incorporated documents current. | 108 | Confirmed by retrieval |
| E2 | §6(b) | Compliance with local laws in each territory where offered. | Direct | No known regulatory conflicts. | 108 | Pending — publisher-only attestation |
| E3 | §6(b) | Controlled technology disclosure to Microsoft. | Direct if Agendo uses export-controlled tech. | No evidence of controlled tech. | 108 | Excluded pending confirmation |
| E4 | §6(b) | No illegal activity or breach via Marketplace. | Direct | No known violations. | 108 | Noted |
| E5 | §6(c) | Support responsibility for paid-for offerings. | **Excluded** — Agendo is free. | N/A | 108 | Excluded: free offering |
| E6 | §6(c) | Support options in Listing Information must remain accurate. | Conditional — applies if support described. | Verify listing accuracy. | 115 | **Supported** — 115: support link present and accurate in both `package.json` and manifest. No support email disclosed; permitted, not required. |
| E7 | **§6(d)** | **Reviewability and Obfuscation:** Offering must be submitted in a form permitting Microsoft to review functionality, behavior, and security, including code that is downloaded, installed, or executed. Must not contain code that is obfuscated, encrypted, packed, or intentionally concealed so as to prevent or materially impair review or conceal functionality. Ordinary minification for file-size reduction is permitted if it does not impair review. | **Direct and critical** — Agendo ships an esbuild bundle. If the bundle impedes Microsoft's ability to review behavior, this clause is triggered. | Bundle must be inspectable; no intentional concealment. | 110 | **Supported** — 110: both bundles are esbuild output without `--minify`, with per-module path comments preserving provenance. Of 74,060 lines, 402 exceed 200 characters; all are data tables or generated schemas, not concealment. No source maps needed because readable originals ship alongside. |
| E8 | §6(d) consequences | Microsoft may quarantine, block publication, unpublish, disable, or require remediation (including a reviewable version) within a reasonable period. Exceptions are discretionary, writing-only, and revocable. | Direct | No right to request an exception. | 110 | Noted |

### F. User Fees, Payments, and Taxes (Publisher Agreement §7)

| # | Clause | Requirement | Agendo applicability | Evidence needed | Review owner | Outcome |
| --- | --- | --- | --- | --- | --- | --- |
| F1 | §7(a) | Publisher responsible for pricing/billing. | **Excluded** — free offering, no billing. | N/A | 108 | Excluded: free offering |
| F2 | §7(b) | Publisher responsible for refunds/chargebacks. | **Excluded** — free offering. | N/A | 108 | Excluded: free offering |
| F3 | §7(c) | Publisher responsible for own taxes. | Direct but no marketplace billing. | N/A | 108 | Excluded: free offering |

### G. Confidentiality, Privacy, Security, and Data Protection (Publisher Agreement §8)

| # | Clause | Requirement | Agendo applicability | Evidence needed | Review owner | Outcome |
| --- | --- | --- | --- | --- | --- | --- |
| G1 | §8(a) | Confidentiality of shared information; 5-year tail if no NDA. | Direct | No disclosure obligations expected. | 108 | Noted |
| G2 | §8(b)(i) | Microsoft may disclose publisher contact info to administer the Agreement. | Direct | Acceptable. | 108 | N/A — informational |
| G3 | **§8(b)(ii)** | **Privacy Policy required** if Offering accesses, collects, or transmits Personal Data, or if otherwise required by law. Publisher must inform Customers and submit policy for display. | **Applicability unresolved** — scanner integrations are user-initiated and contact configured third-party services; todo 113 traced the actual data flows. No evidence in this policy mapping establishes Agendo transmission to AI services. | If the trigger applies, a privacy policy must exist and be linked in the listing. | 113, 115 | **Uncertain** — 115: zero hits for "privacy policy", "privacy statement", or "data protection" across all four packaged listing files. Applicability depends on open question 2. |
| G4 | **§8(b)(iii)** | **Six required disclosures** in both package description and README if Offering accesses/collects/transmits any data: (1) actions/conditions triggering access; (2) categories and scope; (3) use, storage, retention, sharing and third parties; (4) destinations and jurisdictions; (5) whether personal data is anonymized; (6) other details Microsoft may request. | **Potentially applicable** — this applies to any data, not only Personal Data. Todo 113 verified the actual flows and todo 115 compared them against the packaged description and README. | If the trigger applies, all six disclosures must appear in the listing description and README. | 113, 115 | **Uncertain** — 115 §3: neither the packaged description nor the README is a complete six-item disclosure. Applicability depends on open question 2. |
| G5 | §8(b)(iv) | No targeting individuals on the basis that they are Microsoft Customers. | Direct | No such targeting in Agendo. | 108 | Confirmed by design |
| G6 | §8(b)(v) | Publisher and Microsoft process Customer Personal Data independently; not joint controllers. Microsoft will not share Customer Personal Data with publisher. | Direct | No action needed. | 108 | N/A — structural |
| G7 | §8(c) | Each party complies with applicable Data Protection Laws (GDPR, CCPA, etc.). | Direct | Legal review needed. | 113 | Pending |
| G8 | **§8(d)** | **Security:** Publisher must use reasonable security measures. Offering must not jeopardize user security, Marketplace security, or In-Scope Products. Must not install or launch executable code beyond what is identified in or **may reasonably be expected** from the Listing Information. Must report suspected security events at earliest opportunity. | **Direct and critical** — Agendo executes code in the user's environment via VS Code extension host. The operative limb governs installing or launching **executable code**, not every undisclosed behavior. | No undisclosed executable behavior; no remote code execution beyond documented capabilities. | 110, 113 | **Confirmed gap (narrow limb only)** — 115/116 §4E: canvas auto-provisioning installs executable modules at user level; explicit component payload updates are also §8(d)-relevant. The other undisclosed effects are not §8(d) matters. Subject to open question 3. |

### H. Reporting (Publisher Agreement §9)

| # | Clause | Requirement | Agendo applicability | Evidence needed | Review owner | Outcome |
| --- | --- | --- | --- | --- | --- | --- |
| H1 | §9 | Microsoft provides aggregate download reporting via Publishing Portal. | Direct | No action needed. | 108 | N/A — informational |

### I. Warranties (Publisher Agreement §10)

| # | Clause | Requirement | Agendo applicability | Evidence needed | Review owner | Outcome |
| --- | --- | --- | --- | --- | --- | --- |
| I1 | §10(a) | Publisher has power and authority to enter Agreement. | Direct | Accepted at submission. | 108 | Confirmed |
| I2 | §10(b) | Individual entering Agreement has legal authority to bind entity. | Direct | Accepted. | 108 | Confirmed |
| I3 | §10(c) | Offering and assets comply with all Agreement requirements. | Direct | Verified by this review. | 108 | **Confirmed gap** — 116 §4A F-1/F-2/F-3: missing third-party notices, one imprecise README statement, and undisclosed automatic effects. None is established as a *contractual breach*; that characterization is legal. |
| I4 | §10(d) | Listing/distribution does not violate agreements; consents obtained for third-party services. | Direct | No conflicting agreements known. | 108 | Pending — publisher-only attestation |
| I5 | §10(e) | Exercise of granted rights will not obligate Covered Parties to pay third parties. | Direct | No known third-party payment obligations. | 108 | Confirmed |
| I6 | §10(f) | Information provided is true, accurate, current, and complete. | Direct | Listing accuracy verified. | 115 | **Confirmed gap** — 115: README line 71 "refresh an existing scanner import" is imprecise (112 M4), and four undisclosed non-code automatic effects affect completeness. |
| I7 | §10(g) | Publisher follows all applicable laws including privacy laws. | Direct | Legal review. | 113 | Pending |

### J. Disclaimer, Limitation of Liability, and Indemnity (Publisher Agreement §11)

| # | Clause | Requirement | Agendo applicability | Evidence needed | Review owner | Outcome |
| --- | --- | --- | --- | --- | --- | --- |
| J1 | §11(a) | Marketplace provided AS-IS; Microsoft disclaims all warranties. | Direct | Accepted. | 108 | Confirmed |
| J2 | §11(b) | Publisher may only recover direct damages up to $5,000 from Covered Parties. | Direct | No action needed. | 108 | Noted |
| J3 | §11(c) | Publisher indemnifies Covered Parties against third-party claims. | Direct | Accepted risk. | 108 | Noted |
| J4 | §11(d) | Claims must be filed within one year of awareness. | Direct | No action needed. | 108 | Noted |

### K. Term and Termination (Publisher Agreement §12)

| # | Clause | Requirement | Agendo applicability | Evidence needed | Review owner | Outcome |
| --- | --- | --- | --- | --- | --- | --- |
| K1 | §12(a) | Microsoft may terminate at any time with 30 days' notice. Publisher may terminate by removing all Offerings and closing account. | Direct | No action needed. | 108 | Noted |
| K2 | §12(b) | Microsoft removes Offerings within 30 days of termination notice; expedited removal possible. | Direct | No action needed. | 108 | Noted |
| K3 | §12(c) | Microsoft may terminate Agreement solely for a specific Offering. | Direct | No action needed. | 108 | Noted |
| K4 | §12(d) | Wind-Down Period for Service Offerings (90 days or subscription term). | **Excluded** — Agendo is not a Service Offering. | N/A | 108 | Excluded: not a service |
| K5 | §12(e) | API License on removal of interoperating Offering. | **Excluded** — Agendo does not expose APIs via Marketplace. | N/A | 108 | Excluded |

### L. Trade Laws (Publisher Agreement §13)

| # | Clause | Requirement | Agendo applicability | Evidence needed | Review owner | Outcome |
| --- | --- | --- | --- | --- | --- | --- |
| L1 | §13 | Compliance with export/sanctions laws (EAR, OFAC, EU Dual Use). | Direct | No controlled technology or restricted destinations known. | 108 | Pending — publisher-only attestation |

### M. Miscellaneous (Publisher Agreement §14)

| # | Clause | Requirement | Agendo applicability | Evidence needed | Review owner | Outcome |
| --- | --- | --- | --- | --- | --- | --- |
| M1 | §14(a) | Microsoft may perform via Affiliates. | Direct | No action needed. | 108 | N/A |
| M2 | §14(b) | Notices to vsmarketplace@microsoft.com and vsmagent@microsoft.com; publisher designates primary contact. | Direct | Contact designated in Portal. | 108 | Pending — publisher-only attestation |
| M3 | §14(c) | Reservation of rights. | Direct | No action needed. | 108 | N/A |
| M4 | §14(d) | Nonexclusive; no restriction on other marketplaces. | Direct | No action needed. | 108 | N/A |
| M5 | §14(e) | Washington State law; King County jurisdiction. | Direct | No action needed. | 108 | Noted |
| M6 | §14(f) | Each party bears own costs. | Direct | No action needed. | 108 | N/A |
| M7 | §14(g) | Failure to enforce is not waiver. Microsoft's decision to make an Offering available is not a waiver of rights. | **Critical context** — silence or approval does not constitute permission or waiver. | No inference from absence of action. | 108 | Noted |
| M8 | §14(h) | Severability. | Direct | No action needed. | 108 | N/A |
| M9 | §14(i) | Microsoft may freely assign; publisher may not assign. | Direct | No action needed. | 108 | N/A |
| M10 | §14(j) | Microsoft may sublicense to third parties. | Direct | No action needed. | 108 | N/A |
| M11 | §14(k) | URLs include successors and localized content. | Direct | No action needed. | 108 | N/A |
| M12 | §14(l) | Headings have no legal effect. | Direct | No action needed. | 108 | N/A |
| M13 | §14(m) | No partnership or franchise. | Direct | No action needed. | 108 | N/A |
| M14 | §14(n) | Entire agreement; supersedes prior agreements. | Direct | No action needed. | 108 | N/A |

### N. Exhibit A — Offering Types

| # | Clause | Requirement | Agendo applicability | Evidence needed | Review owner | Outcome |
| --- | --- | --- | --- | --- | --- | --- |
| N1 | Exhibit A §2 | Extensions for VS Code are Offerings that install into VS Code and provide new capabilities. May only be offered for use with VS Code or successors. | Direct — Agendo is a VS Code extension. | Category match confirmed. | 108 | Confirmed |
| N2 | Exhibit A §3 | Integrations and Catalog-Only Listings are still Offerings. | Conditional — only if Agendo uses catalog-only distribution. | Not applicable if direct VSIX distribution. | 108 | Excluded: direct distribution |
| N3 | Exhibit A §4 | Service Offerings: 90-day wind-down. | **Excluded** — not a Service Offering. | N/A | 108 | Excluded |

### O. Marketplace/NuGet Terms of Use (December 2026)

These Terms govern the relationship between Microsoft and **users** (not publishers), but §2(d) and §1 impose publisher-relevant obligations.

| # | Clause | Requirement | Agendo applicability | Evidence needed | Review owner | Outcome |
| --- | --- | --- | --- | --- | --- | --- |
| O1 | §1 | When publishing, include terms (including privacy policy if applicable) in a prominent location such as a license file or embedded readme. If no terms and not BYOL, Microsoft Standard Agreement applies. | **Direct and critical** — links to C6. | License file or embedded readme must state terms. | 115 | **Supported** — 115: MIT declared, `LICENSE.txt` shipped as a manifest `Content.License` asset, README links it. No conflicting Standard Agreement election. |
| O2 | §2(a) | Publisher Terms of Use govern user rights; Microsoft is not party. | Direct | No action needed. | 108 | N/A |
| O3 | §2(b) | Marketplace Offerings intended for In-Scope Products only; no reverse-engineering or use outside scope. | Direct | No action needed. | 108 | N/A |
| O4 | §2(d) | **Publishers are bound by the Publisher Agreement.** Publishers are solely responsible for compliance with laws as to customer data. Microsoft's privacy/security policies do not apply to Publisher Offerings. | **Critical** — confirms publisher-side obligations. | No reliance on Microsoft's own policies for Agendo data handling. | 108 | Confirmed |
| O5 | §3 | No unauthorized access, scraping, or reverse-engineering of Sites. Security Research Exception permits automated collection of Permitted Data (offering ID, name, version, publisher ID, dates, dependencies, hashes, manifests, and VSIX packages for static analysis) with advance notice, no redistribution, responsible access, and reporting. | Context — relevant to third-party security researchers, not to Agendo directly. | N/A | 108 | Noted |
| O6 | §4 | Code of Conduct: no impersonation, no plagiarism, no false/misleading activity (including download inflation, name squatting, ranking manipulation), no harmful data, no spam. | Direct for publisher conduct. | No misleading listing claims. | 115 | **Confirmed gap (minor)** — 115: one imprecise README statement about scanner-import refresh (112 M4). No impersonation, plagiarism, or ranking manipulation found. |
| O7 | §5 | Microsoft may terminate/suspend access without notice for any reason. | Direct | No action needed. | 108 | Noted |
| O8 | §7(a) | Microsoft Privacy Statement covers Sites use, not Offerings. | Context | No action needed. | 108 | N/A |
| O9 | §10(b) | Microsoft/GitHub wordmarks in extension names are discouraged; logos require express license. | Direct — check extension name "Agendo" does not imply Microsoft affiliation. | Name does not contain Microsoft marks. | 115 | Confirmed |

### P. Participation Policies (June 2021, incorporated)

| # | Clause | Requirement | Agendo applicability | Evidence needed | Review owner | Outcome |
| --- | --- | --- | --- | --- | --- | --- |
| P1 | §1(a) | Offerings must extend In-Scope Products and Services. | Direct | Confirmed. | 108 | Confirmed |
| P2 | §1(b) | No circumvention of technical restrictions. | Direct | No known circumvention. | 108 | Confirmed |
| P3 | §1(c) | Install/uninstall must not disable features or adversely affect In-Scope Products. | Direct | No known adverse effects. | 108 | Confirmed |
| P4 | §1(d) | Notifications in In-Scope Products must be marked as from publisher, not Microsoft. | Direct | Check Agendo notifications. | 110 | **Supported** — verified in 116 §3: `src/extension.ts:648-651` emits "Agendo …" text; no Microsoft branding in any user-facing string |
| P5 | §1(e) | No disabling Microsoft-managed settings. | Direct | No known violation. | 108 | Confirmed |
| P6 | §1(f)–(g) | Paid offerings: supported geography and financial standing. | **Excluded** — free offering. | N/A | 108 | Excluded: free offering |
| P7 | §1(h) | No dependency on unsupported or commercially unavailable products. | Direct | Verify dependency availability. | 110 | **Supported** — verified in 116 §3: declared deps are three public npm packages; the only external product dependency is VS Code `^1.103.0`, a supported release |
| P8 | §1(i) | Detailed technical documentation describing use with In-Scope Products. Each Offering must provide or link to documentation in listing information. | **Direct and critical** — Agendo has extensive docs but must link from listing. | Listing must link to technical documentation. | 115 | **Supported** — 115: all six referenced doc files exist at `63db9ed`; the README links them |
| P9 | §2 | Must publish at least one Offering within 60 days of executing Agreement. | Direct | First submission is the attempt. | 108 | Confirmed by attempt |
| P10 | §3(a) | Detailed offer information must be accurate and up to date. Recommended: SKU info, value proposition, features, benefits, pricing model, support link, resources, Terms of Use, Privacy Policy. | **Direct and critical** — listing content. | All recommended fields present and accurate. | 115 | **Confirmed gap** — 115: README line 71 is imprecise (112 M4). All recommended fields are otherwise present and accurate. |
| P11 | §3(b) | No promotion of competing IDEs/extensions in Marketplace, In-Scope Products, or Offerings. | Direct | Agendo is VS Code-only. | 108 | Confirmed |
| P12 | §3(c) | Microsoft may edit listing page details for QA. | Direct | No action needed. | 108 | N/A |
| P13 | §4 | Pricing models for paid offerings. | **Excluded** — free offering. | N/A | 108 | Excluded: free offering |
| P14 | §5 | Removal for no customers in 6 months, negative feedback, support tickets, or non-compliance. | Direct | No action needed now. | 108 | Noted |
| P15 | §6 | Publishers must report suspected security events at earliest opportunity. | Direct | Reporting channel available. | 113 | Pending — publisher-only attestation |

### Q. Security and Trust Blog (June 11, 2025) — Non-binding context

Not incorporated policy. Used only to understand Microsoft's enforcement posture and publisher expectations.

| Topic | Description | Relevance to Agendo |
| --- | --- | --- |
| Malware scanning | Initial scan, rescan, periodic bulk rescans, dynamic detection, community reporting. | Context for why obfuscated/concealed code triggers false positives. |
| Signature verification | Marketplace signs extensions; enforced at install time. | Context for §4(a)(i) signing right. |
| Verified publisher badge | Requires domain verification and 6 months of good standing. | Agendo is a first submission; badge not expected. |
| Publisher best practices | Avoid obfuscation, include license/EULA, prevent secret leaks, limit publisher access. | Prudent checks, not binding requirements. |
| Roadmap | Detect obfuscation and remote code execution; publisher signing. | Future risk context. |

## Resubmission, Appeal, and Notice Provisions

**Finding:** Neither the Publisher Agreement, the Terms of Use, nor the Participation Policies describe a resubmission, notice, or appeal process for a refused initial submission. The only documented procedures are:

- **Community reporting** ("Report a concern") for third-party abuse reports (Terms of Use §3(e), blog).
- **Notice and Takedown** for IP infringement claims (Publisher Agreement §3(h), Terms of Use §10(c)).
- **Security event reporting** (Participation Policies §6).

**No appeal mechanism is stated for a publisher whose initial submission is declined.** The Publisher Agreement §3(g) allows Microsoft to remove/suspend "for any reason or no reason." §14(g) states that Microsoft's decisions are not waivers of rights. Nothing in the documents creates a right to request review of a decline.

**Open question:** Whether Microsoft has an undocumented resubmission or appeal process for declined submissions. This cannot be determined from the available documents. The publisher should ask Microsoft support directly, but the documents provide no textual basis for demanding one.

## §1(l) Definition of Listing Information

Publisher Agreement §1(l) defines "Listing Information" as:

> "the information and images accompanying an Offering that identifies the nature, volume, fees, Terms of Use, and other features of the Offering, as specified by you in connection with your request to publish the Offering or otherwise."

This definition is relevant to:
- §3(g)(iii): inconsistency between Offering and Listing Information is a removal reason.
- §4(c): any license agreement governing customer use, or a link to it, must be delivered as part of Listing Information.
- §8(b)(iii): the six required data disclosures must appear in both the package description and the README.
- Participation Policies §3(a): listing must include detailed, accurate offer information including Terms of Use and Privacy Policy.

**Agendo implication:** The listing content (description, README, license link, privacy policy link) must accurately reflect what Agendo actually does with user data. Todo 115 must verify this against the actual behavior traced in todo 113.

## Separation of Concerns

### Binding requirements (Publisher Agreement + Participation Policies)

All items in sections A–P above marked "Direct" or "Direct and critical."

### Non-binding context (Security/Trust blog)

Section Q. Describes Microsoft's internal processes and best practices. Not a contractual obligation.

### Publisher-only attestations (cannot be verified from code alone)

- A1: Publisher Account opened and approved.
- A2: No shared/compromised credentials.
- A4: No prior violations.
- B13: No incentivized reviews.
- E2: No known regulatory conflicts.
- I4: No conflicting agreements; consents obtained.
- L1: No controlled technology; no restricted destinations.
- M2: Contact designated in Portal.
- P15: Security reporting channel acknowledged.

### Engineering findings (verifiable from code/artifacts)

- E7: Bundle reviewability (§6(d)) — todo 110.
- G3: Privacy policy existence and linkage — todo 113.
- G4: Six data disclosures in listing — todo 113, 115.
- G8: No undisclosed executable behavior — todo 110, 113.
- C5: License compliance — todo 110, 113.
- P8: Technical documentation linked — todo 115.
- P10: Listing accuracy — todo 115.

### Unresolved questions requiring legal interpretation or Microsoft confirmation

1. **§4(c) election:** Does Agendo link its MIT license as Terms of Use, or elect the Microsoft Standard Agreement? Both are permitted; the choice affects what appears in Listing Information.
2. **§8(b)(ii) privacy policy trigger:** Agendo transmits workspace data to user-configured third-party services. Does this constitute "accessing, collecting or transmitting Personal Data" under §8(b)(ii), or only data about the user's code? If the latter, is a privacy policy still required? **Still unresolved** — 113 traced the flows and 115 compared them against the packaged text, but neither could decide the trigger. 116 §1 carries it as a blocking legal question.
3. **§8(d) "expected execution":** Does the "may reasonably be expected from the Listing Information" limb cover both activation-time provisioning of executable canvas modules into a user-level directory and an explicit command that fetches/installs component payloads? The extension host executes the extension; the Copilot host may later load the provisioned canvas. **Still unresolved** — engineering reports distinguish these triggers, but no review in the set could decide their legal characterization; todo 116 §1 carries this as a blocking legal question.
4. **Participation Policies staleness:** The incorporated document is dated June 2021. The CDN path `M187_20210610.3` has not changed. Is there a newer version not linked from the Publisher Agreement? No evidence found.
5. **Resubmission/appeal:** No documented process exists. Should the publisher request one from Microsoft support, or treat the decline as final?
6. **Artifact hash mismatch:** ~~Local `.artifacts/agendo-0.4.0.vsix` SHA-256 (`1a429ca...`) differs from the recorded GitHub release hash (`57bf364...`).~~ **Resolved by todo 109.** The released asset matches the recorded digest; the local `.artifacts` build was made four minutes before commit `63db9ed` and differs in exactly 2 of 87 files (build timing and line endings), not a content or security issue.

## Acceptance Criteria

- [x] Each applicable requirement has a citation, evidence request and review owner; exclusions have a reason.
- [x] The matrix explicitly covers §6(d) reviewability and §8(b–d) privacy, data protection and expected execution, with the §1 definition of Listing Information.
- [x] Unclear obligations, unavailable documents and publisher-only confirmations are separated from engineering findings.
- [x] The next reviewer can locate the matrix and identify remaining coverage without access to the support thread.

## Resume Context

**Current state:** Policy/Terms mapping complete for the three incorporated documents and the non-binding security blog. The clause matrix above is the primary artifact; its "Pending" outcomes for clauses owned by 109–115 have since been resolved by those reviews and consolidated in **todo 116 §3** (`docs/todos/completed/116-completed-p2-marketplace-decision.md`), which is the authoritative statement of final outcomes. This file's matrix predates those reviews and is retained as the clause-to-requirement mapping, not as a live status record. All eight reviews (108–115) are complete; none was cancelled. No product code, build script, listing text, or metadata was modified.

**Next step:** Owner resolves open questions 2 and 3 in writing and confirms the nine publisher-only attestations. Then execute todo 116 §6 against a newly authorized candidate build. No external submission has been made or planned.

## Work Log

### 2026-12-30 - Todo created

Captured review scope, evidence requirements and handoff steps. No compliance conclusion yet.

### 2026-12-30 - Source retrieval and clause mapping

Retrieved all three incorporated documents and the non-binding security blog. Extracted full text via `pdftotext -layout`. Built clause-based matrix covering Publisher Agreement §§1–14 and Exhibit A, Terms of Use §§1–10, Participation Policies §§1–6, and blog context. Recorded repo facts (MIT license, esbuild bundling, no telemetry, README privacy section). Identified six unresolved questions and separated publisher-only attestations from engineering findings. No product edits.

### 2026-12-30 - Lead review

Verified the source revisions, clause mapping, checked criteria, and review handoff. Narrowed §8(b)(ii) and §8(b)(iii) applicability statements so the unresolved runtime data-flow questions are not presented as established facts. Mapping is complete; the remaining technical and listing audits stay assigned to their dependent todos.

### 2026-12-30 - Post-completion corrections

Scoped to this file only. No product code, build script, listing text, or metadata was changed, and no new review was commissioned.

**Incorporation wording.** §1(n) is a *definition* clause ("Marketplace Participation Policies" means the business policies at `http://aka.ms/vsmarketplace-policies`); it does not incorporate anything. §6(a) is the clause that actually incorporates the Participation Policies as binding. The earlier text conflated the two. Corrected in the "Source retrieval and clause mapping" section above, with line citations to the retained agreement text.

**§8(d) quotation.** Two occurrences (matrix row G8 and open question 3) omitted the word "may" from the clause's operative limb. The clause reads "beyond what is identified in or **may** reasonably be expected from the Listing Information". Both now quote it verbatim. The omission mattered: without "may" the clause reads as stricter than it is, which overstated the §8(d) exposure in the dependent reports.

**Stale matrix outcomes.** Twelve rows carried "Pending" for clauses owned by reviews that had since completed. Each now cites the specific audit that supplies the evidence (110, 113, 115, or 116's own verification). Rows whose evidence is legal interpretation or publisher attestation retain "Pending" or "Uncertain" with the reason stated.

**Open questions.** Q6 (artifact hash mismatch) is struck as resolved by todo 109. Q2 and Q3 are marked still unresolved and cross-referenced to 116 §1 as blocking legal questions. No review cleared either.

**No new legal determination.** This pass corrected wording, quotations, and stale statuses. It did not re-run any audit, did not re-verify any claim, and did not decide any open question. The consolidated outcomes live in todo 116 §3; this matrix is not the authoritative status record.
