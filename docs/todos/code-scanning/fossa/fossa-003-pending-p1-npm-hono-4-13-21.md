---
status: pending
priority: p1
issue_id: "fossa-003"
tags: [code-scanning, fossa]
dependencies: []
scan_identity: e65351d8893037443d7b68abc11df92a082578f41c66f5a18414137eae93254a
scan_source: fossa
scan_scope: "https://app.fossa.com/#git+github.com/JakeRoxs/agendo"
scan_grouping: package
scan_target: "npm:hono@4.13.21"
scan_branch: "main"
scan_revision: "bdda9af5d3b682a94b78bc2836efbfdfdba95f68"
scan_refreshed_at: "2026-12-13T23:07:38.006Z"
scan_analysis_branch: "main"
scan_review_required: true
---

# npm:hono@4.13.21

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-13T23:07:38.006Z

**Branch:** main

**Revision:** bdda9af5d3b682a94b78bc2836efbfdfdba95f68

2 reported; 0 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### Package: npm:hono@4.13.21

**Rule:** vulnerability

**Problem:** Improperly Controlled Modification of Object Prototype Attributes ('Prototype Pollution') Hono 3.11.7 before 4.1.2, 4.8.0 before 4.13.23, and 5.0.0-rc.0 through 5.0.0-rc.1 contain a prototype pollution vulnerability in TrieRouter, which looks up route handlers by HTTP method name on a plain object, allowing a \_\_proto\_\_ method to add an enumerable property to Object.prototype. Unauthenticated attackers can send a single request with \_\_proto\_\_ as the method over HTTP/2 on Node.js or through the Method Override Middleware to make later responses, including JSON responses, fail until the process restarts.

**Severity:** high

[View finding vulnerability:24188926](<https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/bdda9af5d3b682a94b78bc2836efbfdfdba95f68/issues/vulnerability/24188926?revisionScanId=137410164>)

#### Package: npm:hono@4.13.21

**Rule:** vulnerability

**Problem:** Incorrect Authorization Hono 4.5.0 before 4.13.23 and 5.0.0-rc.0 through 5.0.0-rc.1 has a TrieRouter flaw that anchors constrained path parameter regular expressions without grouping alternations, so paths that only start or end with one alternative match. Unauthenticated attackers can request such paths to skip middleware passed to except() in hono/combine and reach protected routes.

**Severity:** medium

[View finding vulnerability:24188936](<https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/bdda9af5d3b682a94b78bc2836efbfdfdba95f68/issues/vulnerability/24188936?revisionScanId=137410164>)

<!-- agendo:scan-snapshot
{"source":"fossa","scope":"https://app.fossa.com/#git+github.com/JakeRoxs/agendo","grouping":"package","branch":"main","revision":"bdda9af5d3b682a94b78bc2836efbfdfdba95f68","target":"npm:hono@4.13.21","version":1,"retrievedAt":"2026-12-13T23:07:38.006Z","analysisBranch":"main","findings":[{"id":"vulnerability:24188926","rule":"vulnerability","severity":"high","message":"Improperly Controlled Modification of Object Prototype Attributes ('Prototype Pollution')\n\nHono 3.11.7 before 4.1.2, 4.8.0 before 4.13.23, and 5.0.0-rc.0 through 5.0.0-rc.1 contain a prototype pollution vulnerability in TrieRouter, which looks up route handlers by HTTP method name on a plain object, allowing a __proto__ method to add an enumerable property to Object.prototype. Unauthenticated attackers can send a single request with __proto__ as the method over HTTP/2 on Node.js or through the Method Override Middleware to make later responses, including JSON responses, fail until the process restarts.","path":"npm:hono@4.13.21","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/bdda9af5d3b682a94b78bc2836efbfdfdba95f68/issues/vulnerability/24188926?revisionScanId=137410164","returned":true},{"id":"vulnerability:24188936","rule":"vulnerability","severity":"medium","message":"Incorrect Authorization\n\nHono 4.5.0 before 4.13.23 and 5.0.0-rc.0 through 5.0.0-rc.1 has a TrieRouter flaw that anchors constrained path parameter regular expressions without grouping alternations, so paths that only start or end with one alternative match. Unauthenticated attackers can request such paths to skip middleware passed to except() in hono/combine and reach protected routes.","path":"npm:hono@4.13.21","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/bdda9af5d3b682a94b78bc2836efbfdfdba95f68/issues/vulnerability/24188936?revisionScanId=137410164","returned":true}],"rules":[]}
-->
<!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [ ] [vulnerability:24188926] `vulnerability` — Improperly Controlled Modification of Object Prototype Attributes ('Prototype Pollution') Hono 3.11.7 before 4.1.2, 4.8.0 before 4.13.23, and 5.0.0-rc.0 through 5.0.0-rc.1 contain a prototype pollution vulnerability in TrieRouter, which looks up route handlers by HTTP method name on a plain object, allowing a \_\_proto\_\_ method to add an enumerable property to Object.prototype. Unauthenticated attackers can send a single request with \_\_proto\_\_ as the method over HTTP/2 on Node.js or through the Method Override Middleware to make later responses, including JSON responses, fail until the process restarts. (npm:hono@4.13.21)
- [ ] [vulnerability:24188936] `vulnerability` — Incorrect Authorization Hono 4.5.0 before 4.13.23 and 5.0.0-rc.0 through 5.0.0-rc.1 has a TrieRouter flaw that anchors constrained path parameter regular expressions without grouping alternations, so paths that only start or end with one alternative match. Unauthenticated attackers can request such paths to skip middleware passed to except() in hono/combine and reach protected routes. (npm:hono@4.13.21)

### End Findings

- [ ] Scan findings are resolved and cleared by the latest scanner results
- [ ] Verify changes with local tests


## Work Log

### 2026-12-13T23:07:38.006Z - Scanner import

Scanner findings: 0 resolved, 0 open, 2 unknown.


## Resume Context

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-13T23:07:38.006Z. Scanner findings: 0 resolved, 0 open, 2 unknown.
**Next step:** Verify the remaining findings against the scanner before completing this todo.
<!-- agendo:scan-resume:end -->

