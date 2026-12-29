---
status: completed
priority: p1
issue_id: "cql-019"
tags: [code-scanning, codeql]
dependencies: []
scan_identity: 1b3f0e975674fb554e89b8ff59357e227fc224d0270b85e704e2e4340eea94b2
scan_source: codeql
scan_scope: "JakeRoxs/agendo"
scan_grouping: file
scan_target: "src/test/scanningBranches.test.ts"
scan_refreshed_at: "2026-12-29T12:51:22.911Z"
scan_review_required: false
---

# src/test/scanningBranches.test.ts

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-29T12:51:22.911Z

**Branch:** Default branch

2 reported; 0 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### File: src/test/scanningBranches.test.ts | Line: 587

**Rule:** js/incomplete-url-substring-sanitization

**Problem:** 'sonar.example.com' can be anywhere in the URL, and arbitrary hosts may come before or after it.

**Severity:** high

[View finding 50](<https://github.com/JakeRoxs/agendo/security/code-scanning/50>)

#### File: src/test/scanningBranches.test.ts | Line: 596

**Rule:** js/incomplete-url-substring-sanitization

**Problem:** 'sonar.example.com' can be anywhere in the URL, and arbitrary hosts may come before or after it.

**Severity:** high

[View finding 51](<https://github.com/JakeRoxs/agendo/security/code-scanning/51>)

<!-- agendo:scan-snapshot
{"source":"codeql","scope":"JakeRoxs/agendo","grouping":"file","target":"src/test/scanningBranches.test.ts","version":1,"retrievedAt":"2026-12-29T12:51:22.911Z","findings":[{"id":"50","rule":"js/incomplete-url-substring-sanitization","severity":"high","message":"'sonar.example.com' can be anywhere in the URL, and arbitrary hosts may come before or after it.","path":"src/test/scanningBranches.test.ts","line":587,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/50","resolved":true,"returned":true},{"id":"51","rule":"js/incomplete-url-substring-sanitization","severity":"high","message":"'sonar.example.com' can be anywhere in the URL, and arbitrary hosts may come before or after it.","path":"src/test/scanningBranches.test.ts","line":596,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/51","resolved":true,"returned":true}],"rules":[]}
-->
<!-- agendo:scan-branches
{"version":1,"lanes":[{"key":"default","branch":null,"snapshot":{"source":"codeql","scope":"JakeRoxs/agendo","grouping":"file","target":"src/test/scanningBranches.test.ts","version":1,"retrievedAt":"2026-12-29T12:51:22.911Z","findings":[{"id":"50","rule":"js/incomplete-url-substring-sanitization","severity":"high","message":"'sonar.example.com' can be anywhere in the URL, and arbitrary hosts may come before or after it.","path":"src/test/scanningBranches.test.ts","line":587,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/50","resolved":true,"returned":true},{"id":"51","rule":"js/incomplete-url-substring-sanitization","severity":"high","message":"'sonar.example.com' can be anywhere in the URL, and arbitrary hosts may come before or after it.","path":"src/test/scanningBranches.test.ts","line":596,"url":"https://github.com/JakeRoxs/agendo/security/code-scanning/51","resolved":true,"returned":true}],"rules":[]}}]}
--><!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [x] [50] `js/incomplete-url-substring-sanitization` — 'sonar.example.com' can be anywhere in the URL, and arbitrary hosts may come before or after it. (src/test/scanningBranches.test.ts:587)
- [x] [51] `js/incomplete-url-substring-sanitization` — 'sonar.example.com' can be anywhere in the URL, and arbitrary hosts may come before or after it. (src/test/scanningBranches.test.ts:596)

### End Findings

- [x] Scan findings are resolved and cleared by the latest scanner results
- [ ] Verify changes with local tests


## Work Log

### 2026-12-29T12:51:22.911Z - Scanner import

Scanner findings: 2 resolved, 0 open, 0 unknown. Status changed to completed.

### 2026-12-29T12:43:32.329Z - Scanner import

Scanner findings: 0 resolved, 2 open, 0 unknown.


## Resume Context

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-29T12:51:22.911Z. Scanner findings: 2 resolved, 0 open, 0 unknown.
**Next step:** All findings and recorded acceptance criteria are satisfied.
<!-- agendo:scan-resume:end -->

