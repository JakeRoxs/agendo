<h1><img src="resources/images/agendo-icon.png" alt="A" width="44" height="44" align="absmiddle">gendo</h1>

![VS Code Extension](https://img.shields.io/badge/VSCode-Extension-007ACC?logo=visual-studio-code)
![Extension Version](https://img.shields.io/badge/extension-0.3.10-blue.svg)
![Skill Version](https://img.shields.io/badge/skill-1.11.1-orange.svg)
![Canvas Version](https://img.shields.io/badge/canvas-0.1.26-purple.svg)
![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)
[![FOSSA Status](https://app.fossa.io/api/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo.svg?type=shield)](https://app.fossa.io/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo?ref=badge_shield)

Agendo lets you manage engineering tasks in VS Code without a separate issue tracker.
Each todo is a Markdown file you can keep locally or share with your team through Git.

## Why Agendo

- Markdown files remain the source of truth and can be edited with any tool
- Status and priority stay synchronized across filenames, frontmatter, and lifecycle folders
- Tree and board views support filtering, grouping, dependencies, and focused work
- Digests summarize next actions, blockers, and recent changes
- Optional CodeQL, SonarQube, and FOSSA imports bring findings into the same workflow
- An MCP server and bundled agent skill let AI agents read and update todos

## Install and get started

Download a `.vsix` from [GitHub Releases](https://github.com/JakeRoxs/agendo/releases). Releases may
be pre-release builds. In VS Code, open **Extensions**, select **...**, choose **Install from
VSIX...**, and select the downloaded file.

To start using Agendo:

1. Open a project folder in VS Code and select **Agendo** in the Activity Bar
2. Keep the default todo root, `docs/todos`, or run **Agendo: Choose Todo Root...**
3. Select **Create Todo...**, enter a short description, choose a priority, and optionally add an
   external key
4. Open the new Markdown file from the tree or board and begin work

### Try a complete workflow

1. Create **Write README** with priority `p2` and add a criterion such as “All setup links work”
2. Set the status to **In Progress** and record what you've done in the work log
3. When the draft is ready for review, set the status to **Ready**
4. Open the rendered README, test the links, check the criterion, and mark the todo **Complete**

Agendo handles the file moves. For example, `001-pending-p2-write-readme.md` ends up at
`completed/001-completed-p2-write-readme.md` with the default folder settings.

## Views

The tree, board, and canvas all edit the same files. The screenshots use fictional demo data.

![Agendo board with todos grouped by lifecycle status](docs/images/agendo-board.png)

- **Tree** groups todos by status, priority, or custom group, with filtering, search, and dependency
  nodes
- **Board** lets you drag cards between status columns. Run **Agendo: Open Board** to see it
- **Work-session canvas** is an interactive dashboard per todo: acceptance criteria you can check
  off, blockers, resume context, work log, and navigation history

![VS Code window with the Agendo tree beside the Settings and About canvas](docs/images/agendo-tree.png)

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

## Work with agents

The bundled **Agendo skill** and **Agendo MCP server** let compatible agent hosts create todos,
resume interrupted work, keep work logs, and review todos against the current codebase. The skill
uses MCP operations first and falls back to standalone filesystem workflows when MCP is unavailable.

Run **Agendo: Open Settings and About** and choose **Install bundled** under **Components → Skill**.
In an agent host that supports slash commands, try:

| Request | What the agent does |
| --- | --- |
| `/agendo what's next` | Shows active and unblocked work |
| `/agendo triage` | Reviews pending todos for approval |
| `/agendo resume 042` | Picks up todo 042 from its saved context and work log |
| `/agendo make a todo investigating the login bug` | Creates a todo from your description |
| `/agendo review all todos` | Checks todos against the repository and proposes updates |

Use **Ask Agent** in the canvas to prepare a request for a regular todo or a scanner finding.
You can preview and copy it even without an active agent session.

### MCP server

Agendo includes a local stdio MCP server for compatible clients. Run **Agendo: Show MCP
Configuration** or **Agendo: Show Kilo MCP Configuration** to open the server entry for your host.
Agents can list and create todos, update several work logs together, save session summaries,
and request scanner imports. See the [MCP guide](docs/mcp.md) for setup and the tool reference.

## Code scanning

Code scanning is optional and manual. Run **Agendo: Import Code-Scanning Todos...** from the Command
Palette or the **Code Scanning** view in a trusted workspace. An import retrieves existing
results; it doesn't run a new scan.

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
rules.

## Privacy and Git

- **Personal:** `agendo.gitignoreTodos` defaults to `true`. Agendo ignores new todo files in Git
  but leaves the root's `.gitignore` and `.agendo-config.json` visible
- **Shared:** Set `agendo.gitignoreTodos` to `false`, review the files with `git status`, and
  commit the todos you want to share. Ignore rules don't untrack files already committed

SonarQube imports omit the server URL from generated finding links, frontmatter, and snapshot
references. The canvas resolves links from workspace settings or a saved import when you open
them. Agendo stores direct scanner tokens in VS Code SecretStorage. Review scanner evidence
and work logs for sensitive project details before sharing.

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
- [MCP server](docs/mcp.md) — tool reference and result formats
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

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.
