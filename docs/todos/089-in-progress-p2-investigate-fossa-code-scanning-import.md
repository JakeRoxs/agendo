---
status: in-progress
priority: p2
issue_id: "089"
tags: [code-scanning, fossa, import, investigation]
dependencies: []
---

# Investigate FOSSA Code-Scanning Imports

Determine whether Agendo should support importing FOSSA license, security, and dependency-quality findings as code-scanning todos, and identify a safe, maintainable integration approach.

## Problem Statement

Agendo imports findings from CodeQL and SonarQube, but has no FOSSA source. FOSSA has reported unresolved licensing, vulnerability, and quality issues for this repository, and the user has a FOSSA API key. It is unclear which FOSSA findings are useful as actionable todos, what API access the key permits, and how the findings fit Agendo's scanner import and refresh model.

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
- The response uses `page` and `count` query parameters. Pagination metadata and behavior beyond the first page still need verification.
- The queried revision is the PR's base commit (`bdda9af5...`), so these findings describe the scanned baseline, not changes introduced by the README-only PR.
- Licensing returned two policy flags for `jszip@3.10.2` (`GPL-3.0-or-later` and `GPL-3.0-only`). The current worktree's lockfile declares `MIT OR GPL-3.0-or-later`; investigate the license conclusion rather than assuming two separate dependencies or an automatic GPL obligation.
- The vulnerability results were `diff@8.0.4` (CVE-2026-147505, high, CVSS 8.7; FOSSA reported no safe version), `hono@4.13.21` (CVE-2026-150300 medium and CVE-2026-150301 high; FOSSA lists 4.13.23 as a fix), and `qs@6.16.1` (CVE-2026-110910 medium; FOSSA lists 6.16.2 as a fix).
- In the current worktree, `npm ls` traces `diff` through Mocha and `jszip` through `@vscode/test-electron` (both development dependencies); `hono` and `qs` are in the `@modelcontextprotocol/sdk` dependency tree. The current lockfile versions match the FOSSA findings; assess actual runtime exposure before prioritizing.
- The five quality findings are major-version-outdated reports for `find-up@5.0.0`, `p-limit@3.1.0`, `supports-color@7.2.0`, `supports-color@8.1.1`, and `which@2.0.2`; FOSSA reported latest versions 8.0.0, 7.3.3, 11.0.0, 11.0.0, and 7.0.0 respectively.

## Acceptance Criteria

- [x] Verify that the user's token can read all three issue categories for the project/revision without recording or exposing its value (HTTP 200 for each category).
- [ ] Confirm the minimum documented token type and permissions for issue reads; the working token's class has not been identified.
- [ ] Evaluate the issues API's project/revision scoping, response schema, pagination, and error behavior; category response fields and first-page behavior are documented, while later-page behavior remains unverified.
- [ ] Determine whether FOSSA findings map cleanly to Agendo's existing code-scanning todo model, source-specific IDs, evidence, refresh, and resolution semantics.
- [ ] Identify how users would select a FOSSA project and import scope, and how credentials would be stored and requested securely (never in settings or todo files).
- [ ] Decide whether integration should remain a read-only REST import or also support running scans through the FOSSA CLI; document the rationale and any account-tier limitations.
- [ ] Record an implementation recommendation, scope, risks, and test plan, or recommend against adding FOSSA support with evidence.

## Resources

- [FOSSA API authentication](https://docs.fossa.com/docs/api/authentication)
- [FOSSA issues API](https://docs.fossa.com/docs/api/reference/issues/getIssues)
- [FOSSA issues API reference](https://docs.fossa.com/docs/api/reference/issues)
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

**Current state:** The REST issues API has been exercised successfully for all three categories on the Agendo project. Representative response fields and baseline findings are recorded above; pagination, token type, project selection, and how to model these findings in Agendo remain open.

**Next step:** Inspect Agendo's scanner-source abstractions and verify FOSSA pagination and stable issue identity, then decide whether the integration fits the existing import model.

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
