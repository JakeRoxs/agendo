---
status: backlogged
priority: p1
issue_id: "fossa-001"
tags: [code-scanning, fossa]
dependencies: []
scan_identity: da2fb1d4d094423c505d640c3b869465874df16a206dec8a94b7701ae8d4fb5f
scan_source: fossa
scan_scope: "https://app.fossa.com/#git+github.com/JakeRoxs/agendo"
scan_grouping: package
scan_target: "npm:diff"
scan_branch: "dev"
scan_revision: "e98d507b2b660d2b6565c665776493fa5eb67be1"
scan_refreshed_at: "2026-12-28T23:47:23.373Z"
scan_analysis_branch: "dev"
scan_review_required: true
---

# npm:diff

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-28T23:47:23.373Z

**Branch:** dev

**Revision:** e98d507b2b660d2b6565c665776493fa5eb67be1

**Scan verification:** Full-project scan 143086902 completed at 2026-12-28T23:44:10.586Z for revision e98d507b2b660d2b6565c665776493fa5eb67be1.

0 reported; 2 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### Package: npm:diff@8.0.4

**Rule:** vulnerability

**Problem:** Uncontrolled Recursion jsdiff through 9.0.0 contains an uncontrolled recursion vulnerability in applyPatches() that allows attackers to exhaust the call stack via multi-file patches. Attackers can supply a patch with thousands of file sections, triggering a RangeError when callbacks complete synchronously and crashing the application.

**Severity:** high

**Observation:** Cleared because it was absent from the latest successful result.

[View finding vulnerability:24188934](<https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/bdda9af5d3b682a94b78bc2836efbfdfdba95f68/issues/vulnerability/24188934?revisionScanId=137410164>)

#### Package: npm:diff@9.0.0

**Rule:** vulnerability

**Problem:** Ignored in FOSSA: Uncontrolled Recursion jsdiff through 9.0.0 contains an uncontrolled recursion vulnerability in applyPatches() that allows attackers to exhaust the call stack via multi-file patches. Attackers can supply a patch with thousands of file sections, triggering a RangeError when callbacks complete synchronously and crashing the application.

**Severity:** high

**Observation:** Cleared because it was absent from the latest successful result.

[View finding vulnerability:24190707](<https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/dev/33cebd98c184055287a39234eee6bb03f9d89e70/issues/vulnerability/24190707?revisionScanId=141052882>)

