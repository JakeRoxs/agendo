---
status: completed
priority: p1
issue_id: "fossa-003"
tags: [code-scanning, fossa]
dependencies: []
scan_identity: c7977699b4cd9a12d416375c51d90286502e744849bfccdc224d3d42ef8a51c4
scan_source: fossa
scan_scope: "https://app.fossa.com/#git+github.com/JakeRoxs/agendo"
scan_grouping: package
scan_target: "npm:hono"
scan_branch: "main"
scan_revision: "126b76fa36d1cd4e28298770b8705e8f3ca23e13"
scan_refreshed_at: "2026-12-23T00:33:55.607Z"
scan_analysis_branch: "main"
scan_review_required: false
---

# npm:hono

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-23T00:33:55.607Z

**Branch:** main

**Revision:** 126b76fa36d1cd4e28298770b8705e8f3ca23e13

**Lanes:** dev (rev 33cebd98c184055287a39234eee6bb03f9d89e70, scan 141052882), main (rev 126b76fa36d1cd4e28298770b8705e8f3ca23e13, scan 141080536)

**Scan verification:** Full-project scan 141080536 completed at 2026-12-20T03:50:56.497Z for revision 126b76fa36d1cd4e28298770b8705e8f3ca23e13.

2 not returned across 2 lane(s). This retrieves existing scanner results, not a new analysis.
<!-- agendo:scan-snapshot
{"source":"fossa","scope":"https://app.fossa.com/#git+github.com/JakeRoxs/agendo","grouping":"package","branch":"main","revision":"126b76fa36d1cd4e28298770b8705e8f3ca23e13","target":"npm:hono","version":1,"retrievedAt":"2026-12-23T00:33:55.607Z","analysisBranch":"main","scanEvidence":{"scanId":"141080536","scanType":"project","scannedAt":"2026-12-20T03:50:56.497Z","revision":"126b76fa36d1cd4e28298770b8705e8f3ca23e13"},"findings":[{"id":"vulnerability:24188926","rule":"vulnerability","severity":"high","message":"Improperly Controlled Modification of Object Prototype Attributes ('Prototype Pollution')\n\nHono 3.11.7 before 4.1.2, 4.8.0 before 4.13.23, and 5.0.0-rc.0 through 5.0.0-rc.1 contain a prototype pollution vulnerability in TrieRouter, which looks up route handlers by HTTP method name on a plain object, allowing a __proto__ method to add an enumerable property to Object.prototype. Unauthenticated attackers can send a single request with __proto__ as the method over HTTP/2 on Node.js or through the Method Override Middleware to make later responses, including JSON responses, fail until the process restarts.","path":"npm:hono@4.13.21","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/bdda9af5d3b682a94b78bc2836efbfdfdba95f68/issues/vulnerability/24188926?revisionScanId=137410164","returned":false},{"id":"vulnerability:24188936","rule":"vulnerability","severity":"medium","message":"Incorrect Authorization\n\nHono 4.5.0 before 4.13.23 and 5.0.0-rc.0 through 5.0.0-rc.1 has a TrieRouter flaw that anchors constrained path parameter regular expressions without grouping alternations, so paths that only start or end with one alternative match. Unauthenticated attackers can request such paths to skip middleware passed to except() in hono/combine and reach protected routes.","path":"npm:hono@4.13.21","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/bdda9af5d3b682a94b78bc2836efbfdfdba95f68/issues/vulnerability/24188936?revisionScanId=137410164","returned":false}],"rules":[],"clearedIds":["vulnerability:24188926","vulnerability:24188936"]}
-->
<!-- agendo:scan-branches
{"version":1,"lanes":[{"key":"b:dev","branch":"dev","incomplete":false,"snapshot":{"source":"fossa","scope":"https://app.fossa.com/#git+github.com/JakeRoxs/agendo","grouping":"package","branch":"dev","revision":"33cebd98c184055287a39234eee6bb03f9d89e70","target":"npm:hono","version":1,"retrievedAt":"2026-12-14T09:58:29.991Z","analysisBranch":"dev","scanEvidence":{"scanId":"141052882","scanType":"project","scannedAt":"2026-12-20T02:21:11.018Z","revision":"33cebd98c184055287a39234eee6bb03f9d89e70"},"findings":[{"id":"vulnerability:24188926","rule":"vulnerability","severity":"high","message":"Improperly Controlled Modification of Object Prototype Attributes ('Prototype Pollution')\n\nHono 3.11.7 before 4.1.2, 4.8.0 before 4.13.23, and 5.0.0-rc.0 through 5.0.0-rc.1 contain a prototype pollution vulnerability in TrieRouter, which looks up route handlers by HTTP method name on a plain object, allowing a __proto__ method to add an enumerable property to Object.prototype. Unauthenticated attackers can send a single request with __proto__ as the method over HTTP/2 on Node.js or through the Method Override Middleware to make later responses, including JSON responses, fail until the process restarts.","path":"npm:hono@4.13.21","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/bdda9af5d3b682a94b78bc2836efbfdfdba95f68/issues/vulnerability/24188926?revisionScanId=137410164","returned":false},{"id":"vulnerability:24188936","rule":"vulnerability","severity":"medium","message":"Incorrect Authorization\n\nHono 4.5.0 before 4.13.23 and 5.0.0-rc.0 through 5.0.0-rc.1 has a TrieRouter flaw that anchors constrained path parameter regular expressions without grouping alternations, so paths that only start or end with one alternative match. Unauthenticated attackers can request such paths to skip middleware passed to except() in hono/combine and reach protected routes.","path":"npm:hono@4.13.21","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/bdda9af5d3b682a94b78bc2836efbfdfdba95f68/issues/vulnerability/24188936?revisionScanId=137410164","returned":false}],"rules":[],"clearedIds":["vulnerability:24188926","vulnerability:24188936"]}},{"key":"b:main","branch":"main","incomplete":false,"snapshot":{"source":"fossa","scope":"https://app.fossa.com/#git+github.com/JakeRoxs/agendo","grouping":"package","branch":"main","revision":"126b76fa36d1cd4e28298770b8705e8f3ca23e13","target":"npm:hono","version":1,"retrievedAt":"2026-12-23T00:33:55.607Z","analysisBranch":"main","scanEvidence":{"scanId":"141080536","scanType":"project","scannedAt":"2026-12-20T03:50:56.497Z","revision":"126b76fa36d1cd4e28298770b8705e8f3ca23e13"},"findings":[{"id":"vulnerability:24188926","rule":"vulnerability","severity":"high","message":"Improperly Controlled Modification of Object Prototype Attributes ('Prototype Pollution')\n\nHono 3.11.7 before 4.1.2, 4.8.0 before 4.13.23, and 5.0.0-rc.0 through 5.0.0-rc.1 contain a prototype pollution vulnerability in TrieRouter, which looks up route handlers by HTTP method name on a plain object, allowing a __proto__ method to add an enumerable property to Object.prototype. Unauthenticated attackers can send a single request with __proto__ as the method over HTTP/2 on Node.js or through the Method Override Middleware to make later responses, including JSON responses, fail until the process restarts.","path":"npm:hono@4.13.21","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/bdda9af5d3b682a94b78bc2836efbfdfdba95f68/issues/vulnerability/24188926?revisionScanId=137410164","returned":false},{"id":"vulnerability:24188936","rule":"vulnerability","severity":"medium","message":"Incorrect Authorization\n\nHono 4.5.0 before 4.13.23 and 5.0.0-rc.0 through 5.0.0-rc.1 has a TrieRouter flaw that anchors constrained path parameter regular expressions without grouping alternations, so paths that only start or end with one alternative match. Unauthenticated attackers can request such paths to skip middleware passed to except() in hono/combine and reach protected routes.","path":"npm:hono@4.13.21","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/bdda9af5d3b682a94b78bc2836efbfdfdba95f68/issues/vulnerability/24188936?revisionScanId=137410164","returned":false}],"rules":[],"clearedIds":["vulnerability:24188926","vulnerability:24188936"]}}]}
--><!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [x] [vulnerability:24188926] `vulnerability` — Improperly Controlled Modification of Object Prototype Attributes ('Prototype Pollution') Hono 3.11.7 before 4.1.2, 4.8.0 before 4.13.23, and 5.0.0-rc.0 through 5.0.0-rc.1 contain a prototype pollution vulnerability in TrieRouter, which looks up route handlers by HTTP method name on a plain object, allowing a \_\_proto\_\_ method to add an enumerable property to Object.prototype. Unauthenticated attackers can send a single request with \_\_proto\_\_ as the method over HTTP/2 on Node.js or through the Method Override Middleware to make later responses, including JSON responses, fail until the process restarts. (npm:hono@4.13.21) (not returned) — dev: cleared · main: cleared
- [x] [vulnerability:24188936] `vulnerability` — Incorrect Authorization Hono 4.5.0 before 4.13.23 and 5.0.0-rc.0 through 5.0.0-rc.1 has a TrieRouter flaw that anchors constrained path parameter regular expressions without grouping alternations, so paths that only start or end with one alternative match. Unauthenticated attackers can request such paths to skip middleware passed to except() in hono/combine and reach protected routes. (npm:hono@4.13.21) (not returned) — dev: cleared · main: cleared

