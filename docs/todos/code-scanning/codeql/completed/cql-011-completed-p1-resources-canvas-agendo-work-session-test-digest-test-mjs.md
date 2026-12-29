---
status: completed
priority: p1
issue_id: "cql-011"
tags: [code-scanning, codeql]
dependencies: []
scan_identity: 5db3444ca376967b86a0e53292b71d44c39dccbccb47df0a0001738964774e1e
scan_source: codeql
scan_scope: "JakeRoxs/agendo"
scan_grouping: file
scan_target: "resources/canvas/agendo-work-session/test/digest.test.mjs"
scan_refreshed_at: "2026-12-20T02:51:53.655Z"
scan_review_required: true
---

# resources/canvas/agendo-work-session/test/digest.test.mjs

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-20T02:51:53.655Z

**Branch:** Default branch

1 reported; 0 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### File: resources/canvas/agendo-work-session/test/digest.test.mjs | Line: 17

**Rule:** js/insecure-temporary-file

**Problem:** Insecure creation of file in the os temp dir.

**Severity:** high

[View finding 20](<https://github.com/JakeRoxs/agendo/security/code-scanning/20>)

<!-- agendo:scan-snapshot
{"source":"codeql","scope":"JakeRoxs/agendo","grouping":"file","target":"resources/canvas/agendo-work-session/test/digest.test.mjs","version":1,"retrievedAt":"2026-12-20T02:51:53.655Z","findings":[{"id":"20","rule":"js/insecure-temporary-file","severity":"high","message":"Insecure creation of file in the os temp dir.","path":"resources/canvas/agendo-work-session/test/digest.test.mjs","line":17,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/20","resolved":true,"returned":true}],"rules":[]}
-->
<!-- agendo:scan-branches
{"version":1,"lanes":[{"key":"default","branch":null,"snapshot":{"source":"codeql","scope":"JakeRoxs/agendo","grouping":"file","target":"resources/canvas/agendo-work-session/test/digest.test.mjs","version":1,"retrievedAt":"2026-12-20T02:51:53.655Z","findings":[{"id":"20","rule":"js/insecure-temporary-file","severity":"high","message":"Insecure creation of file in the os temp dir.","path":"resources/canvas/agendo-work-session/test/digest.test.mjs","line":17,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/20","resolved":true,"returned":true}],"rules":[]}}]}
--><!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [x] [20] `js/insecure-temporary-file` — Insecure creation of file in the os temp dir. (resources/canvas/agendo-work-session/test/digest.test.mjs:17)

### End Findings

- [x] Scan findings are resolved and cleared by the latest scanner results
- [x] Verify changes with local tests


## Work Log

### 2026-12-20T02:51:53.655Z - Scanner import

Scanner findings: 1 resolved, 0 open, 0 unknown.

### 2026-12-20T02:28:51.564Z - Scanner import

Scanner findings: 0 resolved, 1 open, 0 unknown.



### 2026-12-20T02:47:18.141Z

Local triage and applicable fixes/tests completed. `npm test` passed (863, 1 pending) and native canvas/MCP tests passed (642). A fresh same-scope CodeQL scan is still required to confirm alert clearance; scanner criteria remain unverified.

req:codeql-alert-review-20261220



### 2026-12-20T02:54:24.880Z

The same-scope CodeQL scan for main commit af333ecb cleared the tracked finding(s). Local validation passed: npm test (863 passing, 1 pending) and node scripts/run-native-tests.mjs (642 passing).

req:codeql-clearance-main-af333ecb

## Resume Context



**Current state:** The same-scope CodeQL scan for main commit `af333ecb81f2f91f7cd9f25a78d61cf229ef39ec` reports the tracked finding(s) resolved. Local verification passed: `npm test` (863 passing, 1 pending) and `node scripts/run-native-tests.mjs` (642 passing).
**Next step:** All acceptance criteria are verified; this todo is complete.


<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-20T02:51:53.655Z. Scanner findings: 1 resolved, 0 open, 0 unknown.
**Next step:** Check the local-test verification criterion to complete this todo.
<!-- agendo:scan-resume:end -->
