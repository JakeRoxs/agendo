<h1><img src="resources/images/agendo-icon.png" alt="A" width="44" height="44" align="absmiddle">gendo</h1>

**Bring structure and continuity to development, whether you're writing the code or delegating it.**

Agendo gives developers and coding agents a shared workspace for planning, tracking, and verifying
work directly in VS Code. Switch agents, models, or sessions without losing track of what's been
done, what needs attention, or what comes next.

Ask your agent to capture work, identify the next unblocked task, or resume development using
acceptance criteria, blockers, and work logs. Manage those same tasks yourself through the Activity
Bar, Kanban board, or work-session canvas.

Every todo is a Markdown file you can edit directly, keep locally, or share with your team through Git.

![VS Code Extension](https://img.shields.io/badge/VSCode-Extension-007ACC?logo=visual-studio-code)
![Extension Version](https://img.shields.io/badge/extension-0.4.1-blue.svg)
![Skill Version](https://img.shields.io/badge/skill-1.11.3-orange.svg)
![Canvas Version](https://img.shields.io/badge/canvas-0.1.28-purple.svg)
![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)
[![FOSSA Status](https://app.fossa.io/api/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo.svg?type=shield)](https://app.fossa.io/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo?ref=badge_shield)

![Agendo Kanban board with todos grouped by lifecycle status](docs/images/agendo-board.png)

## What you can do

- **Delegate the bookkeeping:** Use the [Agendo skill](#work-with-agents) to have your agent capture tasks, triage the backlog, and record progress as it works
- **Resume or hand off a task:** Give the next agent session the task’s saved context, or use **Ask Agent** from the work-session canvas
- **Review what’s happening in VS Code:** Search and filter the Activity Bar tree, inspect dependencies, or see what’s moving on the Kanban board
- **Bring scanner findings into the queue:** Import CodeQL, SonarQube, and FOSSA findings into the dedicated [Code Scanning view](#code-scanning), then use the same workflow to track fixes

![Agendo Activity Bar tree with Todos and Code Scanning views beside the settings canvas](docs/images/agendo-tree.png)

**Agendo is built with Agendo.** Browse [the project's real todos](docs/todos/) in this repository
to see what we're working on, what's shipped, and how we record decisions and progress.

## Install and get started

In VS Code, open **Extensions**, search for `@id:jakeroxs.agendo`, and select **Install** when
Agendo appears.

If the Marketplace listing isn't available, or you want a specific build, download its `.vsix`
from [GitHub Releases](https://github.com/JakeRoxs/agendo/releases). In the **Extensions** view,
open **… → Install from VSIX…** and select the downloaded file.

Open a project folder in VS Code and select **Agendo** in the Activity Bar. Keep the default todo
root, `docs/todos`, or run **Agendo: Choose Todo Root...** to change it. Select **Create Todo...** to
add a task from VS Code, or ask your agent to create one.

### Files and components

On activation, Agendo keeps `.agendo-config.json` and (when `agendo.gitignoreTodos` is enabled)
`.gitignore` in sync in each registered todo root. Todo Markdown can contain anything you enter or
import. The default Git ignore rule keeps new todo files out of Git; review the projection and
`git status` before sharing.

The bundled skill is installed to `~/.agents/skills/agendo/` only after you choose **Install
bundled**. After that first opt-in, older installed copies can be upgraded on activation. The
user-level Copilot canvas at `~/.copilot/extensions/agendo-work-session/` is not installed on
activation: its bundled installation is a separate confirmed action. Agendo's in-editor canvas
viewer remains bundled and works without that user-level installation. See
[component settings and update behavior](docs/configuration.md#skill-and-canvas-updates).

## Work with agents

Run **Agendo: Open Settings and About** and choose **Install bundled** under **Components → Skill**.
Then try these requests in your agent host. If it doesn’t support slash commands, ask in plain
language, for example, “Use the Agendo skill to tell me what’s next.”

| Request | What the agent does |
| --- | --- |
| `/agendo make a todo investigating the login bug` | Records the task in the project’s todo root |
| `/agendo what's next` | Finds active and unblocked work |
| `/agendo resume 042` | Picks up todo 042 from its saved context and work log |
| `/agendo triage` | Reviews pending todos for approval |
| `/agendo review all todos` | Checks todos against the repository and proposes updates |

When you pause a task, ask your agent to log what changed, what it verified, and what to do next.
Another session can resume from the todo without the original chat. From an open todo or scanner
finding, use **Ask Agent** in the canvas to prepare a request you can preview and copy.

### Connect your agent with MCP

The optional [Agendo MCP connection](docs/mcp.md) lets a compatible agent work with Agendo in VS Code.
Its local bridge is disabled by default and must be enabled in application **User Settings** with
`agendo.mcp.problems.enabled`. The configured agent host launches the stdio server after you add
its MCP entry; showing that configuration only prepares the bundle and displays text. Local todo
tools can work without the bridge; live workspace diagnostics, discovery, and scanner import need
the enabled bridge. Without MCP, the skill can still work with todo files directly.

## Views

The tree, board, and canvas all edit the same files. The screenshots use fictional demo data.

- **Tree** groups todos by status, priority, or custom group, with filtering, search, and dependency
  nodes
- **Board** lets you drag cards between status columns. Run **Agendo: Open Board** to see it
- **Work-session canvas** is an interactive dashboard per todo: acceptance criteria you can check
  off, blockers, resume context, work log, and navigation history

Open a todo in the canvas by right-clicking it and choosing **Open in Work Session Canvas**, or set
`agendo.viewMode` to `canvas` so every todo opens there.

![Todo detail with resume context, acceptance criteria, dependencies, and work log](docs/images/agendo-work-session.png)

## Todo file convention

Filenames follow `{issue_id}-{status}-{priority}-{description}.md`:

```text
001-pending-p2-write-readme.md
002-in-progress-p1-fix-n-plus-1.md
003-ready-p1-verify-n-plus-1-fix.md
```

IDs are unique within a todo root, so different projects can each have a todo `001`.
Active todos live directly in the root. Backlogged, completed, and cancelled todos move to
their respective folders. Backlogged work remains open but stays out of the active queue.
The filename determines status and priority; the Markdown frontmatter mirrors them.

```mermaid
stateDiagram-v2
    state "in-progress" as in_progress
    [*] --> pending
    pending --> in_progress : work starts
    pending --> backlogged : deprioritized
    in_progress --> ready : implementation done
    ready --> completed : verified working
    ready --> in_progress : needs more work
    in_progress --> backlogged : deprioritized
    backlogged --> pending : reactivated
    pending --> cancelled : abandoned
    in_progress --> cancelled : abandoned
    ready --> cancelled : abandoned
    completed --> [*]
    cancelled --> [*]
```

### Dependencies and priorities

Todo files may include optional metadata:

```yaml
tags: [release, testing]
dependencies: ["042"]
group: release
key: "JIRA-123"
```

Dependencies drive blocked-state reporting: a todo with unresolved dependencies is reported as
blocked in digests and boards. Groups provide lightweight organization, such as a release train.
External tracking keys are searchable. Priorities range from `p1` (most urgent) through `p2`
to `p3` (the default). You can change the priority of a todo or set a different default.

## Code scanning

Code scanning is optional. Run **Agendo: Import Code-Scanning Todos...** from the Command Palette or
the **Code Scanning** view in a trusted workspace. An import retrieves existing results; it doesn't
run a new scan. A configured MCP host can also initiate an import using the saved source/project
configuration and credentials without another extension prompt at call time.

| Source | What it imports |
| --- | --- |
| CodeQL | Security alerts from the GitHub repository, per branch |
| SonarQube | Project issues and duplicated code, excluding Security Hotspots |
| FOSSA | Licensing, vulnerability, and quality findings pinned to the selected project revision |

CodeQL and SonarQube group findings by file by default; FOSSA groups them by package. Re-importing the
same scope refreshes existing todos by stable finding ID. Each scanner source keeps its own ID
sequence under the todo root, such as `code-scanning/codeql/cql-001-...`, so scanner findings never
collide with regular todos.

![Scanner findings grouped by CodeQL, SonarQube, and FOSSA](docs/images/agendo-code-scanning.png)

See [docs/code-scanning.md](docs/code-scanning.md) for the full import workflow and reconciliation
rules, credential removal, and local-data retention limits.

## Privacy and Git

Agendo does not send workspace data to its publisher and has no publisher telemetry. For privacy
questions, see the [Agendo privacy notice](https://github.com/JakeRoxs/agendo/blob/main/PRIVACY.md).

### Data used by Agendo

| When | What Agendo uses and where it goes |
| --- | --- |
| Normal todo use | Agendo reads and writes Markdown todos, paths, and configuration in the selected todo root. Notes can include personal information you enter. Agendo stores captured session notes locally when you or your agent requests capture |
| Scanner import or refresh | Your command or a configured MCP client can request existing findings from GitHub, your configured SonarQube server, or FOSSA. Requests may include repository or project identifiers, branches or revisions, file paths, and authentication. They do not upload workspace source files. Activation and ordinary todo refresh do not initiate imports |
| Component source check or update | Agendo requests version metadata or component files from the configured HTTPS source, which defaults to GitHub raw content |
| Agent or clipboard use | The configured MCP client receives requested todo and session data. Live workspace discovery, diagnostics, and agent-triggered scanner imports need the default-off VS Code bridge. An agent-triggered import can use saved configuration and credentials without a second Agendo prompt. The agent host may pass returned data to its model provider. Explicit Ask Agent copy commands put selected context on the operating-system clipboard |

Agendo does not anonymize todo or scanner content. Processing locations and retention outside
Agendo’s local files depend on your configured services or hosts and their policies.

### Local files and credentials

- **Personal:** `agendo.gitignoreTodos` defaults to `true`. Agendo ignores new todo files in Git
  but leaves the root's `.gitignore` and `.agendo-config.json` visible
- **Shared:** Set `agendo.gitignoreTodos` to `false`, review the files with `git status`, and
  commit the todos you want to share. Ignore rules don't untrack files already committed

SonarQube imports omit the server URL from generated finding links, frontmatter, and snapshot
references. The canvas resolves links from workspace settings or a saved import when you open
them. Direct scanner tokens are stored in VS Code SecretStorage. **Forget Saved Scanner Credential**
removes one confirmed Agendo token entry but does not revoke it or remove findings. Scanner results
and snapshots remain in the selected todo root until you remove them; Git history, other clones,
backups, agent hosts, and scanner-provider retention require separate consideration. Review scanner
evidence and work logs for sensitive project details before sharing.

## Essential settings

| Setting | Default | Purpose |
| --- | --- | --- |
| `agendo.root` | `docs/todos` | Todo root folder, relative to the workspace folder |
| `agendo.defaultPriority` | `p3` | Priority applied to new todos |
| `agendo.groupBy` | `status` | Tree grouping: status, priority, group, or none |
| `agendo.viewMode` | `default` | Open todos with VS Code's default, an editor, a preview, or the canvas |

See [docs/configuration.md](docs/configuration.md) for the complete settings reference, multi-root
workspaces, and component update behavior.

## Documentation

- [Skill guide](docs/skill.md) — using the bundled skill with agent hosts
- [Configuration](docs/configuration.md) — all settings, roots, and update semantics
- [MCP setup](docs/mcp.md) — connect your agent to Agendo
- [Code scanning](docs/code-scanning.md) — import workflow and reconciliation
- [Development](docs/development.md) — build, test, and packaging setup
- [Troubleshooting](docs/troubleshooting.md) — common issues and fixes

## Development and packaging

Requirements for development are VS Code 1.103 or later, Node.js 22 or later, and npm.

```bash
npm ci
npm run compile
npm run mcp:compile
npm test
```

Press **F5** to open an Extension Development Host, a separate VS Code window that runs the source
from this checkout. After compiling changes, run **Developer: Reload Window** in that host. This is
different from installing the packaged extension into your normal VS Code profile.

To package the current version, run `npm run package:vsix`. The VSIX is written to
`.artifacts/agendo-<version>.vsix` without installing it.

See [docs/development.md](docs/development.md) for test suites, CI, packaging validation, and the
release workflow.

## Contributing

Contributions are welcome. Follow the existing TypeScript and VS Code extension patterns, run the
relevant tests, and keep documentation in sync with user-visible behavior. See [Issues and Pull
Requests](https://github.com/JakeRoxs/agendo/issues).

## About the name

Agendo is a play on *Agent Do* and *agenda*.

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details. Agendo also
includes third-party packages; see the [third-party notices](THIRD-PARTY-NOTICES.txt) for their
licenses and notices.
