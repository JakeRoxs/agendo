import * as vscode from "vscode";
import * as path from "node:path";
import { BusyIndicator } from "./busyIndicator";
import type { CommandServices } from "./commandRegistration";
import {
  registerCommands,
  runScanningImportForMcp,
  updateFilterContexts,
} from "./commandRegistration";
import { Command } from "./commands";
import { get, Settings, set, setDefault } from "./configuration";
import { DiagnosticsService } from "./mcp/diagnosticsService";
import { installMcpServer, syncMcpResultFormat } from "./mcp/installServer";
import { IpcBridge } from "./mcp/ipcBridge";
import { workspaceDiscoveryDirectory } from "./mcp/workspaceDiscovery";
import { out, outputChannel } from "./output";
import { BoardViewProvider } from "./todos/boardViewProvider";
import {
  BoardSettingsAdapter,
  type BoardSettingsAdapterPorts,
} from "./todos/boardSettingsAdapter";
import { createCanvasHostActions } from "./todos/canvasHostActions";
import { CanvasManager } from "./todos/canvasManager";
import { CanvasViewer } from "./todos/canvasViewer";
import { ConfigService } from "./todos/configService";
import { BOARD_PREFERENCES } from "./todos/settingsCatalog";
import { FilterService } from "./todos/filterService";
import { LinkService } from "./todos/linkService";
import { SettingsService } from "./todos/settingsService";
import { createSettingsChangeSync } from "./todos/settingsChangeSync";
import { SkillManager } from "./todos/skillManager";
import { StatusService } from "./todos/statusService";
import { findTodoCollisions } from "./todos/todoCollisions";
import { todoIdFromFileName } from "./todos/todoModel";
import { TodoRepository } from "./todos/todoRepository";
import { TreeStateService } from "./todos/treeStateService";
import { MultiRootTreeProvider } from "./todos/multiRootTreeProvider";
import { TodoRootRegistry, type TodoRootDescriptor } from "./todos/rootRegistry";
import {
  CANVAS_NOTIFIED_VERSION_KEY,
  getNotifiedBundledVersion,
  recordNotifiedBundledVersion,
  SKILL_NOTIFIED_VERSION_KEY,
} from "./updateNotification";

/**
 * Compute the per-root MCP discovery directory entries for the current
 * workspace. Each entry pairs a discovery directory with its root's filesystem
 * path, root mode, and label so the endpoint registration record binds to the
 * owning todo root. Workspace-folder roots and manually added roots are both
 * published; the saved workspace file is registered as an alias only when it
 * yields a distinct directory, and it is never treated as a todo root.
 */
function computeDiscoveryDirectories(
  context: vscode.ExtensionContext,
  roots: TodoRootDescriptor[],
): Array<{ directory: string; workspace: string; rootMode: "workspace" | "manual"; label: string }> {
  const directories: Array<{ directory: string; workspace: string; rootMode: "workspace" | "manual"; label: string }> = [];

  // Every registered root (workspace folders and manually added roots) gets its
  // own discovery directory keyed by the root's absolute path, so roots are
  // never aggregated into a flat list and a client can bind to the owning root.
  for (const root of roots) {
    const directory = workspaceDiscoveryDirectory(context, root.uri);
    if (!directory) continue;
    directories.push({
      directory,
      workspace:
        root.source === "workspace"
          ? (root.folder?.uri.fsPath ?? root.uri.fsPath)
          : root.uri.fsPath,
      rootMode: root.source,
      label: root.label,
    });
  }

  // Preserve the saved workspace file as an alias for endpoint discovery. It is
  // a file, so it is never a todo root (resolveTodoRoot excludes
  // non-directories), but it still anchors the endpoint for CWD-based routing.
  const workspaceFile = vscode.workspace.workspaceFile;
  let workspaceAlias:
    | { directory: string; workspace: string; rootMode: "workspace"; label: string }
    | undefined;
  if (workspaceFile?.scheme === "file") {
    const fileDirectory = workspaceDiscoveryDirectory(context, workspaceFile);
    if (fileDirectory && !directories.some((entry) => entry.directory === fileDirectory)) {
      workspaceAlias = {
        directory: fileDirectory,
        workspace: workspaceFile.fsPath,
        rootMode: "workspace",
        label: path.basename(workspaceFile.fsPath),
      };
    }
  }

  return workspaceAlias ? [...directories, workspaceAlias] : directories;
}

