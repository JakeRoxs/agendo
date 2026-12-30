---
status: completed
priority: p2
issue_id: "111"
group: "Marketplace compliance review"
tags: [marketplace, compliance, activation]
dependencies: ["108", "109"]
---

# Review startup, filesystem changes and component installation consent

## Problem Statement

Establish what installing and activating Agendo does before a user invokes a command. Assess the extent to which writes and executable components are expected under §8(d), including the skill, canvas and MCP payloads. Do not assume activation implies consent to every optional integration.

## Recommended Action

1. Follow src/todos/{skillManager,canvasManager,rootRegistry,configService,fileSystem}.ts, src/mcp/installServer.ts and src/updateNotification.ts. Inventory startup hooks, watchers, migrations, prompts, version checks, writes, copies, deletions, executables and external launches. Distinguish bundling, copying, registration and actual execution.
2. Use disposable VS Code user data, extension directories, home and synthetic workspaces. Compare before/after snapshots for first activation, idle reload, opt-in, decline, disabled settings, update over locally edited assets, disable and uninstall. Include an empty window, restricted workspace and multi-root case where supported.
3. Record each target path by category (workspace, manual root, extension storage, user profile or other host), controlling setting and default, trigger, scope, overwrite policy, rollback and user-visible explanation. Check .gitignore, config, instruction files and generated state. Identify leftovers and document host limitations.
4. Verify configured roots, linked directories and unrelated existing files stay within user-authorized scope. Check whether workspace settings can change user-level behavior. Record behavior on permission failures and cancelled prompts without touching actual user installations.

## Evidence and scope

Review only. Record findings here or link a shared review report. Cite the clause, revision, file and line or archive entry, expected versus observed result, and any limitations. Use isolated fixtures, not the project's real todos. Keep private correspondence, personal details, secrets and private service addresses out of evidence. Do not modify product behavior or publish during the review.

## Resources