<!-- agendo:scan-snapshot
{"source":"fossa","scope":"https://app.fossa.com/#git+github.com/JakeRoxs/agendo","grouping":"package","target":"npm:diff","branch":"dev","revision":"e98d507b2b660d2b6565c665776493fa5eb67be1","version":1,"retrievedAt":"2026-12-28T23:47:23.373Z","analysisBranch":"dev","scanEvidence":{"scanId":"143086902","scanType":"project","scannedAt":"2026-12-28T23:44:10.586Z","revision":"e98d507b2b660d2b6565c665776493fa5eb67be1"},"findings":[{"id":"vulnerability:24188934","rule":"vulnerability","severity":"high","message":"Uncontrolled Recursion\n\njsdiff through 9.0.0 contains an uncontrolled recursion vulnerability in applyPatches() that allows attackers to exhaust the call stack via multi-file patches. Attackers can supply a patch with thousands of file sections, triggering a RangeError when callbacks complete synchronously and crashing the application.","path":"npm:diff@8.0.4","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/bdda9af5d3b682a94b78bc2836efbfdfdba95f68/issues/vulnerability/24188934?revisionScanId=137410164","returned":false},{"id":"vulnerability:24190707","rule":"vulnerability","severity":"high","message":"Ignored in FOSSA: Uncontrolled Recursion\n\njsdiff through 9.0.0 contains an uncontrolled recursion vulnerability in applyPatches() that allows attackers to exhaust the call stack via multi-file patches. Attackers can supply a patch with thousands of file sections, triggering a RangeError when callbacks complete synchronously and crashing the application.","path":"npm:diff@9.0.0","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/dev/33cebd98c184055287a39234eee6bb03f9d89e70/issues/vulnerability/24190707?revisionScanId=141052882","ignored":true,"returned":false}],"rules":[],"clearedIds":["vulnerability:24188934","vulnerability:24190707"]}
-->
<!-- agendo:scan-branches
{"version":1,"lanes":[{"key":"b:main","branch":"main","snapshot":{"source":"fossa","scope":"https://app.fossa.com/#git+github.com/JakeRoxs/agendo","grouping":"package","target":"npm:diff","branch":"main","revision":"126b76fa36d1cd4e28298770b8705e8f3ca23e13","version":1,"retrievedAt":"2026-12-26T01:44:58.856Z","analysisBranch":"main","scanEvidence":{"scanId":"141080536","scanType":"project","scannedAt":"2026-12-20T03:50:56.497Z","revision":"126b76fa36d1cd4e28298770b8705e8f3ca23e13"},"findings":[{"id":"vulnerability:24188934","rule":"vulnerability","severity":"high","message":"Uncontrolled Recursion\n\njsdiff through 9.0.0 contains an uncontrolled recursion vulnerability in applyPatches() that allows attackers to exhaust the call stack via multi-file patches. Attackers can supply a patch with thousands of file sections, triggering a RangeError when callbacks complete synchronously and crashing the application.","path":"npm:diff@8.0.4","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/bdda9af5d3b682a94b78bc2836efbfdfdba95f68/issues/vulnerability/24188934?revisionScanId=137410164","returned":false},{"id":"vulnerability:24190707","rule":"vulnerability","severity":"high","message":"Ignored in FOSSA: Uncontrolled Recursion\n\njsdiff through 9.0.0 contains an uncontrolled recursion vulnerability in applyPatches() that allows attackers to exhaust the call stack via multi-file patches. Attackers can supply a patch with thousands of file sections, triggering a RangeError when callbacks complete synchronously and crashing the application.","path":"npm:diff@9.0.0","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/126b76fa36d1cd4e28298770b8705e8f3ca23e13/issues/vulnerability/24190707?revisionScanId=141080536","ignored":true,"returned":false}],"rules":[],"clearedIds":["vulnerability:24188934"]}},{"key":"b:dev","branch":"dev","snapshot":{"source":"fossa","scope":"https://app.fossa.com/#git+github.com/JakeRoxs/agendo","grouping":"package","target":"npm:diff","branch":"dev","revision":"e98d507b2b660d2b6565c665776493fa5eb67be1","version":1,"retrievedAt":"2026-12-28T23:47:23.373Z","analysisBranch":"dev","scanEvidence":{"scanId":"143086902","scanType":"project","scannedAt":"2026-12-28T23:44:10.586Z","revision":"e98d507b2b660d2b6565c665776493fa5eb67be1"},"findings":[{"id":"vulnerability:24188934","rule":"vulnerability","severity":"high","message":"Uncontrolled Recursion\n\njsdiff through 9.0.0 contains an uncontrolled recursion vulnerability in applyPatches() that allows attackers to exhaust the call stack via multi-file patches. Attackers can supply a patch with thousands of file sections, triggering a RangeError when callbacks complete synchronously and crashing the application.","path":"npm:diff@8.0.4","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/bdda9af5d3b682a94b78bc2836efbfdfdba95f68/issues/vulnerability/24188934?revisionScanId=137410164","returned":false},{"id":"vulnerability:24190707","rule":"vulnerability","severity":"high","message":"Ignored in FOSSA: Uncontrolled Recursion\n\njsdiff through 9.0.0 contains an uncontrolled recursion vulnerability in applyPatches() that allows attackers to exhaust the call stack via multi-file patches. Attackers can supply a patch with thousands of file sections, triggering a RangeError when callbacks complete synchronously and crashing the application.","path":"npm:diff@9.0.0","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/dev/33cebd98c184055287a39234eee6bb03f9d89e70/issues/vulnerability/24190707?revisionScanId=141052882","ignored":true,"returned":false}],"rules":[],"clearedIds":["vulnerability:24188934","vulnerability:24190707"]}}]}
--><!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [x] [vulnerability:24188934] `vulnerability` — Uncontrolled Recursion jsdiff through 9.0.0 contains an uncontrolled recursion vulnerability in applyPatches() that allows attackers to exhaust the call stack via multi-file patches. Attackers can supply a patch with thousands of file sections, triggering a RangeError when callbacks complete synchronously and crashing the application. (npm:diff@8.0.4) (not returned) — main: cleared · dev: cleared
- [ ] [vulnerability:24190707] `vulnerability` — Ignored in FOSSA: Uncontrolled Recursion jsdiff through 9.0.0 contains an uncontrolled recursion vulnerability in applyPatches() that allows attackers to exhaust the call stack via multi-file patches. Attackers can supply a patch with thousands of file sections, triggering a RangeError when callbacks complete synchronously and crashing the application. (npm:diff@9.0.0) (ignored) (not returned) — main: unknown · dev: cleared

### End Findings

- [x] Scan findings are resolved and cleared by the latest scanner results
- [ ] Verify changes with local tests


## Work Log

### 2026-12-28T23:47:23.373Z - Scanner import

Scanner findings: 0 resolved, 0 open, 1 unknown, 2 cleared (not returned).

### 2026-12-26T01:44:58.856Z - Scanner import

Scanner findings: 0 resolved, 0 open, 1 unknown, 1 cleared (not returned).

### 2026-12-23T00:33:55.607Z - Scanner import

Scanner findings: 0 resolved, 0 open, 0 unknown, 1 cleared (not returned). Status changed to completed.

### 2026-12-13T23:07:38.006Z - Scanner import

Scanner findings: 0 resolved, 0 open, 1 unknown.



### 2026-12-14T05:08:26.414Z

Preliminary read-only investigation: lockfile resolves diff 9.0.0 transitively through dev-only Mocha; repository code does not invoke applyPatches(), and no fixed npm release was identified. User deferred this item to focus on the remaining SonarQube todo. No dependency or source changes made; keep finding unresolved pending a later disposition decision.

