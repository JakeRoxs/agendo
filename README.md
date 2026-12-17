<h1><img src="resources/images/agendo-icon.png" alt="A" width="44" height="44" align="absmiddle">gendo</h1>

![VS Code Extension](https://img.shields.io/badge/VSCode-Extension-007ACC?logo=visual-studio-code)
![Extension Version](https://img.shields.io/badge/extension-0.3.9-blue.svg)
![Skill Version](https://img.shields.io/badge/skill-1.11.1-orange.svg)
![Canvas Version](https://img.shields.io/badge/canvas-0.1.25-purple.svg)
![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)
[![FOSSA Status](https://app.fossa.io/api/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo.svg?type=shield)](https://app.fossa.io/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo?ref=badge_shield)

Agendo is a VS Code extension for managing Markdown-backed engineering work. Todos stay as ordinary
files in your workspace, while the Activity Bar tree, board, work-session canvas, and optional
code-scanning imports provide a workflow around them.

## Why Agendo

- Markdown files remain the source of truth and can be edited with any tool
- Status and priority stay synchronized across filenames, frontmatter, and lifecycle folders
- Tree and board views support filtering, grouping, dependencies, and focused work
- Digests summarize next actions, blockers, and recent changes; duplicate IDs are surfaced instead of guessed
- Optional CodeQL, SonarQube, and FOSSA imports bring findings into the same workflow

## Screenshots

Product views shown with fictional demo data.

![Agendo task board with work grouped by lifecycle status](docs/images/agendo-board.png)

![VS Code window with the Agendo tree showing regular and Code Scanning todos beside the Settings and About canvas](docs/images/agendo-tree.png)

| Work-session canvas | Code-scanning board |
| --- | --- |
| ![Todo detail with resume context, acceptance criteria, dependencies, and work log](docs/images/agendo-work-session.png) | ![Scanner findings grouped by CodeQL, SonarQube, and FOSSA](docs/images/agendo-code-scanning.png) |

## Install and get started

Download a `.vsix` from [GitHub Releases](https://github.com/JakeRoxs/agendo/releases). Releases may
be pre-release builds. In VS Code, open **Extensions**, select **...**, choose **Install from
VSIX...**, and select the downloaded file.

To start using Agendo:

1. Open **Agendo** from the Activity Bar
2. Keep the default todo root, `docs/todos`, or choose another root in Settings
3. Select **Create Todo...**, enter a short description, choose a priority, and optionally add an
   external key
4. Open the new Markdown file from the tree or board and begin work

The tree and board show the same files in different ways. Use **Open Board** for status columns, or
open a todo in the work-session canvas for its criteria, blockers, resume context, and work log.

## Todo file convention

Todos are stored as Markdown files under a configured root folder, usually `docs/todos` by default.

```text
{issue_id}-{status}-{priority}-{description}.md
```

Examples:

```text
001-pending-p2-write-readme.md
002-in-progress-p1-fix-n-plus-1.md
003-ready-p1-verify-n-plus-1-fix.md
```

The naming convention includes:

- `issue_id` — zero-padded, sequential, and unique
- `status` — `pending`, `in-progress`, `ready`, `backlogged`, `completed`, or `cancelled`
- `priority` — `p1`, `p2`, or `p3`
- `description` — kebab-case text

Lifecycle semantics:

- `pending` needs triage or has not started
- `in-progress` is actively being worked on
- `ready` is likely done but still needs confirmation that it works
- `backlogged` remains open but is excluded from active-work queries
- `completed` is fully finished and verified
- `cancelled` is abandoned or superseded

```mermaid
stateDiagram-v2
    [*] --> pending
    pending --> in_progress : triage approved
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

Active todos live directly in the configured root. Backlogged, completed, and cancelled todos move
to their configured state folders. The filename status and priority tokens are authoritative;
frontmatter mirrors them for readability.

Todo files may also include optional metadata:

```yaml
tags: [release, testing]
dependencies: ["042"]
group: release
key: "JIRA-123"
```

Dependencies drive blocked-state reporting, groups provide lightweight organization, and external
tracking keys are displayed and searchable when present.

## Configuration

| Setting                                    | Default      | Description                                                                               |
| ------------------------------------------ | ------------ | ----------------------------------------------------------------------------------------- |
| `agendo.root`                              | `docs/todos` | Workspace-folder-relative todo root                                                       |
| `agendo.defaultPriority`                   | `p3`         | Default priority for new todos                                                            |
| `agendo.completedFolder`                   | `completed`  | Folder for completed todos                                                                |
| `agendo.cancelledFolder`                   | `cancelled`  | Folder for cancelled todos                                                                |
| `agendo.backloggedFolder`                  | `backlogged` | Folder for backlogged todos                                                               |
| `agendo.viewMode`                          | `default`    | Open todos using VS Code default behavior, editor, preview, preview editor, or canvas     |
| `agendo.groupBy`                           | `status`     | Group the regular tree by status, priority, group, or not at all                          |
| `agendo.sortByDate`                        | `false`      | Sort regular todos by modification date                                                   |
| `agendo.showDependencyNodes`               | `false`      | Nest blocked todos under their blockers                                                   |
| `agendo.gitignoreTodos`                    | `true`       | Ignore todo files except Agendo configuration                                             |
| `agendo.skillUpdateCheck`                  | `true`       | Notify when a newer bundled Skill or Canvas version is still available after startup      |
| `agendo.codeScanning.sortByDate`           | `false`      | Sort scanning todos by modification date                                                  |
| `agendo.codeScanning.sonarqube.url`        | empty        | SonarQube server URL                                                                      |
| `agendo.codeScanning.sonarqube.projectKey` | empty        | SonarQube project key                                                                     |

Lifecycle folders are configurable. The same folder settings apply inside each code-scanning source
directory.

In a multi-root workspace, each folder can use its own `agendo.root`, and arbitrary local
directories can be registered as manual todo roots with **Agendo: Add Manual Todo Root**. Each root
owns an isolated ID sequence, dependency graph, and tree. Agendo shows one active root at a time;
use **Agendo: Choose Workspace Folder** to switch workspace folders, **Agendo: Choose Root** to
select the todo directory within the active folder, and **Agendo: Toggle Tree Mode** to switch
between single (active root only) and multi (named collapsible root nodes) tree presentation. Todo
IDs are scoped to that root, so the same ID may exist independently in another root. MCP todo tools
accept a `workspaceFolder` selector that names any registered workspace or manual root by
label/basename or exact absolute path (use the exact path when labels collide) and reject ambiguous
calls rather than silently choosing one.

## Duplicate IDs

Regular todos and each scanner source use independent ID sequences (`003`, `cql-003`, `sq-003`, and `fossa-003` are distinct). Agendo warns about duplicate IDs within a source and blocks ambiguous ID-based actions. **Copy ID Collision Reconciliation Context** prepares an evidence-backed prompt for review; it does not modify files or invoke an agent.

## Work with agents

### Agendo skill

The bundled Agendo skill (**1.11.1**) helps compatible agent hosts create todos, resume interrupted
work, keep work logs, and review todos against the current codebase. It uses available Agendo MCP
operations first and retains standalone filesystem workflows when MCP is unavailable or lacks an
operation. Open **Agendo: Open Settings and About**
from the Command Palette or the gear in the Todos toolbar, then choose **Install bundled** under
Skill in **Components**. Component management also works in a window without a workspace. Invoke
the skill with requests such as `/agendo triage` or `/agendo what's next`. Once installed, the skill
receives newer bundled versions automatically on extension activation.

See [docs/skill.md](docs/skill.md) for Resume Context and the advisory reconciliation workflow.

### Work-session canvas

On extension activation, Agendo automatically installs the bundled canvas into
`<COPILOT_HOME or ~/.copilot>/extensions/agendo-work-session` when missing, upgrades older
versions, and repairs incomplete copies of the same version. For both Skill and Canvas,
newer or unknown local versions are preserved. Automatic updates use only the extension
bundle, independent of the update-notification setting. Checks and installs from a configured
source remain explicit. A source install does not pin that version: a newer bundled version
can replace it on a later activation.

The canvas remains independently versioned. **Install Work Session Canvas from Configured
Source** can install GitHub fixes without a new VSIX release. Agendo's embedded canvas is
available immediately from the extension bundle; an already-running Copilot session may
need to reload its extensions to discover the user-level copy.

Open the interactive canvas from a todo's context menu or set `agendo.viewMode` to `canvas`. It edits
the same Markdown file and displays acceptance criteria, dependencies, resume context, work logs, and
navigation history. Pending todos emphasize problem context and triage; active work emphasizes
implementation progress.

**Ask Agent** offers different presets for regular todos and code-scanning findings. In the VS Code
canvas, you can preview and copy the request without an owning agent session. To hide the panel, turn
off **Show Ask Agent panel** in **Settings and About → User Defaults**
(`agendo.canvas.showAskAgent`).

### MCP server

Agendo includes a local stdio MCP server for compatible clients. Run **Agendo: Show MCP Configuration**
to open its server configuration. Tools retrieve todo context, groups, and dependencies, and can
update supported status, priority, group, and acceptance-criterion fields.

Successful MCP tool results use [TOON](https://toonformat.dev/) for their text by default.
Choose TOON or JSON under **Settings and About → User Defaults → MCP result format** in the
VS Code canvas, or search VS Code Settings for `agendo.mcp.resultFormat`. Both edit the same setting.
Restart the Agendo MCP server in your client to apply changes. Existing Agendo-generated configurations
don't need to change.
For standalone use or to override the setting, pass `--result-format json` or `--result-format toon`
after the server path. The MCP transport and machine-readable `structuredContent` stay JSON.
Clients that send only `structuredContent` to the model won't see a token reduction from this setting.

## Code Scanning

Code scanning is optional. Run **Agendo: Import Code-Scanning Todos...** from the Command Palette or the **Code Scanning** view. Imports are manual; activation, normal refresh, and opening a canvas do not contact scanner services.

Choose CodeQL, SonarQube, or FOSSA first. **Use last configuration** repeats that scanner’s last successful import for the active todo root, including the branch and grouping, plus the SonarQube project when applicable.

### Choose source and branch

- **CodeQL** uses the current workspace repository and the authenticated GitHub CLI (`gh auth login`). Your account needs permission to read code-scanning alerts
- **SonarQube** lists project branches that have been analyzed and are available to your SonarQube edition or plan. Branch analysis may not be available on every server or plan
- Both sources offer the default branch and available branches. A todo records its selected branch, and targeted refreshes query that same branch

SonarQube authentication can use the active `sonar` CLI connection or a direct user token. The CLI path reuses `sonar auth login` without reading its stored token. Direct tokens are stored in VS Code SecretStorage, not todo files or settings. SonarQube imports unresolved issues as new work and uses closed issues to reconcile existing todos. Security Hotspots are outside this import. The server must use HTTPS except for loopback.

FOSSA imports licensing, vulnerability, and quality findings pinned to the selected project revision. Ignored findings remain visible for review.

### Choose grouping

| Import choice           | Creates                                                     |
| ----------------------- | ----------------------------------------------------------- |
| **By file** (default)   | One todo per affected file, with all findings for that file |
| **By rule/type**        | One todo per rule across affected files                     |
| **By individual issue** | One todo per scanner finding                                |

Re-importing the same source, branch, and grouping refreshes the existing todos by stable finding ID. The importer checks findings explicitly reported as resolved and clears ordinary findings absent from a successful refresh of the same scope. Open or unknown findings stay unchecked. For tracked SonarQube duplications, it queries the file's duplication details on the selected branch. A successful response with no blocks clears the finding, including when the duplication list is omitted. Failed requests leave it flagged for review.

A refresh that finds nothing to update leaves the todo file unchanged, including its retrieval date
and work log. The date in Scanner Evidence belongs to the saved evidence, not the most recent check.

An import can complete a todo when every finding is cleared and its remaining acceptance criteria are checked. A completed todo that no longer meets those conditions moves back to **In Progress**. The import updates Resume Context and records the observed results in the work log. Review and test verification require their own checks. Other branches and groupings use separate todos.

### Views and files

Each scanner source has an independent ID sequence under the configured todo root:

```text
docs/todos/
  001-pending-p2-regular-todo.md
  code-scanning/
    codeql/cql-001-pending-p1-src-example-ts.md
    sonarqube/sq-001-pending-p2-src-example-ts.md
    fossa/fossa-001-pending-p2-package-example.md
```

CodeQL, SonarQube, and FOSSA todos have independent `cql-`, `sq-`, and `fossa-` ID sequences under the configured todo root. The **Code Scanning** view and board have separate search, filters, digest, date sorting, and layout. Scanner todos still share dependencies with regular todos and can be opened in the work-session canvas. Re-import updates only the marked **Scanner Evidence** section, which includes affected locations, source links, and rule context.

## Development and packaging

Requirements for development are VS Code 1.103 or later, Node.js 22 or later, and npm.

```bash
npm ci
npm run compile
npm run test:coverage
```

Press **F5** to open an Extension Development Host, a separate VS Code window that runs the source
from this checkout. After compiling changes, run **Developer: Reload Window** in that host. This is
different from installing the packaged extension into your normal VS Code profile.

To package the current version, run:

```bash
npm run package:vsix
```

The VSIX is written to `.artifacts/agendo-<version>.vsix`. In VS Code, **Ctrl+Shift+B** runs
**Package and Install VSIX** and installs it into the profile used by the `code` command. Reload that
window to activate it. Packaging bundles the extension and MCP server and excludes the raw
`node_modules` tree.

Other useful commands:

```bash
npm run lint
npm run format
npm test
```

`npm run lint` checks lint rules; `npm run format` applies formatting. The test suite runs in the
VS Code extension test harness.

### Browser-driven UI smoke tests

Two smoke suites exercise the UI from different layers. The browser smoke drives the production canvas
stack (server, board HTML, assets) in a real Chromium browser using isolated fixture Markdown. It
clicks board controls, toggles a criterion by pointer and keyboard, then verifies persisted state after
reopening. The native UI test launches an actual VS Code instance via the extension test harness and
clicks a real `.monaco-list-row` in the native workbench TreeView over CDP; it is not the canvas
browser test.

Install the browser once before the first run:

```bash
npx playwright install chromium
```

Then run the canvas browser suite:

```bash
npm run test:e2e
```

On failure, screenshots and console logs are written to `reports/e2e/` for inspection and CI artifact
upload.

The native TreeView UI test is opt-in and runs as a second, UI-only phase after the regular suite:

```bash
AGENTO_UI_E2E=1 npm test
```

Prerequisites for the native UI test:

- The Playwright Chromium install above, since the test connects to VS Code over CDP
- A display: run under `xvfb-run -a` on Linux without a desktop session, matching CI
- `npm test` compiles the extension and tests before launch

On failure, tree-row dumps and screenshots are written to `reports/ui-failures/`. CI runs this phase
inside the `xvfb-run` coverage step with `AGENTO_UI_E2E=1` and uploads the diagnostics on failure.

## Contributing

Contributions are welcome. Follow the existing TypeScript and VS Code extension patterns, run the
relevant tests, and keep documentation in sync with user-visible behavior. See [Issues and Pull
Requests](https://github.com/JakeRoxs/agendo/issues).

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.
