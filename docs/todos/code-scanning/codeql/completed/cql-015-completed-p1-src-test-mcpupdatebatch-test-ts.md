---
status: completed
priority: p1
issue_id: "cql-015"
tags: [code-scanning, codeql]
dependencies: []
scan_identity: 72c1c78944969b19430a018e2ec6749d257a4ab8d81c8ef71d09e138d4262e97
scan_source: codeql
scan_scope: "JakeRoxs/agendo"
scan_grouping: file
scan_target: "src/test/mcpUpdateBatch.test.ts"
scan_refreshed_at: "2026-12-20T02:51:53.655Z"
scan_review_required: true
---

# src/test/mcpUpdateBatch.test.ts

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-20T02:51:53.655Z

**Branch:** Default branch

1 reported; 0 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### File: src/test/mcpUpdateBatch.test.ts | Line: 50

**Rule:** js/insecure-temporary-file

**Problem:** Insecure creation of file in the os temp dir.

**Severity:** high

[View finding 32](<https://github.com/JakeRoxs/agendo/security/code-scanning/32>)

<!-- agendo:scan-snapshot
{"source":"codeql","scope":"JakeRoxs/agendo","grouping":"file","target":"src/test/mcpUpdateBatch.test.ts","version":1,"retrievedAt":"2026-12-20T02:51:53.655Z","findings":[{"id":"32","rule":"js/insecure-temporary-file","severity":"high","message":"Insecure creation of file in the os temp dir.","path":"src/test/mcpUpdateBatch.test.ts","line":50,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/32","resolved":true,"returned":true}],"rules":[]}
-->
<!-- agendo:scan-branches
{"version":1,"lanes":[{"key":"default","branch":null,"snapshot":{"source":"codeql","scope":"JakeRoxs/agendo","grouping":"file","target":"src/test/mcpUpdateBatch.test.ts","version":1,"retrievedAt":"2026-12-20T02:51:53.655Z","findings":[{"id":"32","rule":"js/insecure-temporary-file","severity":"high","message":"Insecure creation of file in the os temp dir.","path":"src/test/mcpUpdateBatch.test.ts","line":50,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/32","resolved":true,"returned":true}],"rules":[]}}]}
--><!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [x] [32] `js/insecure-temporary-file` — Insecure creation of file in the os temp dir. (src/test/mcpUpdateBatch.test.ts:50)

### End Findings

- [x] Scan findings are resolved and cleared by the latest scanner results
- [x] Verify changes with local tests


## Work Log

### 2026-12-20T02:51:53.655Z - Scanner import

Scanner findings: 1 resolved, 0 open, 0 unknown.

### 2026-12-20T02:28:51.564Z - Scanner import

Scanner findings: 0 resolved, 1 open, 0 unknown.



### 2026-12-20T02:47:18.147Z

Local triage and applicable fixes/tests completed. `npm test` passed (863, 1 pending) and native canvas/MCP tests passed (642). A fresh same-scope CodeQL scan is still required to confirm alert clearance; scanner criteria remain unverified.

req:codeql-alert-review-20261220



### 2026-12-20T02:54:24.885Z

The same-scope CodeQL scan for main commit af333ecb cleared the tracked finding(s). Local validation passed: npm test (863 passing, 1 pending) and node scripts/run-native-tests.mjs (642 passing).

req:codeql-clearance-main-af333ecb

## Resume Context



**Current state:** The same-scope CodeQL scan for main commit `af333ecb81f2f91f7cd9f25a78d61cf229ef39ec` reports the tracked finding(s) resolved. Local verification passed: `npm test` (863 passing, 1 pending) and `node scripts/run-native-tests.mjs` (642 passing).
**Next step:** All acceptance criteria are verified; this todo is complete.


<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-20T02:51:53.655Z. Scanner findings: 1 resolved, 0 open, 0 unknown.
**Next step:** Check the local-test verification criterion to complete this todo.
<!-- agendo:scan-resume:end -->
