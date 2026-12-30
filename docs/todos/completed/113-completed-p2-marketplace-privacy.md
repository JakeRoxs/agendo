---
status: completed
priority: p2
issue_id: "113"
group: "Marketplace compliance review"
tags: [marketplace, compliance, privacy]
dependencies: ["108", "109"]
---

# Trace network traffic, credentials and personal data handling

## Problem Statement

Assess Agreement §8 and applicable Terms against actual data flows. Local Markdown may contain names, code, task history or diagnostics. Distinguish local-only processing, explicit transfers, automatic requests and data that a separate agent host may transmit.

## Recommended Action

1. Trace src/todos/{codeScanningService,fossaApi,scanningSnapshot,linkService}.ts, src/output.ts, diagnostics, MCP responses, Ask Agent, update checks and webview resources. Identify GitHub/CodeQL, SonarQube, FOSSA, telemetry, external links and other destinations only where supported by evidence. Separate Marketplace-rendered badge requests from extension runtime traffic.
2. For each flow record trigger/default, purpose, categories of data, receiving party, transport, authorization, credential source, persistence, retention, export/deletion path and disclosure. Include logs, errors, caches, settings sync, Git-tracked todos, sessions, snapshots and clipboard. Check if configured services receive workspace data beyond the requested operation.
3. Use synthetic data, mock endpoints and disposable profiles to compare clean startup, explicit import, refresh, cancellation, offline and error paths. Verify credential redaction, scoped use and handling of private findings. Never persist tokens, private service URLs, raw diagnostics or real scanner evidence. Do not refresh live imports.
4. Read the precise privacy notice, consent and data protection obligations. Assess applicability based on who processes what, including whether a privacy policy or listing link is required and available. Verify claims of local-only behavior and distinguish user-selected third parties from publisher-controlled services.

## Evidence and scope

Review only. Record findings here or link a shared review report. Cite the clause, revision, file and line or archive entry, expected versus observed result, and any limitations. Use isolated fixtures, not the project's real todos. Keep private correspondence, personal details, secrets and private service addresses out of evidence. Do not modify product behavior or publish during the review.

## Resources