req:investigate-defer-20261214-fossa001

### 2026-12-23T00:16:13.561Z - Scanner import

Scanner findings: 0 resolved, 1 ignored, 0 open, 0 unknown.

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

### From fossa-019 — Resume Context

### 2026-12-23T00:33:55.607Z - Scanner import

Scanner findings: 0 resolved, 1 ignored, 0 open, 0 unknown. All outstanding findings have scanner-reported ignored disposition.

### From fossa-021 — Resume Context

### 2026-12-14T09:58:29.991Z - Scanner import

Scanner findings: 0 resolved, 0 open, 0 unknown, 1 cleared (not returned). Status changed to completed.

### 2026-12-14T09:58:29.991Z - Scanner import

Scanner findings: 0 resolved, 0 open, 0 unknown, 1 cleared (not returned).

### 2026-12-14T09:44:38.254Z - Scanner import

Scanner findings: 0 resolved, 0 open, 0 unknown, 1 cleared (not returned).

### 2026-12-14T06:17:56.433Z - Scanner import

Scanner findings: 0 resolved, 0 open, 0 unknown, 1 cleared (not returned).

### 2026-12-14T05:31:19.887Z - Scanner import

Scanner findings: 0 resolved, 0 open, 1 unknown.



### 2026-12-14T06:02:56.437Z

Started fossa-010 after user asked to work through remaining FOSSA todos. Agendo MCP refresh was attempted but failed with editor_unavailable (no VS Code diagnostics bridge). Current npm ls resolves diff@9.0.0 under Mocha only; rg found no applyPatches call sites in src/resources/package.json. Existing scan snapshot remains stale and points at main; no scanner clearance is inferred.

req:fossa-010-triage-start-2026-12-14


### 2026-12-14T06:04:05.008Z

Read-only triage found current diff@9.0.0 is a dev-only Mocha dependency and no repository applyPatches() call sites. npm registry reports latest diff 9.0.0, while upstream jsdiff PR #740 merged a fix on 2026-11-24 that is not yet released (official PR page and npm registry). No source/dependency change is justified; keep finding and scan gates open pending npm release and valid FOSSA dev refresh. Full tests passed in this checkout, but do not count unrelated suite pass as a targeted remediation.

req:fossa-010-upstream-fix-triage-2026-12-14

### From fossa-010 — Resume Context


## Resume Context

### From fossa-021 — Work Log

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-23T00:33:55.607Z. Scanner findings: 0 resolved, 1 ignored, 0 open, 0 unknown.
**Next step:** All scanner findings are explicitly ignored; review the backlog before completing.
<!-- agendo:scan-resume:end -->

### From fossa-010 — Work Log

### Previous context

**Current state:** Current lockfile resolves `diff@9.0.0` only through dev-only Mocha. Repository sources/tests do not call `applyPatches()`. Upstream merged the stack-overflow fix in jsdiff PR #740, but npm still publishes 9.0.0 and there is no fixed npm version to select. FOSSA refresh is blocked by the missing VS Code bridge; existing snapshot points to main and remains unknown.

**Next step:** Keep the finding open pending a valid FOSSA refresh and upstream npm release; do not add a git override or claim scanner clearance based on local non-use.

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-14T09:58:29.991Z. Scanner findings: 0 resolved, 0 open, 0 unknown, 1 cleared (not returned).
**Next step:** All findings and recorded acceptance criteria are satisfied.
<!-- agendo:scan-resume:end -->

### From fossa-001 — Resume Context (superseded by consolidation)

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-23T00:33:55.607Z. Scanner findings: 0 resolved, 0 open, 0 unknown, 1 cleared (not returned).
**Next step:** All findings and recorded acceptance criteria are satisfied.
<!-- agendo:scan-resume:end -->

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-26T01:44:58.856Z. Scanner findings: 0 resolved, 0 open, 1 unknown, 1 cleared (not returned).
**Next step:** Verify the remaining findings against the scanner before completing this todo.
<!-- agendo:scan-resume:end -->

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-28T23:47:23.373Z. Scanner findings: 0 resolved, 0 open, 1 unknown, 2 cleared (not returned).
**Next step:** Verify the remaining findings against the scanner before completing this todo.
<!-- agendo:scan-resume:end -->


## Merged Source History

This todo consolidates 4 scanner todos for `npm:diff`:
- **fossa-019** (dev, `npm:diff@9.0.0`, backlogged, refreshed 2026-12-23T00:16:13.561Z)
- **fossa-021** (main, `npm:diff@9.0.0`, backlogged, refreshed 2026-12-23T00:33:55.607Z)
- **fossa-001** (main, `npm:diff@8.0.4`, completed, refreshed 2026-12-23T00:33:55.607Z)
- **fossa-010** (dev, `npm:diff@8.0.4`, completed, refreshed 2026-12-14T09:58:29.991Z)

Original human-authored sections are preserved verbatim below for reversibility. Removing this section restores the original file set.

### From fossa-019 — Work Log
