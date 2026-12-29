---
status: backlogged
priority: p3
issue_id: "fossa-004"
tags: [code-scanning, fossa]
dependencies: []
scan_identity: 5468c642ffbe9bf5be0cb70b388b58bcac537a95e4b34d8b4645d65e01b53f2f
scan_source: fossa
scan_scope: "https://app.fossa.com/#git+github.com/JakeRoxs/agendo"
scan_grouping: package
scan_target: "npm:jszip"
scan_branch: "dev"
scan_revision: "e98d507b2b660d2b6565c665776493fa5eb67be1"
scan_refreshed_at: "2026-12-28T23:47:23.391Z"
scan_analysis_branch: "dev"
scan_review_required: true
---

# npm:jszip

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-28T23:47:23.391Z

**Branch:** dev

**Revision:** e98d507b2b660d2b6565c665776493fa5eb67be1

**Scan verification:** Full-project scan 143086902 completed at 2026-12-28T23:44:10.586Z for revision e98d507b2b660d2b6565c665776493fa5eb67be1.

3 reported; 0 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### Package: npm:jszip@3.10.2

**Rule:** policy\_flag

**Problem:** Ignored in FOSSA: These packages contain code files that may require you to disclose your source code under a compatible license, unless they’re distributed and run as completely separate processes & packages.

**Severity:** info

[View finding licensing:24188927](<https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/dev/e98d507b2b660d2b6565c665776493fa5eb67be1/issues/licensing/24188927?revisionScanId=143086902>)

#### Package: npm:jszip@3.10.2

**Rule:** policy\_flag

**Problem:** Ignored in FOSSA: These packages contain code files that may require you to disclose your source code under a compatible license, unless they’re distributed and run as completely separate processes & packages.

**Severity:** info

[View finding licensing:24188935](<https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/dev/e98d507b2b660d2b6565c665776493fa5eb67be1/issues/licensing/24188935?revisionScanId=143086902>)

#### Package: npm:jszip@3.10.2

**Rule:** vulnerability

**Problem:** Ignored in FOSSA: Improper Limitation of a Pathname to a Restricted Directory ('Path Traversal') JSZip 3.8.0 through 3.10.2 contains a path traversal vulnerability in loadAsync because utils.resolve fails to sanitize backslash-separated and absolute entry names. Attackers can supply crafted archives with names like ..\\..\\evil.txt or absolute paths to write files outside the extraction directory when applications use path.join or path.resolve.

**Severity:** low

[View finding vulnerability:24280459](<https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/dev/e98d507b2b660d2b6565c665776493fa5eb67be1/issues/vulnerability/24280459?revisionScanId=143086902>)