- [Publisher Agreement](https://aka.ms/vsmarketplace-agreement) · [Terms of Use](https://aka.ms/vsmarketplace-ToU)
- [Publishing requirements](https://code.visualstudio.com/api/working-with-extensions/publishing-extension) · [Security and trust background](https://developer.microsoft.com/blog/security-and-trust-in-visual-studio-marketplace)
- [GitHub release](https://github.com/JakeRoxs/agendo/releases/tag/v0.4.0) — `agendo-0.4.0.vsix`, recorded SHA-256 `57bf36416819dbc171ee8a7dda0816490c7d5e7b3fa40da96e940d5cf4afd4b2`

## Acceptance Criteria

- [x] Every observed or source-identified flow has a documented purpose, recipient, trigger, scope and retention disposition.
- [x] Credential storage and redaction checks cover normal and failure paths with sanitized evidence.
- [x] Required privacy notices, user controls and deletion guidance are mapped to current disclosures or specific gaps.
- [x] Unconfirmed network behavior and legal questions are explicitly flagged rather than treated as compliant.

## Resume Context

**Current state:** Source and documentation inventory, cross-review against todos 110–112, and the VS Code extension test suite are complete. Static evidence covers explicit scanner transfers, locally persisted scanner evidence, component payload updates, and MCP output to a configured agent host. No live network request was executed.

**Next step:** Todo 115 must verify the exact packaged listing/README disclosures and evaluate remediation. Todo 116 should incorporate the open privacy-policy and retention questions without claiming that they caused the rejection.

## Work Log

### 2026-12-30 - Todo created

Captured review scope, evidence requirements and handoff steps. No compliance conclusion yet.

### 2026-12-30 - Initial source and disclosure inventory

**Policy baseline:** The completed policy mapping records Publisher Agreement §8(b)(ii) as a conditional privacy-policy requirement when Personal Data is accessed/collected/transmitted, and §8(b)(iii) as six disclosures in both package description and packaged README if any data is accessed/collected/transmitted. Do not infer that a particular personal-data trigger is met without a data-category analysis. The v0.4.0 description is the short sentence in `package.json`; README's `Privacy and Git` section (lines 160–170) covers Git behavior, omission of SonarQube URLs in generated links, SecretStorage, and review of findings before sharing, but does not appear to include all six §8(b)(iii) disclosures. Todo 115 will compare the exact packaged files and propose any correction.

**Source-identified flows (static trace; no live requests made):**

| Flow | Trigger and data sent | Recipient / auth | Local persistence and current disclosure |
| --- | --- | --- | --- |
| CodeQL | Explicit Code Scanning import or scanner-todo refresh; invokes `gh repo view` and `gh api` GETs for repository branches and CodeQL alerts/analyses from the selected workspace. No local source-file upload is visible in `fetchCodeQL` (`src/todos/codeScanningService.ts:709–827, 844–877`); `gh` uses its own login. | GitHub API via GitHub CLI and CLI-managed auth; local workspace is process `cwd`, not an API path parameter. | Finding records include rule/message, repository-relative file path, line, alert ID and GitHub URL; they are written as Markdown in the selected root. Scope/branch/grouping are saved in VS Code `workspaceState`; Agendo does not read or store the GitHub credential. |
| SonarQube | User/agent-initiated import or refresh; GETs query the configured server for project issues, rule descriptions, project branches, per-file duplication details and analysis metadata (`src/todos/codeScanningService.ts:1411–1473` and helpers). Request parameters can include project key, branch and affected file paths. No source upload is visible in these GET paths. | User-configured server; direct token is sent in an HTTP Basic Authorization header; CLI mode delegates auth to `sonar`. Direct URL requires HTTPS except loopback, with credentials/query/fragment rejected (`validateSonarUrl`); fetch uses `redirect: "error"`. | Direct tokens use VS Code SecretStorage keyed by server (`src/commandRegistration.ts:1492–1502`); saved workspace config includes server/project/CLI selection but not token (`:985–993`). Finding paths, messages, rule descriptions and status are local Markdown; the server URL is omitted from generated finding links/frontmatter/snapshots and reconstructed from local config when opening (README:167–170). |
| FOSSA | User/agent-initiated import or refresh; retrieves metadata, findings, revision and scan evidence from `https://app.fossa.com`; request parameters include project locator and selected revision (`src/todos/fossaApi.ts:139–155, 322–365`; refresh `src/commandRegistration.ts:1742–1779`). Initial project discovery can read the local Git `origin` URL, normalize only `github.com/<owner>/<repo>` into a FOSSA locator, then query FOSSA (`src/commandRegistration.ts:595–645`). Requests are GETs; source files are not uploaded in these API paths. | FOSSA service; bearer token in Authorization header. URL validation disallows non-HTTPS except loopback, credentials, query and fragment. Redirects rejected. | Token stored in VS Code SecretStorage keyed by project (`src/commandRegistration.ts:746–766, 1753–1761`); saved workspace selection holds project locator, branch and grouping, not token. Findings/revision evidence persist as local Markdown; any Git sharing is user-controlled (README 140–170). |
| Skill/canvas source check and install | Explicit **Refresh Components**, **Manage Skill/Canvas**, or update action; default source URLs are GitHub raw URLs (`docs/configuration.md:26` for skill and `:29` for canvas). A source-version check fetches metadata. An explicit source-update command fetches the payload: skill docs and canvas JavaScript/modules (`src/todos/skillManager.ts:228–283`, `src/todos/canvasManager.ts:241–289`). Activation does not invoke these source fetches; todo 111 verified its separate bundled-component behavior. | User-configured HTTPS base URL. `fetchText` rejects non-HTTPS and embedded URL credentials, caps response at 5 MB, uses a 15-second timeout and follows up to three redirects (each redirect is revalidated) (`src/todos/skillManager.ts:391–429`). Update checks require source metadata version to match bundled version but do not verify each payload file by hash/signature. | Payload is written to user-level paths. Canvas files can later be loaded by Copilot host; fetched skill content is agent instructions. Current docs identify settings/default URLs, but exact fetch, destination and trust/integrity limits may need listing disclosure. |
| MCP and Ask Agent | After explicit host configuration, MCP calls return local todo/session/diagnostic data over stdio to the selected agent host. The `import_scanning` MCP operation can also initiate CodeQL/SonarQube/FOSSA fetches using that workspace's saved source, project/branch settings and SecretStorage credential **without an extension UI prompt at call time** (`src/commandRegistration.ts:1192–1305`). It writes findings to the configured todo root, while its typed response intentionally omits raw findings, scanner URLs, configuration and credentials (`src/mcp/scanningImportContract.ts:62–82`). Ask Agent builds/copies prompts to the OS clipboard on explicit commands (`src/commandRegistration.ts:182–215`). | MCP stdio to user's configured local agent process. The extension calls the configured scanner API when the host invokes the import tool; it does not call an AI-provider API. A separate agent host may send tool output or todo content to its selected model; this is not an Agendo-owned HTTP request. Clipboard is a local OS service. | Data is exposed to the agent host when it requests local MCP data; scanner imports may be invoked by that host using saved configuration. Data is persisted in local todo files. Retention/downstream processing at the agent host/provider is outside Agendo's control. |
| Telemetry / other HTTP | Initial source search found `fetch`/network request implementations in scanner APIs and component-source checks; no telemetry client/request in `src/` or manifest was identified in this pass. External image/shield requests in Marketplace-rendered README are separate from extension runtime. | Not established as any extension telemetry destination. | Treat “no telemetry found” as an inspected-source result, not proof about all transitive VS Code/dependency behavior. |

**Credentials, scope and open retention issues:** Direct scanner tokens are stored with `context.secrets.store`, and saved import preferences omit tokens. Existing tests cover a Sonar direct-token reuse and exclusion from saved `workspaceState` (`src/test/codeScanning.test.ts:1422–1519`), FOSSA 401 token redaction (`src/test/fossaApi.test.ts:676–701`), and FOSSA discovery redaction (`:1001–1015`). The full `npm test` command was run during this review and exited successfully; its captured tool output was truncated, so no total is claimed here. A source search found no `context.secrets.delete` call; credential removal/retention guidance is therefore an unresolved user-control/documentation gap, not an assertion about VS Code's uninstall behavior. Additional limitations: no isolated SecretStorage deletion test, no live/mock transport interception in this pass, no telemetry proof beyond inspected source/manifest, and no retention period or automatic deletion policy for generated Markdown. User deletion of todo files is possible; when they are Git-tracked, repository history and copies may outlive local deletion. Extension Settings Sync and host/provider retention behavior were not established.

**Disclosure comparison (initial):** `package.json:5` currently says “Markdown todos, Kanban boards, code-scanning imports, and MCP workflows for developers and AI agents.” The packaged README's scanner section (lines 140–158) says imports are optional/manual, identifies CodeQL, SonarQube and FOSSA data categories, and links the detailed workflow. Its privacy section (lines 160–170) describes Git-ignore behavior, Sonar URL omission and SecretStorage. Neither is a complete six-item §8(b)(iii) disclosure based on this source review: explicit data conditions and categories, storage/retention, third-party sharing/recipient identity, destinations/jurisdictions and anonymization are not all stated in the short package description and README. This is a policy-mapping finding for todo 115 to verify against the exact released files and determine what concise description/link format is acceptable; it is not a conclusion that metadata alone explains the Marketplace rejection.

**Limits:** This is source/documentation analysis only. No live GitHub, SonarQube or FOSSA requests, no refresh/import, no workspace sample data, and no network interception were performed. Scanner outputs may contain sensitive findings or file paths and persist as local Markdown until the user removes them; the extension itself does not commit/push these files.

### 2026-12-30 - Lead verification and completion

- Reconciled scanner behavior with the MCP audit: `import_scanning` may trigger configured scanner requests from an agent-host call without a per-call UI prompt; the extension executes the scanner request and persists results locally. The MCP server itself has no direct network call. Agendo does not call an AI-provider API; the agent host may separately send content to its provider.
- Verified component update paths and `fetchText`: explicit source-update commands retrieve component files; HTTPS and URL-credential checks, 5 MB response bound, 15-second timeout, and up to three validated redirects apply. Remote metadata must match the bundled version, but files have no per-file hash/signature verification. No source fetch occurs as an activation side effect.
- Ran `npm test` with output captured through `tail`; result: **1,064 passing**, extension host exit code 0, shell exit 0. This verifies the existing suite, including the previously identified credential-related test coverage; it is not network interception or a live-service test.
- Completion is limited to source-backed behavior and current documented controls. Listing disclosure adequacy remains for todo 115. The absence of a `context.secrets.delete` call, unspecified data retention duration, Settings Sync semantics, Marketplace policy applicability to specific data categories, and host/provider downstream retention remain explicit open questions. No rejection cause is inferred.
