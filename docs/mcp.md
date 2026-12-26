# MCP server

Agendo includes a local stdio MCP server that exposes todo operations to any MCP client. The server
runs on your machine and talks to the VS Code extension through a local IPC bridge; it never calls a
scanner service or a remote API on its own.

## Setup

1. Install the extension and open a workspace with a todo root
2. Run **Agendo: Show MCP Configuration** (or **Agendo: Show Kilo MCP Configuration** for Kilo hosts)
3. Merge the generated entry into your client's configuration without replacing other servers.
   For Kilo, use the user-level configuration, not the project's
4. Make sure the client can run `node`, restart the connection, and try `list_todos` to check the selected root

The command opens a JSON file with the absolute path of the installed server bundle. No workspace
path, socket, or PID values are needed: the server discovers the matching VS Code diagnostics bridge
from the client's working directory and inherited environment. For Kilo, the launching window's
identity is supplied automatically via the inherited `KILO_PARENT_PID` variable.

The server reads a `result-format` file synced from the `agendo.mcp.resultFormat` setting each time
the extension installs or updates it. Existing configurations do not need to change when the format
setting changes.

## Result format

Successful tool results use [TOON](https://toonformat.dev/) for their text by default. Choose TOON or
JSON under **Settings and About → User Defaults → MCP result format**, or search VS Code Settings for
`agendo.mcp.resultFormat`. Both edit the same setting.

- **Restart the MCP server in your client after changing the setting.** The change does not take
  effect in a running server process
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

For a file-level SonarQube check, open the file in the correct window and confirm the analyzer has
processed its current contents before querying. An empty result before confirmed analysis is
inconclusive; after confirmed analysis, report only that no matching diagnostics were published at
capture time.

## Root isolation

IDs, dependencies, groups, and scanner sequences belong to one root. The same ID may exist in another
root independently; tools reject ambiguous selectors instead of choosing silently. Scanner IDs use their
full prefixed form (`cql-001`, `sq-001`, `fossa-001`) and are scoped to their source tree within the
root.