<!-- agendo:scan-snapshot
{"source":"fossa","scope":"https://app.fossa.com/#git+github.com/JakeRoxs/agendo","grouping":"package","target":"npm:jszip","branch":"dev","revision":"e98d507b2b660d2b6565c665776493fa5eb67be1","version":1,"retrievedAt":"2026-12-28T23:47:23.391Z","analysisBranch":"dev","scanEvidence":{"scanId":"143086902","scanType":"project","scannedAt":"2026-12-28T23:44:10.586Z","revision":"e98d507b2b660d2b6565c665776493fa5eb67be1"},"findings":[{"id":"licensing:24188927","rule":"policy_flag","severity":"info","message":"Ignored in FOSSA: These packages contain code files that may require you to disclose your source code under a compatible license, unless they’re distributed and run as completely separate processes & packages.","path":"npm:jszip@3.10.2","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/dev/e98d507b2b660d2b6565c665776493fa5eb67be1/issues/licensing/24188927?revisionScanId=143086902","ignored":true,"returned":true},{"id":"licensing:24188935","rule":"policy_flag","severity":"info","message":"Ignored in FOSSA: These packages contain code files that may require you to disclose your source code under a compatible license, unless they’re distributed and run as completely separate processes & packages.","path":"npm:jszip@3.10.2","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/dev/e98d507b2b660d2b6565c665776493fa5eb67be1/issues/licensing/24188935?revisionScanId=143086902","ignored":true,"returned":true},{"id":"vulnerability:24280459","rule":"vulnerability","severity":"low","message":"Ignored in FOSSA: Improper Limitation of a Pathname to a Restricted Directory ('Path Traversal')\n\nJSZip 3.8.0 through 3.10.2 contains a path traversal vulnerability in loadAsync because utils.resolve fails to sanitize backslash-separated and absolute entry names. Attackers can supply crafted archives with names like ..\\..\\evil.txt or absolute paths to write files outside the extraction directory when applications use path.join or path.resolve.","path":"npm:jszip@3.10.2","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/dev/e98d507b2b660d2b6565c665776493fa5eb67be1/issues/vulnerability/24280459?revisionScanId=143086902","ignored":true,"returned":true}],"rules":[]}
-->
<!-- agendo:scan-branches
{"version":1,"lanes":[{"key":"b:main","branch":"main","snapshot":{"source":"fossa","scope":"https://app.fossa.com/#git+github.com/JakeRoxs/agendo","grouping":"package","target":"npm:jszip","branch":"main","revision":"126b76fa36d1cd4e28298770b8705e8f3ca23e13","version":1,"retrievedAt":"2026-12-23T00:33:55.607Z","analysisBranch":"main","scanEvidence":{"scanId":"141080536","scanType":"project","scannedAt":"2026-12-20T03:50:56.497Z","revision":"126b76fa36d1cd4e28298770b8705e8f3ca23e13"},"findings":[{"id":"licensing:24188927","rule":"policy_flag","severity":"info","message":"Ignored in FOSSA: These packages contain code files that may require you to disclose your source code under a compatible license, unless they’re distributed and run as completely separate processes & packages.","path":"npm:jszip@3.10.2","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/126b76fa36d1cd4e28298770b8705e8f3ca23e13/issues/licensing/24188927?revisionScanId=141080536","ignored":true,"returned":true},{"id":"licensing:24188935","rule":"policy_flag","severity":"info","message":"Ignored in FOSSA: These packages contain code files that may require you to disclose your source code under a compatible license, unless they’re distributed and run as completely separate processes & packages.","path":"npm:jszip@3.10.2","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/126b76fa36d1cd4e28298770b8705e8f3ca23e13/issues/licensing/24188935?revisionScanId=141080536","ignored":true,"returned":true},{"id":"vulnerability:24280459","rule":"vulnerability","severity":"low","message":"Ignored in FOSSA: Improper Limitation of a Pathname to a Restricted Directory ('Path Traversal')\n\nJSZip 3.8.0 through 3.10.2 contains a path traversal vulnerability in loadAsync because utils.resolve fails to sanitize backslash-separated and absolute entry names. Attackers can supply crafted archives with names like ..\\..\\evil.txt or absolute paths to write files outside the extraction directory when applications use path.join or path.resolve.","path":"npm:jszip@3.10.2","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/126b76fa36d1cd4e28298770b8705e8f3ca23e13/issues/vulnerability/24280459?revisionScanId=141080536","ignored":true,"returned":true}],"rules":[]}},{"key":"b:dev","branch":"dev","snapshot":{"source":"fossa","scope":"https://app.fossa.com/#git+github.com/JakeRoxs/agendo","grouping":"package","target":"npm:jszip","branch":"dev","revision":"e98d507b2b660d2b6565c665776493fa5eb67be1","version":1,"retrievedAt":"2026-12-28T23:47:23.391Z","analysisBranch":"dev","scanEvidence":{"scanId":"143086902","scanType":"project","scannedAt":"2026-12-28T23:44:10.586Z","revision":"e98d507b2b660d2b6565c665776493fa5eb67be1"},"findings":[{"id":"licensing:24188927","rule":"policy_flag","severity":"info","message":"Ignored in FOSSA: These packages contain code files that may require you to disclose your source code under a compatible license, unless they’re distributed and run as completely separate processes & packages.","path":"npm:jszip@3.10.2","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/dev/e98d507b2b660d2b6565c665776493fa5eb67be1/issues/licensing/24188927?revisionScanId=143086902","ignored":true,"returned":true},{"id":"licensing:24188935","rule":"policy_flag","severity":"info","message":"Ignored in FOSSA: These packages contain code files that may require you to disclose your source code under a compatible license, unless they’re distributed and run as completely separate processes & packages.","path":"npm:jszip@3.10.2","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/dev/e98d507b2b660d2b6565c665776493fa5eb67be1/issues/licensing/24188935?revisionScanId=143086902","ignored":true,"returned":true},{"id":"vulnerability:24280459","rule":"vulnerability","severity":"low","message":"Ignored in FOSSA: Improper Limitation of a Pathname to a Restricted Directory ('Path Traversal')\n\nJSZip 3.8.0 through 3.10.2 contains a path traversal vulnerability in loadAsync because utils.resolve fails to sanitize backslash-separated and absolute entry names. Attackers can supply crafted archives with names like ..\\..\\evil.txt or absolute paths to write files outside the extraction directory when applications use path.join or path.resolve.","path":"npm:jszip@3.10.2","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/dev/e98d507b2b660d2b6565c665776493fa5eb67be1/issues/vulnerability/24280459?revisionScanId=143086902","ignored":true,"returned":true}],"rules":[]}}]}
--><!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [ ] [licensing:24188927] `policy_flag` — Ignored in FOSSA: These packages contain code files that may require you to disclose your source code under a compatible license, unless they’re distributed and run as completely separate processes & packages. (npm:jszip@3.10.2) (ignored) — main: ignored · dev: ignored
- [ ] [licensing:24188935] `policy_flag` — Ignored in FOSSA: These packages contain code files that may require you to disclose your source code under a compatible license, unless they’re distributed and run as completely separate processes & packages. (npm:jszip@3.10.2) (ignored) — main: ignored · dev: ignored
- [ ] [vulnerability:24280459] `vulnerability` — Ignored in FOSSA: Improper Limitation of a Pathname to a Restricted Directory ('Path Traversal') JSZip 3.8.0 through 3.10.2 contains a path traversal vulnerability in loadAsync because utils.resolve fails to sanitize backslash-separated and absolute entry names. Attackers can supply crafted archives with names like ..\\..\\evil.txt or absolute paths to write files outside the extraction directory when applications use path.join or path.resolve. (npm:jszip@3.10.2) (ignored) — main: ignored · dev: ignored

