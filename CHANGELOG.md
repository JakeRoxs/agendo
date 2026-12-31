# Change Log

All notable changes to the Agendo extension are documented here.

## [0.4.1] - 2026-12-30

### Added

- Add **Agendo: Forget Saved Scanner Credential...** to remove one selected Agendo-stored scanner credential without revoking it at the provider or deleting imported findings
- Include a generated third-party notices file for bundled packages
- Publish a [privacy notice](https://github.com/JakeRoxs/agendo/blob/main/PRIVACY.md) explaining what stays local and what optional scanner and agent integrations can access or send

### Changed

- Stop installing or updating the user-level Copilot canvas on startup. Bundled installs and repairs require confirmation; the in-editor canvas still works without the user-level copy
- Keep the optional MCP bridge off by default. Enable live workspace discovery, diagnostics, and agent-triggered scanner imports in User Settings
- Prepare the MCP server when you run **Agendo: Show MCP Configuration** instead of on startup. The configured agent starts the server when it connects

### Removed

- Deliver skill and canvas updates only through the extension bundle. The `agendo.skillUpdateSource` and `agendo.canvasUpdateSource` settings and the configured-source install commands are gone; newer component versions arrive with Agendo extension updates. After the first bundled skill install, older installed copies still upgrade automatically from the bundle

## [0.4.0] - 2026-12-29
Includes Agendo skill **1.11.3** and work-session canvas **0.1.28**

### Added

- Choose which branch to refresh when a code-scanning todo covers multiple branches; the refresh leaves the other branches' evidence untouched
- Opt in to a conversation-local developer-mode friction report when using the Agendo skill

### Changed

- Change the extension ID to `jakeroxs.agendo` for the VS Code Marketplace. VS Code treats this as a separate extension from `jakemorgeson.agendo`
- Consolidate CodeQL and SonarQube findings by file and FOSSA findings by package into a single todo that keeps each imported branch's evidence separate
- List the existing todo IDs and stop the import when several todos already cover the same file or package
- Prefer the current Git branch for MCP scanner imports when the scanner has analyzed it, and report when the saved configuration is used instead
- Refresh the Todos, Code Scanning, and board views when Agendo settings change. Changing the todo root also updates file watching and MCP discovery
- Sync each board's preferences between VS Code Settings and the canvas, keeping the Todos and Code Scanning boards independent
- Show which canvas settings are unavailable and whether they need an open workspace or board
- Align the board toolbar and settings controls across the todo and code-scanning views
- Update the skill and MCP setup guides with examples of what to ask your agent

### Fixed

- Keep the canvas toolbar, history navigation, and column headers usable in narrow panels
- Open the blocker todo in its owning root when selecting a dependency node in the TreeView
- Route MCP requests to the matching VS Code workspace even when its todo root is a subdirectory
- Keep scanner imports and guarded MCP updates from completing todos while any branch has open or unverified findings; count branch findings consistently and fail closed for incomplete scans
- Route Collapse/Expand actions through the owning tree and keep collapsed sections independent between the Todos and Code Scanning views across restarts
- Avoid rewriting scanner todo files when a consolidated refresh finds no meaningful changes

## [0.3.9] - 2026-12-19
Includes work-session canvas **0.1.26**

### Changed

- Use standard Back/Forward history navigation instead of a dedicated return-to-board button in the work-session canvas
- Keep SonarQube server URLs out of imported todos and resolve finding links when opened in the canvas using workspace settings or saved imports
- Show installed and available skill and canvas versions in Settings and distinguish updates from reinstalls
- Codescanning todo imports can move a todo to "completed"

### Fixed

- Wrap long acceptance criteria in narrow canvas panels so they no longer cause horizontal scrolling

## [0.3.8] - 2026-12-16
Includes Agendo skill **1.11.1** and work-session canvas **0.1.25**

### Added

- Render todo-local raster images in the todo canvas and digest using root-scoped assets

### Changed

- Refactor the Agendo skill into a concise MCP-first guide with on-demand standalone, scanner, diagnostics, session, and canvas references
- Package nested skill references recursively, validate installed links, and guard source updates against mismatched versions
- Track installed skill payloads so obsolete managed files are pruned without removing unrelated files

## [0.3.7] - 2026-12-15
Includes Agendo skill **1.10.0** and work-session canvas **0.1.24**

### Added

- Add a centered canvas omnibox for todo search and commands, with directional Back/Forward history menus
- Reorder work-session canvas sections with per-status layouts saved in Agendo settings
- Add a dedicated Settings button to the Code Scanning tree toolbar
- Make TOON the default MCP text format, with a shared TOON/JSON setting in VS Code and canvas settings
- Import FOSSA licensing, vulnerability, and quality findings as revision-pinned code-scanning todos, keeping ignored findings visible for review

### Changed

- Make section drag grips blend into the heading row and prevent accidental text selection on buttons
- Stabilize section drag targets and enlarge their active drop area
- Give Todos and Code Scanning equal initial space in the Agendo tree container

## [0.3.6] - 2026-12-09
Includes work-session canvas **0.1.18**

### Changed

- Align the completed-status command ID with the lifecycle status name
- Remove the deprecated `agendo.openInPreview` setting and use `agendo.viewMode` directly
- Apply newer bundled Skill and Canvas versions on activation without downgrading local installs or contacting update sources
- Move component management from the Skill sidebar into Settings and About, accessible without a workspace
- Tailor Ask Agent presets to the selected todos, hide the session indicator when sending is unavailable, and let users hide the panel in VS Code Settings

### Fixed

- Restore the standalone MCP build command and derive the server version from the extension manifest
- Leave unchanged code-scanning todos untouched when refreshing scanner results

## [0.3.5] - 2026-12-08
Includes Agendo skill **1.9.5** and work-session canvas **0.1.16**

### Added

- Capture, list, retrieve, and archive session summaries through Agendo MCP with a file fallback in the Agendo skill
- Validate bundled skill and canvas assets before packaging and check the resulting VSIX in CI and release workflows

- Expand MCP todo context with the resolved file path and root, criteria progress, technical details, notes, and scanner provenance
- Report when MCP todo context omits older work-log entries, with options to request more entries or retrieve the complete Markdown file
- Include paths for unambiguous related todos in MCP dependency results, status counts in group listings, and paths and criteria progress in group members

### Changed

- Use Agendo MCP first for supported operations on regular and code-scanning todos when the tools are available
- Remember the last successful import configuration separately for CodeQL and SonarQube in each todo root
- Put recent-todo chips on their own row in the canvas toolbar and give navigation controls and actions room to wrap at narrow widths

### Fixed

- Show SonarQube issue, rule, and duplication progress during retrieval, before todo preparation and writes
- Use SonarQube issue status to skip closed-only imports and reconcile existing todos; record the reported analysis date separately from retrieval time
- Resolve MCP `get_problems` folder selection by name, path, or file URI in multi-root workspaces
- Infer absolute MCP diagnostic paths correctly across workspace roots
- Treat `set_group` as a no-op when the target group is unchanged
- Refresh root-scoped code-scanning trees after deletion so removed findings disappear
- Shut down canvas extensions cleanly on deactivation, closing lingering connections
- Select a specific VS Code diagnostics bridge when multiple windows make automatic routing ambiguous
- Guide agents to select diagnostics bridges explicitly when automatic window routing is ambiguous
- Clarify in the MCP tool description and skill that `get_problems` reads published VS Code diagnostics, and that an empty result is inconclusive until analysis is confirmed
- Keep acceptance-criteria checkboxes a consistent size beside multiline text in the canvas
- Restore direct workspace-relative path entry when choosing a todo root
- Clear ordinary findings absent from a successful refresh of the same scope, including single-todo refreshes with no matches
- Clear tracked SonarQube duplications when the direct check succeeds and returns no blocks, including an omitted duplication list
- Keep failed duplication checks flagged for review and require separate verification before completing scanner todos
- Reopen completed scanner todos that have open or unknown findings or unfinished verification
- Query tracked SonarQube duplications on the selected branch even when no ordinary issues are returned for the file
- Refresh scanner Resume Context and record finding counts in a single Work Log while preserving human notes

## [0.3.4] - 2026-11-27
Includes canvas **0.1.14**

### Added

- Remember code-scanning import source, branch, grouping, and non-secret SonarQube settings per todo root, with an option to reuse or edit the previous configuration
- Report progress while scanner import groups are processed, with cancellation before todo writes begin

### Changed

- Display canvas work-log entries newest first and generate ISO-8601 UTC timestamps for new entries
- Collapse todo/group action labels and board toolbar labels to icons when their canvas toolbars are narrower than 900px

### Fixed

- Pass handler arguments correctly to MCP `list_groups`
- Return standard MCP content and `structuredContent` for todo tools
- Accept absolute MCP `get_problems` paths within the selected workspace while rejecting paths outside it

## [0.3.3] - 2026-11-24

Includes Agendo skill **1.9.0** and work-session canvas **0.1.13**

### Added

- Allow manual todo roots and single/multi tree presentation with named, collapsible root sections; each root owns an isolated ID sequence, dependency graph, and tree
- Support multi-root VS Code workspaces with per-folder todo roots, an active workspace-folder selector, and scoped MCP operations
- Bundled Agendo skill: document workspace-folder and manual roots, root-first resolution, single/multi tree mode, and MCP `workspaceFolder` scoping over any registered root

### Changed

- Make CodeQL and SonarQube imports per-invocation choices without a persistent code-scanning enable toggle, while retaining source connection defaults

### Fixed

- Resolve todo right-click status commands from the selected tree item so the intended file is updated

## [0.3.2] - 2026-11-23

Includes Agendo skill **1.7.0**

### Added

- Read-only `get_problems` MCP tool for diagnostics published by the active VS Code workspace, including unsaved-buffer diagnostics when language extensions publish them
- Default-on VS Code diagnostics bridge with an opt-out setting, using local Unix sockets on Linux and named pipes on Windows
- Workspace-based endpoint discovery for generic MCP clients and automatic Kilo window binding through its inherited VS Code host identity
- Separate Kilo-compatible MCP configuration while preserving the generic `mcpServers` configuration format
- SonarQube skill guidance that prefers live VS Code Problems and falls back to Agendo MCP while distinguishing IDE snapshots from server scan results

### Changed

- MCP server bundles are copied to stable extension global storage and refreshed on activation, so generated client configuration does not depend on a versioned extension-install path
- Generated MCP configurations use runtime workspace and host discovery instead of embedding temporary socket paths or host identifiers
- VS Code, canvas, and MCP status transitions share one lifecycle core for canonical status values, readiness checks, and synchronized filename/frontmatter/folder updates
- Update Hono and the development test-toolchain overrides to patched releases of `glob` and `minimatch`, clearing the reported dependency advisories

### Fixed

- Terminate MCP diagnostics requests with the newline required by the extension bridge's JSONL protocol
- Return diagnostics in standard MCP text content and structured content so clients can display tool results
- Preserve diagnostic-level severity filtering, totals, truncation, and workspace-relative paths across the MCP bridge
- Align the MCP `set_status` schema with the canonical `completed` status, avoiding the former `complete`/`completed` validation mismatch
- Preserve cancellation metadata and line endings during lifecycle changes, reject malformed-frontmatter transitions safely, and block ambiguous or unresolved ready dependencies
- Include the settings client and shared lifecycle runtime in installed canvas files

### Upgrade notes

- Run **Agendo: Show Kilo MCP Configuration** once after upgrading and replace the existing `mcp.agendo` entry in Kilo's user-level configuration; later VS Code restarts do not require another config edit

## [0.3.1] - 2026-10-27

Includes work-session canvas **0.1.11**.

### Changed

- Automatically install the bundled work-session canvas on extension activation when missing, or refresh equal and older versions, while preserving newer independently installed versions and leaving GitHub/source updates explicit

### Fixed

- Include the digest runtime module in bundled and source canvas installations so the Copilot harness can load and register the canvas instead of exiting with a missing-module error
- Prevent duplicate scrollbars in the embedded canvas by disabling outer webview scrolling and removing the iframe baseline gap, while preserving scrolling within the canvas

## [0.3.0] - 2026-10-27

Includes Agendo skill **1.6.2** and work-session canvas **0.1.10**.

### Added

- Shared canvas workspace for todos, scoped boards, group overviews, task digests, and settings, with back/forward history for returning to the originating board
- Group overviews with member counts by lifecycle state, progress indicators, blocker context, and navigation into individual todos
- Canvas task digests with rendered Markdown, Resume Context grouped by status, clickable todo references, and independent regular/code-scanning scopes
- **Open Settings and About** surface with workspace settings, user defaults, per-board visibility controls, component versions, and skill/canvas update actions
- Contextual Ask Agent and copy-context actions, view-context and validation information, and host-aware navigation and filter actions with copy fallback when agent integration is unavailable
- Acceptance-criteria change proposals with explicit review, selected-change application or rejection, and opt-in automatic approval scoped to the current todo or workspace session on supported hosts, with visible outcomes and native write guards
- Accomplishments reporting with bounded evidence packets, date/group/tag/source filters, preview and supported-host report requests, plus **Copy Accomplishments Context** for agent-side synthesis
- Bundled MCP server and **Show MCP Configuration** command for exposing todo context, group queries, and guarded todo/checklist operations to MCP clients
- Configurable tree grouping by status, priority, group, or a flat list through `agendo.groupBy` and **Set Group By**
- CodeQL and SonarQube import grouping by file (default), rule/type, or individual issue, with branch selection, grouping-aware identities, and targeted **Refresh Imported Todo** actions using stored provenance
- Finding-level refresh summaries and acceptance checklists with stable finding IDs, persisted snapshots, locally checked progress, and explicit tracking of findings no longer returned by a scan
- SonarQube CLI authentication through `sonar api` without extracting stored credentials, environment-based connection defaults, workspace `sonar-project.properties` project-key discovery, and per-rule explanations, examples, and references
- **Check Skill and Canvas Updates** and version/action pickers that distinguish installed, extension-bundled, and configured-source versions, retain the last source-check result, and support installing the canvas from its configured source

### Changed

- Native and in-canvas boards share one host-neutral document and a consistent top bar; board settings live in the shared settings surface while card/layout preferences remain scope-specific
- Canvas status, priority, and group changes use native task guards for dirty editors, untrusted workspaces, and ambiguous IDs; standalone writes also reject unresolved ready dependencies, malformed frontmatter, and unsafe group values
- The terminal status token changes from `complete` to `completed`; `agendo.completeFolder` / `completeFolder` become `agendo.completedFolder` / `completedFolder`, with `completed/` as the default
- `agendo.backlogFolder` / `backlogFolder` become `agendo.backloggedFolder` / `backloggedFolder`, with `backlogged/` as the default; existing custom folder layouts must be configured explicitly rather than silently renamed or migrated
- The bundled skill documents the updated lifecycle/configuration names, file-default scanner imports, necessary related-file work, and independent todo ownership; filename, frontmatter, and folder must stay synchronized without requiring a particular edit/rename order
- Skill/canvas status rows open version review rather than immediately overwriting files; activation offers newer bundled versions without installing automatically or contacting the configured source, and replacement installs require confirmation
- Newer installed component versions are distinguished from older bundled versions, and version mismatches no longer imply that a copy came from source
- Scanner canvas views lead with file/line locations, messages, severities, and source links, followed by a file/rule contents index and independently collapsible findings, explanations, examples, and references
- Canvas metadata includes group and import-grouping badges; titles, dependencies, and history use short scanner IDs beside source indicators while navigation retains full IDs
- On-demand lifecycle help replaces the persistent "Needs triage" banner, with status-aware section ordering and per-todo/status expansion preferences
- Scanner imports can complete a todo when all findings are explicitly resolved; missing findings alone do not prove resolution, and refreshes continue to preserve user notes and locally checked progress
- New or changed findings on ready/completed scanner todos surface a review-required warning without automatically reopening the todo
- Extension and MCP runtime dependencies are bundled for VSIX distribution, and CI caches SonarScanner downloads

### Fixed

- Reopening a disposed canvas creates a new panel; closing it revokes automatic approval without discarding the todo or review session
- Digest navigation recognizes digest views instead of treating them as todos, avoiding crashes and preserving scoped navigation
- Board and canvas actions preserve typed todo/group/board return context, reject cross-scope or ambiguous mutations, and use host-owned deletion confirmation
- Clipboard import waits for repository refresh and distinguishes refresh failure from file-creation failure
- Scanner refresh validates source, branch, scope, and provenance before importing, preserves user edits and dirty documents, and maintains correct ID allocation and create/update/change accounting
- SonarQube imports keep environment URL/token families paired, reuse tokens only for a matching server, and verify the active CLI connection before and after paginated requests
- Scanner evidence remains visible without becoming editable user criteria, scanner links route through the appropriate host, and multi-rule imports retain each rule's context
- Settings validation preserves asynchronous write-before-refresh ordering, rejects unsafe paths and source URLs, and retains valid supplementary Unicode paths
- CodeQL and SonarQube remediation improves test script extraction, import/settings complexity, and validation coverage without treating local fixes as confirmed project-scan clearance

### Removed

- Legacy `jira:` frontmatter alias — use the generic `key:` field for all external tracking keys (Jira, GitHub, etc.)

### Upgrade notes

- Existing `*-complete-*.md` todos need the `completed` filename token and matching frontmatter status; keep filename, frontmatter, and folder synchronized
- Replace the old `completeFolder` and `backlogFolder` setting/config keys with `completedFolder` and `backloggedFolder`; to retain existing `complete/` or `backlog/` folders, explicitly set the new keys to those folder names instead of relying on the new defaults

## [0.2.0] - 2026-10-25

### Added

- Duplicate-ID warnings in regular and scanning trees and boards, with hover details listing all conflicting records even when filters hide some of them
- Clickable tree warning actions and board warnings focus the matching tree/board on the colliding records; section badges show collision counts, and Clear Filters exits focus without changing saved board layouts
- **Copy ID Collision Reconciliation Context** action for individual collisions or all collisions, producing an approval-gated Agendo skill prompt with exact file paths
- Optional native CodeQL and SonarQube imports through **Import Code-Scanning Todos...**, disabled by default and fetched only on request
- Source-specific `code-scanning/codeql` and `code-scanning/sonarqube` todo roots with independent `cql-001` / `sq-001` numbering and nested lifecycle folders
- Scanner todos participate in native discovery, groups, filters, dependencies, board, digest, link checks, and canvas; re-imports refresh only scanner evidence and preserve user-managed lifecycle and notes
- SonarQube credentials stored in VS Code SecretStorage; CodeQL uses the authenticated GitHub CLI
- Dedicated **Code Scanning** sidebar section between Todos and Skill, grouped by CodeQL / SonarQube before the normal lifecycle and priority/group hierarchy
- Independent scanning search, source/status/priority filters, refresh, digest, date sorting, collapsed state, and board controls; regular Todos views exclude scanning tasks while cross-source dependencies remain shared
- Separate code-scanning board with CodeQL and SonarQube sections, normal status columns, and independently persisted layout settings

### Changed

- Use the new Agendo artwork for the Activity Bar, Todos view, and extension listing icons, and as the decorative A in the README title
- Skill view uses a minimal initial size so its three options remain visible without dominating the sidebar; saved user layouts remain unchanged
- Ambiguous ID-based board actions are refused, canvas opening falls back to the selected source file, and dependencies on duplicated IDs remain blocked until reconciliation
- Work-session canvas version 0.1.2 recognizes scanner IDs and source-specific lifecycle folders, with lowercase `todo`, `cql`, and `sq` badges in the header, dependencies, and recent history
- Canvas edit action uses a consistent icon and labelled toolbar button instead of an overlapping, font-dependent pencil
- Canvas status pill auto-sizes to the selected status with centered text and is vertically aligned with source and priority badges
- Bundled Agendo skill version 1.5.0 documents scanning discovery, independent IDs, source-specific lifecycle, and evidence ownership

## [0.1.16]

### Added

- **Open in Work Session Canvas** right-click action on todos in the tree and on board cards, available in any view mode
- Separate work-session canvas row in the Skill panel plus an **Install/Update Work Session Canvas** command, so the canvas installs and updates independently of the skill
- New `canvas` value for `agendo.viewMode`: opening a todo shows the work-session dashboard in a VS Code tab, served by the bundled canvas server (falls back to the text editor on failure)
- Work-session canvas shows the todo description (intro text and Problem Statement) under Acceptance Criteria, and every section is collapsible, with collapse state remembered per todo rather than across todos
- Work-session canvas adapts to status (for example `pending` leads with the description and triage sections and collapses Acceptance Criteria), has a status badge that doubles as the picker and renames and moves the todo file like the extension does, and a small pencil edit button (top right) in the VS Code tab that opens the todo markdown beside it. It honors `agendo.root` and the custom state folder names in `.agendo-config.json`. The history bar skips the current todo in its pills and colors the dropdown by status
- Bundled `agendo-work-session` Copilot canvas (v0.1.0, versioned independently of the extension and
  the skill through `.canvas-meta.json`) — an interactive dashboard for the active todo showing
  its title, status, priority, acceptance criteria (clickable), resume context, and work log, with
  a confetti celebration when a todo completes. Installing the skill now also installs the canvas
  at user level in `~/.copilot/extensions/agendo-work-session/` (honoring `COPILOT_HOME`), so it works in
  every workspace; an installed canvas is refreshed on activation only when the bundled version is
  newer, and a project-level `.github/extensions/` copy is migrated away
- Canvas navigation history (back, forward, a recent-todos dropdown, and status-accented recent chips with distinct status colors) so a single shared `agendo-work-session` panel can follow the active todo
- Canvas dependency panel (collapsible, opening automatically only when something is open, and hiding "Blocks" on finished todos) showing what blocks a todo and what it blocks, with live status, satisfied/unresolved/cancelled/circular markers, click-through navigation, and `get_dependencies` / `get_dependents` actions

### Changed

- Bumped bundled Agendo skill to version 1.4.8 — agents now open the shared `agendo-work-session` canvas (always with the fixed `instanceId` `agendo-work-session`)
  for the active todo when starting or resuming work, when the host provides it; the step is
  optional and skipped silently if the canvas is unavailable

### Fixed

- The skill status row now installs the bundled skill when the extension carries a newer version (it used to run "Update from Source", which fetches from GitHub and could not deliver the bundled version) and reads "Bundled vX available"
- The skill-update prompt no longer blocks extension activation; previously the tree views kept loading until the notification was dismissed

## [0.1.15]

### Added

- Automatic skill update check on extension activation — when enabled, Agendo checks for a newer
  skill version at startup and shows a notification with an "Update Skill" button if one is
  available
- `agendo.skillUpdateCheck` setting (default `true`) — toggle automatic skill update checks in
  user settings
- "Toggle Agendo Skill Update Check" command in the skill status view menu and command palette
- `agendo.sortByDate` setting (default `false`) — sort todos by last modified date (most recent
  first) instead of issue ID
- "Toggle Sort by Date Modified" command in the todos view menu and command palette

### Changed

- Skill status icon now uses `sync` icon when an update is available (previously `cloud-download`)
- Todos view now shows "Loading todos…" during initial repository scan instead of briefly
  displaying "No todos found" while todos are being loaded

## [0.1.14]

### Added

- Skill install/update notifications now display the version upgraded from and to
- Skill status panel displays whether the installed skill is from the extension or updated from source
- Clicking an installed skill in the status panel now prefers updating from source

### Changed

- Bumped bundled Agendo skill to version 1.4.6 — reduced prompt size by consolidating redundant
  instructions, externalizing the optional runSubagent workflow to a separate file, and trimming
  speculative integration documentation; all critical lifecycle and configuration instructions
  preserved
- Bumped bundled Agendo skill to version 1.4.5 — enabled automatic model invocation so agents can
  discover and invoke the skill without manual selection

## [0.1.13]

### Fixed

- Agendo no longer creates the todos root, `.agendo-config.json`, or `.gitignore` merely because
  the extension was activated or its settings changed. These files are initialized when the first
  todo is created or imported, while existing Agendo projects continue to receive config updates

### Changed

- Bumped bundled Agendo skill to version 1.4.4 — removed duplicate dependency-check section from
  reconciliation workflow, replaced arbitrary length thresholds with qualitative guidance, fixed
  PowerShell ID-detection command to avoid recursive directory traversal, and added missing skill
  frontmatter fields for consistency with other bundled skills
- Reconciliation skill now includes a multi-type recommendation example (status change and
  wording update) and the todo template marks optional sections with inline removal guidance
- Once explicitly invoked, an unscoped reconciliation request now reviews all non-terminal todos,
  automatically continues through stable issue-ID batches when needed, and consolidates completion,
  supersession, unchanged, and investigation recommendations for approval
- Enabled automatic model invocation for the Agendo skill so it can be discovered and invoked by
  agents when managing or reconciling todos

## [0.1.12]

### Fixed

- The todos root `.gitignore` no longer ignores `.agendo-config.json` (or itself), so the config
  stays visible to git-aware search tools and committable for team consistency — previously a
  blanket `*` ignore hid the config from file searches and caused skills/agents to miss it and
  start duplicate todo series from issue 001
- Bumped bundled Agendo skill to version 1.4.3 — config discovery now requires direct
  filesystem reads (never search/glob), and new todos include a duplicate-root guard that
  scans the workspace for an existing todo directory before creating one

## [0.1.11]

### Added

- `agendo.showDependencyNodes` setting (default `false`): when enabled, blocked todos appear as
  collapsible dependency nodes under their blockers in the tree view.

### Fixed

- Bumped bundled Agendo skill to version 1.4.2 — the `.skill-meta.json` version was stale at 1.4.1,
  causing the extension to report the wrong bundled version.

## [0.1.10]

### Added

- Gitignore toggle is now enabled by default.
- Dependency visualization in the tree view: blocked todos are indented under their blockers,
  making dependency chains visually clear.
- Import from clipboard command (`agendo.importFromClipboard`) that parses GitHub/GitLab issue
  URLs and creates todos with populated title, external key, and source reference.
- Extended reconciliation checks in the Agendo skill: Resume Context presence, orphaned
  `superseded_by` references, tag hygiene, dead link detection, and dependency consistency.
- Structured recommendation format for reconciliation output with confidence levels and
  evidence citations.

### Changed

- The gitignore toggle now ignores all agendo content in the todos root folder — every file including `.gitignore` is hidden from git.
- Updated the bundled Agendo skill to version 1.4.2.
- Performance test updated to account for dependency node grouping in the tree.

## [0.1.9]

### Added

- Delete todo option in the tree view context menu and on board cards (with confirmation).

### Changed

- Loading feedback now appears inline in the view instead of the status bar:
  - Toolbar buttons (task digest, skill install/update, refresh, open board, create todo)
    switch to a spinner icon in place while loading, rather than disappearing.
  - Tree operations (status, priority, group, and dependency updates) show a spinner on the
    specific todo item being updated.
- The "Set View Mode" picker now offers four distinct states with clarified behavior:
  - **VSCode Default** (new default): uses VS Code's own default open behavior, respecting
    your editor associations.
  - **Editor (source)**: forces the plain text editor, bypassing editor associations.
  - **Preview**: the rendered markdown preview.
  - **Preview editor (beta)**: VS Code's newer integrated markdown editor preview (now uses
    the correct `vscode.openWith` command).
