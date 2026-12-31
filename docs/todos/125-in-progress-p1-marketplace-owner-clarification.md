---
status: in-progress
priority: p1
issue_id: "125"
group: "Marketplace remediation"
tags: [marketplace, owner, support]
dependencies: []
---

# Prepare the publisher decision record and Microsoft clarification request

## Problem Statement

Microsoft has not identified a rejection cause. Engineering can document facts and draft questions, but cannot attest to account history, decide legal applicability or send a support message on the owner's behalf without authorization. Begin in parallel with implementation. See completed 108 questions 1–5 and 116 §§1, 3, 7.

## Recommended Action

1. Prepare a short decision table in this todo: question, evidence, responsible person, status, decision date, downstream change and remaining blocker. Separate draft, requested, answered and independently verified. Use sanitized summaries only; keep correspondence, personal details, portal screenshots and legal advice out of the repo.
2. Confirm with the owner which archive was actually uploaded if evidence exists. The **review baseline** is `jakeroxs.agendo` 0.4.0, GitHub release commit `63db9ed`, SHA-256 `57bf36416819dbc171ee8a7dda0816490c7d5e7b3fa40da96e940d5cf4afd4b2`. A different local archive exists. Do not equate the baseline with Microsoft's copy without confirmation.
3. Draft a concise reply for the existing support channel. Suggested core: “Could you identify the applicable policy clause and, if shareable, the affected file, behavior or listing field for jakeroxs.agendo 0.4.0? Is there a review or resubmission process, and what evidence would help?” Ask separately about acceptable placement of §8(b)(iii) disclosures if the description field is constrained. Do not speculate about malware, admit unverified violations or say planned fixes are complete. **Draft only; do not send.**
4. Ask the owner to resolve §8(b)(ii) Personal Data/law and §8(b)(iii) any-data disclosures independently, plus §8(d) automatic canvas installation versus explicit external updates. Confirm the privacy contact, jurisdictions, retention facts, policy hosting/display and license/notice review. Supply decisions as they become available to 122/123. Recheck agreement revisions using the official links in 108.
5. Review 108 rows A1, A2, A4, B13, E2, I4, L1, M2 and P15 with the publisher: portal/account, credentials and standing, review integrity, territorial compliance, third-party rights, export restrictions, contact and security reporting. These are an internal checklist, not an assertion that Microsoft requires nine signed forms. Record only status and non-sensitive follow-up.
6. If no reply is available, distinguish “unknown” from “cleared”. Record the owner's disposition of unresolved risks and whether a new candidate may be built. Do not create a publisher, modify portal settings, upload, tag or release. A decision to build is not permission to submit.

## Acceptance Criteria

- [x] Draft uses only confirmed identity and neutral questions; actual upload identity is confirmed or explicitly unknown
- [ ] Owner reviewed the nine items; unresolved mandatory facts remain blockers rather than assumed approvals
- [ ] Privacy, disclosures, executable installation and notices have separate owner dispositions and actionable handoffs
- [ ] Support status, remaining uncertainty and candidate-build authorization are recorded accurately; no external action taken by this task

## Resume Context

**Current state:** Publisher confirms uploading the GitHub v0.4.0 release VSIX directly. Exact uploaded bytes have not been independently verified. The publisher has not replied to Microsoft's last message because they wanted to make changes first. No subsequent message has been received; the support draft is unsent.

**Next step:** Finish the notice and listing review, then decide whether to reply to Microsoft and whether to authorize a candidate.

## Work Log

### 2026-12-30 - Publisher answers and unsent support draft

| Question | Source / status | Follow-up |
| --- | --- | --- |
| Uploaded file | Publisher reports downloading the VSIX directly from GitHub Releases for 0.4.0, not building locally | Use the release baseline above for comparison; its digest is not a Microsoft-side measurement |
| Data handling | Publisher reports no direct collection or retention through the extension | Distinguish local files and optional third-party integrations in the notice and listing |
| Hosting and contact | Publisher accepts repository `PRIVACY.md`, prefers GitHub Issues for general questions and tested both aliases | Both receive mail and send replies from the address originally contacted |
| Remaining decisions | Publisher review, agreement applicability, whether to reply to Microsoft, and candidate authorization are open | No submission or release authorized |

**Draft only:** Could you identify the policy clause and, if available, the file, behavior or listing field involved in the decision on `jakeroxs.agendo` 0.4.0? What review or resubmission process is available, and what evidence would help? For §8(b)(iii), which field counts as the package description, and may that field summarize the disclosures and link to the full text in the README?

### 2026-12-30 - Created

Captured the support suggestion as a draft and owner handoff, not permission to contact Microsoft.
