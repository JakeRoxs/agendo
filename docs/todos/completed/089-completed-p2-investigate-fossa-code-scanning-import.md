---
status: completed
priority: p2
issue_id: "089"
tags: [code-scanning, fossa, import, investigation]
dependencies: []
---

# Investigate FOSSA Code-Scanning Imports

Determine whether Agendo should support importing FOSSA license, security, and dependency-quality findings as code-scanning todos, and identify a safe, maintainable integration approach.

## Problem Statement

Agendo imports findings from CodeQL and SonarQube, but has no FOSSA source. FOSSA has reported unresolved licensing, vulnerability, and quality issues for this repository, and the user has a FOSSA API key. The initial native integration requires manually entering a FOSSA project locator; this has already failed with a 404 despite following the help text. Project selection must be improved to discover the matching project automatically, with clear handling for ambiguous or missing matches, rather than making users guess or copy a locator.

## Findings

- PR [#47](https://github.com/JakeRoxs/agendo/pull/47) adds FOSSA badges but does not add a scan report or integrate FOSSA into CI.
- FOSSA's public project metadata reports aggregate counts, while individual issue details require authenticated access.
- FOSSA documents separate Push-Only and Full API tokens. Push-Only is intended for uploading analysis; most read APIs require a Full token.
- Existing FOSSA results can be fetched through the REST API; the FOSSA CLI is needed to run/upload a scan, not merely to retrieve findings.
- The user's token successfully read all three issue categories for the Agendo project (HTTP 200 for licensing, vulnerability, and quality). The token's class was not determined. Its value was entered through a masked prompt and is not recorded here.
- The request shape used was `GET /api/v2/issues?category={licensing|vulnerability|quality}&scope[type]=project&scope[id]=git+github.com/JakeRoxs/agendo&scope[revision]=bdda9af5d3b682a94b78bc2836efbfdfdba95f68&page=1&count=100`, with `Authorization: Bearer <token>`.
- Each response is a JSON object with an `issues` array. Common issue fields include `id`, `type`, `createdAt`, `source` (package locator/name/version/package manager), `depths`, `statuses`, and `projects` (project locator, revision ID, scan ID, and timestamps). Category-specific fields observed:
  - Licensing policy flags include `license` and explanatory `details`.
  - Vulnerabilities include `vulnId`, `cve`, `title`, `severity`, `cvss`, affected ranges, remediation, and references.
  - Quality findings include `qualityRule` and `latestVersion`.
- The response uses `page` and `count` query parameters. The adapter paginates until a page has fewer results than requested and has unit coverage for multiple pages; behavior on a live multi-page project response has not been separately smoke-tested.
- The queried revision is the PR's base commit (`bdda9af5...`), so these findings describe the scanned baseline, not changes introduced by the README-only PR.
- Licensing returned two policy flags for `jszip@3.10.2` (`GPL-3.0-or-later` and `GPL-3.0-only`). The current worktree's lockfile declares `MIT OR GPL-3.0-or-later`; investigate the license conclusion rather than assuming two separate dependencies or an automatic GPL obligation.
- The vulnerability results were `diff@8.0.4` (CVE-2026-147505, high, CVSS 8.7; FOSSA reported no safe version), `hono@4.13.21` (CVE-2026-150300 medium and CVE-2026-150301 high; FOSSA lists 4.13.23 as a fix), and `qs@6.16.1` (CVE-2026-110910 medium; FOSSA lists 6.16.2 as a fix).
- At the initial triage point, `npm ls` traced `diff` through Mocha and `jszip` through `@vscode/test-electron` (both development dependencies); `hono` and `qs` were in the `@modelcontextprotocol/sdk` dependency tree. The initial lockfile versions matched the FOSSA findings; assess actual runtime exposure before prioritizing.
- The five quality findings are major-version-outdated reports for `find-up@5.0.0`, `p-limit@3.1.0`, `supports-color@7.2.0`, `supports-color@8.1.1`, and `which@2.0.2`; FOSSA reported latest versions 8.0.0, 7.3.3, 11.0.0, 11.0.0, and 7.0.0 respectively.
- FOSSA metadata uses `default_branch`/`tracking_branches` and can resolve metadata for a selected branch. The project API path must percent-encode the locator once; issues use the raw locator as a query parameter and an explicit analyzed revision.
- A live import exposed a revision-shape mismatch: FOSSA returned `last_analyzed_revision` as `${locator}$<sha>`, but the issues endpoint expects the raw SHA in `scope[revision]`. Forwarding the qualified form caused FOSSA to report `Project revision not found: locator$locator$sha`. The metadata adapter now strips only the exact requested locator prefix, preserves raw SHA responses, rejects foreign/malformed qualified revisions, and guards the issue-query boundary against any qualified revision.
- The importer maps findings to `fossa-` scanner todos and supports package, issue-type, or individual-issue grouping. It retrieves all three issue categories with `status=all`, keeps ignored findings visible without marking them fixed, scopes finding IDs by category, and stores the API token in VS Code SecretStorage.
- The user tried the manual project locator shown by the help text and received: `FOSSA request failed (HTTP 404): No project found for git+github.com/jakeroxs/agendo. Check the server URL, project locator, revision, and API token.` The user explicitly requires automatic FOSSA project discovery because this manual flow is poor UX. Do not assume case mismatch is the cause; identify the supported project-discovery API and match behavior first.
- As of this work, the FOSSA-reported fixes for `hono` and `qs` were applied through npm overrides and the lockfile resolves `hono@4.13.26` and `qs@6.17.2`.
- Removed the root `diff@^8.0.4` override because it contradicted Mocha 12.0.3's `diff@^9.0.0` dependency; the lock now resolves `diff@9.0.0`. This resolves the package-manager mismatch, but the FOSSA CVE status for `diff@9.0.0` needs confirmation from a later import.

## Acceptance Criteria

- [x] Verify that the user's token can read all three issue categories for the project/revision without recording or exposing its value (HTTP 200 for each category).
- [x] Confirm the documented minimum token type and permissions for issue reads (a Full API token with read access; Push-Only is for uploads). The working token's class remains unidentified, but it successfully read all categories.
- [x] Evaluate the issues API's project/revision scoping, response schema, pagination implementation, and error handling; live pagination beyond the first page remains unverified.
- [x] Map FOSSA findings into the scanner todo model, including source-specific IDs, evidence, refresh, and ignored-status behavior.
- [x] Automatically discover the matching FOSSA project from the workspace GitHub remote instead of requiring users to enter a project locator. Exact locator discovery is attempted first; title fallback and explicit project selection handle cases where exact discovery is unavailable or ambiguous.
- [x] Investigate the observed FOSSA 404 and add actionable recovery. The documented `GET /api/v2/projects` discovery API uses exact-match `locators[]`; Agendo preserves the project ID returned by FOSSA, confirms it through project metadata, and retains manual entry when discovery cannot resolve the project.
- [x] Implement FOSSA branch/revision pinning and secure credential handling using SecretStorage. Normalize qualified metadata revisions to raw SHAs before issue queries.
- [x] Keep integration read-only via REST; running or uploading scans through the FOSSA CLI is out of scope for import.
- [x] Record an implementation recommendation: read-only REST import, FOSSA-specific package grouping and IDs, SecretStorage credentials, and explicit revision pinning. Risks are listed above; the adapter has targeted unit coverage.

## Resources

- [FOSSA API authentication](https://docs.fossa.com/docs/api/authentication)
- [FOSSA issues API](https://docs.fossa.com/docs/api/reference/issues/getIssues)
- [FOSSA issues API reference](https://docs.fossa.com/docs/api/reference/issues)
- [FOSSA projects discovery API](https://docs.fossa.com/docs/api/reference/projects/getProjects)
- [FOSSA CLI analyze command](https://docs.fossa.com/docs/cli/references/subcommands/analyze)
- [FOSSA scan badge PR #47](https://github.com/JakeRoxs/agendo/pull/47)

## Technical Details

Use project scope and an explicit revision when querying findings so that each import has a reproducible scan target. The verified request, with the secret intentionally omitted, was:

```http
GET https://app.fossa.com/api/v2/issues?category=vulnerability&scope%5Btype%5D=project&scope%5Bid%5D=git%2Bgithub.com%2FJakeRoxs%2Fagendo&scope%5Brevision%5D=bdda9af5d3b682a94b78bc2836efbfdfdba95f68&page=1&count=100
Authorization: Bearer <FOSSA API token>
```

The same request returned HTTP 200 when `category` was set to `licensing` and `quality`. Do not persist the token in a todo, workspace setting, URL, log, or source file; use VS Code SecretStorage for a future integration. The CLI is not required for a read-only import of existing analysis.

An abridged vulnerability response illustrates the observed nested shape; other categories use category-specific fields such as `license` or `qualityRule`:

```json
{
  "issues": [
    {
      "id": 24188926,
      "type": "vulnerability",
      "source": {
        "id": "npm+hono$4.13.21",
        "name": "hono",
        "version": "4.13.21",
        "packageManager": "npm"
      },
      "projects": [
        {
          "id": "git+github.com/JakeRoxs/agendo",
          "revisionId": "git+github.com/JakeRoxs/agendo$bdda9af5d3b682a94b78bc2836efbfdfdba95f68",
          "revisionScanId": 137410164
        }
      ],
      "cve": "CVE-2026-150301",
      "severity": "high",
      "cvss": 8.2,
      "remediation": {
        "completeFix": "4.13.23"
      }
    }
  ]
}
```

## Resume Context


**Current state:** All nine implementation/investigation acceptance criteria are satisfied. FOSSA `dev` refresh is now confirmed: scan 143086902 completed 2026-12-28T23:44:10.586Z for revision `e98d507b2b660d2b6565c665776493fa5eb67be1`; Agendo retrieved branch `dev` results at 23:47 UTC. The refresh updated branch-specific snapshots and did not claim that ignored findings are resolved. FOSSA scanner todos retain their per-finding status and separate `main`/`dev` evidence.

**Next step:** None for this investigation todo. Review individual scanner todos separately; do not equate ignored findings or missing findings with remediation without the recorded scan evidence.

## Work Log

### 2026-12-13 - Todo Created

**By:** Kilo

**Actions:**

- Reviewed existing scanner-import todos and the Agendo todo template.
- Reviewed FOSSA documentation for API authentication, issue queries, and the CLI analyze command.
- Recorded the initial API-versus-CLI distinction and credential-scope question.

**Learnings:**

- The FOSSA API key's token type matters: a Push-Only token may upload analysis but is not sufficient for most issue-read endpoints.
- Reading already-uploaded findings should not require installing or invoking the FOSSA CLI.

### 2026-12-13 - Inspect Authenticated FOSSA Issue Results

**By:** Kilo

**Actions:**

- Used the user's masked-token terminal requests as evidence; all three category queries returned HTTP 200 for project `git+github.com/JakeRoxs/agendo` at revision `bdda9af5...`.
- Recorded the issue request parameters and category-specific response fields without copying any credential.
- Summarized the baseline licensing, vulnerability, and quality findings and compared the flagged package versions with the current worktree dependency tree.

**Learnings:**

- The issue API returns structured package and finding evidence suitable for evaluating scanner-todo identity and provenance; pagination and stable IDs still need review.
- The scanned baseline includes high-severity findings, but dependency reachability/use and license selection require separate assessment before drawing impact conclusions.

### 2026-12-13 - Implement Native FOSSA Import

**By:** Kilo

**Actions:**

- Added a read-only FOSSA REST adapter for project metadata and licensing, vulnerability, and quality issues, with explicit analyzed-revision scoping and pagination.
- Added FOSSA to scanner source IDs, tree/board views, refresh, canvas/MCP ID parsing, and skill source discovery.
- Kept tokens in VS Code SecretStorage and saved only the project locator and import choices in workspace state.
- Added regression tests for category-scoped identity, ignored status, payload mapping, pagination, malformed/error responses, and single-encoded project locators.
- Updated npm overrides/lockfile to resolve FOSSA-flagged `hono` and `qs` versions to `4.13.26` and `6.17.2`.
- Removed an incompatible `diff@8` override; Mocha 12.0.3 now resolves its declared `diff@^9.0.0` dependency as `diff@9.0.0`.

**Validation:**

- `npm run compile` passed.
- FOSSA adapter tests passed (22 tests).
- Canvas/MCP tests passed (463 tests).
- `xvfb-run -a npm test` passed 677 tests with one intentionally pending UI test (exit code 0).
- `npm run lint` and `git diff --check` passed after the final integration changes.

**Remaining:**

- Run a masked-token live import smoke test in the VS Code command flow when authorized.
- Review FOSSA license flags and outdated-major findings; four outdated packages are dev-toolchain-only, while `which` is on a production dependency path and should not receive a blind major override.
- Confirm whether the FOSSA finding for `diff@8.0.4` is cleared by the Mocha-compatible `diff@9.0.0`.
- A live multi-page API smoke test has not been performed.
- Live verification is still needed that branch-specific metadata (`ref=...`) returns that branch's `last_analyzed_revision`, and that ignored-issue `projects[].id`/`revisionId` values match the captured locator and combined `locator$revision` format.
- A second-pass code review confirmed that revision is excluded from scanner identity, so refreshes can update the same todo at a newer revision. A changed-revision regression test imports at revision A and refreshes at revision B, confirming the same todo is updated and both frontmatter and embedded snapshot carry the new revision. Snapshot parsing requires an embedded FOSSA revision, but does not compare it to the new refresh revision because the previous snapshot is expected to contain the prior revision during reconciliation.

### 2026-12-13 - Implement FOSSA Project Auto-Discovery

**By:** Kilo

**Actions:**

- Added a read-only adapter for `GET /api/v2/projects`, with exact locator/title filters, pagination, bounded result handling, and token-redaction tests.
- Derived GitHub FOSSA locators from the workspace `origin` remote using a fixed-argument Git invocation; supported HTTPS, SSH, and scp-style GitHub remotes.
- Changed first-time FOSSA import to discover by exact locator, fall back to a bounded repository-title search, require explicit QuickPick selection for multiple results, and retain manual entry with actionable guidance when discovery cannot resolve a project.
- Confirmed the selected project through the metadata endpoint before saving its canonical ID; preserved existing saved-project reuse and refresh provenance.
- Added VS Code command-flow tests for unique automatic discovery, multiple-match selection, no-match/manual fallback, and saved configuration reuse.

**Validation:**

- `npm run compile` passed.
- `npm run lint` passed.
- FOSSA adapter tests passed (34 tests).
- `xvfb-run -a npm test` passed 694 tests with one intentionally pending UI test (exit code 0).
- `git diff --check` passed for the FOSSA implementation, tests, and this todo.
- No live FOSSA requests or scan uploads were performed during validation.

**Remaining:**

- A read-only live import smoke test remains to confirm behavior against the user's FOSSA project and canonical ID. No `fossa analyze` or upload is authorized by this task.

### 2026-12-13 - Record FOSSA Discovery UX Requirement

**By:** Kilo

**Actions:**

- Recorded the user's failed manual-locator attempt and exact HTTP 404 message.
- Made automatic project discovery an explicit acceptance criterion, including disambiguation and actionable no-match handling.
- Changed the next step to investigate supported FOSSA project discovery and fix/test canonical locator handling before retrying the import.

**Learnings:**

- The current help-text/manual-locator flow is not reliable for the user; the next iteration must discover the project from the workspace/repository instead of asking users to guess its FOSSA locator.


### 2026-12-14T05:52:03.208Z

User confirmed FOSSA UI shows dev scanned at revision 1db719a. The imported dev snapshot instead used bdda9af (main) and FOSSA finding links identify branch main. Official GET /api/projects/{locator} docs say ref selects the branch/tag for computed revision metadata. Branch-specific revision resolution and fail-closed regression coverage are in progress; no scan or finding clearance is claimed.

req:fossa-branch-metadata-incident-2026-12-14


### 2026-12-14T05:52:59.852Z

Implemented branch-correct FOSSA revision resolution in src/todos/fossaApi.ts: explicit branch imports resolve matching references[].revision_id; only the default branch can fall back to project-wide last_analyzed_revision; missing non-default refs fail closed. Added adapter and import/refresh regressions. Verified with npm run compile and npm test (743 passing, 1 pending), npx biome lint on the three changed source/test files, and scoped git diff --check. No live authenticated FOSSA request, reimport, scan, or finding clearance. Live references schema confirmation is the next gate.

req:fossa-branch-revision-fix-verified-2026-12-14


### 2026-12-14T06:09:36.831Z

After fixing branch-specific revision selection, attempted a read-only FOSSA import via Agendo MCP. It failed with editor_unavailable because no VS Code diagnostics bridge is listening for this workspace. No live FOSSA request or scanner refresh occurred; existing fossa-010..018 remain stale main-revision snapshots and no finding was cleared. Retry the import when the VS Code extension bridge is connected.

req:fossa-live-import-blocked-2026-12-14


### 2026-12-26T00:34:31.117Z

At the user's request, attempted `import_scanning(source: fossa)` for `/home/jake/repos/agendo` to refresh the saved FOSSA branch (expected dev). Agendo returned `editor_unavailable`: no VS Code diagnostics bridge is listening. No FOSSA request, snapshot update, or finding clearance occurred. To proceed, open this workspace in desktop VS Code with Agendo enabled, ensure the saved FOSSA import branch is dev, then retry the FOSSA import; verify returned branch and revision before reconciling findings.

req:fossa-dev-import-bridge-unavailable-2026-12-26


### 2026-12-26T01:45:48.727Z

Retried `import_scanning(source: fossa)` for `/home/jake/repos/agendo` after the branch-resolution changes. The tool returned `branch: main` (not the required `dev`), updated/refreshed 8 todos, and reported 6 review-required; no dev verification or clearance is claimed. The tool accepts only source and workspace root, so this call could not request `dev`. Stop before another import until the saved FOSSA branch is set/confirmed as `dev`; then verify the returned branch and revision against expected `1db719a`.

req:089-fossa-reimport-main-mismatch-2026-12-26


### 2026-12-26T01:51:04.412Z

Traced the branch mismatch. `runScanningImportForMcp` reads `agendo.codeScanningImportBySource.<encoded-root>.fossa` from VS Code workspaceState and `selectionFromSavedConfig` passes its saved branch without prompting. The MCP request has no branch field. The returned `main` therefore confirms the saved configuration is pinned to `main`; the interactive branch picker persists the selected/default branch for later MCP reuse. Repo evidence shows the `dev` lane remains separate at revision `33cebd98` (2026-12-23). Safe remediation: use the owning VS Code window's Import Code Scanning flow, choose FOSSA → Choose configuration → `dev`, then rerun MCP and verify branch/revision. No scanner call was made during this investigation.

req:089-fossa-saved-main-root-cause-2026-12-26


### 2026-12-28T23:48:23.563Z

Confirmed the refreshed FOSSA dev lane: scan 143086902 completed at 2026-12-28T23:44:10.586Z for revision e98d507b2b660d2b6565c665776493fa5eb67be1; imported snapshots retrieved around 23:47 UTC. Findings remain tracked per scanner criteria; ignored/not-returned was not treated as remediation. All nine investigation criteria verified.

req:fossa-dev-refresh-verified-2026-12-28