### End Findings

- [ ] Scan findings are resolved and cleared by the latest scanner results
- [ ] Verify changes with local tests


## Work Log

### 2026-12-28T23:47:23.391Z - Scanner import

Scanner findings: 0 resolved, 3 ignored, 0 open, 0 unknown.

### 2026-12-23T00:33:55.607Z - Scanner import

Scanner findings: 0 resolved, 3 ignored, 0 open, 0 unknown.

### 2026-12-23T00:33:55.607Z - Scanner import

Scanner findings: 0 resolved, 3 ignored, 0 open, 0 unknown. Status changed to backlogged. All outstanding findings have scanner-reported ignored disposition.

### 2026-12-13T23:07:38.006Z - Scanner import

Scanner findings: 0 resolved, 0 open, 2 unknown.

### 2026-12-23T00:16:13.561Z - Scanner import

Scanner findings: 0 resolved, 3 ignored, 0 open, 0 unknown. Status changed to backlogged. All outstanding findings have scanner-reported ignored disposition.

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

### From fossa-013 — Resume Context


## Resume Context

### From fossa-004 — Resume Context (superseded by consolidation)

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-23T00:33:55.607Z. Scanner findings: 0 resolved, 3 ignored, 0 open, 0 unknown.
**Next step:** All scanner findings are explicitly ignored; review the backlog before completing.
<!-- agendo:scan-resume:end -->

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-23T00:33:55.607Z. Scanner findings: 0 resolved, 3 ignored, 0 open, 0 unknown.
**Next step:** All scanner findings are explicitly ignored; review the backlog before completing.
<!-- agendo:scan-resume:end -->

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-28T23:47:23.391Z. Scanner findings: 0 resolved, 3 ignored, 0 open, 0 unknown.
**Next step:** All scanner findings are explicitly ignored; review the backlog before completing.
<!-- agendo:scan-resume:end -->


## Merged Source History

This todo consolidates 2 scanner todos for `npm:jszip`:
- **fossa-004** (main, `npm:jszip@3.10.2`, backlogged, refreshed 2026-12-23T00:33:55.607Z)
- **fossa-013** (dev, `npm:jszip@3.10.2`, backlogged, refreshed 2026-12-23T00:16:13.561Z)

Original human-authored sections are preserved verbatim below for reversibility. Removing this section restores the original file set.

### From fossa-013 — Work Log
