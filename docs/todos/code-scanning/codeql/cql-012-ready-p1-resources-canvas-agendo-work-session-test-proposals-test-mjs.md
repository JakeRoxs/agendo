---
status: ready
priority: p1
issue_id: "cql-012"
tags: [code-scanning, codeql]
dependencies: []
scan_identity: 45478b1433e9a6fa6b15188b7f77e8bc833433ba22417f3a3b240baf059e89aa
scan_source: codeql
scan_scope: "JakeRoxs/agendo"
scan_grouping: file
scan_target: "resources/canvas/agendo-work-session/test/proposals.test.mjs"
scan_refreshed_at: "2026-12-20T02:28:51.564Z"
scan_review_required: true
---

# resources/canvas/agendo-work-session/test/proposals.test.mjs

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-20T02:28:51.564Z

**Branch:** Default branch

7 reported; 0 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### File: resources/canvas/agendo-work-session/test/proposals.test.mjs | Line: 68

**Rule:** js/insecure-temporary-file

**Problem:** Insecure creation of file in the os temp dir.

**Severity:** high

[View finding 25](<https://github.com/JakeRoxs/agendo/security/code-scanning/25>)

#### File: resources/canvas/agendo-work-session/test/proposals.test.mjs | Line: 566

**Rule:** js/insecure-temporary-file

**Problem:** Insecure creation of file in the os temp dir.

**Severity:** high

[View finding 26](<https://github.com/JakeRoxs/agendo/security/code-scanning/26>)

#### File: resources/canvas/agendo-work-session/test/proposals.test.mjs | Line: 675

**Rule:** js/insecure-temporary-file

**Problem:** Insecure creation of file in the os temp dir.

**Severity:** high

[View finding 27](<https://github.com/JakeRoxs/agendo/security/code-scanning/27>)

#### File: resources/canvas/agendo-work-session/test/proposals.test.mjs | Line: 768

**Rule:** js/insecure-temporary-file

**Problem:** Insecure creation of file in the os temp dir.

**Severity:** high

[View finding 28](<https://github.com/JakeRoxs/agendo/security/code-scanning/28>)

#### File: resources/canvas/agendo-work-session/test/proposals.test.mjs | Line: 944

**Rule:** js/insecure-temporary-file

**Problem:** Insecure creation of file in the os temp dir.

**Severity:** high

[View finding 29](<https://github.com/JakeRoxs/agendo/security/code-scanning/29>)

#### File: resources/canvas/agendo-work-session/test/proposals.test.mjs | Line: 1288

**Rule:** js/insecure-temporary-file

**Problem:** Insecure creation of file in the os temp dir.

**Severity:** high

[View finding 30](<https://github.com/JakeRoxs/agendo/security/code-scanning/30>)

#### File: resources/canvas/agendo-work-session/test/proposals.test.mjs | Line: 1352

**Rule:** js/insecure-temporary-file

**Problem:** Insecure creation of file in the os temp dir.

**Severity:** high

[View finding 31](<https://github.com/JakeRoxs/agendo/security/code-scanning/31>)

<!-- agendo:scan-snapshot
{"source":"codeql","scope":"JakeRoxs/agendo","grouping":"file","target":"resources/canvas/agendo-work-session/test/proposals.test.mjs","version":1,"retrievedAt":"2026-12-20T02:28:51.564Z","findings":[{"id":"25","rule":"js/insecure-temporary-file","severity":"high","message":"Insecure creation of file in the os temp dir.","path":"resources/canvas/agendo-work-session/test/proposals.test.mjs","line":68,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/25","resolved":false,"returned":true},{"id":"26","rule":"js/insecure-temporary-file","severity":"high","message":"Insecure creation of file in the os temp dir.","path":"resources/canvas/agendo-work-session/test/proposals.test.mjs","line":566,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/26","resolved":false,"returned":true},{"id":"27","rule":"js/insecure-temporary-file","severity":"high","message":"Insecure creation of file in the os temp dir.","path":"resources/canvas/agendo-work-session/test/proposals.test.mjs","line":675,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/27","resolved":false,"returned":true},{"id":"28","rule":"js/insecure-temporary-file","severity":"high","message":"Insecure creation of file in the os temp dir.","path":"resources/canvas/agendo-work-session/test/proposals.test.mjs","line":768,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/28","resolved":false,"returned":true},{"id":"29","rule":"js/insecure-temporary-file","severity":"high","message":"Insecure creation of file in the os temp dir.","path":"resources/canvas/agendo-work-session/test/proposals.test.mjs","line":944,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/29","resolved":false,"returned":true},{"id":"30","rule":"js/insecure-temporary-file","severity":"high","message":"Insecure creation of file in the os temp dir.","path":"resources/canvas/agendo-work-session/test/proposals.test.mjs","line":1288,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/30","resolved":false,"returned":true},{"id":"31","rule":"js/insecure-temporary-file","severity":"high","message":"Insecure creation of file in the os temp dir.","path":"resources/canvas/agendo-work-session/test/proposals.test.mjs","line":1352,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/31","resolved":false,"returned":true}],"rules":[]}
-->
<!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [ ] [25] `js/insecure-temporary-file` — Insecure creation of file in the os temp dir. (resources/canvas/agendo-work-session/test/proposals.test.mjs:68)
- [ ] [26] `js/insecure-temporary-file` — Insecure creation of file in the os temp dir. (resources/canvas/agendo-work-session/test/proposals.test.mjs:566)
- [ ] [27] `js/insecure-temporary-file` — Insecure creation of file in the os temp dir. (resources/canvas/agendo-work-session/test/proposals.test.mjs:675)
- [ ] [28] `js/insecure-temporary-file` — Insecure creation of file in the os temp dir. (resources/canvas/agendo-work-session/test/proposals.test.mjs:768)
- [ ] [29] `js/insecure-temporary-file` — Insecure creation of file in the os temp dir. (resources/canvas/agendo-work-session/test/proposals.test.mjs:944)
- [ ] [30] `js/insecure-temporary-file` — Insecure creation of file in the os temp dir. (resources/canvas/agendo-work-session/test/proposals.test.mjs:1288)
- [ ] [31] `js/insecure-temporary-file` — Insecure creation of file in the os temp dir. (resources/canvas/agendo-work-session/test/proposals.test.mjs:1352)

### End Findings


- [ ] Scan findings are resolved and cleared by the latest scanner results
- [ ] Verify changes with local tests

## Work Log

### 2026-12-20T02:28:51.564Z - Scanner import

Scanner findings: 0 resolved, 7 open, 0 unknown.



### 2026-12-20T02:47:18.143Z

Local triage and applicable fixes/tests completed. `npm test` passed (863, 1 pending) and native canvas/MCP tests passed (642). A fresh same-scope CodeQL scan is still required to confirm alert clearance; scanner criteria remain unverified.

req:codeql-alert-review-20261220

## Resume Context



**Current state:** Alert triage and applicable local fixes/tests are complete. The stored CodeQL evidence is still from the 2026-12-20 scan; no later same-scope scan has confirmed clearance.
**Next step:** Reconcile against a new same-scope CodeQL result. Keep scanner criteria unmarked and this todo ready until clearance is confirmed.


<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-20T02:28:51.564Z. Scanner findings: 0 resolved, 7 open, 0 unknown.
**Next step:** Verify the remaining findings against the scanner before completing this todo.
<!-- agendo:scan-resume:end -->
