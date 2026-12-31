---
status: pending
priority: p2
issue_id: "127"
tags: [code-scanning, dependabot, import, security]
dependencies: []
---

# Import Dependabot Alerts into Code Scanning Todos

## Problem Statement

Agendo imports CodeQL, SonarQube, and FOSSA findings into its Code Scanning view, but Dependabot alerts must currently be reviewed separately. Add an opt-in, read-only importer that brings repository Dependabot alerts into the same todo workflow.

## Acceptance Criteria

- [ ] Discover the GitHub repository from the workspace and retrieve Dependabot alerts through GitHub's REST API with pagination and actionable handling for permission, rate-limit, and transport failures
- [ ] Define safe authentication and permission requirements without persisting credentials in todo files, URLs, logs, or workspace settings
- [ ] Map alerts to stable scanner finding identities and preserve package, ecosystem, manifest, advisory, severity, vulnerable range, patched version, and GitHub alert link where available
- [ ] Represent open, fixed, dismissed, and auto-dismissed states without treating dismissal as a verified fix or clearing findings based only on missing results
- [ ] Add the source to the Code Scanning view and existing scanner todo lifecycle, with a documented grouping strategy that distinguishes packages and manifests
- [ ] Cover pagination, malformed responses, state transitions, duplicate imports, and permission failures with tests; document setup and refresh behavior

## Resources

- [GitHub REST API: List Dependabot alerts for a repository](https://docs.github.com/en/rest/dependabot/alerts#list-dependabot-alerts-for-a-repository)

## Work Log

### 2026-12-30 - Created

Captured the proposed read-only Dependabot importer for later work. No importer changes are in scope now.
