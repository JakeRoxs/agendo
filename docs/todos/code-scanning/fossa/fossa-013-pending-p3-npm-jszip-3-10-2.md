---
status: pending
priority: p3
issue_id: "fossa-013"
tags: [code-scanning, fossa]
dependencies: []
scan_identity: 39d56364ea350db2fa46ab693c456d34f35edc1d3dbf588350c4dea83a9407d2
scan_source: fossa
scan_scope: "https://app.fossa.com/#git+github.com/JakeRoxs/agendo"
scan_grouping: package
scan_target: "npm:jszip@3.10.2"
scan_branch: "dev"
scan_revision: "72a6b30724c675a90da9cbaacbce8fce838cf129"
scan_refreshed_at: "2026-12-16T19:57:34.012Z"
scan_analysis_branch: "dev"
scan_review_required: true
---

# npm:jszip@3.10.2

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-16T19:57:34.012Z

**Branch:** dev

**Revision:** 72a6b30724c675a90da9cbaacbce8fce838cf129

**Scan verification:** Full-project scan 139250630 completed at 2026-12-16T19:52:25.676Z for revision 72a6b30724c675a90da9cbaacbce8fce838cf129.

3 reported; 0 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### Package: npm:jszip@3.10.2

**Rule:** policy\_flag

**Problem:** Ignored in FOSSA: These packages contain code files that may require you to disclose your source code under a compatible license, unless they’re distributed and run as completely separate processes & packages.

**Severity:** info

[View finding licensing:24188927](<https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/dev/72a6b30724c675a90da9cbaacbce8fce838cf129/issues/licensing/24188927?revisionScanId=139250630>)

#### Package: npm:jszip@3.10.2

**Rule:** policy\_flag

**Problem:** Ignored in FOSSA: These packages contain code files that may require you to disclose your source code under a compatible license, unless they’re distributed and run as completely separate processes & packages.

**Severity:** info

[View finding licensing:24188935](<https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/dev/72a6b30724c675a90da9cbaacbce8fce838cf129/issues/licensing/24188935?revisionScanId=139250630>)

#### Package: npm:jszip@3.10.2

**Rule:** vulnerability

**Problem:** Improper Limitation of a Pathname to a Restricted Directory ('Path Traversal') JSZip 3.8.0 through 3.10.2 contains a path traversal vulnerability in loadAsync because utils.resolve fails to sanitize backslash-separated and absolute entry names. Attackers can supply crafted archives with names like ..\\..\\evil.txt or absolute paths to write files outside the extraction directory when applications use path.join or path.resolve.

**Severity:** low

[View finding vulnerability:24280459](<https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/dev/72a6b30724c675a90da9cbaacbce8fce838cf129/issues/vulnerability/24280459?revisionScanId=139250630>)

<!-- agendo:scan-snapshot
{"source":"fossa","scope":"https://app.fossa.com/#git+github.com/JakeRoxs/agendo","grouping":"package","branch":"dev","revision":"72a6b30724c675a90da9cbaacbce8fce838cf129","target":"npm:jszip@3.10.2","version":1,"retrievedAt":"2026-12-16T19:57:34.012Z","analysisBranch":"dev","scanEvidence":{"scanId":"139250630","scanType":"project","scannedAt":"2026-12-16T19:52:25.676Z","revision":"72a6b30724c675a90da9cbaacbce8fce838cf129"},"findings":[{"id":"licensing:24188927","rule":"policy_flag","severity":"info","message":"Ignored in FOSSA: These packages contain code files that may require you to disclose your source code under a compatible license, unless they’re distributed and run as completely separate processes & packages.","path":"npm:jszip@3.10.2","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/dev/72a6b30724c675a90da9cbaacbce8fce838cf129/issues/licensing/24188927?revisionScanId=139250630","ignored":true,"returned":true},{"id":"licensing:24188935","rule":"policy_flag","severity":"info","message":"Ignored in FOSSA: These packages contain code files that may require you to disclose your source code under a compatible license, unless they’re distributed and run as completely separate processes & packages.","path":"npm:jszip@3.10.2","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/dev/72a6b30724c675a90da9cbaacbce8fce838cf129/issues/licensing/24188935?revisionScanId=139250630","ignored":true,"returned":true},{"id":"vulnerability:24280459","rule":"vulnerability","severity":"low","message":"Improper Limitation of a Pathname to a Restricted Directory ('Path Traversal')\n\nJSZip 3.8.0 through 3.10.2 contains a path traversal vulnerability in loadAsync because utils.resolve fails to sanitize backslash-separated and absolute entry names. Attackers can supply crafted archives with names like ..\\..\\evil.txt or absolute paths to write files outside the extraction directory when applications use path.join or path.resolve.","path":"npm:jszip@3.10.2","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/dev/72a6b30724c675a90da9cbaacbce8fce838cf129/issues/vulnerability/24280459?revisionScanId=139250630","resolved":false,"returned":true}],"rules":[]}
-->
<!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [ ] [licensing:24188927] `policy_flag` — Ignored in FOSSA: These packages contain code files that may require you to disclose your source code under a compatible license, unless they’re distributed and run as completely separate processes & packages. (npm:jszip@3.10.2) (ignored)
- [ ] [licensing:24188935] `policy_flag` — Ignored in FOSSA: These packages contain code files that may require you to disclose your source code under a compatible license, unless they’re distributed and run as completely separate processes & packages. (npm:jszip@3.10.2) (ignored)
- [ ] [vulnerability:24280459] `vulnerability` — Improper Limitation of a Pathname to a Restricted Directory ('Path Traversal') JSZip 3.8.0 through 3.10.2 contains a path traversal vulnerability in loadAsync because utils.resolve fails to sanitize backslash-separated and absolute entry names. Attackers can supply crafted archives with names like ..\\..\\evil.txt or absolute paths to write files outside the extraction directory when applications use path.join or path.resolve. (npm:jszip@3.10.2)

### End Findings

- [ ] Scan findings are resolved and cleared by the latest scanner results
- [ ] Verify changes with local tests


## Work Log

### 2026-12-16T19:57:34.012Z - Scanner import

Scanner findings: 0 resolved, 2 ignored, 1 open, 0 unknown. Status changed to pending.

### 2026-12-14T10:32:07.118Z - Scanner import

Scanner findings: 0 resolved, 0 open, 2 unknown.

### 2026-12-14T09:58:29.991Z - Scanner import

Scanner findings: 0 resolved, 0 open, 2 unknown.

### 2026-12-14T09:44:38.254Z - Scanner import

Scanner findings: 0 resolved, 0 open, 2 unknown.

### 2026-12-14T06:17:56.433Z - Scanner import

Scanner findings: 0 resolved, 0 open, 2 unknown.

### 2026-12-14T05:31:19.887Z - Scanner import

Scanner findings: 0 resolved, 0 open, 2 unknown.


## Resume Context

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-16T19:57:34.012Z. Scanner findings: 0 resolved, 2 ignored, 1 open, 0 unknown.
**Next step:** Verify the remaining findings against the scanner before completing this todo.
<!-- agendo:scan-resume:end -->

