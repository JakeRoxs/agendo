# Agendo skill guide

Use the Agendo skill to create, triage, resume, and review the Markdown todos in a repository.
It works with regular todos and imported CodeQL, SonarQube, and FOSSA findings. With filesystem access,
the skill can also work in repositories where the VS Code extension is unavailable.

## Install and start

In **Settings and About → Components**, choose **Install bundled** under Skill. If your agent host
supports slash commands, use one of these requests:

| Request | What the skill does |
| --- | --- |
| `/agendo` | Summarizes todo status, pending triage, active work, and blockers |
| `/agendo make a todo investigating the login bug` | Creates a todo from your description |
| `/agendo triage` | Reviews pending todos for approval |
| `/agendo what's next` | Shows active and unblocked work |
| `/agendo review all todos` | Checks non-terminal todos against the repository and proposes updates |

You can also ask in plain language, for example, “Use the Agendo skill to resume todo 042.”

## Pick the todo root

A **workspace todo root** is the directory selected by the folder-scoped `agendo.root` setting,
which defaults to `docs/todos` within that workspace folder. Use **Agendo: Choose Workspace
Folder** to switch workspace folders and **Agendo: Choose Todo Root** to change the todo directory
within the selected folder.

A **manual todo root** is a directory registered with **Agendo: Add Manual Todo Root**. The
registered directory is the todo root. **Agendo: Remove Manual Todo Root** removes it from the
registry.

IDs, dependencies, groups, and scanner sequences belong to one root. For example, todo `042`
in two different roots refers to two different files. When a request is ambiguous, identify
the intended workspace, manual root, or file path. In single tree mode Agendo shows the active
root. In multi tree mode each registered root has its own tree node.

The skill uses `.agendo-config.json` from the selected todo root for local settings. Missing
values use the defaults. Direct directory listings let the skill find todos in git-ignored roots.

## Work on a todo

| Status | Meaning |
| --- | --- |
| `pending` | Waiting for triage or for work to start |
| `in-progress` | Work is underway |
| `ready` | Implementation is ready for verification |
| `completed` | Acceptance criteria have been verified |
| `backlogged` | Work has been deferred |
| `cancelled` | Work has been dropped or superseded |

Agendo keeps the filename, frontmatter, and lifecycle folder in sync. For example,
`042-in-progress-p1-fix-login-test.md` is todo `042` with status `in-progress` and priority
`p1`. Backlogged, completed, and cancelled todos use their configured lifecycle subfolders.
Frontmatter dependencies determine blockers. Optional frontmatter fields include `group`,
`tags`, and an external tracking `key`.

For work that spans sessions, keep a short **Resume Context** and date entries in the **Work
Log**. Record changes, decisions, and verification in the log. Resume Context gives the next session a specific action.

```markdown
## Resume Context

**Current state:** Login validation is implemented and unit tests pass.

**Next step:** Verify the extension in a development host.
```

The work-session canvas, when available, works with the same Markdown todo. To audit stale
todos, use `/agendo review all todos`. It covers all non-terminal work, including the backlog,
and presents proposed updates for approval.

## Use Agendo MCP

Use **Agendo: Show MCP Configuration** or **Agendo: Show Kilo MCP Configuration** to get
the server entry for your agent host. Once connected, the skill uses MCP first for supported
operations, including todo creation and guarded lifecycle updates. It falls back to the standalone
filesystem workflow only when MCP is unavailable or lacks the requested operation; rejected writes
and validation errors are not bypassed. See the [MCP server guide](mcp.md) for the full tool
reference, root routing, result formats, and guarded-write codes.

Common operations:

| Tool | Use it for |
| --- | --- |
| `get_todo_context` | Read the todo path and root, technical details, criteria progress, dependency relations, resume context, recent work log, and scanner evidence |
| `list_todos`, `get_work_queue` | Filtered inventories and active-work summaries with next steps |
| `create_todo` | Create a regular todo; the server allocates the ID |
| `update_todos` | Guarded batch updates of explicit todo IDs, checked against revisions |
| `set_status`, `set_priority`, `set_group`, `toggle_criterion` | Single-field updates |
| `import_scanning` | Request a scanner import or refresh when the user asks for it |

