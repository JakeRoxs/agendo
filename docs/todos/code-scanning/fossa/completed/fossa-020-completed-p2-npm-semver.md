---
status: completed
priority: p2
issue_id: "fossa-020"
tags: [code-scanning, fossa]
dependencies: []
scan_identity: ef95c9b9751ad24f9988ea172145da21ed16cb1e80cdf594e3a172cef3a11588
scan_source: fossa
scan_scope: "https://app.fossa.com/#git+github.com/JakeRoxs/agendo"
scan_grouping: package
scan_target: "npm:semver"
scan_branch: "dev"
scan_revision: "e98d507b2b660d2b6565c665776493fa5eb67be1"
scan_refreshed_at: "2026-12-23T00:16:13.561Z"
scan_analysis_branch: "dev"
scan_review_required: false
---

# npm:semver

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-23T00:16:13.561Z

**Branch:** dev

**Revision:** e98d507b2b660d2b6565c665776493fa5eb67be1

**Scan verification:** Full-project scan 143086902 completed at 2026-12-28T23:44:10.586Z for revision e98d507b2b660d2b6565c665776493fa5eb67be1.

0 reported; 1 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### Package: npm:semver@7.8.5

**Rule:** vulnerability

**Problem:** Uncontrolled Resource Consumption node-semver is the semver parser for node. Prior to versions 5.7.3, 6.3.2, and 7.8.6, parsing a crafted version range containing a long sequence of \`v\` or \`=\` characters can cause excessive CPU use in \`semver\`. Processing time grows quadratically with input length: doubling the input length takes approximately four times as long to process. The impact is denial of service only. Range parsing is synchronous, so a slow parse can block the Node.js event loop and delay other work in the same process. Applications are affected if they pass untrusted range strings to a range-parsing API, such as \`new Range()\`, \`validRange()\`, \`satisfies()\`, \`maxSatisfying()\`, or \`minSatisfying()\`, without an appropriate input-length limit. This issue concerns range parsing, not APIs that only parse or compare individual versions. The reported tests showed substantial delays for crafted strings longer than approximately 16,000 characters, including about 1.3 seconds for 32,000 characters and 5 seconds for 64,000 characters. These measurements depend on the runtime and hardware; 16,000 characters is not a guaranteed safe cutoff. Applications that only process trusted ranges, or enforce a sufficiently small range-length limit before parsing, are not exposed to this attack. The fixes in versions 5.7.3, 6.3.2, and 7.8.6 replace the affected regex-based comparator whitespace normalization with a scanner. The existing exported regular expressions are unchanged. As a workaround, reject untrusted range strings that exceed an application-appropriate length limit before calling any range-parsing API. For applications that only need short ranges, a limit of 256 characters is one option. Choose a limit that accommodates legitimate inputs; do not truncate ranges, because truncation can change their meaning.

**Severity:** medium

**Observation:** Cleared because it was absent from the latest successful result.

[View finding vulnerability:24280458](<https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/dev/72a6b30724c675a90da9cbaacbce8fce838cf129/issues/vulnerability/24280458?revisionScanId=139250630>)

<!-- agendo:scan-snapshot
{"source":"fossa","scope":"https://app.fossa.com/#git+github.com/JakeRoxs/agendo","grouping":"package","target":"npm:semver","branch":"dev","revision":"e98d507b2b660d2b6565c665776493fa5eb67be1","version":1,"retrievedAt":"2026-12-23T00:16:13.561Z","analysisBranch":"dev","scanEvidence":{"scanId":"143086902","scanType":"project","scannedAt":"2026-12-28T23:44:10.586Z","revision":"e98d507b2b660d2b6565c665776493fa5eb67be1"},"findings":[{"id":"vulnerability:24280458","rule":"vulnerability","severity":"medium","message":"Uncontrolled Resource Consumption\n\nnode-semver is the semver parser for node. Prior to versions 5.7.3, 6.3.2, and 7.8.6, parsing a crafted version range containing a long sequence of `v` or `=` characters can cause excessive CPU use in `semver`. Processing time grows quadratically with input length: doubling the input length takes approximately four times as long to process. The impact is denial of service only. Range parsing is synchronous, so a slow parse can block the Node.js event loop and delay other work in the same process. Applications are affected if they pass untrusted range strings to a range-parsing API, such as `new Range()`, `validRange()`, `satisfies()`, `maxSatisfying()`, or `minSatisfying()`, without an appropriate input-length limit. This issue concerns range parsing, not APIs that only parse or compare individual versions. The reported tests showed substantial delays for crafted strings longer than approximately 16,000 characters, including about 1.3 seconds for 32,000 characters and 5 seconds for 64,000 characters. These measurements depend on the runtime and hardware; 16,000 characters is not a guaranteed safe cutoff. Applications that only process trusted ranges, or enforce a sufficiently small range-length limit before parsing, are not exposed to this attack. The fixes in versions 5.7.3, 6.3.2, and 7.8.6 replace the affected regex-based comparator whitespace normalization with a scanner. The existing exported regular expressions are unchanged. As a workaround, reject untrusted range strings that exceed an application-appropriate length limit before calling any range-parsing API. For applications that only need short ranges, a limit of 256 characters is one option. Choose a limit that accommodates legitimate inputs; do not truncate ranges, because truncation can change their meaning.","path":"npm:semver@7.8.5","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/dev/72a6b30724c675a90da9cbaacbce8fce838cf129/issues/vulnerability/24280458?revisionScanId=139250630","returned":false}],"rules":[],"clearedIds":["vulnerability:24280458"]}
-->
<!-- agendo:scan-branches
{"version":1,"lanes":[{"key":"b:dev","branch":"dev","snapshot":{"source":"fossa","scope":"https://app.fossa.com/#git+github.com/JakeRoxs/agendo","grouping":"package","target":"npm:semver","branch":"dev","revision":"e98d507b2b660d2b6565c665776493fa5eb67be1","version":1,"retrievedAt":"2026-12-23T00:16:13.561Z","analysisBranch":"dev","scanEvidence":{"scanId":"143086902","scanType":"project","scannedAt":"2026-12-28T23:44:10.586Z","revision":"e98d507b2b660d2b6565c665776493fa5eb67be1"},"findings":[{"id":"vulnerability:24280458","rule":"vulnerability","severity":"medium","message":"Uncontrolled Resource Consumption\n\nnode-semver is the semver parser for node. Prior to versions 5.7.3, 6.3.2, and 7.8.6, parsing a crafted version range containing a long sequence of `v` or `=` characters can cause excessive CPU use in `semver`. Processing time grows quadratically with input length: doubling the input length takes approximately four times as long to process. The impact is denial of service only. Range parsing is synchronous, so a slow parse can block the Node.js event loop and delay other work in the same process. Applications are affected if they pass untrusted range strings to a range-parsing API, such as `new Range()`, `validRange()`, `satisfies()`, `maxSatisfying()`, or `minSatisfying()`, without an appropriate input-length limit. This issue concerns range parsing, not APIs that only parse or compare individual versions. The reported tests showed substantial delays for crafted strings longer than approximately 16,000 characters, including about 1.3 seconds for 32,000 characters and 5 seconds for 64,000 characters. These measurements depend on the runtime and hardware; 16,000 characters is not a guaranteed safe cutoff. Applications that only process trusted ranges, or enforce a sufficiently small range-length limit before parsing, are not exposed to this attack. The fixes in versions 5.7.3, 6.3.2, and 7.8.6 replace the affected regex-based comparator whitespace normalization with a scanner. The existing exported regular expressions are unchanged. As a workaround, reject untrusted range strings that exceed an application-appropriate length limit before calling any range-parsing API. For applications that only need short ranges, a limit of 256 characters is one option. Choose a limit that accommodates legitimate inputs; do not truncate ranges, because truncation can change their meaning.","path":"npm:semver@7.8.5","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/dev/72a6b30724c675a90da9cbaacbce8fce838cf129/issues/vulnerability/24280458?revisionScanId=139250630","returned":false}],"rules":[],"clearedIds":["vulnerability:24280458"]}}]}
--><!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [x] [vulnerability:24280458] `vulnerability` — Uncontrolled Resource Consumption node-semver is the semver parser for node. Prior to versions 5.7.3, 6.3.2, and 7.8.6, parsing a crafted version range containing a long sequence of \`v\` or \`=\` characters can cause excessive CPU use in \`semver\`. Processing time grows quadratically with input length: doubling the input length takes approximately four times as long to process. The impact is denial of service only. Range parsing is synchronous, so a slow parse can block the Node.js event loop and delay other work in the same process. Applications are affected if they pass untrusted range strings to a range-parsing API, such as \`new Range()\`, \`validRange()\`, \`satisfies()\`, \`maxSatisfying()\`, or \`minSatisfying()\`, without an appropriate input-length limit. This issue concerns range parsing, not APIs that only parse or compare individual versions. The reported tests showed substantial delays for crafted strings longer than approximately 16,000 characters, including about 1.3 seconds for 32,000 characters and 5 seconds for 64,000 characters. These measurements depend on the runtime and hardware; 16,000 characters is not a guaranteed safe cutoff. Applications that only process trusted ranges, or enforce a sufficiently small range-length limit before parsing, are not exposed to this attack. The fixes in versions 5.7.3, 6.3.2, and 7.8.6 replace the affected regex-based comparator whitespace normalization with a scanner. The existing exported regular expressions are unchanged. As a workaround, reject untrusted range strings that exceed an application-appropriate length limit before calling any range-parsing API. For applications that only need short ranges, a limit of 256 characters is one option. Choose a limit that accommodates legitimate inputs; do not truncate ranges, because truncation can change their meaning. (npm:semver@7.8.5) (not returned)

### End Findings

- [x] Scan findings are resolved and cleared by the latest scanner results
- [x] Verify changes with local tests


## Work Log

### 2026-12-23T00:16:13.561Z - Scanner import

Scanner findings: 0 resolved, 0 open, 0 unknown, 1 cleared (not returned).

### 2026-12-23T00:16:13.561Z - Scanner import

Scanner findings: 0 resolved, 0 open, 0 unknown, 1 cleared (not returned). Status changed to completed.

### 2026-12-16T19:57:34.012Z - Scanner import

Scanner findings: 0 resolved, 1 open, 0 unknown.



### 2026-12-16T20:26:47.536Z

Updated the semver lock entry from 7.8.5 to patched 7.8.6 with `npm update semver --package-lock-only --ignore-scripts`; no package.json range changed. `npm ls semver --all` confirms both dev dependency paths dedupe to 7.8.6. `npm test` passed (818 passing, 1 pending; extension host exit 0). The existing FOSSA scan targets the pre-update revision; keep the scan-clearance criterion open pending a new FOSSA result.

req:fossa020-semver-lock-update-20261216


## Resume Context

**Current state:** `package-lock.json` now resolves semver to patched 7.8.6. The full local test suite passes (818 passing, 1 pending). The latest FOSSA result predates this lockfile update and still reports 7.8.5.

**Next step:** Refresh/import FOSSA results for the updated revision and confirm the vulnerability is cleared.



**Current state:** `package-lock.json` now resolves semver to patched 7.8.6. The full local test suite passes (818 passing, 1 pending). The latest FOSSA result predates this lockfile update and still reports 7.8.5.

**Next step:** Refresh/import FOSSA results for the updated revision and confirm the vulnerability is cleared.

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-23T00:16:13.561Z. Scanner findings: 0 resolved, 0 open, 0 unknown, 1 cleared (not returned).
**Next step:** All findings and recorded acceptance criteria are satisfied.
<!-- agendo:scan-resume:end -->

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-23T00:16:13.561Z. Scanner findings: 0 resolved, 0 open, 0 unknown, 1 cleared (not returned).
**Next step:** All findings and recorded acceptance criteria are satisfied.
<!-- agendo:scan-resume:end -->


## Merged Source History

This todo consolidates 1 scanner todos for `npm:semver`:
- **fossa-020** (dev, `npm:semver@7.8.5`, completed, refreshed 2026-12-23T00:16:13.561Z)

Original human-authored sections are preserved verbatim below for reversibility. Removing this section restores the original file set.

### From fossa-020 — Resume Context (superseded by consolidation)
