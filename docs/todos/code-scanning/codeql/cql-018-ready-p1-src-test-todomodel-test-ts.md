---
status: ready
priority: p1
issue_id: "cql-018"
tags: [code-scanning, codeql]
dependencies: []
scan_identity: 10c7d55ccabb3531f04957d69653770079897fc0a41a74e32153e07ae0895762
scan_source: codeql
scan_scope: "JakeRoxs/agendo"
scan_grouping: file
scan_target: "src/test/todoModel.test.ts"
scan_refreshed_at: "2026-12-20T02:28:51.564Z"
scan_review_required: true
---

# src/test/todoModel.test.ts

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-20T02:28:51.564Z

**Branch:** Default branch

6 reported; 0 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### File: src/test/todoModel.test.ts | Line: 1966

**Rule:** js/insecure-temporary-file

**Problem:** Insecure creation of file in the os temp dir.

**Severity:** high

[View finding 34](<https://github.com/JakeRoxs/agendo/security/code-scanning/34>)

#### File: src/test/todoModel.test.ts | Line: 1969

**Rule:** js/insecure-temporary-file

**Problem:** Insecure creation of file in the os temp dir.

**Severity:** high

[View finding 35](<https://github.com/JakeRoxs/agendo/security/code-scanning/35>)

#### File: src/test/todoModel.test.ts | Line: 1970

**Rule:** js/insecure-temporary-file

**Problem:** Insecure creation of file in the os temp dir.

**Severity:** high

[View finding 36](<https://github.com/JakeRoxs/agendo/security/code-scanning/36>)

#### File: src/test/todoModel.test.ts | Line: 1971

**Rule:** js/insecure-temporary-file

**Problem:** Insecure creation of file in the os temp dir.

**Severity:** high

[View finding 37](<https://github.com/JakeRoxs/agendo/security/code-scanning/37>)

#### File: src/test/todoModel.test.ts | Line: 1972

**Rule:** js/insecure-temporary-file

**Problem:** Insecure creation of file in the os temp dir.

**Severity:** high

[View finding 38](<https://github.com/JakeRoxs/agendo/security/code-scanning/38>)

#### File: src/test/todoModel.test.ts | Line: 2048

**Rule:** js/file-system-race

**Problem:** The file may have changed since it was checked.

**Severity:** high

[View finding 41](<https://github.com/JakeRoxs/agendo/security/code-scanning/41>)

<!-- agendo:scan-snapshot
{"source":"codeql","scope":"JakeRoxs/agendo","grouping":"file","target":"src/test/todoModel.test.ts","version":1,"retrievedAt":"2026-12-20T02:28:51.564Z","findings":[{"id":"34","rule":"js/insecure-temporary-file","severity":"high","message":"Insecure creation of file in the os temp dir.","path":"src/test/todoModel.test.ts","line":1966,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/34","resolved":false,"returned":true},{"id":"35","rule":"js/insecure-temporary-file","severity":"high","message":"Insecure creation of file in the os temp dir.","path":"src/test/todoModel.test.ts","line":1969,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/35","resolved":false,"returned":true},{"id":"36","rule":"js/insecure-temporary-file","severity":"high","message":"Insecure creation of file in the os temp dir.","path":"src/test/todoModel.test.ts","line":1970,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/36","resolved":false,"returned":true},{"id":"37","rule":"js/insecure-temporary-file","severity":"high","message":"Insecure creation of file in the os temp dir.","path":"src/test/todoModel.test.ts","line":1971,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/37","resolved":false,"returned":true},{"id":"38","rule":"js/insecure-temporary-file","severity":"high","message":"Insecure creation of file in the os temp dir.","path":"src/test/todoModel.test.ts","line":1972,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/38","resolved":false,"returned":true},{"id":"41","rule":"js/file-system-race","severity":"high","message":"The file may have changed since it was checked.","path":"src/test/todoModel.test.ts","line":2048,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/41","resolved":false,"returned":true}],"rules":[]}
-->
<!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [ ] [34] `js/insecure-temporary-file` — Insecure creation of file in the os temp dir. (src/test/todoModel.test.ts:1966)
- [ ] [35] `js/insecure-temporary-file` — Insecure creation of file in the os temp dir. (src/test/todoModel.test.ts:1969)
- [ ] [36] `js/insecure-temporary-file` — Insecure creation of file in the os temp dir. (src/test/todoModel.test.ts:1970)
- [ ] [37] `js/insecure-temporary-file` — Insecure creation of file in the os temp dir. (src/test/todoModel.test.ts:1971)
- [ ] [38] `js/insecure-temporary-file` — Insecure creation of file in the os temp dir. (src/test/todoModel.test.ts:1972)
- [ ] [41] `js/file-system-race` — The file may have changed since it was checked. (src/test/todoModel.test.ts:2048)

### End Findings


- [ ] Scan findings are resolved and cleared by the latest scanner results
- [ ] Verify changes with local tests

## Work Log

### 2026-12-20T02:28:51.564Z - Scanner import

Scanner findings: 0 resolved, 6 open, 0 unknown.



### 2026-12-20T02:47:18.152Z

Local triage and applicable fixes/tests completed. `npm test` passed (863, 1 pending) and native canvas/MCP tests passed (642). A fresh same-scope CodeQL scan is still required to confirm alert clearance; scanner criteria remain unverified.

req:codeql-alert-review-20261220

## Resume Context



**Current state:** Alert triage and applicable local fixes/tests are complete. The stored CodeQL evidence is still from the 2026-12-20 scan; no later same-scope scan has confirmed clearance.
**Next step:** Reconcile against a new same-scope CodeQL result. Keep scanner criteria unmarked and this todo ready until clearance is confirmed.


<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-20T02:28:51.564Z. Scanner findings: 0 resolved, 6 open, 0 unknown.
**Next step:** Verify the remaining findings against the scanner before completing this todo.
<!-- agendo:scan-resume:end -->