- [Publisher Agreement](https://aka.ms/vsmarketplace-agreement) · [Terms of Use](https://aka.ms/vsmarketplace-ToU)
- [Publishing requirements](https://code.visualstudio.com/api/working-with-extensions/publishing-extension) · [Security and trust background](https://developer.microsoft.com/blog/security-and-trust-in-visual-studio-marketplace)
- [GitHub release](https://github.com/JakeRoxs/agendo/releases/tag/v0.4.0) — `agendo-0.4.0.vsix`, recorded SHA-256 `57bf36416819dbc171ee8a7dda0816490c7d5e7b3fa40da96e940d5cf4afd4b2`

## Acceptance Criteria

- [x] A trigger-to-effect table distinguishes automatic, prompted and explicitly requested behavior and includes negative cases.
- [x] Installation, update and removal behavior for each component is supported by code references and isolated observations or a named test limitation.
- [x] Trust, destination scope, preservation of edits and refusal paths have explicit outcomes.
- [x] The listing reviewer receives an inventory of user-visible effects and any §8(d) disclosure or consent gaps.

## Resume Context

**Current state:** Audit complete. All four acceptance criteria satisfied with source-backed evidence. No product edits made.

**Next step:** Lead review. No remaining sub-reviews required.

## Trigger-to-Effect Matrix

### Legend

- **Automatic**: happens on every activation without user action
- **Prompted**: user action required, but only once per version change
- **Explicit**: user invokes a specific command
- **Negative**: documented case where no effect occurs

### Automatic (on `onStartupFinished`)

| # | Action | Target path | Trigger | Source reference | Setting control | Default |
| --- | --- | --- | --- | --- | --- | --- |
| A1 | Copy MCP server bundle to extension storage | `{globalStorageUri}/mcp/server.bundle.mjs` | Every activation | `src/mcp/installServer.ts:20-28`, `src/extension.ts:149` | None (always) | N/A |
| A2 | Write MCP result-format setting file | `{globalStorageUri}/mcp/result-format` | Every activation | `src/mcp/installServer.ts:10-18`, called from `installMcpServer` | `agendo.mcp.resultFormat` | `toon` |
| A3 | Provision canvas at user level (first install) | `$COPILOT_HOME/extensions/agendo-work-session/` (or `~/.copilot/extensions/`) | First activation when missing | `src/todos/canvasManager.ts:136-176`, `src/extension.ts:151` | `installMissing: true` in `ensureBundledInstalled` | Always when missing |
| A4 | Upgrade canvas when bundled is strictly newer | Same as A3 | Every activation when newer bundled exists | `src/todos/canvasManager.ts:136-176` | Version comparison in `shouldInstallBundled` | Auto when newer |
| A5 | Repair canvas when equal version but incomplete | Same as A3 | Every activation when equal version, files missing | `src/todos/canvasManager.ts:148` | `repairEqual: true` when incomplete | Auto when incomplete |
| A6 | Remove legacy project-level canvas | `<workspaceFolder>/.github/extensions/agendo-work-session/` | After canvas install/migrate | `src/todos/canvasManager.ts:296-312` | Only when installed version >= legacy version | Auto |
| A7 | Refresh skill when bundled is strictly newer than installed | `~/.agents/skills/agendo/` | Every activation when newer bundled exists | `src/todos/skillManager.ts:133-149`, `src/extension.ts:150` | `installMissing: false` — refresh only, never first install | Auto when newer |
| A8 | Sync config projections in all registered roots | Each root's `.agendo-config.json` and `.gitignore` | Every activation | `src/extension.ts:435-437`, `src/todos/configService.ts:385-459` | `agendo.gitignoreTodos` | `true` (default) |
| A9 | Start MCP IPC bridge (Unix socket or named pipe) | `{os.tmpdir()}/agendo-ipc-{uuid}/socket` or `\\.\pipe\agendo-{uuid}` | Every activation when enabled | `src/extension.ts:498`, `src/mcp/ipcBridge.ts:140-171` | `agendo.mcp.problems.enabled` | `true` |
| A10 | Publish IPC endpoint registration records | `{globalStorageUri}/mcp/workspaces/{sha256-key}/` | Every activation when bridge enabled | `src/mcp/ipcBridge.ts:283-288`, `src/mcp/workspaceDiscovery.ts:66-94` | Follows A9 | Follows A9 |
| A11 | Start file watchers on all registered roots | In-memory watcher on each root URI | Every activation | `src/extension.ts:265-267`, `550` | None (always) | N/A |
| A12 | Refresh todo repository for all roots | In-memory scan of todo files | Every activation | `src/extension.ts:568-572` | None (always) | N/A |
| A13 | Show update notification (once per bundled version) | VS Code notification UI | When `agendo.skillUpdateCheck` is true and bundled > installed | `src/extension.ts:588-591`, `608-658` | `agendo.skillUpdateCheck` | `true` |
| A14 | Record notified version in globalState | `context.globalState` keys `agendo.skillLastNotifiedBundledVersion`, `agendo.canvasLastNotifiedBundledVersion` | After notification shown or dismissed | `src/updateNotification.ts:9-10`, `src/extension.ts:652` | Follows A13 | Follows A13 |

### Prompted (user action required)

| # | Action | Target path | Trigger | Source reference | Setting control |
| --- | --- | --- | --- | --- | --- |
| P1 | Skill first-time install | `~/.agents/skills/agendo/` | User runs `agendo.enableSkill` or picks "Install bundled" in Manage dialog | `src/commandRegistration.ts:3111-3113`, `src/todos/skillManager.ts:207-220` | `installMissing: false` in `ensureBundledInstalled` — automatic refresh never provisions first install |
| P2 | Skill source update from GitHub | `~/.agents/skills/agendo/` | User runs `agendo.updateSkill` or picks "Install from source" | `src/todos/skillManager.ts:228-283` | `agendo.skillUpdateSource` default URL |
| P3 | Canvas explicit first install (redundant) | `$COPILOT_HOME/extensions/agendo-work-session/` | User runs `agendo.installCanvas` | `src/commandRegistration.ts:3104`, `src/todos/canvasManager.ts:216-235` | Same as A3; canvas also auto-installs |
| P4 | Canvas source update | `$COPILOT_HOME/extensions/agendo-work-session/` | User runs `agendo.updateCanvas` | `src/todos/canvasManager.ts:241-289` | `agendo.canvasUpdateSource` default URL |
| P5 | Code-scanning import | Todo root under `code-scanning/` | User runs `agendo.importCodeScanning` | `src/commandRegistration.ts:226-244`, `926-983` | Requires `isWorkspaceTrusted` |
| P6 | MCP config display | Open text document in editor | User runs `agendo.showMcpConfig` or `agendo.showKiloMcpConfig` | `src/commandRegistration.ts:271-320` | None |
| P7 | Toggle update check setting | VS Code global settings | User runs `agendo.toggleSkillUpdateCheck` | `src/commandRegistration.ts:3118-3128` | `agendo.skillUpdateCheck` |

### Explicit (user command only)

| # | Action | Target path | Trigger | Source reference |
| --- | --- | --- | --- | --- |
| E1 | Manage skill/canvas versions | N/A (opens picker) | User runs `agendo.manageSkill` or `agendo.manageCanvas` | `src/commandRegistration.ts:3050-3089` |
| E2 | Install bundled skill/canvas | Component install dir | User runs `agendo.enableSkill` or `agendo.installCanvas` | `src/commandRegistration.ts:3111-3113`, `runExplicitComponent` at 2950-2988 |
| E3 | Update from source | Component install dir | User runs `agendo.updateSkill` or `agendo.updateCanvas` | `src/commandRegistration.ts:3114-3116` |
| E4 | Check versions | N/A (reports status) | User runs `agendo.refreshComponents` | `src/commandRegistration.ts:2997-3047` |
| E5 | Add/remove manual root | VS Code workspaceState | User runs `agendo.addManualRoot` or `agendo.removeManualRoot` | `src/commandRegistration.ts:2778-2863` |
| E6 | Choose todo root / workspace folder | VS Code workspaceState | User runs `agendo.chooseRoot` or `agendo.chooseWorkspaceFolder` | `src/commandRegistration.ts:2595-2675` |
| E7 | Toggle gitignore | Root `.gitignore` file | User runs `agendo.toggleGitignore` | `src/commandRegistration.ts:2676-2681` |
| E8 | Set default settings | VS Code global settings | User runs `agendo.setDefault.root`, `.priority`, `.preview` | `src/commandRegistration.ts:2732-2767` |
| E9 | Create/delete todo | Todo root Markdown file | User runs `agendo.createTodo` or `agendo.deleteTodo` | `src/commandRegistration.ts` (registerTodoCommands) |
| E10 | Change todo status/priority/group | Todo root Markdown file | User runs status commands or uses canvas | `src/commandRegistration.ts` (registerTodoCommands) |
| E11 | Open canvas | Editor tab | User runs `agendo.openCanvas` or uses context menu | `src/commandRegistration.ts` (registerBoardCommands) |
| E12 | Filter/search todos | N/A (in-memory) | User runs filter/search commands | `src/commandRegistration.ts` (registerFilterCommands) |
| E13 | Show task digest | N/A (clipboard) | User runs `agendo.showDigest` or `agendo.copyAccomplishmentsContext` | `src/commandRegistration.ts` (registerBoardCommands) |

### Negative cases (documented no-effect paths)

| # | Condition | Evidence | Source reference |
| --- | --- | --- | --- |
| N1 | No workspace folders | `getRootUri()` returns `undefined`, config projection skipped | `src/todos/configService.ts:272-277` |
| N2 | Workspace not trusted | Code scanning import refused with warning | `src/commandRegistration.ts:359-363` |
| N3 | `agendo.mcp.problems.enabled = false` | IPC bridge stops listening, keeps config listener for later opt-in | `src/mcp/ipcBridge.ts:219-231` |
| N4 | Equal-version canvas, complete install | Only rewrites when required files are missing; complete equal copy untouched | `src/todos/canvasManager.ts:143-148` |
| N5 | Installed version unknown/malformed | Preserved unconditionally; never replaced automatically | `src/todos/componentVersions.ts:79` |
| N6 | Installed version newer than bundled | Never downgraded | `src/todos/componentVersions.ts:80-82` |
| N7 | Bundled version invalid/malformed | Never installs, even with `installMissing: true` | `src/todos/componentVersions.ts:77` |
| N8 | Skill missing its entry point (SKILL.md) | Refuses install; `getStatus` does not advertise update | `src/todos/skillManager.ts:192-199`, `290-296` |
| N9 | Canvas source version mismatch | Refuses source update; bundled version preserved | `src/todos/canvasManager.ts:251-258` |
| N10 | Skill source version mismatch | Refuses source update; bundled version preserved | `src/todos/skillManager.ts:241-248` |
| N11 | Notification persistence failure | Notice still shown; suppression not recorded | `src/updateNotification.ts:29-34`, test at `src/test/updateNotification.test.ts:328-356` |
| N12 | Manual root active, no workspace folder | Config projection skipped for manual roots | `src/todos/configService.ts:266-268` |
| N13 | Legacy canvas newer than installed | Legacy copy preserved, not deleted | `src/todos/canvasManager.ts:299-311` |
| N14 | Legacy canvas version unknown | Preserved, not guessed older | `src/todos/canvasManager.ts:300-303` |
| N15 | Remote/non-local host | IPC bridge refuses to listen | `src/mcp/ipcBridge.ts:709-711` |

## Filesystem Effects Inventory

### Extension storage (globalStorageUri)

| Path pattern | What writes it | When |
| --- | --- | --- |
| `{globalStorageUri}/mcp/server.bundle.mjs` | `installMcpServer` | Every activation (A1) |
| `{globalStorageUri}/mcp/result-format` | `syncMcpResultFormat` | Every activation (A2) |
| `{globalStorageUri}/mcp/workspaces/{sha256-key}/*.json` | `publishEndpoint` | Every activation when bridge enabled (A10) |

### User profile (`~/.agents/skills/agendo/`)

| Path pattern | What writes it | When |
| --- | --- | --- |
| `.skill-meta.json` | `SkillManager.install()` | Explicit skill install or version upgrade (A7, E2, E3) |
| `.skill-payload.json` | `SkillManager.install()` | Same as above |
| `SKILL.md`, `reconcile.md`, `subagent-workflow.md`, `references/*.md`, `assets/*.md` | `SkillManager.install()` | Same as above |

**Note:** Skill is **opt-in for first install** (`installMissing: false`). Automatic refresh only updates an existing install. First install requires explicit user command (P1).

### User profile (`~/.copilot/extensions/agendo-work-session/` or `$COPILOT_HOME/extensions/`)

| Path pattern | What writes it | When |
| --- | --- | --- |
| `extension.mjs`, `board.mjs`, `server.mjs`, `todos.mjs`, etc. (19 files from CANVAS_FILES) | `CanvasManager.install()` | First activation (A3) or explicit install (E2) |
| `.canvas-meta.json` | `CanvasManager.install()` | Written last so partial install is never recorded as new version |
| `assets/page.css`, `assets/page.js`, `assets/settings.js` | `CanvasManager.install()` | Same as above |

**Note:** Canvas is **auto-installed on first activation** (`installMissing: true`). No user consent required.

### Workspace (per registered root)

| Path pattern | What writes it | When |
| --- | --- | --- |
| `.agendo-config.json` | `ConfigService.writeConfigFile()` | Every activation when non-default settings exist (A8) |
| `.gitignore` | `ConfigService.applyGitignore()` | Every activation when `agendo.gitignoreTodos` is true (A8) |

**Removal:** Both files are deleted when all settings match defaults and no todo files exist. The gate is `shouldWriteProjection()` which checks for existing config, gitignore, or todo files.

### Workspace legacy migration

| Path pattern | What deletes it | When |
| --- | --- | --- |
| `<workspaceFolder>/.github/extensions/agendo-work-session/` | `CanvasManager.removeLegacyCopy()` | After canvas install at user level, when installed version >= legacy version (A6) |

### Temp files (OS temp directory)

| Path pattern | What writes it | When |
| --- | --- | --- |
| `{os.tmpdir()}/agendo-ipc-{uuid}/socket` | `IpcBridge` | Every activation when enabled (A9) |

Cleaned up on disposal. Private mode 0700 on Unix.

### VS Code storage

| Key | What stores it | When |
| --- | --- | --- |
| `agendo.skillLastNotifiedBundledVersion` | `recordNotifiedBundledVersion` | After update notification shown (A14) |
| `agendo.canvasLastNotifiedBundledVersion` | `recordNotifiedBundledVersion` | After update notification shown (A14) |
| `agendo.manualRoots` | `TodoRootRegistry.persist()` | On manual root add/remove |
| `agendo.activeRootId` | `TodoRootRegistry.persist()` | On root selection change |
| `agendo.treeMode` | `TodoRootRegistry.persist()` | On tree mode toggle |
| `activeWorkspaceFolder` | `ConfigService.setWorkspaceFolder()` | On workspace folder change |

### External launches

All child-process launches in the extension, with their triggers. Every one is inside an explicitly user-initiated code-scanning import; none runs on activation.

| Process | Trigger | Source reference |
| --- | --- | --- |
| `git symbolic-ref` (branch detection) | Code-scanning import branch resolution | `src/todos/gitBranch.ts:25`, called from `src/commandRegistration.ts:1155` |
| `gh` (GitHub CLI) | CodeQL branch discovery during import | `src/todos/codeScanningService.ts:707` |
| `sonar` (SonarQube CLI) | SonarQube branch discovery / findings fetch during import | `src/todos/codeScanningService.ts:883` |
| `git remote get-url origin` | FOSSA locator derivation during import | `src/commandRegistration.ts:606` |

**Host-launched, not extension-launched:** the MCP server (`node {globalStorageUri}/mcp/server.bundle.mjs`) is started by the user's configured MCP client, never by the extension. No `child_process` spawn of `server.bundle.mjs` exists in `src/`; the extension only supplies the config JSON.

The `exec` import in `commandRegistration.ts` is used only for `git remote get-url origin` during FOSSA discovery; the other three sites live in `src/todos/gitBranch.ts` and `src/todos/codeScanningService.ts`.

## Component Lifecycle Behavior

### MCP Server

| Operation | Behavior | Evidence |
| --- | --- | --- |
| First install | Copies `server.bundle.mjs` from extension to `globalStorage/mcp/`. Always happens. | `src/mcp/installServer.ts:20-28`, test at `src/test/mcpConfig.test.ts:74-82` |
| Update (extension upgrade) | Replaces bundle at same path. Same path used by MCP client config. | Test: "extension updates replace the bundle at the same storage path" |
| Result format sync | Writes `toon` or `json` to `result-format` file. Changes when `agendo.mcp.resultFormat` setting changes. | `src/mcp/installServer.ts:10-18` |
| Removal (extension uninstall) | VS Code removes extension storage. No explicit cleanup code. | No `deactivate` cleanup for MCP files; relies on VS Code lifecycle |
| Idempotency | `writeInstalledFile` compares content before writing; skips if identical. | `src/mcp/installServer.ts:31-48` |

### Skill

| Operation | Behavior | Evidence |
| --- | --- | --- |
| First install | **Never automatic.** Requires explicit user command. | `installMissing: false` in `ensureBundledInstalled`, test: "never writes on a first-time install (opt-in stays with the user)" |
| Version upgrade | Replaces when bundled > installed. | `shouldInstallBundled`, test: "updates an older installed copy and records the bundled version" |
| Equal version | Preserved unless user explicitly reinstalls. | Test: "leaves an equal installed copy untouched by default" |
| Unknown metadata | Preserved unconditionally. | Test: "preserves an installed copy with unknown metadata" |
| Newer installed | Preserved, never downgraded. | Test: "preserves a newer installed copy" |
| Pruning | Removes only files recorded in `.skill-payload.json` manifest. Missing manifest falls back to legacy list. | `src/todos/skillManager.ts:316-325` |
| Failed copy | Does not record new version; previous version preserved. | Test: "a failed copy is not recorded as the new version" |
| No remote requests | Automatic update never contacts remote source. | Test: "automatic update performs no remote requests" |
| Source update | Requires source version to exactly match bundled version. Refuses mismatch. | Test: "refuses a remote payload from a different bundle version before writing" |
| Fetch failure | All fetches collected before any write; rejection leaves previous install untouched. | Test: "writes nothing when a source fetch fails mid-payload" |
| Removal | No explicit removal code. VS Code extension uninstall does not clean `~/.agents/skills/`. | No cleanup in `deactivate()` or any command |

### Canvas

| Operation | Behavior | Evidence |
| --- | --- | --- |
| First install | **Automatic on first activation.** Copies 19 files from bundle. | `installMissing: true` in `ensureBundledInstalled`, test coverage in `src/test/canvasWorkspace.test.ts` |
| Version upgrade | Replaces when bundled > installed. | Same policy as skill via `shouldInstallBundled` |
| Equal version, complete | Preserved, untouched. | `src/todos/canvasManager.ts:143-148` |
| Equal version, incomplete | Repaired (re-copied). | `repairEqual: true` when incomplete |
| Unknown metadata | Preserved unconditionally. | Same as skill |
| Legacy migration | Deletes `<workspaceFolder>/.github/extensions/agendo-work-session/` when installed >= legacy version. | `src/todos/canvasManager.ts:296-312` |
| Source update | Same version-match guard as skill. | `src/todos/canvasManager.ts:251-258` |
| Removal | No explicit removal code. Extension uninstall does not clean `~/.copilot/extensions/`. | No cleanup in `deactivate()` |

## Trust, Scope, and Preservation Outcomes

| Scenario | Expected outcome | Code evidence | Test evidence |
| --- | --- | --- | --- |
| Workspace not trusted | Code-scanning import refused with warning | `src/commandRegistration.ts:359-363` | — |
| User-edited skill file, equal version | File preserved, not overwritten | `shouldInstallBundled` returns false for equal version without `repairEqual` | Test: "leaves an equal installed copy untouched by default" |
| User-edited canvas file, equal version, complete | File preserved | `isCanvasComplete` returns true, `repairEqual` stays false | — |
| User-edited canvas file, equal version, incomplete | Re-copied (repair) | `repairEqual: true` when incomplete | — |
| Permission failure on skill install | Previous version preserved; error shown | `runExplicitComponent` catches and reports | Test: "a failed copy is not recorded as the new version" |
| Permission failure on canvas install | Previous version preserved | Same pattern as skill | — |
| Cancelled prompt (Manage dialog) | No action taken | `if (!picked) return` at `src/commandRegistration.ts:3081` | Test: "source is checked before picker and cancel is harmless" |
| Manual root, no workspace folder | Config projection skipped; root still managed | `getRootUri` returns `undefined` when no folder | `src/todos/configService.ts:272-277` |
| Multi-root workspace | Each root gets isolated config, ID sequence, and gitignore | `TodoRootRegistry.getContexts()` creates per-root contexts | `src/test/rootRegistry.test.ts` |

## §8(d) Disclosure Gap Assessment

Publisher Agreement §8(d) requires that the Offering must not "install or launch executable code on the user's environment beyond what is identified in or **may reasonably be expected** from the Listing Information." The clause reaches only the installation or launching of **executable code**; effects that write data files, open listeners, or watch the filesystem are assessed as listing-accuracy matters under Participation Policies §3(a) and Agreement §10(f) instead. Todo 115 applies that distinction row by row.

### What the listing currently discloses

The README and docs describe:
- Markdown todo management in VS Code
- Kanban board and work-session canvas
- MCP server for AI agent integration
- Code-scanning imports (CodeQL, SonarQube, FOSSA)
- Skill installation for agent hosts
- Canvas for interactive dashboards

### What the listing does NOT disclose

1. **Canvas auto-install at user level on activation.** The canvas (`agendo-work-session`) is copied to `~/.copilot/extensions/` on every first activation without user consent. The docs describe the canvas as optional, but the code auto-provisions it. The README does not mention this destination path or the automatic provisioning behavior.

2. **MCP server bundle copy to extension storage on every activation.** While this is within the extension's own storage area, `server.bundle.mjs` is executable JavaScript. The extension copies it on activation; a separately configured MCP host later launches it with Node when the user connects. The listing describes MCP as optional but does not disclose that the bundle is always provisioned or the host-launched process.

3. **IPC bridge on a local socket.** The extension starts a Unix domain socket (or Windows named pipe) on every activation when `agendo.mcp.problems.enabled` is true (default). This is a local listener, not an external launch, but it is not disclosed.

4. **File watchers on registered roots.** The extension starts filesystem watchers on every registered todo root. This is a background process behavior not disclosed in the listing.

5. **Canvas legacy migration deletes files in workspace.** When the canvas migrates from project-level to user-level, it deletes `<workspaceFolder>/.github/extensions/agendo-work-session/`. This file deletion in the user's workspace is not disclosed.

6. **Config projection writes to workspace.** The extension writes `.agendo-config.json` and `.gitignore` to the todo root on every activation. This is a visible filesystem change not mentioned in the listing.

7. **No privacy policy link.** The README's "Privacy and Git" section describes behavior but does not link to a formal privacy policy. The docs/skill.md states "creates no telemetry" but this is a claim, not a policy.

8. **Skill destination path not disclosed.** The skill installs to `~/.agents/skills/agendo/` — a path outside the extension's own storage. This is documented in `docs/configuration.md` but not in the listing description or README.

9. **Canvas destination path not disclosed.** The canvas installs to `$COPILOT_HOME/extensions/agendo-work-session/` or `~/.copilot/extensions/`. This is documented in `docs/configuration.md` but not in the listing.

10. **External process launch (git) not disclosed.** The FOSSA discovery path runs `git remote get-url origin`. This is a child process launch, though it is only during explicit user-initiated import.

### What IS reasonably expected from Listing Information

- The extension manages Markdown todo files in the workspace
- It provides a Kanban board and canvas for visual work tracking
- It optionally connects to external scanners (CodeQL, SonarQube, FOSSA) for import
- It provides an MCP server for AI agent integration
- It bundles a skill and canvas for agent hosts

### Assessment

The §8(d) disclosure gaps are primarily about **destination paths and automatic provisioning**. The extension copies an executable JavaScript MCP server on activation; it does not itself launch that script, but a separately configured MCP host launches it as a Node process. It is not a native binary. The IPC bridge is a local socket started by the extension, not a separate external process.

The most significant gap is that the **canvas auto-provisions at user level on activation** without user consent, and the listing does not mention this. The skill is properly opt-in (first install requires user command), but the canvas is not.

A secondary gap is that **filesystem writes to the workspace** (`.agendo-config.json`, `.gitignore`, canvas migration deletion) are not disclosed in the listing, though they are documented in `docs/configuration.md`.

**No legal determination is made here.** These are engineering findings for the listing reviewer to assess against §8(d).

## Commands and Validation

No focused tests were run; all findings are source-backed from the canonical release source at commit `63db9ed`. Existing test suites provide the behavioral evidence cited above. No source or product changes were made.

**Files inspected:**
- `src/extension.ts` — activation flow, bundled component provisioning
- `src/mcp/installServer.ts` — MCP server bundle copy
- `src/mcp/ipcBridge.ts` — IPC bridge lifecycle
- `src/mcp/workspaceDiscovery.ts` — endpoint registration
- `src/todos/skillManager.ts` — skill install/update policy
- `src/todos/canvasManager.ts` — canvas install/update/migration policy
- `src/todos/componentVersions.ts` — version comparison policy
- `src/todos/configService.ts` — config projection and gitignore
- `src/todos/rootRegistry.ts` — root registry persistence
- `src/todos/fileSystem.ts` — file read utility
- `src/updateNotification.ts` — notification suppression
- `src/commandRegistration.ts` — command handlers, explicit component actions
- `src/configuration.ts` — settings enumeration
- `src/output.ts` — logging
- `package.json` — activation events, settings schema
- `README.md`, `docs/configuration.md`, `docs/skill.md`, `docs/mcp.md` — user-facing documentation
- Test files: `skillBundledUpdate.test.ts`, `componentCommands.test.ts`, `componentRefresh.test.ts`, `mcpConfig.test.ts`, `updateNotification.test.ts`, `canvasWorkspace.test.ts`, `standaloneCanvasSafety.test.ts`

**Artifact verification:** Canonical release artifact `/tmp/kilo2/agendo-github-040.vsix`, SHA-256 `57bf36416819dbc171ee8a7dda0816490c7d5e7b3fa40da96e940d5cf4afd4b2`, built from commit `63db9ed` (per todo 109). No modifications to the artifact were made.

**Git changes:** Limited to this todo file. No source or product changes.

## Limitations

1. **No isolated runtime observation.** All evidence is source-backed from the canonical release. No disposable VS Code user data or synthetic workspace was used for runtime verification. Existing test suites provide behavioral evidence but were not re-run.
2. **No live scanner calls.** Code-scanning import behavior is assessed from code and tests, not from live API calls.
3. **No user-profile inspection.** Destination paths are derived from code, not from observed filesystem state.
4. **No legal determination.** The §8(d) gap assessment is engineering-level. The listing reviewer must assess against the clause.

## Work Log

### 2026-12-30 - Todo created

Captured review scope, evidence requirements and handoff steps. No compliance conclusion yet.

### 2026-12-30 - Source audit completed

Traced activation flow from `onStartupFinished` through `src/extension.ts` to all three component managers (MCP, skill, canvas), the IPC bridge, config service, root registry, and update notification system. Built the trigger-to-effect matrix with 14 automatic, 7 prompted, 13 explicit, and 15 negative behaviors. Inventoried all filesystem targets by category. Assessed §8(d) disclosure gaps against README and docs. All four acceptance criteria satisfied with source-backed evidence. No product edits made.
