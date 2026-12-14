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
scan_revision: "bdda9af5d3b682a94b78bc2836efbfdfdba95f68"
scan_refreshed_at: "2026-12-14T05:31:19.887Z"
scan_analysis_branch: "dev"
scan_review_required: true
---

# npm:jszip@3.10.2

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-14T05:31:19.887Z

**Branch:** dev

**Revision:** bdda9af5d3b682a94b78bc2836efbfdfdba95f68

2 reported; 0 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### Package: npm:jszip@3.10.2

**Rule:** policy\_flag

**Problem:** These packages contain code files that may require you to disclose your source code under a compatible license, unless they’re distributed and run as completely separate processes & packages.

**Severity:** info

[View finding licensing:24188927](<https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/bdda9af5d3b682a94b78bc2836efbfdfdba95f68/issues/licensing/24188927?revisionScanId=137410164>)

#### Package: npm:jszip@3.10.2

**Rule:** policy\_flag

**Problem:** These packages contain code files that may require you to disclose your source code under a compatible license, unless they’re distributed and run as completely separate processes & packages.

**Severity:** info

[View finding licensing:24188935](<https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/bdda9af5d3b682a94b78bc2836efbfdfdba95f68/issues/licensing/24188935?revisionScanId=137410164>)

<!-- agendo:scan-snapshot
{"source":"fossa","scope":"https://app.fossa.com/#git+github.com/JakeRoxs/agendo","grouping":"package","branch":"dev","revision":"bdda9af5d3b682a94b78bc2836efbfdfdba95f68","target":"npm:jszip@3.10.2","version":1,"retrievedAt":"2026-12-14T05:31:19.887Z","analysisBranch":"dev","findings":[{"id":"licensing:24188927","rule":"policy_flag","severity":"info","message":"These packages contain code files that may require you to disclose your source code under a compatible license, unless they’re distributed and run as completely separate processes & packages.","path":"npm:jszip@3.10.2","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/bdda9af5d3b682a94b78bc2836efbfdfdba95f68/issues/licensing/24188927?revisionScanId=137410164","returned":true},{"id":"licensing:24188935","rule":"policy_flag","severity":"info","message":"These packages contain code files that may require you to disclose your source code under a compatible license, unless they’re distributed and run as completely separate processes & packages.","path":"npm:jszip@3.10.2","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/bdda9af5d3b682a94b78bc2836efbfdfdba95f68/issues/licensing/24188935?revisionScanId=137410164","returned":true}],"rules":[]}
-->
<!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [ ] [licensing:24188927] `policy_flag` — These packages contain code files that may require you to disclose your source code under a compatible license, unless they’re distributed and run as completely separate processes & packages. (npm:jszip@3.10.2)
- [ ] [licensing:24188935] `policy_flag` — These packages contain code files that may require you to disclose your source code under a compatible license, unless they’re distributed and run as completely separate processes & packages. (npm:jszip@3.10.2)

### End Findings


- [ ] Scan findings are resolved and cleared by the latest scanner results
- [ ] Verify changes with local tests

## Work Log

### 2026-12-14T05:31:19.887Z - Scanner import

Scanner findings: 0 resolved, 0 open, 2 unknown.


## Resume Context

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-14T05:31:19.887Z. Scanner findings: 0 resolved, 0 open, 2 unknown.
**Next step:** Verify the remaining findings against the scanner before completing this todo.
<!-- agendo:scan-resume:end -->