- `.agendo-config.json` is now written only when settings differ from their defaults — a fully
  default workspace keeps no config file at all. The bundled skill documents the per-field
  defaults it falls back to when the file or an individual field is absent.
- Updated the bundled Agendo skill to version 1.4.1 to document the minimal config format.

## [0.1.8]

### Added

- Loading indicators for slow operations:
  - Task digest shows a status bar spinner while generating, blocks repeat clicks, and
    disables its toolbar button until it finishes.
  - Board cards show a busy overlay spinner when a status or priority change is in
    progress, blocking interaction with that card until the move completes.
  - Tree status, priority, group, and dependency changes show a status bar spinner
    while the todo file is written and the repository refreshes.
  - Skill install and update actions show a status bar spinner while the skill files
    are written.

### Changed

- Repository refreshes triggered by rapid Agendo configuration changes are now debounced,
  coalescing bursts of config edits into a single reload.

### Fixed

- Task digest no longer opens both a source editor and a preview — it now writes the
  digest to a real temp file and previews only that, matching how todos open.

## [0.1.7]

### Added

- Reconciliation / audit workflow in the bundled Agendo skill. It runs deterministic
  integrity checks (filename/frontmatter/folder sync, duplicate IDs, invalid or missing
  dependencies, cancelled hygiene, stale references, required sections) and an optional
  advisory semantic review, then proposes reviewable updates for approval.
