---
status: completed
priority: p1
issue_id: "fossa-003"
tags: [code-scanning, fossa]
dependencies: []
scan_identity: ada4c06c68ab578b0b7eb42049c4853d28b3bdb181cb03f7ca62fcf254caf598
scan_source: fossa
scan_scope: "https://app.fossa.com/#git+github.com/JakeRoxs/agendo"
scan_grouping: package
scan_target: "npm:hono"
scan_branch: "dev"
scan_revision: "e98d507b2b660d2b6565c665776493fa5eb67be1"
scan_refreshed_at: "2026-12-14T09:58:29.991Z"
scan_analysis_branch: "dev"
scan_review_required: false
---

# npm:hono

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-14T09:58:29.991Z

**Branch:** dev

**Revision:** e98d507b2b660d2b6565c665776493fa5eb67be1

**Scan verification:** Full-project scan 143086902 completed at 2026-12-28T23:44:10.586Z for revision e98d507b2b660d2b6565c665776493fa5eb67be1.

0 reported; 2 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### Package: npm:hono@4.13.21

**Rule:** vulnerability

**Problem:** Improperly Controlled Modification of Object Prototype Attributes ('Prototype Pollution') Hono 3.11.7 before 4.1.2, 4.8.0 before 4.13.23, and 5.0.0-rc.0 through 5.0.0-rc.1 contain a prototype pollution vulnerability in TrieRouter, which looks up route handlers by HTTP method name on a plain object, allowing a \_\_proto\_\_ method to add an enumerable property to Object.prototype. Unauthenticated attackers can send a single request with \_\_proto\_\_ as the method over HTTP/2 on Node.js or through the Method Override Middleware to make later responses, including JSON responses, fail until the process restarts.

**Severity:** high

**Observation:** Cleared because it was absent from the latest successful result.

[View finding vulnerability:24188926](<https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/bdda9af5d3b682a94b78bc2836efbfdfdba95f68/issues/vulnerability/24188926?revisionScanId=137410164>)

#### Package: npm:hono@4.13.21

**Rule:** vulnerability

**Problem:** Incorrect Authorization Hono 4.5.0 before 4.13.23 and 5.0.0-rc.0 through 5.0.0-rc.1 has a TrieRouter flaw that anchors constrained path parameter regular expressions without grouping alternations, so paths that only start or end with one alternative match. Unauthenticated attackers can request such paths to skip middleware passed to except() in hono/combine and reach protected routes.

**Severity:** medium

**Observation:** Cleared because it was absent from the latest successful result.

[View finding vulnerability:24188936](<https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/bdda9af5d3b682a94b78bc2836efbfdfdba95f68/issues/vulnerability/24188936?revisionScanId=137410164>)

