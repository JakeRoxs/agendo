---
status: backlogged
priority: p1
issue_id: "cql-017"
tags: [code-scanning, codeql]
dependencies: []
scan_identity: ea3fc8b69b9f3cbedbbb8854f32ff0d1ee8e2dcc5b9c00c0f7598b8b04acec79
scan_source: codeql
scan_scope: "JakeRoxs/agendo"
scan_grouping: file
scan_target: "src/test/scanningSnapshot.test.ts"
scan_refreshed_at: "2026-12-23T00:15:54.530Z"
scan_review_required: true
---

# src/test/scanningSnapshot.test.ts

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-23T00:15:54.530Z

**Branch:** Default branch

2 reported; 0 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### File: src/test/scanningSnapshot.test.ts | Line: 227

**Rule:** js/incomplete-url-substring-sanitization

**Problem:** 'sonar.example.com' can be anywhere in the URL, and arbitrary hosts may come before or after it.

**Severity:** high

[View finding 16](<https://github.com/JakeRoxs/agendo/security/code-scanning/16>)

#### File: src/test/scanningSnapshot.test.ts | Line: 276

**Rule:** js/incomplete-url-substring-sanitization

**Problem:** 'sonar.example.com' can be anywhere in the URL, and arbitrary hosts may come before or after it.

**Severity:** high

[View finding 17](<https://github.com/JakeRoxs/agendo/security/code-scanning/17>)

<!-- agendo:scan-snapshot
{"source":"codeql","scope":"JakeRoxs/agendo","grouping":"file","target":"src/test/scanningSnapshot.test.ts","version":1,"retrievedAt":"2026-12-23T00:15:54.530Z","findings":[{"id":"16","rule":"js/incomplete-url-substring-sanitization","severity":"high","message":"'sonar.example.com' can be anywhere in the URL, and arbitrary hosts may come before or after it.","path":"src/test/scanningSnapshot.test.ts","line":227,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/16","ignored":true,"returned":true},{"id":"17","rule":"js/incomplete-url-substring-sanitization","severity":"high","message":"'sonar.example.com' can be anywhere in the URL, and arbitrary hosts may come before or after it.","path":"src/test/scanningSnapshot.test.ts","line":276,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/17","ignored":true,"returned":true}],"rules":[]}
-->
<!-- agendo:scan-branches
{"version":1,"lanes":[{"key":"default","branch":null,"snapshot":{"source":"codeql","scope":"JakeRoxs/agendo","grouping":"file","target":"src/test/scanningSnapshot.test.ts","version":1,"retrievedAt":"2026-12-23T00:15:54.530Z","findings":[{"id":"16","rule":"js/incomplete-url-substring-sanitization","severity":"high","message":"'sonar.example.com' can be anywhere in the URL, and arbitrary hosts may come before or after it.","path":"src/test/scanningSnapshot.test.ts","line":227,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/16","ignored":true,"returned":true},{"id":"17","rule":"js/incomplete-url-substring-sanitization","severity":"high","message":"'sonar.example.com' can be anywhere in the URL, and arbitrary hosts may come before or after it.","path":"src/test/scanningSnapshot.test.ts","line":276,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/17","ignored":true,"returned":true}],"rules":[]}}]}
--><!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [ ] [16] `js/incomplete-url-substring-sanitization` — 'sonar.example.com' can be anywhere in the URL, and arbitrary hosts may come before or after it. (src/test/scanningSnapshot.test.ts:227) (ignored)
- [ ] [17] `js/incomplete-url-substring-sanitization` — 'sonar.example.com' can be anywhere in the URL, and arbitrary hosts may come before or after it. (src/test/scanningSnapshot.test.ts:276) (ignored)

### End Findings

- [ ] Scan findings are resolved and cleared by the latest scanner results
- [x] Verify changes with local tests


## Work Log

### 2026-12-23T00:15:54.530Z - Scanner import

Scanner findings: 0 resolved, 2 ignored, 0 open, 0 unknown. Status changed to backlogged. All outstanding findings have scanner-reported ignored disposition.

### 2026-12-20T02:28:51.564Z - Scanner import

Scanner findings: 0 resolved, 2 open, 0 unknown.



### 2026-12-20T02:47:18.151Z

Local triage and applicable fixes/tests completed. `npm test` passed (863, 1 pending) and native canvas/MCP tests passed (642). A fresh same-scope CodeQL scan is still required to confirm alert clearance; scanner criteria remain unverified.

req:codeql-alert-review-20261220


### 2026-12-20T02:55:35.877Z

Latest scan on main commit af333ecb leaves only test-classified alerts in this file; review confirms fixture/assertion false positives. Local verification passed (`npm test`: 863 passing, 1 pending; native canvas/MCP: 642 passing). Keep ready pending scanner disposition/clearance.

req:codeql-leftover-review-af333ecb


## Resume Context

**Current state:** The latest main scan leaves alerts 16 and 17 open. Both are negative assertions checking that test output excludes a sample hostname, not URL sanitization logic. Local tests pass.
**Next step:** Keep ready pending an explicit used-in-tests disposition or a future same-scope scan that clears these alerts. Do not mark scanner clearance complete while they remain open.

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-23T00:15:54.530Z. Scanner findings: 0 resolved, 2 ignored, 0 open, 0 unknown.
**Next step:** All scanner findings are explicitly ignored; review the backlog before completing.
<!-- agendo:scan-resume:end -->

