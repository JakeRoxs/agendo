---
status: in-progress
priority: p2
issue_id: "fossa-020"
tags: [code-scanning, fossa]
dependencies: []
scan_identity: a8ab40bec9d5f509ded1af4e79e4f3e71c190cdcea8c502b939165b95b8b0ddd
scan_source: fossa
scan_scope: "https://app.fossa.com/#git+github.com/JakeRoxs/agendo"
scan_grouping: package
scan_target: "npm:semver@7.8.5"
scan_branch: "dev"
scan_revision: "72a6b30724c675a90da9cbaacbce8fce838cf129"
scan_refreshed_at: "2026-12-16T19:57:34.012Z"
scan_analysis_branch: "dev"
scan_review_required: true
---

# npm:semver@7.8.5

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-16T19:57:34.012Z

**Branch:** dev

**Revision:** 72a6b30724c675a90da9cbaacbce8fce838cf129

**Scan verification:** Full-project scan 139250630 completed at 2026-12-16T19:52:25.676Z for revision 72a6b30724c675a90da9cbaacbce8fce838cf129.

1 reported; 0 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### Package: npm:semver@7.8.5

**Rule:** vulnerability

**Problem:** Uncontrolled Resource Consumption node-semver is the semver parser for node. Prior to versions 5.7.3, 6.3.2, and 7.8.6, parsing a crafted version range containing a long sequence of \`v\` or \`=\` characters can cause excessive CPU use in \`semver\`. Processing time grows quadratically with input length: doubling the input length takes approximately four times as long to process. The impact is denial of service only. Range parsing is synchronous, so a slow parse can block the Node.js event loop and delay other work in the same process. Applications are affected if they pass untrusted range strings to a range-parsing API, such as \`new Range()\`, \`validRange()\`, \`satisfies()\`, \`maxSatisfying()\`, or \`minSatisfying()\`, without an appropriate input-length limit. This issue concerns range parsing, not APIs that only parse or compare individual versions. The reported tests showed substantial delays for crafted strings longer than approximately 16,000 characters, including about 1.3 seconds for 32,000 characters and 5 seconds for 64,000 characters. These measurements depend on the runtime and hardware; 16,000 characters is not a guaranteed safe cutoff. Applications that only process trusted ranges, or enforce a sufficiently small range-length limit before parsing, are not exposed to this attack. The fixes in versions 5.7.3, 6.3.2, and 7.8.6 replace the affected regex-based comparator whitespace normalization with a scanner. The existing exported regular expressions are unchanged. As a workaround, reject untrusted range strings that exceed an application-appropriate length limit before calling any range-parsing API. For applications that only need short ranges, a limit of 256 characters is one option. Choose a limit that accommodates legitimate inputs; do not truncate ranges, because truncation can change their meaning.

**Severity:** medium

[View finding vulnerability:24280458](<https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/dev/72a6b30724c675a90da9cbaacbce8fce838cf129/issues/vulnerability/24280458?revisionScanId=139250630>)

<!-- agendo:scan-snapshot
{"source":"fossa","scope":"https://app.fossa.com/#git+github.com/JakeRoxs/agendo","grouping":"package","branch":"dev","revision":"72a6b30724c675a90da9cbaacbce8fce838cf129","target":"npm:semver@7.8.5","version":1,"retrievedAt":"2026-12-16T19:57:34.012Z","analysisBranch":"dev","scanEvidence":{"scanId":"139250630","scanType":"project","scannedAt":"2026-12-16T19:52:25.676Z","revision":"72a6b30724c675a90da9cbaacbce8fce838cf129"},"findings":[{"id":"vulnerability:24280458","rule":"vulnerability","severity":"medium","message":"Uncontrolled Resource Consumption\n\nnode-semver is the semver parser for node. Prior to versions 5.7.3, 6.3.2, and 7.8.6, parsing a crafted version range containing a long sequence of `v` or `=` characters can cause excessive CPU use in `semver`. Processing time grows quadratically with input length: doubling the input length takes approximately four times as long to process. The impact is denial of service only. Range parsing is synchronous, so a slow parse can block the Node.js event loop and delay other work in the same process. Applications are affected if they pass untrusted range strings to a range-parsing API, such as `new Range()`, `validRange()`, `satisfies()`, `maxSatisfying()`, or `minSatisfying()`, without an appropriate input-length limit. This issue concerns range parsing, not APIs that only parse or compare individual versions. The reported tests showed substantial delays for crafted strings longer than approximately 16,000 characters, including about 1.3 seconds for 32,000 characters and 5 seconds for 64,000 characters. These measurements depend on the runtime and hardware; 16,000 characters is not a guaranteed safe cutoff. Applications that only process trusted ranges, or enforce a sufficiently small range-length limit before parsing, are not exposed to this attack. The fixes in versions 5.7.3, 6.3.2, and 7.8.6 replace the affected regex-based comparator whitespace normalization with a scanner. The existing exported regular expressions are unchanged. As a workaround, reject untrusted range strings that exceed an application-appropriate length limit before calling any range-parsing API. For applications that only need short ranges, a limit of 256 characters is one option. Choose a limit that accommodates legitimate inputs; do not truncate ranges, because truncation can change their meaning.","path":"npm:semver@7.8.5","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/dev/72a6b30724c675a90da9cbaacbce8fce838cf129/issues/vulnerability/24280458?revisionScanId=139250630","resolved":false,"returned":true}],"rules":[]}
-->
<!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [ ] [vulnerability:24280458] `vulnerability` — Uncontrolled Resource Consumption node-semver is the semver parser for node. Prior to versions 5.7.3, 6.3.2, and 7.8.6, parsing a crafted version range containing a long sequence of \`v\` or \`=\` characters can cause excessive CPU use in \`semver\`. Processing time grows quadratically with input length: doubling the input length takes approximately four times as long to process. The impact is denial of service only. Range parsing is synchronous, so a slow parse can block the Node.js event loop and delay other work in the same process. Applications are affected if they pass untrusted range strings to a range-parsing API, such as \`new Range()\`, \`validRange()\`, \`satisfies()\`, \`maxSatisfying()\`, or \`minSatisfying()\`, without an appropriate input-length limit. This issue concerns range parsing, not APIs that only parse or compare individual versions. The reported tests showed substantial delays for crafted strings longer than approximately 16,000 characters, including about 1.3 seconds for 32,000 characters and 5 seconds for 64,000 characters. These measurements depend on the runtime and hardware; 16,000 characters is not a guaranteed safe cutoff. Applications that only process trusted ranges, or enforce a sufficiently small range-length limit before parsing, are not exposed to this attack. The fixes in versions 5.7.3, 6.3.2, and 7.8.6 replace the affected regex-based comparator whitespace normalization with a scanner. The existing exported regular expressions are unchanged. As a workaround, reject untrusted range strings that exceed an application-appropriate length limit before calling any range-parsing API. For applications that only need short ranges, a limit of 256 characters is one option. Choose a limit that accommodates legitimate inputs; do not truncate ranges, because truncation can change their meaning. (npm:semver@7.8.5)

### End Findings


- [ ] Scan findings are resolved and cleared by the latest scanner results
- [x] Verify changes with local tests

## Work Log

### 2026-12-16T19:57:34.012Z - Scanner import

Scanner findings: 0 resolved, 1 open, 0 unknown.



### 2026-12-16T20:26:47.536Z

Updated the semver lock entry from 7.8.5 to patched 7.8.6 with `npm update semver --package-lock-only --ignore-scripts`; no package.json range changed. `npm ls semver --all` confirms both dev dependency paths dedupe to 7.8.6. `npm test` passed (818 passing, 1 pending; extension host exit 0). The existing FOSSA scan targets the pre-update revision; keep the scan-clearance criterion open pending a new FOSSA result.

req:fossa020-semver-lock-update-20261216

## Resume Context


**Current state:** `package-lock.json` now resolves semver to patched 7.8.6. The full local test suite passes (818 passing, 1 pending). The latest FOSSA result predates this lockfile update and still reports 7.8.5.

**Next step:** Refresh/import FOSSA results for the updated revision and confirm the vulnerability is cleared.

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-16T19:57:34.012Z. Scanner findings: 0 resolved, 1 open, 0 unknown.
**Next step:** Verify the remaining findings against the scanner before completing this todo.
<!-- agendo:scan-resume:end -->
