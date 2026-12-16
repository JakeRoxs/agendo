---
status: backlogged
priority: p1
issue_id: "fossa-019"
tags: [code-scanning, fossa]
dependencies: []
scan_identity: b20a35207d4cc74b1854fe0de9c69c721603747b7442c0f8d77f52b8897143b9
scan_source: fossa
scan_scope: "https://app.fossa.com/#git+github.com/JakeRoxs/agendo"
scan_grouping: package
scan_target: "npm:diff@9.0.0"
scan_branch: "dev"
scan_revision: "72a6b30724c675a90da9cbaacbce8fce838cf129"
scan_refreshed_at: "2026-12-16T19:57:34.012Z"
scan_analysis_branch: "dev"
scan_review_required: true
---

# npm:diff@9.0.0

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-16T19:57:34.012Z

**Branch:** dev

**Revision:** 72a6b30724c675a90da9cbaacbce8fce838cf129

**Scan verification:** Full-project scan 139250630 completed at 2026-12-16T19:52:25.676Z for revision 72a6b30724c675a90da9cbaacbce8fce838cf129.

1 reported; 0 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### Package: npm:diff@9.0.0

**Rule:** vulnerability

**Problem:** Ignored in FOSSA: Uncontrolled Recursion jsdiff through 9.0.0 contains an uncontrolled recursion vulnerability in applyPatches() that allows attackers to exhaust the call stack via multi-file patches. Attackers can supply a patch with thousands of file sections, triggering a RangeError when callbacks complete synchronously and crashing the application.

**Severity:** high

[View finding vulnerability:24190707](<https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/dev/72a6b30724c675a90da9cbaacbce8fce838cf129/issues/vulnerability/24190707?revisionScanId=139250630>)

<!-- agendo:scan-snapshot
{"source":"fossa","scope":"https://app.fossa.com/#git+github.com/JakeRoxs/agendo","grouping":"package","branch":"dev","revision":"72a6b30724c675a90da9cbaacbce8fce838cf129","target":"npm:diff@9.0.0","version":1,"retrievedAt":"2026-12-16T19:57:34.012Z","analysisBranch":"dev","scanEvidence":{"scanId":"139250630","scanType":"project","scannedAt":"2026-12-16T19:52:25.676Z","revision":"72a6b30724c675a90da9cbaacbce8fce838cf129"},"findings":[{"id":"vulnerability:24190707","rule":"vulnerability","severity":"high","message":"Ignored in FOSSA: Uncontrolled Recursion\n\njsdiff through 9.0.0 contains an uncontrolled recursion vulnerability in applyPatches() that allows attackers to exhaust the call stack via multi-file patches. Attackers can supply a patch with thousands of file sections, triggering a RangeError when callbacks complete synchronously and crashing the application.","path":"npm:diff@9.0.0","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/dev/72a6b30724c675a90da9cbaacbce8fce838cf129/issues/vulnerability/24190707?revisionScanId=139250630","ignored":true,"returned":true}],"rules":[]}
-->
<!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [ ] [vulnerability:24190707] `vulnerability` — Ignored in FOSSA: Uncontrolled Recursion jsdiff through 9.0.0 contains an uncontrolled recursion vulnerability in applyPatches() that allows attackers to exhaust the call stack via multi-file patches. Attackers can supply a patch with thousands of file sections, triggering a RangeError when callbacks complete synchronously and crashing the application. (npm:diff@9.0.0) (ignored)

### End Findings

- [ ] Scan findings are resolved and cleared by the latest scanner results
- [ ] Verify changes with local tests


## Work Log

### 2026-12-16T19:57:34.012Z - Scanner import

Scanner findings: 0 resolved, 1 ignored, 0 open, 0 unknown. Status changed to backlogged. All outstanding findings have scanner-reported ignored disposition.

### 2026-12-14T09:58:29.991Z - Scanner import

Scanner findings: 0 resolved, 0 open, 1 unknown.

### 2026-12-14T09:44:38.254Z - Scanner import

Scanner findings: 0 resolved, 0 open, 1 unknown.

### 2026-12-14T06:17:56.433Z - Scanner import

Scanner findings: 0 resolved, 0 open, 1 unknown.



### 2026-12-14T08:27:12.819Z

Checked the upstream jsdiff patch and npm registry on 2026-12-14: PR #740 was merged as a2919b09726117d5a69bb9151704ad02f6e637d1, but npm latest remains diff@9.0.0, so no fixed published version can be selected yet. The finding remains unverified and unresolved; no version override or scan clearance applied.

req:fossa019-upstream-fix-check-2026-12-14


## Resume Context

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-16T19:57:34.012Z. Scanner findings: 0 resolved, 1 ignored, 0 open, 0 unknown.
**Next step:** All scanner findings are explicitly ignored; review the backlog before completing.
<!-- agendo:scan-resume:end -->

