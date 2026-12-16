# Scanner todos and imports

Read this when importing, reviewing, resolving, or refreshing CodeQL, SonarQube, or FOSSA work. Listing existing findings must not trigger a scan or import.

## Scanner layout and identity

Scanner todos are root-local under `{root}/code-scanning/{codeql,sonarqube,fossa}` and remain in their source tree through status moves. Discover these directories directly when search may omit ignored roots; include their configured state subfolders. Their independent sequences use `cql-`, `sq-`, and `fossa-` prefixes. The full prefixed ID is the identity/dependency key and does not consume regular numeric IDs. For example, `sq-001-pending-p2-rule.md`.

Imports are explicit per invocation, not controlled by a persistent enabled toggle. In MCP hosts, call `import_scanning` only when the user requests import/refresh; it accepts source and optional registered workspace-root selector, not URL, credentials, project, branch, or grouping. It routes through the VS Code extension bridge; manual roots are unsupported. If the relevant operation is unavailable, do not fabricate a scanner import using IDE diagnostics or silently substitute another root.

Report returned aggregate outcomes and actionable failures. Important failures include `manual_root_not_supported`, `editor_unavailable`, `config_missing`, `auth_required`, and scanner failures. A failed/inconclusive import does not clear findings. Never leak credentials.

## Evidence and completion

Preserve `scan_identity`, `scan_grouping`, `scan_target`, retrieval time/outcome, stable finding IDs, scanner evidence and importer-managed blocks. Imports can update evidence, clear findings absent from a successful refresh of the same scope, auto-complete when findings and human criteria qualify, or reopen a completed todo when new findings arrive. A successful SonarQube duplication result with no blocks clears tracked duplication; an inconclusive response leaves it for review.

Importer-generated finding rows are scanner state, not human acceptance criteria. Do not toggle/edit them as human criteria or infer scanner clearance from tests, code changes, related files, or IDE silence. Open or unknown scanner findings block completion. Keep test verification and human work logs outside managed blocks. Related-file work may be included when directly necessary, but do not invent findings or propagate checklist/lifecycle changes across overlapping todos. Track independent cleanup separately with a dependency where appropriate.
