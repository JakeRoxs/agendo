---
status: pending
priority: p3
issue_id: "fossa-011"
tags: [code-scanning, fossa]
dependencies: []
scan_identity: 47b782493262584028c0243f02e9201b7c45fc48e14b72f8d9252c09d0e4816a
scan_source: fossa
scan_scope: "https://app.fossa.com/#git+github.com/JakeRoxs/agendo"
scan_grouping: package
scan_target: "npm:find-up@5.0.0"
scan_branch: "dev"
scan_revision: "bdda9af5d3b682a94b78bc2836efbfdfdba95f68"
scan_refreshed_at: "2026-12-14T05:31:19.887Z"
scan_analysis_branch: "dev"
scan_review_required: true
---

# npm:find-up@5.0.0

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-14T05:31:19.887Z

**Branch:** dev

**Revision:** bdda9af5d3b682a94b78bc2836efbfdfdba95f68

1 reported; 0 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### Package: npm:find-up@5.0.0

**Rule:** outdated\_dependency

**Problem:** Major difference of 3 or more

**Severity:** info

[View finding quality:24188928](<https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/bdda9af5d3b682a94b78bc2836efbfdfdba95f68/issues/quality/24188928?revisionScanId=137410164>)

<!-- agendo:scan-snapshot
{"source":"fossa","scope":"https://app.fossa.com/#git+github.com/JakeRoxs/agendo","grouping":"package","branch":"dev","revision":"bdda9af5d3b682a94b78bc2836efbfdfdba95f68","target":"npm:find-up@5.0.0","version":1,"retrievedAt":"2026-12-14T05:31:19.887Z","analysisBranch":"dev","findings":[{"id":"quality:24188928","rule":"outdated_dependency","severity":"info","message":"Major difference of 3 or more","path":"npm:find-up@5.0.0","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/bdda9af5d3b682a94b78bc2836efbfdfdba95f68/issues/quality/24188928?revisionScanId=137410164","returned":true}],"rules":[]}
-->
<!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [ ] [quality:24188928] `outdated_dependency` — Major difference of 3 or more (npm:find-up@5.0.0)

### End Findings


- [ ] Scan findings are resolved and cleared by the latest scanner results
- [ ] Verify changes with local tests

## Work Log

### 2026-12-14T05:31:19.887Z - Scanner import

Scanner findings: 0 resolved, 0 open, 1 unknown.


## Resume Context

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-14T05:31:19.887Z. Scanner findings: 0 resolved, 0 open, 1 unknown.
**Next step:** Verify the remaining findings against the scanner before completing this todo.
<!-- agendo:scan-resume:end -->
