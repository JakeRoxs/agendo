---
status: backlogged
priority: p1
issue_id: "cql-018"
tags: [code-scanning, codeql]
dependencies: []
scan_identity: 10c7d55ccabb3531f04957d69653770079897fc0a41a74e32153e07ae0895762
scan_source: codeql
scan_scope: "JakeRoxs/agendo"
scan_grouping: file
scan_target: "src/test/todoModel.test.ts"
scan_refreshed_at: "2026-12-23T00:15:54.530Z"
scan_review_required: true
---

# src/test/todoModel.test.ts

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-23T00:15:54.530Z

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
{"source":"codeql","scope":"JakeRoxs/agendo","grouping":"file","target":"src/test/todoModel.test.ts","version":1,"retrievedAt":"2026-12-23T00:15:54.530Z","findings":[{"id":"34","rule":"js/insecure-temporary-file","severity":"high","message":"Insecure creation of file in the os temp dir.","path":"src/test/todoModel.test.ts","line":1966,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/34","resolved":true,"returned":true},{"id":"35","rule":"js/insecure-temporary-file","severity":"high","message":"Insecure creation of file in the os temp dir.","path":"src/test/todoModel.test.ts","line":1969,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/35","resolved":true,"returned":true},{"id":"36","rule":"js/insecure-temporary-file","severity":"high","message":"Insecure creation of file in the os temp dir.","path":"src/test/todoModel.test.ts","line":1970,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/36","resolved":true,"returned":true},{"id":"37","rule":"js/insecure-temporary-file","severity":"high","message":"Insecure creation of file in the os temp dir.","path":"src/test/todoModel.test.ts","line":1971,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/37","resolved":true,"returned":true},{"id":"38","rule":"js/insecure-temporary-file","severity":"high","message":"Insecure creation of file in the os temp dir.","path":"src/test/todoModel.test.ts","line":1972,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/38","resolved":true,"returned":true},{"id":"41","rule":"js/file-system-race","severity":"high","message":"The file may have changed since it was checked.","path":"src/test/todoModel.test.ts","line":2048,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/41","ignored":true,"returned":true}],"rules":[]}
-->
<!-- agendo:scan-branches
{"version":1,"lanes":[{"key":"default","branch":null,"snapshot":{"source":"codeql","scope":"JakeRoxs/agendo","grouping":"file","target":"src/test/todoModel.test.ts","version":1,"retrievedAt":"2026-12-23T00:15:54.530Z","findings":[{"id":"34","rule":"js/insecure-temporary-file","severity":"high","message":"Insecure creation of file in the os temp dir.","path":"src/test/todoModel.test.ts","line":1966,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/34","resolved":true,"returned":true},{"id":"35","rule":"js/insecure-temporary-file","severity":"high","message":"Insecure creation of file in the os temp dir.","path":"src/test/todoModel.test.ts","line":1969,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/35","resolved":true,"returned":true},{"id":"36","rule":"js/insecure-temporary-file","severity":"high","message":"Insecure creation of file in the os temp dir.","path":"src/test/todoModel.test.ts","line":1970,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/36","resolved":true,"returned":true},{"id":"37","rule":"js/insecure-temporary-file","severity":"high","message":"Insecure creation of file in the os temp dir.","path":"src/test/todoModel.test.ts","line":1971,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/37","resolved":true,"returned":true},{"id":"38","rule":"js/insecure-temporary-file","severity":"high","message":"Insecure creation of file in the os temp dir.","path":"src/test/todoModel.test.ts","line":1972,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/38","resolved":true,"returned":true},{"id":"41","rule":"js/file-system-race","severity":"high","message":"The file may have changed since it was checked.","path":"src/test/todoModel.test.ts","line":2048,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/41","ignored":true,"returned":true}],"rules":[]}}]}
--><!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [x] [34] `js/insecure-temporary-file` — Insecure creation of file in the os temp dir. (src/test/todoModel.test.ts:1966)
- [x] [35] `js/insecure-temporary-file` — Insecure creation of file in the os temp dir. (src/test/todoModel.test.ts:1969)
- [x] [36] `js/insecure-temporary-file` — Insecure creation of file in the os temp dir. (src/test/todoModel.test.ts:1970)
- [x] [37] `js/insecure-temporary-file` — Insecure creation of file in the os temp dir. (src/test/todoModel.test.ts:1971)
- [x] [38] `js/insecure-temporary-file` — Insecure creation of file in the os temp dir. (src/test/todoModel.test.ts:1972)
- [ ] [41] `js/file-system-race` — The file may have changed since it was checked. (src/test/todoModel.test.ts:2048) (ignored)

### End Findings

- [ ] Scan findings are resolved and cleared by the latest scanner results
- [x] Verify changes with local tests


## Work Log

### 2026-12-23T00:15:54.530Z - Scanner import

Scanner findings: 5 resolved, 1 ignored, 0 open, 0 unknown. Status changed to backlogged. All outstanding findings have scanner-reported ignored disposition.

### 2026-12-20T02:51:53.655Z - Scanner import

Scanner findings: 5 resolved, 1 open, 0 unknown.

### 2026-12-20T02:28:51.564Z - Scanner import

Scanner findings: 0 resolved, 6 open, 0 unknown.



### 2026-12-20T02:47:18.152Z

Local triage and applicable fixes/tests completed. `npm test` passed (863, 1 pending) and native canvas/MCP tests passed (642). A fresh same-scope CodeQL scan is still required to confirm alert clearance; scanner criteria remain unverified.

req:codeql-alert-review-20261220



### 2026-12-20T02:55:35.878Z

Latest scan on main commit af333ecb leaves only test-classified alerts in this file; review confirms fixture/assertion false positives. Local verification passed (`npm test`: 863 passing, 1 pending; native canvas/MCP: 642 passing). Keep ready pending scanner disposition/clearance.

req:codeql-leftover-review-af333ecb


## Resume Context

**Current state:** The latest main scan cleared the five insecure-temporary-file findings after the fixture root moved to mkdtemp. Alert 41 remains open on a test that reads back its own fixture after a stat assertion; no production code path is involved. Local tests pass.
**Next step:** Keep ready pending an explicit used-in-tests disposition or a future same-scope scan that clears alert 41. Do not mark scanner clearance complete while it remains open.

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-23T00:15:54.530Z. Scanner findings: 5 resolved, 1 ignored, 0 open, 0 unknown.
**Next step:** All scanner findings are explicitly ignored; review the backlog before completing.
<!-- agendo:scan-resume:end -->