<!-- agendo:scan-snapshot
{"source":"fossa","scope":"https://app.fossa.com/#git+github.com/JakeRoxs/agendo","grouping":"package","target":"npm:hono","branch":"dev","revision":"e98d507b2b660d2b6565c665776493fa5eb67be1","version":1,"retrievedAt":"2026-12-14T09:58:29.991Z","analysisBranch":"dev","scanEvidence":{"scanId":"143086902","scanType":"project","scannedAt":"2026-12-28T23:44:10.586Z","revision":"e98d507b2b660d2b6565c665776493fa5eb67be1"},"findings":[{"id":"vulnerability:24188926","rule":"vulnerability","severity":"high","message":"Improperly Controlled Modification of Object Prototype Attributes ('Prototype Pollution')\n\nHono 3.11.7 before 4.1.2, 4.8.0 before 4.13.23, and 5.0.0-rc.0 through 5.0.0-rc.1 contain a prototype pollution vulnerability in TrieRouter, which looks up route handlers by HTTP method name on a plain object, allowing a __proto__ method to add an enumerable property to Object.prototype. Unauthenticated attackers can send a single request with __proto__ as the method over HTTP/2 on Node.js or through the Method Override Middleware to make later responses, including JSON responses, fail until the process restarts.","path":"npm:hono@4.13.21","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/bdda9af5d3b682a94b78bc2836efbfdfdba95f68/issues/vulnerability/24188926?revisionScanId=137410164","returned":false},{"id":"vulnerability:24188936","rule":"vulnerability","severity":"medium","message":"Incorrect Authorization\n\nHono 4.5.0 before 4.13.23 and 5.0.0-rc.0 through 5.0.0-rc.1 has a TrieRouter flaw that anchors constrained path parameter regular expressions without grouping alternations, so paths that only start or end with one alternative match. Unauthenticated attackers can request such paths to skip middleware passed to except() in hono/combine and reach protected routes.","path":"npm:hono@4.13.21","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/bdda9af5d3b682a94b78bc2836efbfdfdba95f68/issues/vulnerability/24188936?revisionScanId=137410164","returned":false}],"rules":[],"clearedIds":["vulnerability:24188926","vulnerability:24188936"]}
-->
<!-- agendo:scan-branches
{"version":1,"lanes":[{"key":"b:main","branch":"main","snapshot":{"source":"fossa","scope":"https://app.fossa.com/#git+github.com/JakeRoxs/agendo","grouping":"package","target":"npm:hono","branch":"main","revision":"126b76fa36d1cd4e28298770b8705e8f3ca23e13","version":1,"retrievedAt":"2026-12-23T00:33:55.607Z","analysisBranch":"main","scanEvidence":{"scanId":"141080536","scanType":"project","scannedAt":"2026-12-20T03:50:56.497Z","revision":"126b76fa36d1cd4e28298770b8705e8f3ca23e13"},"findings":[{"id":"vulnerability:24188926","rule":"vulnerability","severity":"high","message":"Improperly Controlled Modification of Object Prototype Attributes ('Prototype Pollution')\n\nHono 3.11.7 before 4.1.2, 4.8.0 before 4.13.23, and 5.0.0-rc.0 through 5.0.0-rc.1 contain a prototype pollution vulnerability in TrieRouter, which looks up route handlers by HTTP method name on a plain object, allowing a __proto__ method to add an enumerable property to Object.prototype. Unauthenticated attackers can send a single request with __proto__ as the method over HTTP/2 on Node.js or through the Method Override Middleware to make later responses, including JSON responses, fail until the process restarts.","path":"npm:hono@4.13.21","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/bdda9af5d3b682a94b78bc2836efbfdfdba95f68/issues/vulnerability/24188926?revisionScanId=137410164","returned":false},{"id":"vulnerability:24188936","rule":"vulnerability","severity":"medium","message":"Incorrect Authorization\n\nHono 4.5.0 before 4.13.23 and 5.0.0-rc.0 through 5.0.0-rc.1 has a TrieRouter flaw that anchors constrained path parameter regular expressions without grouping alternations, so paths that only start or end with one alternative match. Unauthenticated attackers can request such paths to skip middleware passed to except() in hono/combine and reach protected routes.","path":"npm:hono@4.13.21","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/bdda9af5d3b682a94b78bc2836efbfdfdba95f68/issues/vulnerability/24188936?revisionScanId=137410164","returned":false}],"rules":[],"clearedIds":["vulnerability:24188926","vulnerability:24188936"]}},{"key":"b:dev","branch":"dev","snapshot":{"source":"fossa","scope":"https://app.fossa.com/#git+github.com/JakeRoxs/agendo","grouping":"package","target":"npm:hono","branch":"dev","revision":"e98d507b2b660d2b6565c665776493fa5eb67be1","version":1,"retrievedAt":"2026-12-14T09:58:29.991Z","analysisBranch":"dev","scanEvidence":{"scanId":"143086902","scanType":"project","scannedAt":"2026-12-28T23:44:10.586Z","revision":"e98d507b2b660d2b6565c665776493fa5eb67be1"},"findings":[{"id":"vulnerability:24188926","rule":"vulnerability","severity":"high","message":"Improperly Controlled Modification of Object Prototype Attributes ('Prototype Pollution')\n\nHono 3.11.7 before 4.1.2, 4.8.0 before 4.13.23, and 5.0.0-rc.0 through 5.0.0-rc.1 contain a prototype pollution vulnerability in TrieRouter, which looks up route handlers by HTTP method name on a plain object, allowing a __proto__ method to add an enumerable property to Object.prototype. Unauthenticated attackers can send a single request with __proto__ as the method over HTTP/2 on Node.js or through the Method Override Middleware to make later responses, including JSON responses, fail until the process restarts.","path":"npm:hono@4.13.21","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/bdda9af5d3b682a94b78bc2836efbfdfdba95f68/issues/vulnerability/24188926?revisionScanId=137410164","returned":false},{"id":"vulnerability:24188936","rule":"vulnerability","severity":"medium","message":"Incorrect Authorization\n\nHono 4.5.0 before 4.13.23 and 5.0.0-rc.0 through 5.0.0-rc.1 has a TrieRouter flaw that anchors constrained path parameter regular expressions without grouping alternations, so paths that only start or end with one alternative match. Unauthenticated attackers can request such paths to skip middleware passed to except() in hono/combine and reach protected routes.","path":"npm:hono@4.13.21","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/bdda9af5d3b682a94b78bc2836efbfdfdba95f68/issues/vulnerability/24188936?revisionScanId=137410164","returned":false}],"rules":[],"clearedIds":["vulnerability:24188926","vulnerability:24188936"]}}]}
--><!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [x] [vulnerability:24188926] `vulnerability` — Improperly Controlled Modification of Object Prototype Attributes ('Prototype Pollution') Hono 3.11.7 before 4.1.2, 4.8.0 before 4.13.23, and 5.0.0-rc.0 through 5.0.0-rc.1 contain a prototype pollution vulnerability in TrieRouter, which looks up route handlers by HTTP method name on a plain object, allowing a \_\_proto\_\_ method to add an enumerable property to Object.prototype. Unauthenticated attackers can send a single request with \_\_proto\_\_ as the method over HTTP/2 on Node.js or through the Method Override Middleware to make later responses, including JSON responses, fail until the process restarts. (npm:hono@4.13.21) (not returned) — main: cleared · dev: cleared
- [x] [vulnerability:24188936] `vulnerability` — Incorrect Authorization Hono 4.5.0 before 4.13.23 and 5.0.0-rc.0 through 5.0.0-rc.1 has a TrieRouter flaw that anchors constrained path parameter regular expressions without grouping alternations, so paths that only start or end with one alternative match. Unauthenticated attackers can request such paths to skip middleware passed to except() in hono/combine and reach protected routes. (npm:hono@4.13.21) (not returned) — main: cleared · dev: cleared