`get_todo_context` returns the five newest work-log entries by default. Check
`workLogTruncated` to see if there is more history. Set `workLogLimit` to a value from 0 to
100, or set `includeMarkdown: true` for the complete file, including custom sections.
Its `dependencies`, `blockedBy`, and `dependents` fields include the relationship details, so
do not call `get_dependencies` immediately afterward for the same todo unless you need a fresh
relationship check after state may have changed.

For todo MCP calls, `workspaceFolder` accepts a registered workspace or manual root by name
or absolute path. Use the absolute path when names collide; ambiguous selectors are rejected.
Always pass the full scanner todo ID, such as `sq-027` or `cql-001`.

Keep supporting artifacts created for a todo (for example, screenshots, repro scripts, and logs)
in the owning todo root's `assets/<full-todo-id>/` directory. Regular todos use
`<todoRoot>/assets/<TODO_ID>/` (for example, `docs/todos/assets/042/`). Scanner todos use their
source-specific root, such as `<todoRoot>/code-scanning/sonarqube/assets/sq-042/`. Leave the asset
directory in place when the todo changes status. These are evidence and helper artifacts, not a
substitute for normal source locations. Whether assets are tracked follows Git ignore rules; add
local-only artifacts to the appropriate `.gitignore` rather than assuming the folder is ignored.
Never store secrets there. The todo canvas and digest render local raster images; board cards remain
text-only. Use the native Markdown preview or open the asset directly for unsupported formats.

## Sessions

The skill can capture, recap, and archive Markdown session notes in the selected root via
`capture_session`, `list_sessions`, `get_session`, and `archive_sessions`. This requires the
`agendo.sessions.enabled` setting; when disabled, the tools report `sessions_disabled` and the
standalone filesystem fallback is also disabled.

## Check live VS Code diagnostics

1. Identify the target VS Code window, workspace folder, and file
2. Open the file in that window and confirm the analyzer has processed its current contents
3. Call Agendo MCP `get_problems` for the file, or use the host's VS Code Problems tool if
   Agendo MCP is unavailable

`get_problems` reads diagnostics already published by the editor, including diagnostics for
unsaved changes when available. An empty result is inconclusive until analysis finishes.
A confirmed result describes the editor at capture time. The SonarQube server import is a
separate workflow.

If routing returns `ambiguous_window`, call `list_diagnostic_bridges` and match
`workspaceName` and `availableWorkspaceFolders` to the intended window. Pass its ID as
`bridgeId`, then use `workspaceFolder` for the open folder within that window and `path` for
the file relative to it. Confirm the folder in `resolvedWorkspaceFolder`. If a window restarts
or its ID is stale, list the bridges again.

## Work with scanner imports

Run **Agendo: Import Code-Scanning Todos…** in VS Code to retrieve server results. Choose
CodeQL, SonarQube, or FOSSA, then reuse that scanner's last successful configuration for the active
root or choose a new branch and grouping. The skill can work on the resulting todos through MCP.
Their `cql-`, `sq-`, and `fossa-` IDs and lifecycle folders stay with their scanner source.

Refreshing the same source, branch, and grouping updates existing todos by stable finding ID.
Use the [scanner-specific clearance rules](code-scanning.md#refresh-and-reconciliation) when
reviewing missing findings, ignored dependencies, or failed duplication checks.

Scanner findings and test verification have separate criteria. An import can complete the todo
once all findings clear and the remaining criteria are checked. A completed todo reopens in
progress when it no longer meets those conditions. Preserve `scan_identity` and the managed
evidence and resume markers. Keep human verification notes in the Work Log. See the
[code-scanning guide](code-scanning.md) for authentication, grouping, reconciliation, and URL
privacy details.

## Further reading

- [Agendo extension overview](../README.md)
- [MCP server guide](mcp.md)
- [Code-scanning guide](code-scanning.md)
- [Bundled skill instructions](../resources/skill/SKILL.md)
- [Todo reconciliation workflow](../resources/skill/reconcile.md)