/**
 * Keep the on-disk `.agendo-config.json` and gitignoreTodos `.gitignore`
 * projections in sync across every registered root. The config file is written
 * through the base config service (a per-root target preserves the
 * folder-scoped `agendo.root` value), and the gitignore projection is applied
 * through each root's registry-bound config context so no root is left with a
 * stale `.gitignore` when settings change or roots are added/removed.
 */
let rootConfigProjectionQueue: Promise<void> = Promise.resolve();

export function syncAllRootConfigProjections(
  registry: TodoRootRegistry,
  config: ConfigService,
): Promise<void> {
  const sync = rootConfigProjectionQueue.then(() =>
    applyAllRootConfigProjections(registry, config),
  );
  rootConfigProjectionQueue = sync.catch(() => {});
  return sync;
}

async function applyAllRootConfigProjections(
  registry: TodoRootRegistry,
  config: ConfigService,
): Promise<void> {
  const roots = registry.getRoots();
  if (roots.length === 0) {
    await config.writeConfigFile();
    return;
  }
  // Phase the projections: config files must fully settle (created or removed)
  // before any gitignore gate evaluates shouldWriteProjection, so a root whose
  // projection is created or removed by this sync is never gated on stale
  // state. Concurrent check-then-act would be non-deterministic.
  await Promise.all(roots.map((root) => config.writeConfigFile({}, root)));
  await Promise.all(registry.getContexts().map((ctx) => ctx.config.applyGitignore()));
}

