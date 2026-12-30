---
status: completed
priority: p2
issue_id: "112"
group: "Marketplace compliance review"
tags: [marketplace, compliance, mcp]
dependencies: ["108", "109"]
---

# Review MCP execution, agent permissions and local bridge boundaries

## Problem Statement

The README describes an optional MCP connection. Determine exactly which process starts the server, what a connected agent can access, and which actions require user configuration. Distinguish extension behavior from agent-host behavior and standalone skill instructions.

## Recommended Action

1. Trace configuration display, copy and installation from src/commands.ts and src/commandRegistration.ts to src/mcp/installServer.ts, resources/mcp/server.mjs, source modules and packaged entry point. Record executable, arguments, working directory, environment categories, version requirements, update source and whether any host settings are changed.
2. Read src/mcp/{ipcBridge,workspaceDiscovery,diagnosticsService,scanningImportContract}.ts. Document discovery, transport, local access restrictions, request validation, workspace and bridge selection, lifecycle and cleanup. Separate extension-connected tools from standalone filesystem capabilities.
3. Map each advertised tool to data read/returned, mutations, persistence, external requests and required approvals. Include diagnostics, sessions, logs, scanner refresh and dependencies. Compare actual tool behavior with bundled agent guidance and defaults.
4. In isolated fixtures with distinct synthetic roots and repeated IDs, verify no host configured, explicit configuration, ambiguous selection, missing bridge, closed workspace, failed requests and disconnect. Check for accidental cross-root reads/writes, secret-bearing output or background activity. Use mocked integrations and sanitized traces.

## Evidence and scope

Review only. Record findings here or link a shared review report. Cite the clause, revision, file and line or archive entry, expected versus observed result, and any limitations. Use isolated fixtures, not the project's real todos. Keep private correspondence, personal details, secrets and private service addresses out of evidence. Do not modify product behavior or publish during the review.

## Resources