### End Findings

- [x] Scan findings are resolved and cleared by the latest scanner results
- [ ] Verify changes with local tests


## Work Log

### 2026-12-23T00:33:55.607Z - Scanner import

Scanner findings: 0 resolved, 0 open, 0 unknown, 2 cleared (not returned). Status changed to completed.

### 2026-12-13T23:07:38.006Z - Scanner import

Scanner findings: 0 resolved, 0 open, 2 unknown.


## Resume Context

<!-- agendo:scan-resume:start -->
**Current state:** Consolidated into one todo for `npm:hono`. Lanes: dev (rev 33cebd98c184055287a39234eee6bb03f9d89e70, scan 141052882), main (rev 126b76fa36d1cd4e28298770b8705e8f3ca23e13, scan 141080536). All findings resolved or cleared.
**Next step:** All findings and recorded acceptance criteria are satisfied.
<!-- agendo:scan-resume:end -->

## Merged Source History

This todo consolidates 2 scanner todos for `npm:hono`:
- **fossa-003** (main, `npm:hono@4.13.21`, completed, refreshed 2026-12-23T00:33:55.607Z)
- **fossa-012** (dev, `npm:hono@4.13.21`, completed, refreshed 2026-12-14T09:58:29.991Z)

Original human-authored sections are preserved verbatim below for reversibility. Removing this section restores the original file set.

