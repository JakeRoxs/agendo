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
values use the defaults. The skill can also work with git-ignored todo roots.

## Optional developer-mode feedback

To request feedback about the Agendo tools and instructions used during one task, paste the
**Agendo developer mode** opt-in prompt from the [bundled skill instructions](../resources/skill/SKILL.md#agendo-developer-mode-opt-in)
into that conversation. The agent completes the task normally, then reports up to three actionable
friction points (or says none were found). This is per-conversation: it creates no telemetry,
issues, or todos and does not persist the opt-in.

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

## Connect Agendo MCP (optional)

To connect your agent to Agendo in VS Code, follow the [MCP setup instructions](mcp.md#setup).
You can use the same `/agendo` requests without MCP as long as your agent can read and write
the todo files directly.

## Keep supporting files with a todo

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

Enable `agendo.sessions.enabled` to capture, recap, and archive Markdown session notes in the
selected todo root. For example, ask `/agendo recap session for 042` to review a session linked to
that todo.

## Check live VS Code diagnostics

Open the file in VS Code, wait for the analyzer to finish, then ask the skill to check that
file's VS Code Problems. If several windows or workspace folders are open, specify which one.
This reads the diagnostics currently shown by the editor, including those for unsaved changes
when available. To refresh findings from the scanner server, use the import workflow below.

## Work with scanner imports

Run **Agendo: Import Code-Scanning Todos…** in VS Code to retrieve server results. Choose
CodeQL, SonarQube, or FOSSA, then reuse that scanner's last successful configuration for the active
root or choose a new branch and grouping. When asking the skill about an imported todo, use its full
ID, for example `/agendo resume sq-027`.

Refreshing the same source, branch, and grouping updates existing todos by stable finding ID.
Use the [scanner-specific clearance rules](code-scanning.md#refresh-and-reconciliation) when
reviewing missing findings, ignored dependencies, or failed duplication checks.

Scanner findings and test verification have separate criteria. An import can complete the todo
once all findings clear and the remaining criteria are checked. A completed todo reopens in
progress when it no longer meets those conditions. Record your verification notes in the Work Log.
See the [code-scanning guide](code-scanning.md) for setup and refresh behavior.

## Further reading

- [Agendo extension overview](../README.md)
- [MCP setup guide](mcp.md)
- [Code-scanning guide](code-scanning.md)
- [Bundled skill instructions](../resources/skill/SKILL.md)
- [Todo reconciliation workflow](../resources/skill/reconcile.md)