- [Publisher Agreement](https://aka.ms/vsmarketplace-agreement) · [Terms of Use](https://aka.ms/vsmarketplace-ToU)
- [Publishing requirements](https://code.visualstudio.com/api/working-with-extensions/publishing-extension) · [Security and trust background](https://developer.microsoft.com/blog/security-and-trust-in-visual-studio-marketplace)
- [GitHub release](https://github.com/JakeRoxs/agendo/releases/tag/v0.4.0) — `agendo-0.4.0.vsix`, recorded SHA-256 `57bf36416819dbc171ee8a7dda0816490c7d5e7b3fa40da96e940d5cf4afd4b2`

## Process Ownership and Lifecycle

### Who starts the server

The **agent host** (Kilo, Claude, or any MCP client) launches the server. The extension never launches it.

Evidence: no `child_process` spawn of `server.bundle.mjs` exists anywhere in `src/`. The only child-process launches in the extension are `git` (branch detection, `git remote get-url origin`), `gh` (GitHub CLI for CodeQL), and `sonar` (SonarQube CLI) — all inside explicitly user-initiated code-scanning imports (`src/todos/codeScanningService.ts:707,883`, `src/commandRegistration.ts:606`). The MCP server is a plain JavaScript file run by the host's own Node runtime.

### Installation path (automatic, no consent)

| Step | Action | Source reference |
| --- | --- | --- |
| 1 | Copy `resources/mcp/server.bundle.mjs` to `{globalStorageUri}/mcp/server.bundle.mjs` | `src/mcp/installServer.ts:20-29`, called from `src/extension.ts:149` |
| 2 | Write `result-format` file (`toon` or `json`) synced from `agendo.mcp.resultFormat` | `src/mcp/installServer.ts:10-18` |
| 3 | Start IPC bridge (Unix socket or named pipe) when `agendo.mcp.problems.enabled` is true (default) | `src/extension.ts:498`, `src/mcp/ipcBridge.ts:140-171` |
| 4 | Publish endpoint registration records under `{globalStorageUri}/mcp/workspaces/{sha256-key}/` | `src/mcp/workspaceDiscovery.ts:66-94` |

Steps 1-2 are idempotent: `writeInstalledFile` compares content before writing and skips if identical (`src/mcp/installServer.ts:31-48`). Step 4 uses atomic temp-file + rename with mode `0o600` (`src/mcp/workspaceDiscovery.ts:47-55`).

### Required user actions

The user must:
1. Run **Agendo: Show MCP Configuration** (generic) or **Agendo: Show Kilo MCP Configuration** (Kilo-specific).
2. Copy the generated JSON entry into the agent host's MCP settings.
3. Ensure the host can run `node`.
4. Restart the MCP connection.

No host settings are changed by the extension. The extension only provides the config JSON; the user pastes it.

### Generated configuration shapes

**Generic** (`agendo.showMcpConfig`, `src/commandRegistration.ts:271-295`):
```json
{
  "mcpServers": {
    "agendo": {
      "command": "node",
      "args": ["<absolute-path-to-server.bundle.mjs>"],
      "description": "Agendo todo management"
    }
  }
}
```

**Kilo** (`agendo.showKiloMcpConfig`, `src/commandRegistration.ts:296-320`):
```json
{
  "mcp": {
    "agendo": {
      "type": "local",
      "command": ["node", "<absolute-path-to-server.bundle.mjs>"],
      "enabled": true,
      "description": "Agendo todo management and diagnostics"
    }
  }
}
```

Neither shape includes `--endpoint`, `--workspace-discovery`, or PID values. The server discovers the matching bridge from the client's working directory and inherited environment. Kilo supplies the launching window's identity through `KILO_PARENT_PID`.

### Start/stop and shutdown

| Event | Behavior | Source reference |
| --- | --- | --- |
| Activation | Bridge starts listening; registrations published | `src/extension.ts:498-503` |
| `agendo.mcp.problems.enabled = false` | Stop listening; keep config listener for later opt-in | `src/mcp/ipcBridge.ts:226-237` |
| Re-enable | Restart listening; republish registrations | `src/mcp/ipcBridge.ts:239-293` |
| Workspace folder change | Republish registrations without tearing down the endpoint | `src/extension.ts:513-518` |
| Root registry change | Same republish | `src/extension.ts:519-522` |
| Extension deactivation | `context.subscriptions` disposes the bridge; `dispose()` stops listening, cleans up the owned endpoint and temp directory | `src/mcp/ipcBridge.ts:204-217`, `src/extension.ts:512` |
| `deactivate()` | No-op log only; disposal is subscription-driven | `src/extension.ts:661-663` |

The bridge's `dispose()` is terminal: it stops listening, unsubscribes the config listener, and cleans up only the owned endpoint. It is registered as a `context.subscriptions` disposable (`src/mcp/ipcBridge.ts:169-170`).

### No-MCP baseline

When the MCP connection is not configured, the bundled skill works directly with the todo files via filesystem access. The extension still provisions the bundle and starts the IPC bridge on activation, but neither is required for the skill path. The skill guide documents the standalone procedure (`docs/skill.md:81-85`, `resources/skill/SKILL.md:60-62`). The MCP server's standalone fallback uses the process CWD when no editor registration exists (`resources/mcp/server.mjs:86-94`, `resources/mcp/discovery.mjs:387-408`).

### Host and executable permissions

- The bundle is plain JavaScript executed by the host's Node runtime. No native binary, no setuid, no shell interpreter.
- The IPC bridge binds a Unix domain socket under a **mode-0700** temp directory (`src/mcp/ipcBridge.ts:93-100`) or a Windows named pipe `\\.\pipe\agendo-<uuid>` with no `readableAll`/`writableAll` (`src/mcp/ipcBridge.ts:84-86,106`).
- The extension requires a local desktop host: `isLocalDesktopHost()` checks `vscode.env.uiKind === Desktop && vscode.env.remoteName === undefined` (`src/mcp/ipcBridge.ts:709-711`). Web and remote hosts refuse to listen.
- Version requirement: VS Code `^1.103.0` (`package.json` engines). No Node version is declared by the extension; the host supplies it.

## Tool Capability Table

All 20 tools are registered in `resources/mcp/server.mjs` and confirmed present in the shipped `server.bundle.mjs` (verified by string match against the bundle). No tool performs a direct network call from the MCP process; `import_scanning` forwards a fixed three-field request over the IPC bridge to the extension, which makes the scanner API call.

### Read-only tools (no mutation, no persistence, no external requests)

| Tool | Data read | Data returned | Control |
| --- | --- | --- | --- |
| `get_todo_context` | Todo file (frontmatter, criteria, work log, scanner evidence) | Full context or selected sections | `workLogLimit` (0-100, default 5), `includeMarkdown`, `sections` |
| `list_todos` | Todo records in selected root | Filtered, paginated list | `source`, `status`, `priority`, `group`, `limit` (1-100, default 20), `cursor` |
| `get_work_queue` | Active todos in selected root | Active subset with blockers and next steps | Same filters as `list_todos`; domain-specific cursor |
| `list_groups` | Group membership counts | Groups with status counts | None |
| `list_group_members` | Members of one group | ID, title, status, priority, path, tags, dependencies, criteria progress, scan source | `groupName` |
| `get_dependencies` | Dependency relations for one todo | Blockers and dependents only | `todoId` |
| `get_todo_file` | Filesystem path of a todo | `{ path }` or `{ error }` | `todoId` |
| `list_sessions` | Session note files in selected root | Session metadata (id, title, topic, todoIds, capturedAt) | `topic`, `todoId`, `includeArchived`, `offset`, `limit` (1-100, default 20) |
| `get_session` | One session note file | Full markdown and metadata | `id` |
| `get_problems` | VS Code diagnostics snapshot (read at request time) | Filtered diagnostics with workspace attribution | `path`, `workspaceFolder`, `severity`, `limit` (1-500, default 100), `bridgeId` |
| `list_diagnostic_bridges` | Live bridge registrations | Bridge IDs, workspace names, available folders | None; raw socket paths and PIDs never exposed |

### Write tools (mutate todo or session files in the selected root)

| Tool | Mutation | Persistence | Guard |
| --- | --- | --- | --- |
| `create_todo` | New todo file; atomic temp + hard-link | `.md` file in todo root | Idempotency key (SHA-256 hash only); concurrent-ID reservation |
| `update_todos` | Batch: criteria changes, work-log append, Resume Context replacement, guarded ready→completed | Per-item atomic write | `expectedRevision` (SHA-256 content hash + path); per-item failure isolation |
| `set_status` | Single status change | Todo file | Lifecycle validation via `statusLifecycle.js` |
| `set_priority` | Single priority change | Todo file | Enum validation (p1/p2/p3) |
| `set_group` | Set or clear group | Todo file | Empty string clears |
| `toggle_criterion` | Mark criterion met/unmet | Todo file | Zero-based index validation |
| `capture_session` | New session note file | `sessions/<id>.md` (mode 0600) | `agendo.sessions.enabled` gate; topic slug regex |
| `archive_sessions` | Move session files to archive | `sessions/archive/<id>.md` | Explicit ID list (1-100) |

### External side effects

| Tool | External call | Where it happens | Control |
| --- | --- | --- | --- |
| `import_scanning` | Scanner API (CodeQL, SonarQube, or FOSSA) | Extension host, not the MCP process | `source` enum only; no URL, token, project-key, branch, or grouping inputs. Saved config from the extension. Workspace trust required. |

### Controls and approvals summary

No per-tool approval prompt exists. Controls are settings and guards:

| Setting / guard | Controls | Default |
| --- | --- | --- |
| `agendo.mcp.problems.enabled` | IPC bridge listening | `true` |
| `agendo.mcp.resultFormat` | Result text format | `toon` |
| `agendo.sessions.enabled` | Session capture/recap/archive tools | `true` |
| `expectedRevision` hash | Concurrent-edit protection on `update_todos` | Required per item |
| Idempotency key | Duplicate-prevention on `create_todo` | Optional; SHA-256 hash persisted |
| Workspace trust | `import_scanning` refusal | Required |
| Manual-root refusal | `import_scanning` refuses `rootMode: manual` | Always |

## Workspace Discovery and Multi-Root Mapping

### Discovery directory structure

Each registered root gets its own discovery directory keyed by the SHA-256 hash of the normalized absolute root path (`src/mcp/workspaceDiscovery.ts:19-21,43-44`). The extension publishes one registration record per root under `{globalStorageUri}/mcp/workspaces/{hash}/{uuid}.json` (`src/mcp/workspaceDiscovery.ts:66-94`).

### Registration record fields

```json
{
  "endpoint": "/tmp/agendo-ipc-<uuid>/socket",
  "hostPid": <extension-host-pid>,
  "workspace": "<normalized-absolute-root-path>",
  "rootMode": "workspace" | "manual",
  "label": "<display-name>"
}
```

Written atomically via temp file + rename with mode `0o600` (`src/mcp/workspaceDiscovery.ts:47-55`).

### Root resolution algorithm (`resources/mcp/discovery.mjs:316-434`)

1. Build candidates from registration records carrying a `workspace` path that resolves to a directory. Workspace-file aliases are excluded (they are files, not directories). Duplicate registrations for the same path are collapsed.
2. If `workspaceFolder` is supplied:
   - Exact path match (absolute or relative, resolved) wins and disambiguates name collisions.
   - Otherwise match by root label or basename.
   - A name matching multiple roots throws `ambiguous_root`.
   - No match throws `invalid_input`.
3. If `workspaceFolder` is omitted:
   - Prefer a root whose identity hash matches the client's CWD.
   - If exactly one candidate exists, use it.
   - If multiple candidates exist, throw `ambiguous_root`.
   - If no candidates, return `undefined` (caller falls back to standalone CWD root).

### Host-PID filtering

When `KILO_PARENT_PID` is set (Kilo), `selectHostRecords` filters registrations to that host PID only and never falls back to another PID. If none is live, `editor_unavailable` is reported (`resources/mcp/discovery.mjs:91-98`). Generic clients (no PID) see all registrations.

### Import fail-closed routing

`import_scanning` uses `resolveImportEndpoint` (`resources/mcp/server.mjs:182-199`). When the requested root is not registered with the originating VS Code window, the request fails closed with `editor_unavailable` rather than falling back to the caller's own bridge. A silent fallback would import into the wrong workspace and surface a confusing `invalid_workspace` from the bridge.

### Bridge-side re-validation

The bridge re-checks the resolved root against its own published set (`src/mcp/ipcBridge.ts:670-680`). The extension independently re-validates the request: source enum, workspace trust, manual-root refusal, absolute path ≤ 4096 chars, registered-root match (`src/commandRegistration.ts:1204-1243`). No client-supplied filesystem path can reach the importer.

## IPC Boundary

### Wire protocol

Newline-delimited JSON, one request per connection (`resources/mcp/ipc.mjs:8-16`, `src/mcp/ipcBridge.ts:617-621`).

### Bounds

| Limit | Value | Source |
| --- | --- | --- |
| Maximum outbound request | 64 KiB | `resources/mcp/ipc.mjs:28`, `src/mcp/ipcBridge.ts:23` |
| Maximum inbound response | 1 MiB | `resources/mcp/ipc.mjs:30`, `src/mcp/ipcBridge.ts:24` |
| Diagnostics request timeout | 5 s (client) / 30 s (bridge) | `resources/mcp/ipc.mjs:32`, `src/mcp/ipcBridge.ts:25` |
| Import-specific timeout | 120 s | `resources/mcp/ipc.mjs:38`, `src/mcp/ipcBridge.ts:32` |

### Method allowlist

Only three methods are accepted (`src/mcp/ipcBridge.ts:591-608`):
- `get_problems`
- `list_workspace_folders`
- `import_scanning`

Unknown methods are rejected with `INVALID_PARAMS`.

### Request validation

The bridge validates params before use (`src/mcp/ipcBridge.ts:417-470`):
- `params` must be a plain JSON object.
- `path`, `workspaceFolder`: must be strings when present.
- `severity`: must be an array of valid severity strings.
- `limit`: must be an integer between 1 and 500.
- `import_scanning`: only the three contract fields are read; every other key on the wire is ignored, so a caller cannot smuggle scanner configuration through (`src/mcp/ipcBridge.ts:630-662`, `resources/mcp/ipc.mjs:198-207`).

### Response bounding

The bridge halves the unbounded portion of a result until the serialized response fits the 1 MiB frame (`src/mcp/ipcBridge.ts:477-574`). `total` stays authoritative; `truncated` reports the drop.

### Error mapping

- `McpError` and `ScanningImportError` carry stable codes surfaced as-is.
- Other errors are flattened to `INTERNAL`.
- Scanner-specific codes (`invalid_source`, `invalid_workspace`, `untrusted_workspace`, `manual_root_not_supported`, `root_not_found`, `config_missing`, `auth_required`, `scanner_failed`, `editor_unavailable`) are preserved for `import_scanning` (`resources/mcp/ipc.mjs:62-66`).
- Non-scanner wire codes are flattened to `editor_unavailable`.

### Authentication

No authentication beyond the socket's filesystem permissions (mode 0700 directory on Unix). Any local process that can read the socket path can issue the three allowed methods. This is a documented limitation, not a defect. The socket path is not exposed through any MCP tool response.

## Test Evidence

### Existing test suite

```
$ node --test resources/mcp/test/*.test.mjs
# tests 162
# suites 14
# pass 162
# fail 0
# cancelled 0
# skipped 0
# duration_ms 10504
```

Exit status 0. Covers: discovery routing (host-PID, CWD, sole-endpoint fallback), bridge enumeration, `--endpoint` precedence, workspace-path routing, invalid PID rejection, multi-root selection with repeated IDs, host-PID filtering, registration record fields, IPC endpoint constant, input schema validation, request/response framing (multibyte chunking, oversized response, mismatched ID, timeout, connection failure, no endpoint), import schema (source enum, contract fields, unknown-key rejection, manual-root refusal, stable error codes, timeout budgets), session storage roots, create_todo idempotency and root-scoping.

### Synthetic isolated fixture

Script: `/tmp/kilo2/todo112/fixture.mjs`. Uses two synthetic temp roots (`alpha`, `beta`), a fake socket, and the real `discovery.mjs` and `ipc.mjs` modules. No project todos, no network, no secrets.

```
PASS  cross-root isolation (repeated ID 005)
        A=alpha B=beta (distinct roots; same numeric ID stays per-root)
PASS  explicit selector overrides CWD
        selector=beta cwd=alpha -> selected beta
PASS  ambiguous selection throws ambiguous_root
        ambiguous_root raised as expected
PASS  unknown selector throws invalid_input
        invalid_input raised for unregistered name
PASS  host-PID filter excludes other windows
        2 total, 2 for hostPid=424242
PASS  no registration falls back to standalone
        undefined returned; caller uses standalone CWD root
PASS  import_scanning fail-closed on foreign-window root
        caller-host filter keeps 1 beta records; foreign-only root yields 0 (fail closed)
PASS  bridge failure -> editor_unavailable
        ENOENT surfaced as editor_unavailable
PASS  disconnect -> editor_unavailable
        close-without-response surfaced as editor_unavailable
PASS  import timeout uses 120s budget
        SCANNING_IMPORT_TIMEOUT_MS=120000

10/10 passed
```

Exit status 0. No accidental cross-root reads or writes observed. No secret-bearing output. No background activity (all operations are synchronous or explicitly awaited).

### Shipped bundle verification

All 20 tool names confirmed present in `resources/mcp/server.bundle.mjs` by string match. No tool registered in source is absent from the bundle.

## Documentation and Listing Mismatches

### M1: Session gating described at the wrong layer

**Documented:** `docs/mcp-reference.md:44` — session tools "require `agendo.sessions.enabled`".
**Actual:** The MCP server reads the projected `.agendo-config.json` file's `sessionsEnabled` key (`resources/mcp/sessions.mjs:26`), not the VS Code setting directly. The projection maps `agendo.sessions.enabled` → `sessionsEnabled: false` (`src/todos/configService.ts:320-322`).
**Impact:** Behaviorally equivalent; the doc names the wrong layer.
**Remediation:** Reword to "requires the Agendo sessions setting" or note the projection path.
**Verification plan:** Set `agendo.sessions.enabled=false`, confirm the projection writes `sessionsEnabled: false` to `.agendo-config.json`, confirm `capture_session` throws `sessions_disabled`.

### M2: Skill tool table omits diagnostics tools

**Documented:** `resources/skill/SKILL.md:67-76` preferred-operations table names 18 tools.
**Actual:** `get_problems` and `list_diagnostic_bridges` are absent from the table. Neither is named in `references/diagnostics.md`; that file's step 3 (`references/diagnostics.md:7`) covers only `get_problems`, and `list_diagnostic_bridges` is not named anywhere in the bundled skill docs. The table's last row is `SKILL.md:76`.
**Impact:** Incomplete for diagnostics intents; not a behavioral mismatch.
**Remediation:** Add a diagnostics row to the preferred-operations table naming both tools.
**Verification plan:** Grep the table for `get_problems` and `list_diagnostic_bridges`.

### M3: Generated config relies on PATH resolution of `node`

**Documented:** `docs/mcp.md:14` — "Make sure the host can run `node`".
**Actual:** Both generated config shapes hardcode `command: "node"` (`src/commandRegistration.ts:280,305`). If the host resolves `node` differently (e.g., a version manager shim), the config may fail.
**Impact:** No fallback path documented.
**Remediation:** Document the absolute-path alternative or note the PATH dependency.
**Verification plan:** Confirm the command emits `node` and not an absolute interpreter path.

### M4: README implies any existing import can be refreshed

**Documented:** `README.md:71` — "refresh an existing scanner import".
**Actual:** `import_scanning` returns `config_missing` when no saved config exists for the root (`src/commandRegistration.ts:1251-1256`).
**Impact:** The README implies unconditional refresh; the precondition is a saved config.
**Remediation:** Note the saved-config precondition.
**Verification plan:** Import without a saved config, confirm `config_missing`.

### Confirmed accurate claims

- `docs/mcp-reference.md:8` — "The server does not call scanner services or remote APIs directly." Confirmed: no `fetch`, `axios`, `XMLHttpRequest`, or `child_process` in `resources/mcp/*.mjs` (excluding tests). The only URLs are JSON-schema identifiers in bundled dependencies.
- `docs/mcp-reference.md:94` — "Raw socket paths and PIDs are never exposed." Confirmed: `listLiveBridges` returns no `endpoint` or `hostPid` fields (`resources/mcp/discovery.mjs:279-294`).
- `docs/mcp-reference.md:95` — "bridge IDs may change after a window restart." Confirmed: registration filename is a fresh `randomUUID()` per registration (`src/mcp/workspaceDiscovery.ts:73`).
- `docs/mcp-reference.md:103-108` — Root isolation. Confirmed by synthetic fixture: same numeric ID resolves to distinct files per root.
- `resources/skill/references/scanner-workflows.md:9` — `import_scanning` "accepts source and optional registered workspace-root selector, not URL, credentials, project, branch, or grouping." Confirmed: `importScanningInputSchema` exposes only `source` and `workspaceFolder` (`resources/mcp/ipc.mjs:358-368`). (An earlier revision of this report mis-attributed the quote to `SKILL.md:73`; `SKILL.md:73` gives only the shortened form "accepts source and optional workspace selector".)

## Acceptance Criteria

- [x] Process ownership and required user actions are documented from installation through shutdown, including the no-MCP baseline.
- [x] Tool capability and access tables identify every mutation and external side effect with its controlling setting or action.
- [x] Workspace isolation and bridge lifecycle checks have expected and actual outcomes for connected and standalone modes.
- [x] Any mismatch between shipped instructions, host permissions, behavior and listing expectations has a verification plan.

## Limitations

1. **No live VS Code host.** All evidence is source-backed from commit `63db9ed` and the synthetic fixture. No disposable VS Code user data was used for runtime verification. Existing test suites provide behavioral evidence but were not re-run against a live extension host.
2. **No live scanner calls.** `import_scanning` network behavior is assessed from code and tests, not from live API calls.
3. **No MCP client integration test.** The synthetic fixture exercises `discovery.mjs` and `ipc.mjs` directly, not through a real MCP client handshake.
4. **No legal determination.** The doc mismatches are engineering-level; the listing reviewer must assess against §3(a) and §8(d).

## Resume Context

**Current state:** Audit complete. All four acceptance criteria satisfied. No product edits made.
**Next step:** Lead review. No remaining sub-reviews required.

## Work Log

### 2026-12-30 - Todo created

Captured review scope, evidence requirements and handoff steps. No compliance conclusion yet.

### 2026-12-30 - Source audit and synthetic verification

Traced the full MCP lifecycle from configuration display through bundle copy, bridge startup, registration publishing, root resolution, IPC transport, and shutdown. Built the 20-tool capability table with data read/returned, mutations, persistence, external requests, and controlling settings. Mapped the workspace discovery algorithm and host-PID filtering. Verified the shipped bundle contains all 20 tools. Ran the existing native test suite (162 pass, 0 fail) and a synthetic isolated fixture (10/10 pass) covering cross-root isolation, ambiguous selection, host-PID filtering, standalone fallback, fail-closed routing, bridge failure, and disconnect. Identified four documentation mismatches with remediation and verification plans. No product edits made.