# Configuration reference

This guide lists the Agendo settings, how todo roots work in multi-root workspaces, and how bundled
and source component updates behave. For a quick-start overview see the
[README](../README.md).

## Settings

Most settings are workspace-scoped and edited in VS Code Settings. These settings are application
scope — they apply across all windows: `agendo.canvas.showAskAgent`, `agendo.mcp.problems.enabled`,
and `agendo.mcp.resultFormat`.
The Agendo canvas under **Settings and About → User Defaults** exposes only a subset of settings;
use VS Code Settings for everything else. Search VS Code Settings for `agendo` to find them.

| Setting | Type | Default | Notes |
| --- | --- | --- | --- |
| `agendo.root` | string | `docs/todos` | Workspace-relative todo root |
| `agendo.defaultPriority` | enum | `p3` | One of `p1`, `p2`, `p3` |
| `agendo.completedFolder` | string | `completed` | Lifecycle subfolder under the root |
| `agendo.cancelledFolder` | string | `cancelled` | Lifecycle subfolder under the root |
| `agendo.backloggedFolder` | string | `backlogged` | Lifecycle subfolder under the root |
| `agendo.viewMode` | enum | `default` | `default`, `editor`, `preview`, `previewEditor`, or `canvas` |
| `agendo.groupBy` | enum | `status` | `status`, `priority`, `group`, or `none` |
| `agendo.sortByDate` | boolean | `false` | Sort within groups by most recent modification first |
| `agendo.showDependencyNodes` | boolean | `false` | Nest blocked todos under their blockers |
| `agendo.gitignoreTodos` | boolean | `true` | Write `.gitignore` into the todo root (see below) |
| `agendo.skillUpdateCheck` | boolean | `true` | Notify once per bundled version when a newer bundled Skill or Canvas exists |
| `agendo.skillUpdateSource` | string | `https://raw.githubusercontent.com/JakeRoxs/agendo/main/resources/skill` | HTTPS base URL used only by the explicit skill source check/install actions |
| `agendo.canvasUpdateSource` | string | `https://raw.githubusercontent.com/JakeRoxs/agendo/main/resources/canvas/agendo-work-session` | HTTPS base URL used only by the explicit canvas source check/install actions |
| `agendo.codeScanning.sortByDate` | boolean | `false` | Independent date sort for scanning todos |
| `agendo.codeScanning.sonarqube.url` | string | empty | SonarQube server URL; tokens live in VS Code SecretStorage |
| `agendo.codeScanning.sonarqube.projectKey` | string | empty | Project key used for imports |
| `agendo.canvas.showAskAgent` | boolean | `true` | **Application** scope; when `false` the Ask Agent panel is hidden |
| `agendo.canvas.sectionOrder` | object | `{}` | Per-status section order for the canvas todo page |
| `agendo.criteriaChanges.enabled` | boolean | `false` | Move criteria change settings to a dedicated panel |
| `agendo.sessions.enabled` | boolean | `true` | Session capture, recap, and archiving |
| `agendo.mcp.problems.enabled` | boolean | `false` | **Application** scope; explicitly enable the local MCP bridge for live workspace discovery, diagnostics, and scanner refresh |
| `agendo.mcp.resultFormat` | enum | `toon` | **Application** scope; `toon` or `json` |

### Board preferences

Board preferences are available in VS Code Settings and mirrored independently for each board.
For every suffix below, the Todos key is `agendo.board.<suffix>` and the Code Scanning key is
`agendo.codeScanning.board.<suffix>`.

| Suffix | Type | Default | Values / purpose |
| --- | --- | --- | --- |
| `hiddenStatuses` | string array | `[]` | Statuses hidden from the board |
| `statusOrder` | string array | `[]` | Status columns in display order; an empty array uses the default |
| `cardFieldOrder` | string array | `[]` | Card fields in display order; an empty array uses the default |
| `hiddenCardFields` | string array | `["createdAt", "updatedAt"]` | Card fields hidden from display |
| `cardDensity` | enum | `comfortable` | `compact`, `comfortable`, `spacious` |
| `sort` | enum | `default` | Card sort: `default`, `priority`, `id`, `title`, `createdAt`, or `updatedAt` |
| `descriptionPreview` | enum | `hidden` | `hidden`, `oneLine`, or `twoLines` |
| `hideEmptyColumns` | boolean | `false` | Hide columns without todos |
| `showMetadataLabels` | boolean | `false` | Show labels beside card metadata |
| `dateFormat` | enum | `full` | `relative`, `short`, or `full` |
| `tagLimit` | enum | `all` | Maximum tags per card: `all`, `1`, `2`, `3`, or `5` |
| `titleWrapping` | enum | `twoLines` | `oneLine`, `twoLines`, or `unlimited` |
| `missingValueBehavior` | enum | `omit` | `omit` or `placeholder` for missing fields |
| `cardAccent` | enum | `priority` | `priority`, `status`, `blocked`, or `none` |
| `columnWidth` | enum | `standard` | `narrow`, `standard`, or `wide` |
| `terminalCardLimit` | enum | `all` | Cards shown in terminal columns: `all`, `10`, `25`, `50`, or `100` |
| `columnSorts` | object | `{}` | Per-status sort overrides keyed by todo status |
| `grouping` | enum | `none` | Group cards by `none`, `priority`, `group`, or `epic` |
| `wipLimits` | object | `{}` | Per-status positive-number work-in-progress limits |