- A `resources/skill/reconcile.md` reference file carrying the full reconciliation procedure,
  discovered via a short pointer in the skill so the main skill stays lean.

### Changed

- Updated the bundled Agendo skill to version 1.4.0 with the reconciliation workflow and an
  updated description.
- Reconciliation is advisory by design: it proposes changes but never auto-applies them,
  reserves `complete` for verified acceptance criteria, and preserves historical work logs.

## [0.1.6]

### Added

- `in-progress` lifecycle status between `pending` and `ready`, with tree, board,
  command palette, and filter support.
- Per-todo "Latest Updates & Next Steps" section in the task digest, sourced from
  each todo's Resume Context when filled.

### Changed

- Clarified status semantics: `ready` now means "likely done, being tweaked, still
  needs confirmation it works", while `complete` means fully finished and verified.
- Updated the bundled Agendo skill to version 1.3.1 with the new status lifecycle,
  config-aware paths, corrected ID and dependency commands, explicit filename
  authority, and clearer optional-integration guidance.
- Simplified the bundled todo template to use concise, neutral prompts without
  sample findings or decisions that could leak into newly created todos.

### Fixed

- Task digest no longer opens both an editor and a preview — it now shows a single
  markdown preview view.

## [0.1.5]

### Changed

- Moved skill install/enable and source-update actions into the Skill panel's
  overflow menu.
