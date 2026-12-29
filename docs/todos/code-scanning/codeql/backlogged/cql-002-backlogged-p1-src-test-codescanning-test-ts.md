---
status: backlogged
priority: p1
issue_id: "cql-002"
tags: [code-scanning, codeql]
dependencies: []
scan_identity: 16a15d27151cd916776d094779e703d671b3efadfb295f202484b4df6a12db74
scan_source: codeql
scan_scope: "JakeRoxs/agendo"
scan_grouping: file
scan_target: "src/test/codeScanning.test.ts"
scan_refreshed_at: "2026-12-29T12:43:32.324Z"
scan_review_required: true
---

# CodeQL: src/test/codeScanning.test.ts

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-29T12:43:32.324Z

**Branch:** Default branch

4 reported; 0 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### File: src/test/codeScanning.test.ts | Line: 416

**Rule:** js/incomplete-url-substring-sanitization

**Problem:** 'sonar.example.com' can be anywhere in the URL, and arbitrary hosts may come before or after it.

**Severity:** high

[View finding 14](<https://github.com/JakeRoxs/agendo/security/code-scanning/14>)

#### File: src/test/codeScanning.test.ts | Line: 421

**Rule:** js/incomplete-url-substring-sanitization

**Problem:** 'sonar.example.com' can be anywhere in the URL, and arbitrary hosts may come before or after it.

**Severity:** high

[View finding 15](<https://github.com/JakeRoxs/agendo/security/code-scanning/15>)

#### File: src/test/codeScanning.test.ts | Line: 2779

**Rule:** js/regex/missing-regexp-anchor

**Problem:** When this is used as a regular expression on a URL, it may match anywhere, and arbitrary hosts may come before or after it.

**Severity:** high

[View finding 42](<https://github.com/JakeRoxs/agendo/security/code-scanning/42>)

#### File: src/test/codeScanning.test.ts | Line: 1319

**Rule:** js/bad-tag-filter

**Problem:** This regular expression does not match upper case \<SCRIPT\> tags.

**Severity:** high

[View finding 6](<https://github.com/JakeRoxs/agendo/security/code-scanning/6>)

<!-- agendo:scan-snapshot
{"source":"codeql","scope":"JakeRoxs/agendo","grouping":"file","target":"src/test/codeScanning.test.ts","version":1,"retrievedAt":"2026-12-29T12:43:32.324Z","findings":[{"id":"14","rule":"js/incomplete-url-substring-sanitization","severity":"high","message":"'sonar.example.com' can be anywhere in the URL, and arbitrary hosts may come before or after it.","path":"src/test/codeScanning.test.ts","line":416,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/14","ignored":true,"returned":true},{"id":"15","rule":"js/incomplete-url-substring-sanitization","severity":"high","message":"'sonar.example.com' can be anywhere in the URL, and arbitrary hosts may come before or after it.","path":"src/test/codeScanning.test.ts","line":421,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/15","ignored":true,"returned":true},{"id":"42","rule":"js/regex/missing-regexp-anchor","severity":"high","message":"When this is used as a regular expression on a URL, it may match anywhere, and arbitrary hosts may come before or after it.","path":"src/test/codeScanning.test.ts","line":2779,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/42","ignored":true,"returned":true},{"id":"6","rule":"js/bad-tag-filter","severity":"high","message":"This regular expression does not match upper case \u003cSCRIPT> tags.","path":"src/test/codeScanning.test.ts","line":1319,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/6","resolved":true,"returned":true}],"rules":[]}
-->
<!-- agendo:scan-branches
{"version":1,"lanes":[{"key":"default","branch":null,"snapshot":{"source":"codeql","scope":"JakeRoxs/agendo","grouping":"file","target":"src/test/codeScanning.test.ts","version":1,"retrievedAt":"2026-12-29T12:43:32.324Z","findings":[{"id":"14","rule":"js/incomplete-url-substring-sanitization","severity":"high","message":"'sonar.example.com' can be anywhere in the URL, and arbitrary hosts may come before or after it.","path":"src/test/codeScanning.test.ts","line":416,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/14","ignored":true,"returned":true},{"id":"15","rule":"js/incomplete-url-substring-sanitization","severity":"high","message":"'sonar.example.com' can be anywhere in the URL, and arbitrary hosts may come before or after it.","path":"src/test/codeScanning.test.ts","line":421,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/15","ignored":true,"returned":true},{"id":"42","rule":"js/regex/missing-regexp-anchor","severity":"high","message":"When this is used as a regular expression on a URL, it may match anywhere, and arbitrary hosts may come before or after it.","path":"src/test/codeScanning.test.ts","line":2779,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/42","ignored":true,"returned":true},{"id":"6","rule":"js/bad-tag-filter","severity":"high","message":"This regular expression does not match upper case \u003cSCRIPT\u003e tags.","path":"src/test/codeScanning.test.ts","line":1319,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/6","resolved":true,"returned":true}],"rules":[]}}]}
--><!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [ ] [14] `js/incomplete-url-substring-sanitization` — 'sonar.example.com' can be anywhere in the URL, and arbitrary hosts may come before or after it. (src/test/codeScanning.test.ts:416) (ignored)
- [ ] [15] `js/incomplete-url-substring-sanitization` — 'sonar.example.com' can be anywhere in the URL, and arbitrary hosts may come before or after it. (src/test/codeScanning.test.ts:421) (ignored)
- [ ] [42] `js/regex/missing-regexp-anchor` — When this is used as a regular expression on a URL, it may match anywhere, and arbitrary hosts may come before or after it. (src/test/codeScanning.test.ts:2779) (ignored)
- [x] [6] `js/bad-tag-filter` — This regular expression does not match upper case \<SCRIPT\> tags. (src/test/codeScanning.test.ts:1319)

### End Findings

- [ ] Scan findings are resolved and cleared by the latest scanner results
- [x] Verify changes with local tests


## Findings

- The imported CodeQL snapshot marks alert 6 resolved; it is historical scanner evidence, not a fresh analysis.
- Current `src/test/codeScanning.test.ts:1319` is an `assert.deepStrictEqual` for the SonarQube branch result, not a regular expression or script-tag filter. The reported location no longer corresponds to the finding described in the snapshot.
- No source change or dedicated regression test is currently justified for this stale location. Keep the fresh-scan criterion open to verify the current revision.

## Resume Context

**Current state:** The latest main scan leaves alerts 14, 15, and 42 open. Review confirms these are negative URL-scrubbing assertions and a regex assertion against a fixed test fixture; no product URL-validation code is involved. Local tests pass.
**Next step:** Keep ready pending an explicit used-in-tests disposition or a future same-scope scan that clears these alerts. Do not mark scanner clearance complete while they remain open.

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-29T12:43:32.324Z. Scanner findings: 1 resolved, 3 ignored, 0 open, 0 unknown.
**Next step:** All scanner findings are explicitly ignored; review the backlog before completing.
<!-- agendo:scan-resume:end -->


## Work Log

### 2026-12-29T12:43:32.324Z - Scanner import

Scanner findings: 1 resolved, 3 ignored, 0 open, 0 unknown.

### 2026-12-23T00:15:54.530Z - Scanner import

Scanner findings: 1 resolved, 3 ignored, 0 open, 0 unknown. Status changed to backlogged. All outstanding findings have scanner-reported ignored disposition.

### 2026-12-20T02:28:51.564Z - Scanner import

Scanner findings: 1 resolved, 3 open, 0 unknown. Status changed to in-progress.

### 2026-12-09T16:19:07.138Z - Scanner import

Scanner findings: 1 resolved, 0 open, 0 unknown.

### 2026-12-09T02:36:20.548Z - Scanner import

Scanner findings: 1 resolved, 0 open, 0 unknown.

### 2026-11-23 - Reopened pending review

- Reopened because the acceptance criteria remain unchecked, although imported evidence marks the original alert resolved.
- A fresh scan and review are still required; the newly reported GitHub dependency alerts are handled separately.
- Inspected `src/test/codeScanning.test.ts:1319`; the current line is a branch-result assertion, not the regex described by `js/bad-tag-filter`.
- User confirmed the current GitHub CodeQL scan is clean; marked scan verification complete.



### 2026-12-20T02:48:45.809Z

Reviewed alert state and local verification. `npm test` passed (863 tests, 1 pending). cql-002's three findings remain open false positives pending scanner confirmation; cql-007's single finding is scanner-resolved and its local-test criterion is verified.

req:codeql-002-007-review-20261220


### 2026-12-20T02:55:35.873Z

Latest scan on main commit af333ecb leaves only test-classified alerts in this file; review confirms fixture/assertion false positives. Local verification passed (`npm test`: 863 passing, 1 pending; native canvas/MCP: 642 passing). Keep ready pending scanner disposition/clearance.

req:codeql-leftover-review-af333ecb

