# MCP integration reference

This reference describes the protocol for maintainers of agent integrations and the Agendo server.
For connecting an agent and checking that it works, see [MCP setup](mcp.md).

The local stdio server communicates with the VS Code extension over an IPC bridge. It discovers the
matching bridge from the client's working directory and inherited environment. Kilo supplies the
launching window's identity through `KILO_PARENT_PID`. The server does not call scanner services or
remote APIs directly.

## Availability and process boundaries

`agendo.mcp.problems.enabled` is an application-scoped permission for the live local bridge. It is
off by default. Setting it to `true` in User Settings starts a private local IPC endpoint and
publishes discovery records for registered roots; setting it to `false` closes the listener,
disconnects clients, and removes those records. Workspace settings cannot grant this user-wide
permission. Web and remote extension hosts do not start the bridge.

| Capability | Owner / trigger | Effect |
| --- | --- | --- |
| Todo and session MCP tools | Agent host launches the configured stdio server | Read or mutate local files through the configured server; session tools also require `agendo.sessions.enabled` |
| Workspace discovery, `get_problems`, and `import_scanning` | User enables the bridge; agent makes the corresponding tool call | Reads live diagnostics or asks the extension to run a saved scanner import; import can contact the configured scanner |
| MCP server bundle install/update | User runs a **Show MCP Configuration** command | Copies the bundle to the stable extension-storage path; does not enable the bridge, edit agent-host settings, or launch a process |
| MCP process launch | Agent host starts its enabled MCP entry | Starts Node with the generated server path; the extension does not launch the agent-host process |

Existing extension installations use the new default-off behavior unless the user explicitly
configured the application-scoped setting as enabled. Older workspace-level values do not grant
access after the setting became application-scoped. Existing client entries keep the stable server
path; run the Show Configuration command once after upgrading to refresh the bundle. If the bridge
is off, live tools report that no matching editor bridge is available; local filesystem tools remain
usable where the MCP client has access to the workspace.

## Result format

The server reads a `result-format` file synced from the `agendo.mcp.resultFormat` setting when a
user runs either **Show MCP Configuration** command to prepare or refresh the stable server bundle.
Existing client configurations do not need to change when the format setting changes.

Successful tool results use [TOON](https://toonformat.dev/) for their text by default.

- The MCP transport and the machine-readable `structuredContent` always stay JSON, regardless of the
  text format. Clients that pass only `structuredContent` to the model see no token reduction from
  this setting
- For standalone use or to override the setting, pass `--result-format json` or `--result-format toon`
  after the server path

## Tools

Todo and session tools accept a `workspaceFolder` selector naming a registered todo root (workspace folder or
manual root) by label, basename, or exact absolute path. Exact paths disambiguate name collisions; a
name matching multiple roots fails with `ambiguous_root` rather than guessing. When `workspaceFolder`
is omitted, the server prefers a root matching the client's working directory, then a sole
registered root. [Live diagnostics](#live-diagnostics) use a different selector.

| Tool | Purpose |
| --- | --- |
| `get_todo_context` | Full todo details: path, criteria progress, technical details, dependency relations, recent work log, resume context, scanner evidence |
| `list_todos` | Filtered, paginated listing (source, status, priority, group filters) |
| `get_work_queue` | Active todos with unmet dependency blockers and next steps |
| `create_todo` | Create a regular todo; server allocates the ID |
| `update_todos` | Guarded structured batch update of explicit todo IDs |
| `set_status`, `set_priority`, `set_group`, `toggle_criterion` | Single-field updates |
| `list_groups`, `list_group_members` | Group status counts and member progress |
| `get_dependencies` | Blockers and dependents only |
| `get_todo_file` | Filesystem path of a todo |
| `capture_session`, `list_sessions`, `get_session`, `archive_sessions` | Session capture, recap, and archive (requires `agendo.sessions.enabled`) |
| `import_scanning` | Request a headless code-scanning import |
| `get_problems` | Read diagnostics published in the selected VS Code window |
| `list_diagnostic_bridges` | Live VS Code bridges selectable for `get_problems` |

`get_todo_context` returns the five newest work-log entries by default. `workLogTruncated` indicates
additional history. Requests can set `workLogLimit` from 0 to 100 or `includeMarkdown: true` for
the complete file, including custom sections. The context includes `dependencies`, `blockedBy`, and
`dependents`.

### Guarded writes

`update_todos` is the primary write path and is deliberately conservative:

- Each item carries the `expectedRevision` (SHA-256 content hash plus resolved path) returned by
  `get_todo_context`; apply rechecks it and never overwrites concurrent edits
- Changes are explicit desired states, not toggles. One failed item does not hide or roll back
  successful items; every requested ID returns a per-item outcome
- `dryRun: true` validates and returns proposed changes without writing
- Work-log appends are idempotent via a caller-supplied key, so retries never duplicate an entry
- Importer-generated per-finding rows are scanner state: they are excluded from completion criteria
  and rejected if targeted directly
- Completion is blocked by unmet human criteria and open or unknown scanner findings

Stable per-item codes: `todo_not_found`, `stale_revision`, `invalid_index`, `invalid_input`,
`not_ready`, `unmet_criterion`, `unverified_scanner_findings`, `update_failed`.

### Explicit scanner imports

`import_scanning` accepts only the scanner source (`codeql`, `sonarqube`, or `fossa`) and an optional
registered-root selector. The server never calls a scanner; it forwards a fixed request over the
extension IPC bridge and returns the aggregate outcome. There are no URL, token, project-key, branch,
or grouping inputs — those come from the saved import configuration in the extension.

The result includes a `branch` field showing which branch was used. When the workspace's current Git
branch has no scanner analysis, the importer falls back to the saved configuration and includes a
`branchFallback` notice with the requested branch, the used branch, a human-readable reason, and a
machine-readable `code` (`branch_detection_unavailable` or `scanner_branch_not_analyzed`).

- Manual roots are refused with `manual_root_not_supported`
- When the selected root is registered with a different VS Code window than the one that launched
  the server, the request fails closed with `editor_unavailable` rather than silently importing into
  the caller's own workspace
- Stable codes: `invalid_source`, `invalid_workspace`, `untrusted_workspace`, `manual_root_not_supported`,
  `root_not_found`, `config_missing`, `auth_required`, `scanner_failed`, `editor_unavailable`

### Live diagnostics

`get_problems` snapshots diagnostics already published in a VS Code window. It does not open files or
start analysis. `bridgeId` selects a diagnostic bridge; `workspaceFolder` selects an open folder within
that bridge and is not merely a path filter. Raw socket paths and PIDs are never exposed, and bridge IDs
may change after a window restart.

When `get_problems` returns `ambiguous_window`, the connecting agent can match the intended window
to the `workspaceName` and `availableWorkspaceFolders` returned by `list_diagnostic_bridges`.
The retry supplies the matching `bridgeId`, the open `workspaceFolder`, and the `path` relative to
that folder. The result identifies the folder in `resolvedWorkspaceFolder`. An empty result means
no matching diagnostics were published at capture time; it does not confirm that analysis finished.

## Root isolation

IDs, dependencies, groups, and scanner sequences belong to one root. The same ID may exist in another
root independently; tools reject ambiguous selectors instead of choosing silently. Scanner IDs use their
full prefixed form (`cql-001`, `sq-001`, `fossa-001`) and are scoped to their source tree within the
root.