### From fossa-012 — Work Log

## Work Log

### 2026-12-14T09:58:29.991Z - Scanner import

Scanner findings: 0 resolved, 0 open, 0 unknown, 2 cleared (not returned). Status changed to completed.

### 2026-12-14T09:58:29.991Z - Scanner import

Scanner findings: 0 resolved, 0 open, 0 unknown, 2 cleared (not returned).

### 2026-12-14T09:44:38.254Z - Scanner import

Scanner findings: 0 resolved, 0 open, 0 unknown, 2 cleared (not returned).

### 2026-12-14T06:17:56.433Z - Scanner import

Scanner findings: 0 resolved, 0 open, 0 unknown, 2 cleared (not returned).

### 2026-12-14T05:31:19.887Z - Scanner import

Scanner findings: 0 resolved, 0 open, 2 unknown.



### 2026-12-14T10:01:12.511Z

Moved to ready after verified full-project dev scan 137548899 for revision 1f58896 recorded the tracked findings as absent. Local-test verification remains unchecked.

req:fossa012-ready-after-current-dev-scan-2026-12-14

### From fossa-012 — Resume Context

## Resume Context

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-14T09:58:29.991Z. Scanner findings: 0 resolved, 0 open, 0 unknown, 2 cleared (not returned).
**Next step:** All findings and recorded acceptance criteria are satisfied.
<!-- agendo:scan-resume:end -->

### From fossa-003 — Resume Context (superseded by consolidation)

## Resume Context

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-23T00:33:55.607Z. Scanner findings: 0 resolved, 0 open, 0 unknown, 2 cleared (not returned).
**Next step:** All findings and recorded acceptance criteria are satisfied.
<!-- agendo:scan-resume:end -->