export async function activate(context: vscode.ExtensionContext) {
  out`${Settings.Identifier} activated`;

  const config = new ConfigService(context.workspaceState);
  const repository = new TodoRepository(config);
  const filter = new FilterService(context.workspaceState);
  const treeState = new TreeStateService(context.workspaceState);
  const scanningFilter = new FilterService(context.workspaceState, "agendo.codeScanning.filter");
  const scanningTreeState = new TreeStateService(
    context.workspaceState,
    "agendo.codeScanning.tree.collapsed",
  );
  const status = new StatusService(config, repository);
  const links = new LinkService(config);
  const skill = new SkillManager(context.extensionUri);
  const canvas = new CanvasManager(context.extensionUri);
  await prepareBundledComponents([
    // Preserve the stable server path; MCP always follows the extension release.
    ["MCP server", () => installMcpServer(context)],
    ["skill", () => skill.ensureBundledInstalled()],
    ["work-session canvas", () => canvas.ensureBundledInstalled()],
  ]);
  const taskActions = createCanvasHostActions({ repository, status, links });
  const canvasViewer = new CanvasViewer(context.extensionUri, {
    ...taskActions,
    getBoardSnapshot: async (scope) => {
      return (
        scope === "code-scanning" ? scanningBoardViewProvider : boardViewProvider
      ).getSnapshot();
    },
    handleBoardMessage: async (scope, message) => {
      await (scope === "code-scanning"
        ? scanningBoardViewProvider
        : boardViewProvider
      ).handleCanvasMessage(message);
    },
    getDigest: async (scope) => {
      const { buildTodoDigest } = await import("./todos/digestService");
      const { matchesTodoScope } = await import("./todos/todoModel");
      const todos = repository.getTodos().filter((todo) => matchesTodoScope(todo, scope));
      const content = buildTodoDigest(todos, repository.getDependencyGraph());
      return { content };
    },
    getSettingsInfo: async () => {
      return settingsService.getSettingsInfo();
    },
    handleSettingsAction: async (payload) => {
      return settingsService.handleSettingsAction(payload);
    },
    getSectionOrders: async () => {
      return settingsService.getSectionOrders();
    },
  }, context.workspaceState);
  context.subscriptions.push(canvasViewer);
  const busy = new BusyIndicator();
  // Single shared root registry: workspace/manual roots, active root, and tree
  // mode are persisted per workspace. Every root owns an isolated
  // ConfigService + TodoRepository context so IDs, dependencies, filters, and
  // tree state never collide across roots.
  const registry = new TodoRootRegistry(config, context.workspaceState);
  canvasViewer.setRootRegistry(registry);
  // Open a canvas for the owning root: make the root active, rebind the shared
  // repository so host actions target the right root, sync the on-disk
  // projection/gitignore, and open the canvas. Shared by the base (active)
  // config's opener and by every root context's config opener.
  const openCanvasForRoot = async (
    todoId: string,
    workspaceRoot: string,
    rootMode: "workspace" | "manual",
  ): Promise<boolean> => {
    // Resolve the root descriptor that owns this workspace root.
    const descriptor = registry.getRoots().find(
      (root) =>
        (root.source === "workspace" ? root.folder?.uri.fsPath : root.uri.fsPath) === workspaceRoot,
    );
    if (!descriptor) {
      vscode.window.showWarningMessage(`No todo root configured for ${workspaceRoot}.`);
      return false;
    }
    if (!descriptor.available) {
      vscode.window.showWarningMessage(`Root ${descriptor.label} is not available on disk.`);
      return false;
    }
    // Make this root the active root so the tree and board track it.
    registry.setActiveRoot(descriptor.id);
    // Rebind the shared repository so host actions and the tree/board target this root.
    await repository.rebindRoot();
    // Keep the on-disk config projection and gitignore in sync for the selected root.
    await config.writeConfigFile();
    await config.applyGitignore();
    try {
      await canvasViewer.open(workspaceRoot, todoId, rootMode);
      return true;
    } catch (error) {
      out`Could not open the work-session canvas: ${error}`;
      return false;
    }
  };
  // Bind the root-aware opener to every root context so Canvas/Settings/Board
  // actions open against the owning root (workspace folder for workspace roots,
  // the registered directory for manual roots).
  registry.setCanvasOpener(openCanvasForRoot);
  // The base (active) config's opener delegates to the same root-aware path so
  // the active-root case goes through setActiveRoot / rebindRoot / sync as well.
  config.setCanvasOpener(async (uri) => {
    const todoId = todoIdFromFileName(path.basename(uri.fsPath));
    if (!todoId) {
      return false;
    }
    const manualRoot = config.getManualRoot();
    const workspaceRoot = manualRoot ? manualRoot.fsPath : config.getWorkspaceFolder()?.uri.fsPath;
    if (!workspaceRoot) {
      return false;
    }
    const rootMode = manualRoot ? "manual" : "workspace";
    // Duplicate-ID check is scoped to the active (base) repository.
    if (repository.getTodos().filter((todo) => todo.id === todoId).length > 1) {
      vscode.window.showWarningMessage(
        `Duplicate todo ID ${todoId}: opening the selected source file instead of an ambiguous canvas session.`,
      );
      return false;
    }
    return openCanvasForRoot(todoId, workspaceRoot, rootMode);
  });
  const treeProvider = new MultiRootTreeProvider(registry, context.workspaceState, busy, "todos");
  const scanningTreeProvider = new MultiRootTreeProvider(
    registry,
    context.workspaceState,
    busy,
    "code-scanning",
  );
  // Start each root context's repo watcher once; disposal happens via the
  // registry (and thus via context.subscriptions) when roots disappear or the
  // extension deactivates.
  for (const ctx of registry.getContexts()) {
    ctx.repository.startWatching();
  }
  // Board settings adapter: bidirectional projection between the canonical
  // workspace-state memento and VS Code contributed settings. The memento
  // remains the source of truth; settings are a derived view.
  let refreshBoardProviders: () => void = () => {};
  // `getConfiguration("agendo")` expects section-relative property names
  // (`board.sort`), while catalog and memento keys are fully qualified
  // (`agendo.board.sort`).
  const boardSettingPath = (key: string): string =>
    key.startsWith("agendo.") ? key.slice("agendo.".length) : key;
  const boardPorts: BoardSettingsAdapterPorts = {
    readSetting: (key) =>
      vscode.workspace.getConfiguration(Settings.Identifier).get(boardSettingPath(key)),
    writeSetting: async (key, value) => {
      await vscode.workspace
        .getConfiguration(Settings.Identifier)
        .update(boardSettingPath(key), value, vscode.ConfigurationTarget.Workspace);
    },
    onDidChangeSetting: (listener) => {
      // Listeners are synchronous by contract; the adapter fires its own
      // async work with `void`, so nothing here needs to await.
      const sub = vscode.workspace.onDidChangeConfiguration((event) => {
        for (const entry of BOARD_PREFERENCES) {
          for (const scope of entry.boardScopes ?? []) {
            const key =
              scope === "todos"
                ? entry.key
                : `agendo.codeScanning.board.${entry.key.replace("agendo.board.", "")}`;
            if (event.affectsConfiguration(key)) {
              listener(
                key,
                vscode.workspace
                  .getConfiguration(Settings.Identifier)
                  .get(boardSettingPath(key)),
              );
            }
          }
        }
        refreshBoardProviders();
      });
      return { dispose: () => sub.dispose() };
    },
  };
  const todosAdapter = new BoardSettingsAdapter("todos", context.workspaceState, boardPorts);
  const scanningAdapter = new BoardSettingsAdapter(
    "code-scanning",
    context.workspaceState,
    boardPorts,
  );
  await todosAdapter.initialize();
  await scanningAdapter.initialize();

  const boardViewProvider = new BoardViewProvider(
    repository,
    filter,
    status,
    context.workspaceState,
    "todos",
    taskActions,
    todosAdapter,
  );
  const scanningBoardViewProvider = new BoardViewProvider(
    repository,
    scanningFilter,
    status,
    context.workspaceState,
    "code-scanning",
    taskActions,
    scanningAdapter,
  );
  refreshBoardProviders = () => {
    boardViewProvider.refresh();
    scanningBoardViewProvider.refresh();
  };
  context.subscriptions.push(
    { dispose: () => todosAdapter.dispose() },
    { dispose: () => scanningAdapter.dispose() },
  );

  const settingsService = new SettingsService({
    get,
    set,
    setDefault,
    executeCommand: async (command: string, ...args: unknown[]) => {
      return vscode.commands.executeCommand(command, ...args);
    },
    config,
    boardViewProvider,
    scanningBoardViewProvider,
    repository,
    treeProvider,
    scanningTreeProvider: scanningTreeProvider,
    extensionVersion: context.extension.packageJSON.version,
    getSkillStatus: () => skill.getStatus().catch(() => undefined),
    getCanvasStatus: () => canvas.getStatus().catch(() => undefined),
  });

  const treeView = vscode.window.createTreeView("agendo.todos", {
    treeDataProvider: treeProvider,
    showCollapseAll: true,
  });
  const scanningTreeView = vscode.window.createTreeView("agendo.codeScanning", {
    treeDataProvider: scanningTreeProvider,
    showCollapseAll: true,
  });
  context.subscriptions.push(
    repository.onDidChange(() => {
      const collisions = findTodoCollisions(repository.getTodos());
      for (const [view, scanning] of [
        [treeView, false],
        [scanningTreeView, true],
      ] as const) {
        const scoped = collisions.filter((collision) => (collision.source !== "todo") === scanning);
        const descriptions = scoped
          .map((collision) => `${collision.id} (${collision.todos.length} files)`)
          .join(", ");
        view.badge = scoped.length
          ? {
              value: scoped.length,
              tooltip: `Duplicate IDs requiring reconciliation: ${descriptions}`,
            }
          : undefined;
      }
    }),
    treeView.onDidCollapseElement(async (event) => {
      const node = event.element;
      if (node) {
        treeProvider.collapse(node);
      }
    }),
    treeView.onDidExpandElement(async (event) => {
      const node = event.element;
      if (node) {
        treeProvider.expand(node);
      }
    }),
    outputChannel,
    repository,
    treeView,
    boardViewProvider,
    scanningTreeView,
    scanningBoardViewProvider,
    scanningTreeView.onDidCollapseElement(async (event) => {
      const node = event.element;
      if (node) {
        scanningTreeProvider.collapse(node);
      }
    }),
    scanningTreeView.onDidExpandElement(async (event) => {
      const node = event.element;
      if (node) {
        scanningTreeProvider.expand(node);
      }
    }),
    // Dispose the shared registry and tree providers on deactivation so every
    // root context's repository watcher is released.
    registry,
    treeProvider,
    scanningTreeProvider,
  );

  // Keep the on-disk config projection and gitignore in sync on activation and
  // whenever relevant settings change. Rapid config changes (e.g. quickly
  // toggling a setting) coalesce into a single debounced repository refresh.
  //
  // The views read live VS Code settings on every render, so they only need to
  // be told to re-render; without that notification a setting changed in the
  // VS Code Settings UI stayed invisible until the manual Refresh command ran.
  const syncRootConfigProjections = () =>
    syncAllRootConfigProjections(registry, config);
  await syncRootConfigProjections();
  // Populated once the MCP bridge exists; the settings listener may fire before
  // activation finishes, so every use is guarded.
  let refreshDiscoveryDirectories:
    | ((directories: ReturnType<typeof computeDiscoveryDirectories>) => void)
    | undefined;
  const settingsChangeSync = createSettingsChangeSync({
    views: [
      treeProvider,
      scanningTreeProvider,
      boardViewProvider,
      scanningBoardViewProvider,
    ],
    rescan: async () => {
      await repository.refresh();
    },
    syncProjections: async () => {
      repository.startWatching();
      await syncRootConfigProjections();
    },
    // `agendo.root` is read live by ConfigService.getRootUri(), but the registry
    // derives its root set and active descriptor from that value at construction.
    // Re-point the active root so the registry, the tree, and the displayed todos
    // agree instead of silently splitting across three sources of truth.
    onRootChanged: async () => {
      const rootUri = config.getRootUri();
      if (!rootUri) {
        return;
      }
      const descriptor = registry
        .getRoots()
        .find((root) => root.uri.toString() === rootUri.toString());
      if (!descriptor) {
        return;
      }
      registry.setActiveRoot(descriptor.id);
      refreshDiscoveryDirectories?.(computeDiscoveryDirectories(context, registry.getRoots()));
    },
    onError: (phase, error) => {
      out`Could not apply the settings change (${phase}): ${error}`;
    },
  });
  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration(async (event) => {
      if (event.affectsConfiguration(`${Settings.Identifier}.${Settings.McpResultFormat}`)) {
        void syncMcpResultFormat(context).catch((error) => {
          out`Could not update the MCP result format: ${error}`;
        });
      }
      await settingsChangeSync.listener(event);
    }),
    { dispose: () => settingsChangeSync.dispose() },
  );

  // Expose the local diagnostics IPC endpoint to MCP configuration commands.
  // Register the bridge's endpoint under every registered todo root (workspace
  // folders and manually added roots) and the saved workspace file as an alias,
  // so the MCP server can route by CWD and bind to the owning root. Each
  // registration record carries the root's normalized absolute path, label, and
  // root mode; the alias is endpoint-only and is never a todo root.
  const discoveryDirectories = computeDiscoveryDirectories(context, registry.getRoots());
  const problemsBridge = await IpcBridge.create({
    context,
    diagnostics: new DiagnosticsService(),
    importScanning: (request) => runScanningImportForMcp(context, registry, request),
    discoveryDirectories,
  });
  // Reconcile the active workspace folder, todo repository, and live MCP
  // discovery registrations whenever the workspace folder set changes
  // (add/remove/reorder) or the root registry changes (manual add/remove,
  // active root, tree mode). The config service restores the persisted
  // selection or falls back to the first folder; the repository rebinds its
  // watcher to the new active root; the bridge republishes each root's
  // endpoint record without tearing down the IPC endpoint.
  context.subscriptions.push(
    problemsBridge,
    vscode.workspace.onDidChangeWorkspaceFolders(async () => {
      config.refreshActiveFolder();
      await repository.rebindRoot();
      await syncRootConfigProjections();
      problemsBridge.refreshDiscoveryDirectories(computeDiscoveryDirectories(context, registry.getRoots()));
    }),
    registry.onDidChange(async () => {
      await syncRootConfigProjections();
      problemsBridge.refreshDiscoveryDirectories(computeDiscoveryDirectories(context, registry.getRoots()));
    }),
  );
  refreshDiscoveryDirectories = (directories) => problemsBridge.refreshDiscoveryDirectories(directories);

  const services = {
    config,
    repository,
    filter,
    treeState,
    status,
    links,
    skill,
    canvas,
    canvasViewer,
    busy,
    treeProvider,
    boardViewProvider,
    scanning: {
      filter: scanningFilter,
      treeState: scanningTreeState,
      treeProvider: scanningTreeProvider,
      boardViewProvider: scanningBoardViewProvider,
    },
    // Shared root registry consumed by the command worker's registerCommands.
    rootRegistry: registry,
  };
  registerCommands(context, services as unknown as CommandServices);

  await updateFilterContexts(filter);
  await updateFilterContexts(scanningFilter, "agendo.codeScanning");
  repository.startWatching();

  // Show loading state during initial repository scan. In single mode, the
  // MultiRootTreeProvider delegates to the active root's child provider, so
  // loading is driven there; in multi mode there is no single loading node.
  const activeRootId = registry.getActiveRootId();
  if (activeRootId) {
    const activeChild = treeProvider.getChildProvider(activeRootId);
    if (activeChild) {
      activeChild.setLoading(true);
    }
    const activeScanningChild = scanningTreeProvider.getChildProvider(activeRootId);
    if (activeScanningChild) {
      activeScanningChild.setLoading(true);
    }
  }
  await vscode.commands.executeCommand("setContext", "agendo.loading", true);
  await vscode.commands.executeCommand("setContext", "agendo.codeScanning.loading", true);
  await repository.refresh();
  // Refresh every root context so each child provider's cache is populated.
  for (const ctx of registry.getContexts()) {
    await ctx.repository.refresh();
  }
  if (activeRootId) {
    const activeChild = treeProvider.getChildProvider(activeRootId);
    if (activeChild) {
      activeChild.markLoaded();
    }
    const activeScanningChild = scanningTreeProvider.getChildProvider(activeRootId);
    if (activeScanningChild) {
      activeScanningChild.markLoaded();
    }
  }
  await vscode.commands.executeCommand("setContext", "agendo.loading", false);
  await vscode.commands.executeCommand("setContext", "agendo.codeScanning.loading", false);

  // Only offer review if a newer bundle remains available after provisioning.
  // Don't block activation on dismissal of a notification.
  if (get(Settings.SkillUpdateCheck)) {
    void promptForSkillUpdate(context, skill);
    void promptForCanvasUpdate(context, canvas);
  }
}