Changing a lifecycle folder does not change the filename status. For example, setting
`agendo.completedFolder` to `done` puts completed files under `done/` with `completed`
still in their names. Scanner source directories use the same folder settings.

### Gitignore behavior

When `agendo.gitignoreTodos` is enabled, Agendo writes a `.gitignore` into the todo root containing
`*`, `!.gitignore`, and `!.agendo-config.json`. Todo files are ignored by default; the config
projection stays visible to git-aware search tools and the bundled skill. Toggle it with
**Agendo: Toggle Gitignore Todos Folder**. Turn it off when your team wants todo files committed to
Git.

## Roots, folders, and multi-root workspaces

A **workspace root** is selected with `agendo.root` relative to a workspace folder. A **manual
root** is any local directory registered with **Agendo: Add Manual Todo Root**. Both are todo roots;
the difference is how they are discovered.

In a multi-root workspace:

- Each workspace folder can use its own `agendo.root`
- Any number of local directories can be registered as manual roots
- Each root owns an isolated ID sequence, dependency graph, tree, and scanner sequences
- Todo IDs are scoped to a root, so `042` can exist independently in two roots

Agendo shows one active root at a time. Use:

| Command | Purpose |
| --- | --- |
| **Agendo: Choose Workspace Folder...** | Switch which workspace folder is active |
| **Agendo: Choose Todo Root...** | Select the todo directory within the active folder |
| **Agendo: Toggle Todo Tree Mode** | Switch between single (active root only) and multi (named collapsible root nodes) tree presentation |
| **Agendo: Add Manual Todo Root...** | Register a local directory as a root |
| **Agendo: Remove Manual Todo Root...** | Unregister a manual root |

MCP todo tools accept a `workspaceFolder` selector that names any registered workspace or manual
root by label or basename, or by exact absolute path. Use the exact path when labels collide. Ambiguous
calls are rejected rather than silently resolved to one root.

## Skill and canvas updates

Agendo ships two components with the extension: the **skill** (bundled under `resources/skill`) and
the **work-session canvas** (bundled under `resources/canvas/agendo-work-session`). Each has its own
version, independent of the extension version.

The **skill** is opt-in. Run **Agendo: Install Bundled Agendo Skill** for the first installation.
After that, Agendo upgrades older versions on activation. If it cannot read the installed
version, use **Settings and About** to inspect the installation before reinstalling.

The user-level **canvas** is not installed or updated automatically. The bundled canvas remains
available to Agendo's in-editor viewer without installing it for Copilot. To install or replace the
user-level copy, run **Agendo: Install Bundled Work Session Canvas** or choose the bundled action from
**Agendo: Canvas Versions and Update Actions...**. Agendo asks for confirmation and shows the exact
destination before writing; Copilot may execute files in that folder. The operation replaces
matching files, but does not remove unrelated files or an older workspace copy under
`.github/extensions/agendo-work-session`. Review and remove such a legacy copy manually if needed.
Existing user-level copies are left as-is until you explicitly choose an install or update.

The skill's automatic bundled updates are independent of the update-notification setting
(`agendo.skillUpdateCheck`). That setting controls whether you are notified when a newer bundled
version exists; it does not enable or disable canvas installation.

Source actions never run during activation, board opening, or when the version panel first opens.
**Agendo: Skill Versions and Update Actions...** and **Agendo: Canvas Versions and Update
Actions...** show installed and bundled versions without contacting the configured source. Choose
**Check configured source** to make a metadata-only HTTPS request; it writes no files. Choose
**Install from configured source** (or run the existing explicit source-update command) to fetch
the local bundle's known file list. Before writing, Agendo requires the source metadata bytes and
every fetched payload file to exactly match this extension's bundled bytes. A matching version
string by itself is not sufficient; missing, malformed, or different content is refused without
changing the installed copy. Source requests reject URL credentials and non-HTTPS URLs, cap each
response at 5 MB, time out after 15 seconds, and follow at most three revalidated redirects.

The default source URLs point at GitHub `main` and can differ from an older installed extension.
For a newer component, update the Agendo extension and explicitly install its bundled version.
Source actions are a compatibility path for users who need to check a configured mirror; they
cannot install content that differs from the current extension bundle. Clearing either source
setting disables that source action. Bundled skill upgrades remain automatic only after the user
has installed the skill once; the user-level canvas remains opt-in and is never installed by source
checks or activation.