- Added an editor-window task board with status columns, drag-and-drop movement,
  filters, external-key metadata, and persisted controls for column and card
  field visibility and ordering, density, sorting, description previews, empty
  columns, metadata labels, date formatting, tag limits, title wrapping, and
  missing-value display, card accents, column widths, terminal-card limits,
  presets, per-column sorting, grouping, WIP indicators, and quick actions.

## [0.1.4] - 2026-08-21

### Added

- Skill version, installation, and update status in a dedicated footer view
  beneath the Agendo Todos panel.

### Fixed

- Extension tests no longer display expected failure-path notifications as
  visible alerts in the VS Code test window.

## [0.1.3] - 2026-08-19

### Added

- Dependency editing, blocked-state indicators, reverse dependency filtering,
  and repository-level dependency indexes.
- Lightweight task groups with tree grouping and group filtering.
- Deterministic task digest for next actions, high-priority work, blockers, and
  recently updated todos.
- Individual-first Resume Context guidance in the bundled Agendo skill.
- Search-aware empty states and dedicated clear-search action.

### Fixed

- Status transitions now rename files before editing so VS Code and AI tooling
  follow the authoritative path without recreating stale copies.
- Markdown preview opening now registers the source document before switching
  to preview.
- File watcher bursts are debounced and watcher startup occurs during extension
  activation.