export async function prepareBundledComponents(
  components: ReadonlyArray<readonly [name: string, prepare: () => Promise<unknown>]>,
): Promise<void> {
  await Promise.all(
    components.map(async ([name, prepare]) => {
      try {
        await prepare();
      } catch (error) {
        out`Could not prepare the bundled Agendo ${name}: ${String(error)}`;
      }
    }),
  );
}

export async function promptForSkillUpdate(
  context: vscode.ExtensionContext,
  skill: SkillManager,
): Promise<void> {
  await promptForBundledUpdate(
    context,
    skill,
    "skill",
    SKILL_NOTIFIED_VERSION_KEY,
    Command.ManageSkill,
  );
}

export async function promptForCanvasUpdate(
  context: vscode.ExtensionContext,
  canvas: CanvasManager,
): Promise<void> {
  await promptForBundledUpdate(
    context,
    canvas,
    "canvas",
    CANVAS_NOTIFIED_VERSION_KEY,
    Command.ManageCanvas,
  );
}

async function promptForBundledUpdate(
  context: vscode.ExtensionContext,
  manager: Pick<SkillManager | CanvasManager, "getStatus">,
  name: string,
  notifiedKey: string,
  manageCommand: Command,
): Promise<void> {
  try {
    const { updateAvailable, bundledVersion, installedVersion } = await manager.getStatus();
    if (!updateAvailable || !bundledVersion) return;
    const notified = await getNotifiedBundledVersion(context, notifiedKey).catch(() => undefined);
    if (notified === bundledVersion) return;

    const updateButton = "Review Versions";
    const result = await vscode.window.showInformationMessage(
      `Agendo ${name}: installed v${installedVersion}; bundled v${bundledVersion} (included in this extension) is newer. GitHub/source has not been checked.`,
      updateButton,
    );
    await recordNotifiedBundledVersion(context, notifiedKey, bundledVersion).catch(() => {});
    if (result === updateButton) {
      await vscode.commands.executeCommand(manageCommand);
    }
  } catch {
    // Non-critical: don't surface notification failures.
  }
}

export function deactivate() {
  out`${Settings.Identifier} deactivated`;
}
