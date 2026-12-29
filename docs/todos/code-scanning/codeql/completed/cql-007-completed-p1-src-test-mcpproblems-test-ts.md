---
status: completed
priority: p1
issue_id: "cql-007"
tags: [code-scanning, codeql]
dependencies: []
scan_identity: 5d565722279ae8931e0fca0e1eefdc76de7ca53160a695bda75a328b498c985f
scan_source: codeql
scan_scope: "JakeRoxs/agendo"
scan_grouping: file
scan_target: "src/test/mcpProblems.test.ts"
scan_refreshed_at: "2026-12-20T02:28:51.564Z"
scan_review_required: true
---

# src/test/mcpProblems.test.ts

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-20T02:28:51.564Z

**Branch:** Default branch

1 reported; 0 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### File: src/test/mcpProblems.test.ts | Line: 2162

**Rule:** js/incomplete-url-substring-sanitization

**Problem:** 'fossa.example.com' can be anywhere in the URL, and arbitrary hosts may come before or after it.

**Severity:** high

[View finding 13](<https://github.com/JakeRoxs/agendo/security/code-scanning/13>)

<!-- agendo:scan-snapshot
{"source":"codeql","scope":"JakeRoxs/agendo","grouping":"file","target":"src/test/mcpProblems.test.ts","version":1,"retrievedAt":"2026-12-20T02:28:51.564Z","findings":[{"id":"13","rule":"js/incomplete-url-substring-sanitization","severity":"high","message":"'fossa.example.com' can be anywhere in the URL, and arbitrary hosts may come before or after it.","path":"src/test/mcpProblems.test.ts","line":2162,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/13","resolved":true,"returned":true}],"rules":[]}
-->
<!-- agendo:scan-branches
{"version":1,"lanes":[{"key":"default","branch":null,"snapshot":{"source":"codeql","scope":"JakeRoxs/agendo","grouping":"file","target":"src/test/mcpProblems.test.ts","version":1,"retrievedAt":"2026-12-20T02:28:51.564Z","findings":[{"id":"13","rule":"js/incomplete-url-substring-sanitization","severity":"high","message":"'fossa.example.com' can be anywhere in the URL, and arbitrary hosts may come before or after it.","path":"src/test/mcpProblems.test.ts","line":2162,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/13","resolved":true,"returned":true}],"rules":[]}}]}
--><!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [x] [13] `js/incomplete-url-substring-sanitization` — 'fossa.example.com' can be anywhere in the URL, and arbitrary hosts may come before or after it. (src/test/mcpProblems.test.ts:2162)

### End Findings

- [x] Scan findings are resolved and cleared by the latest scanner results
- [x] Verify changes with local tests


## Work Log

### 2026-12-20T02:28:51.564Z - Scanner import

Scanner findings: 1 resolved, 0 open, 0 unknown.

### 2026-12-15T16:40:32.949Z - Scanner import

Scanner findings: 0 resolved, 1 open, 0 unknown.



### 2026-12-20T02:48:45.811Z

Reviewed alert state and local verification. `npm test` passed (863 tests, 1 pending). cql-002's three findings remain open false positives pending scanner confirmation; cql-007's single finding is scanner-resolved and its local-test criterion is verified.

req:codeql-002-007-review-20261220

## Resume Context



**Current state:** The scanner snapshot marks alert 13 resolved, and `npm test` passed (863 tests, 1 pending), including the affected MCP tests.
**Next step:** All local and scanner criteria are verified; complete this todo.


<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-20T02:28:51.564Z. Scanner findings: 1 resolved, 0 open, 0 unknown.
**Next step:** Check the local-test verification criterion to complete this todo.
<!-- agendo:scan-resume:end -->