### End Findings

- [x] Scan findings are resolved and cleared by the latest scanner results
- [ ] Verify changes with local tests


## Work Log

### 2026-12-14T09:58:29.991Z - Scanner import

Scanner findings: 0 resolved, 0 open, 0 unknown, 2 cleared (not returned).

### 2026-12-23T00:33:55.607Z - Scanner import

Scanner findings: 0 resolved, 0 open, 0 unknown, 2 cleared (not returned). Status changed to completed.

### 2026-12-13T23:07:38.006Z - Scanner import

Scanner findings: 0 resolved, 0 open, 2 unknown.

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

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-23T00:33:55.607Z. Scanner findings: 0 resolved, 0 open, 0 unknown, 2 cleared (not returned).
**Next step:** All findings and recorded acceptance criteria are satisfied.
<!-- agendo:scan-resume:end -->

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-14T09:58:29.991Z. Scanner findings: 0 resolved, 0 open, 0 unknown, 2 cleared (not returned).
**Next step:** All findings and recorded acceptance criteria are satisfied.
<!-- agendo:scan-resume:end -->


## Merged Source History

This todo consolidates 2 scanner todos for `npm:hono`:
- **fossa-003** (main, `npm:hono@4.13.21`, completed, refreshed 2026-12-23T00:33:55.607Z)
- **fossa-012** (dev, `npm:hono@4.13.21`, completed, refreshed 2026-12-14T09:58:29.991Z)

Original human-authored sections are preserved verbatim below for reversibility. Removing this section restores the original file set.

### From fossa-012 — Work Log