- Group filtering no longer corrupts status filters.
- Blocked todos retain their context-menu actions, missing blockers trigger the
  ready-state warning, and dependency editing preserves existing terminal or
  missing dependencies.
- Extension tests launch Electron correctly from extension-host environments.

### Changed

- Extracted command registration from `extension.ts` into a dedicated command
  orchestration module.
- Added shared UTF-8 filesystem reads and repository-cached group lists.
- Expanded extension regression coverage to 32 tests.
- Updated the bundled Agendo skill to version 1.2.0.

## [0.1.2] - 2026-08-13

### Fixed

- Persisted tree collapse/expand state now survives reloads by writing the
  VS Code TreeView node IDs back to workspace state and restoring them reliably
  after activation.
- Resolved the reload bug where collapsed groups were not restored because the
  UI node objects did not match the internal model shape used for persistence.

### Changed

- Simplified the CI test flow by removing duplicate test execution and keeping a
  single headless VS Code run with the right Xvfb setup.
- Added npm caching to the CI workflow to speed dependency installs in repeated
  runs.
- Expanded regression coverage around configuration, repository refresh, filter
  logic, link validation, skill installation, and extension activation.

## [0.1.1] - 2026-08-13

### Added

- Tree expansion state persistence (collapsed status/priority groups remembered)
- SonarQube analysis job in CI workflow
- `.gitattributes` and `.editorconfig` to prevent line ending issues

### Changed

- Renamed `.todos-config.json` → `.agendo-config.json` for better branding

## [0.1.0] - 2026-08-12

### Added

- Initial v1 scaffold built from the VS Code extension template.
- Activity Bar TreeView grouping todos by status → priority.
- Filter (status/priority) and free-text search with persisted state.
- Open-in-preview default behavior.
- Status transition engine (frontmatter + filename token + folder move) with
  contextual `CANCELLED` banner handling.
- Set-priority command with file rename.
- Create-todo command with next-id allocation and a built-in template.
- `.agendo-config.json` projection and `*` `.gitignore` toggle for the
  Agendo skill config bridge.
- Bundled `agendo` skill (`resources/skill/`) with install/enable and
  update-from-source commands (`agendo.enableSkill`, `agendo.updateSkill`)
  and a `agendo.skillUpdateSource` setting.
- Broken-link flagging: moving/renaming a todo warns when other todos still
  reference its old filename (no auto-rewrite).
- Optional generic `key` frontmatter for Jira, GitHub, and other external
  trackers, with create-flow, tree display, and search integration. Legacy
  `jira` frontmatter remains supported.
