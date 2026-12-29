import * as assert from "node:assert";
import * as vscode from "vscode";
import { Command } from "../commands";
import { Settings } from "../configuration";
import { normalizeBoardStatusOrder } from "../todos/boardViewProvider";
import type { BoardViewProvider } from "../todos/boardViewProvider";
import type { ConfigService } from "../todos/configService";
import { SettingsService } from "../todos/settingsService";
import type { TodoRepository } from "../todos/todoRepository";
import type { TodoStatus } from "../todos/todoModel";
import type { TodoTreeProvider } from "../todos/todoTreeProvider";

type BoardProviderFake = BoardViewProvider & {
  getHiddenStatusesCalls: Array<{ scope: string; statuses: string[] }>;
  setStatusVisibilityCalls: Array<{ scope: string; status: string; visible: boolean }>;
  handleCanvasMessageCalls: Array<{ scope: string; message: unknown }>;
  refreshCalls: number;
  snapshot: Record<string, unknown>;
};

function boardProviderFake(scope: "todos" | "code-scanning"): BoardProviderFake {
  const getHiddenStatusesCalls: Array<{ scope: string; statuses: string[] }> = [];
  const setStatusVisibilityCalls: Array<{ scope: string; status: string; visible: boolean }> = [];
  const handleCanvasMessageCalls: Array<{ scope: string; message: unknown }> = [];
  const snapshot: Record<string, unknown> = {
    cardFields: [
      { field: "id", visible: true }, { field: "key", visible: true },
      { field: "priority", visible: true }, { field: "group", visible: true },
      { field: "blocked", visible: true }, { field: "tags", visible: true },
      { field: "createdAt", visible: false }, { field: "updatedAt", visible: false },
    ],
  };
  return {
    getHiddenStatusesCalls,
    setStatusVisibilityCalls,
    handleCanvasMessageCalls,
    snapshot,
    getHiddenStatuses: () => {
      const statuses = Array.isArray(snapshot.hiddenStatuses)
        ? (snapshot.hiddenStatuses as string[])
        : [];
      getHiddenStatusesCalls.push({ scope, statuses: [...statuses] });
      return [...statuses];
    },
    getStatusOrderPreference: () =>
      Array.isArray(snapshot.statusOrder)
        ? [...(snapshot.statusOrder as string[])]
        : [...normalizeBoardStatusOrder([])],
    setStatusVisibility: async (_status: unknown, visible: unknown) => {
      setStatusVisibilityCalls.push({ scope, status: String(_status), visible: Boolean(visible) });
      return true;
    },
    refresh: () => {},
    getSnapshot: () => ({ scope, ...snapshot }),
    handleCanvasMessage: async (message: unknown) => {
      handleCanvasMessageCalls.push({ scope, message });
      // Mirror the provider's validated persistence so the service can
      // confirm the write took effect.
      const msg = message as Record<string, unknown>;
      switch (msg.type) {
        case "setCardDensity": snapshot.cardDensity = msg.density; break;
        case "setBoardSort": snapshot.sort = msg.sort; break;
        case "setDescriptionPreview": snapshot.descriptionPreview = msg.descriptionPreview; break;
        case "setHideEmptyColumns": snapshot.hideEmptyColumns = msg.enabled; break;
        case "setMetadataLabels": snapshot.showMetadataLabels = msg.enabled; break;
        case "setDateFormat": snapshot.dateFormat = msg.dateFormat; break;
        case "setTagLimit": snapshot.tagLimit = msg.tagLimit; break;
        case "setTitleWrapping": snapshot.titleWrapping = msg.titleWrapping; break;
        case "setMissingValueBehavior": snapshot.missingValueBehavior = msg.missingValueBehavior; break;
        case "setCardAccent": snapshot.cardAccent = msg.cardAccent; break;
        case "setColumnWidth": snapshot.columnWidth = msg.columnWidth; break;
        case "setTerminalCardLimit": snapshot.terminalCardLimit = msg.terminalCardLimit; break;
        case "setGrouping": snapshot.grouping = msg.grouping; break;
        case "setColumnSort": snapshot.columnSorts = { ...(snapshot.columnSorts as object), [String(msg.status)]: msg.columnSort }; break;
        case "setWipLimit": snapshot.wipLimits = { ...(snapshot.wipLimits as object), [String(msg.status)]: msg.limit }; break;
        // The provider normalizes before persisting; mirror that so a rejected
        // reorder leaves the previous order intact.
        case "reorderStatuses":
          if (Array.isArray(msg.statuses) && msg.statuses.every((s) => typeof s === "string")) {
            snapshot.statusOrder = normalizeBoardStatusOrder(
              msg.statuses as unknown as readonly TodoStatus[],
            );
          }
          break;
        default: break;
      }
    },
    open: () => {},
    dispose: () => {},
    sendSnapshot: () => {},
  } as unknown as BoardProviderFake;
}

type ConfigFake = ConfigService & {
  writeConfigFileCalls: number;
  applyGitignoreCalls: number;
};

function configFake(root = "docs/todos", hasRoot = true): ConfigFake {
  let writeConfigFileCalls = 0;
  let applyGitignoreCalls = 0;
  const config: any = {
    root,
    gitignored: true,
    backloggedFolder: "backlog",
    cancelledFolder: "cancelled",
    completedFolder: "completed",
    viewMode: "preview",
    getRootUri: () => (hasRoot ? vscode.Uri.file("/workspace") : undefined),
    getWorkspaceFolder: () => ({
      uri: vscode.Uri.file("/workspace"),
      name: "workspace",
      index: 0,
    }),
    get writeConfigFileCalls() {
      return writeConfigFileCalls;
    },
    get applyGitignoreCalls() {
      return applyGitignoreCalls;
    },
    writeConfigFile: async () => {
      writeConfigFileCalls++;
    },
    applyGitignore: async () => {
      applyGitignoreCalls++;
    },
  };
  return config as unknown as ConfigFake;
}

type RepositoryFake = TodoRepository & { refreshCalls: number };
function repositoryFake(): RepositoryFake {
  let refreshCalls = 0;
  const repo: any = {
    get refreshCalls() {
      return refreshCalls;
    },
    refresh: async () => {
      refreshCalls++;
    },
    getTodos: () => [],
    getDependencyGraph: () => ({ blockedBy: new Map(), blocking: new Map() }),
    onDidChange: () => new vscode.Disposable(() => {}),
  };
  return repo as unknown as RepositoryFake;
}

type TreeProviderFake = TodoTreeProvider & { refreshCalls: number };
function treeProviderFake(): TreeProviderFake {
  let refreshCalls = 0;
  const provider: any = {
    get refreshCalls() {
      return refreshCalls;
    },
    refresh: () => {
      refreshCalls++;
    },
  };
  return provider as unknown as TreeProviderFake;
}

interface ServiceHarness {
  service: SettingsService;
  config: ConfigFake;
  board: BoardProviderFake;
  scanning: BoardProviderFake;
  repository: RepositoryFake;
  treeProvider: TreeProviderFake;
  scanningTreeProvider: TreeProviderFake;
  setCalls: Array<{ key: string; value: unknown }>;
  setDefaultCalls: Array<{ key: string; value: unknown }>;
  executeCommandCalls: Array<{ command: string; args: unknown[] }>;
}

function makeService(
  overrides: Partial<{
    config: ConfigFake;
    board: BoardProviderFake;
    scanning: BoardProviderFake;
    repository: RepositoryFake;
    treeProvider: TreeProviderFake;
    scanningTreeProvider: TreeProviderFake;
    globalValues: Record<string, unknown>;
    beforeSet: () => PromiseLike<void>;
    getSkillStatus: () => Promise<unknown>;
    getCanvasStatus: () => Promise<unknown>;
  }> = {},
): ServiceHarness {
  const config = overrides.config ?? configFake();
  const board = overrides.board ?? boardProviderFake("todos");
  const scanning = overrides.scanning ?? boardProviderFake("code-scanning");
  const repository = overrides.repository ?? repositoryFake();
  const treeProvider = overrides.treeProvider ?? treeProviderFake();
  const scanningTreeProvider = overrides.scanningTreeProvider ?? treeProviderFake();
  const setCalls: Array<{ key: string; value: unknown }> = [];
  const setDefaultCalls: Array<{ key: string; value: unknown }> = [];
  const executeCommandCalls: Array<{ command: string; args: unknown[] }> = [];
  const globalValues = overrides.globalValues ?? {};
  const values: Record<string, unknown> = {};

  Object.defineProperty(vscode.workspace, "getConfiguration", {
    configurable: true,
    value: () => ({
      inspect: (key: string) => ({ globalValue: globalValues[key] }),
      get: <T>(_key: string) => undefined as unknown as T,
      update: () => Promise.resolve(),
    }),
  });

  const service = new SettingsService({
    get: <T>(key: string) => values[key] as unknown as T,
    set: async (key: string, value: unknown) => {
      if (overrides.beforeSet) {
        await overrides.beforeSet();
      }
      values[key] = value;
      setCalls.push({ key, value });
    },
    setDefault: async (key: string, value: unknown) => {
      setDefaultCalls.push({ key, value });
    },
    executeCommand: async (command: string, ...args: unknown[]) => {
      executeCommandCalls.push({ command, args });
      return undefined;
    },
    config,
    boardViewProvider: board,
    scanningBoardViewProvider: scanning,
    repository,
    treeProvider,
    scanningTreeProvider,
    extensionVersion: "0.3.0",
    getSkillStatus: overrides.getSkillStatus ?? (async () => ({ installed: true }) as unknown),
    getCanvasStatus: overrides.getCanvasStatus ?? (async () => ({ installed: true }) as unknown),
  });

  return {
    service,
    config,
    board,
    scanning,
    repository,
    treeProvider,
    scanningTreeProvider,
    setCalls,
    setDefaultCalls,
    executeCommandCalls,
  };
}

suite("settings service", () => {
  let configurationDescriptor: PropertyDescriptor | undefined;
  setup(() => {
    configurationDescriptor = Object.getOwnPropertyDescriptor(vscode.workspace, "getConfiguration");
  });
  teardown(() => {
    if (configurationDescriptor) {
      Object.defineProperty(vscode.workspace, "getConfiguration", configurationDescriptor);
    } else {
      Reflect.deleteProperty(vscode.workspace, "getConfiguration");
    }
  });

  test("rejects unsupported board scope without executing a command", async () => {
    const { service, executeCommandCalls } = makeService();
    await assert.rejects(service.handleSettingsAction({ action: "open-board", scope: "unknown" }));
    assert.deepStrictEqual(executeCommandCalls, []);
  });

  test("lifecycle folder settings must remain readable by the shared canvas loader", async () => {
    for (const action of [
      "set-backlogged-folder",
      "set-cancelled-folder",
      "set-completed-folder",
    ]) {
      const { service, setCalls } = makeService();
      for (const value of [
        "nested/folder",
        "folder with spaces",
        "../outside",
        ".",
        "..",
        "C:\\temp",
      ]) {
        await assert.rejects(service.handleSettingsAction({ action, value }));
      }
      assert.strictEqual(setCalls.length, 0);
      await service.handleSettingsAction({ action, value: " archived-todos " });
      assert.strictEqual(setCalls[0].value, "archived-todos");
    }
  });

  test("source preferences reject credential-bearing or ambiguous URLs before writing", async () => {
    const { service, setCalls } = makeService();
    for (const action of ["set-skill-update-source", "set-canvas-update-source"]) {
      for (const value of [
        "https://user:password@example.com/source",
        "https://example.com/source?key=value",
        "https://example.com/source#fragment",
      ]) {
        await assert.rejects(service.handleSettingsAction({ action, value }));
      }
    }
    assert.deepStrictEqual(setCalls, []);
  });

  test("rejects unknown action without writing", async () => {
    const { service, setCalls } = makeService();
    await assert.rejects(service.handleSettingsAction({ action: "bogus" }));
    assert.strictEqual(setCalls.length, 0);
  });

  test("successful mutation returns success:true so the canvas reloads", async () => {
    const { service } = makeService();
    const result = await service.handleSettingsAction({ action: "set-view-mode", value: "canvas" });
    assert.deepStrictEqual(result, { success: true });
  });

  test("type mismatches raise TypeError without writing settings", async () => {
    const { service, setCalls } = makeService();
    for (const payload of [
      { action: 123 },
      { action: "open-board", scope: 123 },
      { action: "set-sort-by-date", value: "true" },
    ]) {
      await assert.rejects(service.handleSettingsAction(payload), TypeError);
    }
    assert.deepStrictEqual(setCalls, []);
  });

  test("tree refreshes wait for the asynchronous settings write", async () => {
    let release!: () => void;
    const pendingWrite = new Promise<void>((resolve) => {
      release = resolve;
    });
    const { service, treeProvider, scanningTreeProvider, setCalls } = makeService({
      beforeSet: () => pendingWrite,
    });
    const result = service.handleSettingsAction({ action: "set-group-by", value: "priority" });
    try {
      assert.strictEqual(treeProvider.refreshCalls, 0);
      assert.strictEqual(scanningTreeProvider.refreshCalls, 0);
      assert.deepStrictEqual(setCalls, []);
    } finally {
      release();
      await result;
    }
    assert.deepStrictEqual(setCalls, [{ key: "groupBy", value: "priority" }]);
    assert.strictEqual(treeProvider.refreshCalls, 1);
    assert.strictEqual(scanningTreeProvider.refreshCalls, 1);
  });

  test("relative paths preserve supplementary Unicode and reject embedded controls", async () => {
    const { service, setCalls } = makeService();
    for (const value of ["docs/\u{1F680}/\u0000todos", "docs/\u001ftodos", "docs/\ttodos"]) {
      await assert.rejects(service.handleSettingsAction({ action: "set-root", value }));
    }
    assert.deepStrictEqual(setCalls, []);
    const value = "docs/\u{1F680}/todos";
    await service.handleSettingsAction({ action: "set-root", value });
    assert.deepStrictEqual(setCalls, [{ key: "root", value }]);
  });

  test("rejects non-object payload", async () => {
    const { service } = makeService();
    await assert.rejects(service.handleSettingsAction("not-an-object"));
    await assert.rejects(service.handleSettingsAction([1, 2]));
  });

  test("open-extension-settings executes workbench settings command", async () => {
    const { service, executeCommandCalls } = makeService();
    await service.handleSettingsAction({ action: "open-extension-settings" });
    assert.deepStrictEqual(executeCommandCalls, [
      { command: "workbench.action.openSettings", args: ["@ext:jakemorgeson.agendo"] },
    ]);
  });

  test("open-board executes OpenBoard for todos scope", async () => {
    const { service, executeCommandCalls } = makeService();
    await service.handleSettingsAction({ action: "open-board", scope: "todos" });
    assert.deepStrictEqual(executeCommandCalls, [{ command: Command.OpenBoard, args: [] }]);
  });

  test("open-board executes CodeScanningOpenBoard for code-scanning scope", async () => {
    const { service, executeCommandCalls } = makeService();
    await service.handleSettingsAction({ action: "open-board", scope: "code-scanning" });
    assert.deepStrictEqual(executeCommandCalls, [
      { command: Command.CodeScanningOpenBoard, args: [] },
    ]);
  });

  test("open-tree executes extension view command", async () => {
    const { service, executeCommandCalls } = makeService();
    await service.handleSettingsAction({ action: "open-tree" });
    assert.deepStrictEqual(executeCommandCalls, [
      { command: "workbench.view.extension.agendo", args: [] },
    ]);
  });

  test("check-source/install executes ManageSkill/ManageCanvas and validates component", async () => {
    const { service, executeCommandCalls } = makeService();
    assert.deepStrictEqual(
      await service.handleSettingsAction({ action: "check-source", component: "skill" }),
      { success: true },
    );
    assert.deepStrictEqual(executeCommandCalls, [{ command: Command.ManageSkill, args: [] }]);
    assert.deepStrictEqual(
      await service.handleSettingsAction({ action: "install", component: "canvas" }),
      { success: true },
    );
    assert.deepStrictEqual(executeCommandCalls, [
      { command: Command.ManageSkill, args: [] },
      { command: Command.ManageCanvas, args: [] },
    ]);
    await assert.rejects(
      service.handleSettingsAction({ action: "check-source", component: "bogus" }),
    );
    assert.strictEqual(executeCommandCalls.length, 2);
  });

  test("check-components checks versions and lets Settings reload the status", async () => {
    const { service, executeCommandCalls } = makeService();
    assert.deepStrictEqual(await service.handleSettingsAction({ action: "check-components" }), {
      success: true,
    });
    assert.deepStrictEqual(executeCommandCalls, [{ command: Command.RefreshComponents, args: [] }]);
  });

  test("install-bundled routes to EnableSkill/InstallCanvas and validates component", async () => {
    const { service, executeCommandCalls } = makeService();
    await service.handleSettingsAction({ action: "install-bundled", component: "skill" });
    await service.handleSettingsAction({ action: "install-bundled", component: "canvas" });
    assert.deepStrictEqual(executeCommandCalls, [
      { command: Command.EnableSkill, args: [] },
      { command: Command.InstallCanvas, args: [] },
    ]);
    await assert.rejects(service.handleSettingsAction({ action: "install-bundled" }));
    await assert.rejects(
      service.handleSettingsAction({ action: "install-bundled", component: "bogus" }),
    );
    assert.strictEqual(executeCommandCalls.length, 2);
  });

  test("install-source routes to UpdateSkill/UpdateCanvas and validates component", async () => {
    const { service, executeCommandCalls } = makeService();
    await service.handleSettingsAction({ action: "install-source", component: "skill" });
    await service.handleSettingsAction({ action: "install-source", component: "canvas" });
    assert.deepStrictEqual(executeCommandCalls, [
      { command: Command.UpdateSkill, args: [] },
      { command: Command.UpdateCanvas, args: [] },
    ]);
    await assert.rejects(service.handleSettingsAction({ action: "install-source" }));
    assert.strictEqual(executeCommandCalls.length, 2);
  });

  test("set-default-update-check requires boolean and writes the global setting", async () => {
    const { service, setCalls, setDefaultCalls } = makeService();
    await assert.rejects(
      service.handleSettingsAction({ action: "set-default-update-check", value: "yes" }),
    );
    assert.strictEqual(setDefaultCalls.length, 0);

    await service.handleSettingsAction({ action: "set-default-update-check", value: false });
    assert.deepStrictEqual(setDefaultCalls, [{ key: "skillUpdateCheck", value: false }]);
    assert.strictEqual(setCalls.length, 0);
  });

  test("set-show-ask-agent requires boolean and writes the global default", async () => {
    const { service, setCalls, setDefaultCalls } = makeService();
    for (const value of ["yes", 1, null]) {
      await assert.rejects(
        service.handleSettingsAction({ action: "set-show-ask-agent", value }),
      );
    }
    assert.strictEqual(setDefaultCalls.length, 0);

    await service.handleSettingsAction({ action: "set-show-ask-agent", value: false });
    assert.deepStrictEqual(setDefaultCalls, [{ key: "canvas.showAskAgent", value: false }]);
    assert.strictEqual(setCalls.length, 0);

    await service.handleSettingsAction({ action: "set-show-ask-agent", value: true });
    assert.deepStrictEqual(setDefaultCalls, [
      { key: "canvas.showAskAgent", value: false },
      { key: "canvas.showAskAgent", value: true },
    ]);
  });

  test("MCP result format reads and writes the shared global setting", async () => {
    const { service, setCalls, setDefaultCalls } = makeService({
      globalValues: { [Settings.McpResultFormat]: "json" },
    });
    assert.strictEqual((await service.getSettingsInfo()).defaults.mcpResultFormat, "json");
    await assert.rejects(
      service.handleSettingsAction({ action: "set-mcp-result-format", value: "yaml" }),
      /must be TOON or JSON/,
    );
    assert.strictEqual(setDefaultCalls.length, 0);
    await service.handleSettingsAction({ action: "set-mcp-result-format", value: "toon" });
    await service.handleSettingsAction({ action: "set-mcp-result-format", value: "json" });
    assert.deepStrictEqual(setDefaultCalls, [
      { key: Settings.McpResultFormat, value: "toon" },
      { key: Settings.McpResultFormat, value: "json" },
    ]);
    assert.strictEqual(setCalls.length, 0);
  });

  test("set-view-mode validates enum and writes workspace setting", async () => {
    const { service, setCalls } = makeService();
    await assert.rejects(service.handleSettingsAction({ action: "set-view-mode", value: "bogus" }));
    assert.strictEqual(setCalls.length, 0);

    await service.handleSettingsAction({ action: "set-view-mode", value: "canvas" });
    assert.deepStrictEqual(setCalls, [{ key: "viewMode", value: "canvas" }]);
  });

  test("canvas exposes and updates session and MCP diagnostic workspace settings", async () => {
    const { service, setCalls } = makeService();
    await service.handleSettingsAction({ action: "set-sessions-enabled", value: false });
    await service.handleSettingsAction({ action: "set-mcp-problems-enabled", value: false });
    assert.deepStrictEqual(setCalls, [
      { key: Settings.SessionsEnabled, value: false },
      { key: Settings.McpProblemsEnabled, value: false },
    ]);
    await assert.rejects(
      service.handleSettingsAction({ action: "set-mcp-problems-enabled", value: "no" }),
    );
  });

  test("set-group-by validates enum and retains scope fallback for old links", async () => {
    const { service, setCalls } = makeService();
    await assert.rejects(service.handleSettingsAction({ action: "set-group-by", value: "bogus" }));
    assert.strictEqual(setCalls.length, 0);

    // "epic" is a valid board grouping value but not a valid groupBy mode;
    // the catalog's per-setting enum domain must reject it.
    await assert.rejects(
      service.handleSettingsAction({ action: "set-group-by", value: "epic" }),
      /Invalid groupBy mode: epic/,
    );
    assert.strictEqual(setCalls.length, 0);

    await service.handleSettingsAction({ action: "set-group-by", value: "priority" });
    assert.deepStrictEqual(setCalls, [{ key: "groupBy", value: "priority" }]);

    // scope fallback for old links when value absent
    await service.handleSettingsAction({ action: "set-group-by", scope: "none" });
    assert.deepStrictEqual(setCalls, [
      { key: "groupBy", value: "priority" },
      { key: "groupBy", value: "none" },
    ]);

    // malformed provided value rejected, no fallback
    await assert.rejects(
      service.handleSettingsAction({ action: "set-group-by", value: 123 }),
      TypeError,
    );
    assert.strictEqual(setCalls.length, 2);
  });

  test("set-sort-by-date requires boolean, not string", async () => {
    const { service, setCalls } = makeService();
    await assert.rejects(
      service.handleSettingsAction({ action: "set-sort-by-date", value: "true" }),
    );
    assert.strictEqual(setCalls.length, 0);

    await service.handleSettingsAction({ action: "set-sort-by-date", value: true });
    assert.deepStrictEqual(setCalls, [{ key: "sortByDate", value: true }]);
  });

  test("set-code-scanning-sort-by-date requires boolean", async () => {
    const { service, setCalls } = makeService();
    await assert.rejects(
      service.handleSettingsAction({
        action: "set-code-scanning-sort-by-date",
        value: 1,
      }),
    );
    assert.strictEqual(setCalls.length, 0);
  });

  test("set-root requires relative path and writes workspace + refreshes", async () => {
    const { service, setCalls, config, repository, treeProvider } = makeService();
    await assert.rejects(service.handleSettingsAction({ action: "set-root", value: "/abs" }));
    await assert.rejects(service.handleSettingsAction({ action: "set-root", value: "../x" }));
    await assert.rejects(service.handleSettingsAction({ action: "set-root", value: "./x" }));
    await assert.rejects(service.handleSettingsAction({ action: "set-root", value: "C:\\foo" }));
    await assert.rejects(service.handleSettingsAction({ action: "set-root", value: "   " }));
    assert.strictEqual(setCalls.length, 0);

    await service.handleSettingsAction({ action: "set-root", value: "docs/todos" });
    await service.handleSettingsAction({ action: "set-root", value: "a/b" });
    assert.deepStrictEqual(setCalls, [
      { key: "root", value: "docs/todos" },
      { key: "root", value: "a/b" },
    ]);
    assert.strictEqual(config.writeConfigFileCalls, 2);
    assert.strictEqual(repository.refreshCalls, 2);
    assert.strictEqual(treeProvider.refreshCalls, 0);
  });

  test("set-gitignored writes workspace and applies gitignore", async () => {
    const { service, setCalls, config } = makeService();
    await service.handleSettingsAction({ action: "set-gitignored", value: false });
    assert.deepStrictEqual(setCalls, [{ key: "gitignoreTodos", value: false }]);
    assert.strictEqual(config.applyGitignoreCalls, 1);
  });

  test("set-default-root writes global (setDefault), not workspace", async () => {
    const { service, setCalls, setDefaultCalls } = makeService();
    await service.handleSettingsAction({ action: "set-default-root", value: "docs/todos" });
    assert.deepStrictEqual(setDefaultCalls, [{ key: "root", value: "docs/todos" }]);
    assert.strictEqual(setCalls.length, 0);
  });

  test("set-default-priority validates enum and writes global", async () => {
    const { service, setDefaultCalls } = makeService();
    await assert.rejects(
      service.handleSettingsAction({ action: "set-default-priority", value: "p4" }),
    );
    assert.strictEqual(setDefaultCalls.length, 0);

    await service.handleSettingsAction({ action: "set-default-priority", value: "p1" });
    assert.deepStrictEqual(setDefaultCalls, [{ key: "defaultPriority", value: "p1" }]);
  });

  test("set-default-preview validates enum and writes global", async () => {
    const { service, setDefaultCalls } = makeService();
    await assert.rejects(
      service.handleSettingsAction({ action: "set-default-preview", value: "bogus" }),
    );
    assert.strictEqual(setDefaultCalls.length, 0);

    await service.handleSettingsAction({ action: "set-default-preview", value: "editor" });
    assert.deepStrictEqual(setDefaultCalls, [{ key: "viewMode", value: "editor" }]);
  });

  test("set-board-status-visibility isolates scopes and validates", async () => {
    const { service, board, scanning } = makeService();
    await assert.rejects(
      service.handleSettingsAction({
        action: "set-board-status-visibility",
        value: true,
        scope: "bogus",
        status: "pending",
      }),
    );
    await assert.rejects(
      service.handleSettingsAction({
        action: "set-board-status-visibility",
        value: true,
        scope: "todos",
        status: "bogus",
      }),
    );
    await assert.rejects(
      service.handleSettingsAction({
        action: "set-board-status-visibility",
        value: "yes",
        scope: "todos",
        status: "pending",
      }),
    );

    await service.handleSettingsAction({
      action: "set-board-status-visibility",
      value: false,
      scope: "todos",
      status: "cancelled",
    });
    await service.handleSettingsAction({
      action: "set-board-status-visibility",
      value: true,
      scope: "code-scanning",
      status: "completed",
    });

    assert.deepStrictEqual(board.setStatusVisibilityCalls, [
      { scope: "todos", status: "cancelled", visible: false },
    ]);
    assert.deepStrictEqual(scanning.setStatusVisibilityCalls, [
      { scope: "code-scanning", status: "completed", visible: true },
    ]);
  });

  test("set-section-order validates status and order", async () => {
    const { service } = makeService();
    await assert.rejects(
      service.handleSettingsAction({ action: "set-section-order", status: "bogus", order: ["criteria"] }),
    );
    await assert.rejects(
      service.handleSettingsAction({ action: "set-section-order", status: "pending", order: "criteria" }),
    );
    await assert.rejects(
      service.handleSettingsAction({ action: "set-section-order", status: "pending", order: [1, 2] }),
    );
    await assert.rejects(service.handleSettingsAction({ action: "set-section-order", status: "pending" }));
  });

  test("set-section-order persists a normalized per-status order", async () => {
    const { service, setCalls } = makeService();
    await service.handleSettingsAction({
      action: "set-section-order",
      status: "pending",
      order: ["work-log", "criteria"],
    });
    assert.strictEqual(setCalls.length, 1);
    assert.strictEqual(setCalls[0].key, Settings.CanvasSectionOrder);
    // Normalized: the two saved sections keep their order, the rest fill in.
    assert.deepStrictEqual(setCalls[0].value, {
      pending: ["work-log", "criteria", "scanner", "description", "triage", "deps", "resume"],
    });
  });

  test("set-section-order keeps statuses independent", async () => {
    const { service } = makeService();
    await service.handleSettingsAction({
      action: "set-section-order",
      status: "pending",
      order: ["work-log", "criteria", "scanner", "description", "triage", "deps", "resume"],
    });
    await service.handleSettingsAction({
      action: "set-section-order",
      status: "completed",
      order: ["resume", "description"],
    });
    const orders = service.getSectionOrders();
    assert.deepStrictEqual(orders.pending, [
      "work-log",
      "criteria",
      "scanner",
      "description",
      "triage",
      "deps",
      "resume",
    ]);
    assert.deepStrictEqual(orders.completed, [
      "resume",
      "description",
      "scanner",
      "work-log",
      "criteria",
      "triage",
      "deps",
    ]);
  });

  test("getSectionOrders skips malformed entries", () => {
    const { service } = makeService();
    // Seed the backing store with a mix of valid and malformed entries.
    (service as unknown as { get: (key: string) => unknown }).get = (key: string) =>
      key === Settings.CanvasSectionOrder
        ? {
            pending: ["work-log"],
            bogus: ["criteria"],
            ready: "not-an-array",
            completed: [1, 2],
          }
        : undefined;
    const orders = service.getSectionOrders();
    assert.deepStrictEqual(orders, { pending: ["work-log"] });
  });

  test("board preference actions route to the provider for the requested scope", async () => {
    const { service, board, scanning } = makeService();
    for (const scope of ["todos", "code-scanning"] as const) {
      const provider = scope === "todos" ? board : scanning;
      provider.snapshot.cardDensity = scope === "todos" ? "compact" : "spacious";
      await service.handleSettingsAction({
        action: "set-board-card-density",
        value: "spacious",
        scope,
      });
      assert.deepStrictEqual(provider.handleCanvasMessageCalls.map((c) => c.message), [
        { type: "setCardDensity", density: "spacious" },
      ]);
      assert.strictEqual(provider.handleCanvasMessageCalls[0].scope, scope);
    }
    // The other scope's provider was untouched.
    assert.strictEqual(board.handleCanvasMessageCalls.length, 1);
    assert.strictEqual(scanning.handleCanvasMessageCalls.length, 1);
  });

  test("board preference writes are rejected when the provider does not apply them", async () => {
    const { service, scanning } = makeService();
    // The fake mirrors every message, so make it reject one value.
    scanning.handleCanvasMessage = async (message: unknown) => {
      scanning.handleCanvasMessageCalls.push({ scope: "code-scanning", message });
      if ((message as { sort?: string }).sort !== "priority") return;
      scanning.snapshot.sort = "priority";
    };
    await assert.rejects(
      service.handleSettingsAction({ action: "set-board-sort", value: "title", scope: "code-scanning" }),
      /not applied to the code-scanning board/,
    );
  });

  test("board preference actions validate the scope and enum values", async () => {
    const { service, board } = makeService();
    await assert.rejects(
      service.handleSettingsAction({ action: "set-board-card-density", value: "compact" }),
      /Missing or invalid string setting: scope/,
    );
    await assert.rejects(
      service.handleSettingsAction({ action: "set-board-card-density", value: "huge", scope: "todos" }),
      /Invalid card density/,
    );
    await assert.rejects(
      service.handleSettingsAction({ action: "set-board-hide-empty-columns", value: "yes", scope: "todos" }),
      /Missing or invalid boolean setting/,
    );
    await assert.rejects(
      service.handleSettingsAction({ action: "set-board-card-field-visibility", field: "nope", value: true, scope: "todos" }),
      /Invalid card field/,
    );
    await assert.rejects(
      service.handleSettingsAction({ action: "set-board-wip-limit", status: "bogus", limit: 1, scope: "todos" }),
      /Invalid status/,
    );
    await assert.rejects(
      service.handleSettingsAction({ action: "set-board-wip-limit", status: "pending", limit: "3", scope: "todos" }),
      /Invalid WIP limit/,
    );
    await assert.rejects(
      service.handleSettingsAction({ action: "set-board-card-field-order", fields: "id", scope: "todos" }),
      /Missing or invalid card field order/,
    );
    assert.strictEqual(board.handleCanvasMessageCalls.length, 0);
  });

  test("statusOrder is exposed per scope from the provider's persisted order", async () => {
    const { service, board, scanning } = makeService();
    board.getStatusOrderPreference = () => ["ready", "pending", "in-progress", "backlogged", "completed", "cancelled"];
    scanning.getStatusOrderPreference = () => ["pending", "backlogged", "ready", "in-progress", "completed", "cancelled"];

    const info = await service.getSettingsInfo();
    assert.deepStrictEqual(info.boards[0].statusOrder, [
      "ready", "pending", "in-progress", "backlogged", "completed", "cancelled",
    ]);
    assert.deepStrictEqual(info.boards[1].statusOrder, [
      "pending", "backlogged", "ready", "in-progress", "completed", "cancelled",
    ]);
    // Distinctly scoped: each scope reads only its own provider.
    assert.notDeepStrictEqual(info.boards[0].statusOrder, info.boards[1].statusOrder);
  });

  test("statusOrder falls back to the default order when nothing is persisted", async () => {
    const { service } = makeService();
    const info = await service.getSettingsInfo();
    for (const board of info.boards) {
      assert.deepStrictEqual(board.statusOrder, normalizeBoardStatusOrder([]));
    }
  });

  test("set-board-status-order persists the normalized order and rerenders", async () => {
    const { service, board, scanning } = makeService();
    await service.handleSettingsAction({
      action: "set-board-status-order",
      statuses: ["ready", "pending", "in-progress", "backlogged", "completed", "cancelled"],
      scope: "todos",
    });
    assert.deepStrictEqual(board.snapshot.statusOrder, normalizeBoardStatusOrder([
      "ready", "pending", "in-progress", "backlogged", "completed", "cancelled",
    ]));
    // The other scope is untouched.
    assert.deepStrictEqual(scanning.getStatusOrderPreference(), normalizeBoardStatusOrder([]));
    const info = await service.getSettingsInfo();
    assert.deepStrictEqual(info.boards[0].statusOrder, [
      "ready", "pending", "in-progress", "backlogged", "completed", "cancelled",
    ]);
    assert.deepStrictEqual(info.boards[1].statusOrder, normalizeBoardStatusOrder([]));
  });

  test("a rejected status reorder is not reported as success", async () => {
    const { service, board } = makeService();
    // The provider silently rejects an invalid status id; the stored order
    // stays at the previous value.
    board.handleCanvasMessage = async () => {};
    await assert.rejects(
      service.handleSettingsAction({
        action: "set-board-status-order",
        statuses: ["ready", "not-a-status", "pending"],
        scope: "todos",
      }),
      /set-board-status-order was not applied to the todos board/,
    );
    assert.deepStrictEqual(board.snapshot.statusOrder, undefined);
  });

  test("set-board-status-order accepts a partial order and normalizes it", async () => {
    const { service, board } = makeService();
    await service.handleSettingsAction({
      action: "set-board-status-order",
      statuses: ["completed", "pending"],
      scope: "todos",
    });
    assert.deepStrictEqual(board.snapshot.statusOrder, normalizeBoardStatusOrder(["completed", "pending"]));
  });

  test("board preference values rerender from the provider snapshot", async () => {
    const { service } = makeService();
    await service.handleSettingsAction({ action: "set-board-sort", value: "priority", scope: "todos" });
    const info = await service.getSettingsInfo();
    assert.strictEqual(info.boards[0].sort, "priority");
    assert.strictEqual(info.boards[1].sort, "default");
  });

  test("getSettingsInfo boards reflect per-scope persisted hidden statuses", async () => {
    const { service, board, scanning } = makeService();
    board.snapshot.hiddenStatuses = ["cancelled"];
    board.snapshot.cardFields = [{ field: "id", label: "Agendo ID", visible: true }];
    scanning.snapshot.hiddenStatuses = ["completed", "cancelled"];
    scanning.snapshot.cardFields = [{ field: "id", label: "Agendo ID", visible: false }];

    const info = await service.getSettingsInfo();
    assert.strictEqual(info.boards.length, 2);
    assert.deepStrictEqual(
      info.boards.map((b) => [b.scope, b.hiddenStatuses]),
      [
        ["todos", ["cancelled"]],
        ["code-scanning", ["completed", "cancelled"]],
      ],
    );
    assert.deepStrictEqual(info.boards[0].hiddenCardFields, []);
    assert.deepStrictEqual(info.boards[1].hiddenCardFields, ["id"]);
  });

  test("every cataloged board preference is exposed per scope with defaults", async () => {
    const { service } = makeService();
    const info = await service.getSettingsInfo();
    const { BOARD_DEFAULTS } = await import("../todos/settingsCatalog");
    for (const board of info.boards) {
      assert.strictEqual(board.cardDensity, BOARD_DEFAULTS.cardDensity);
      assert.strictEqual(board.sort, BOARD_DEFAULTS.sort);
      assert.strictEqual(board.descriptionPreview, BOARD_DEFAULTS.descriptionPreview);
      assert.strictEqual(board.hideEmptyColumns, BOARD_DEFAULTS.hideEmptyColumns);
      assert.strictEqual(board.showMetadataLabels, BOARD_DEFAULTS.showMetadataLabels);
      assert.strictEqual(board.dateFormat, BOARD_DEFAULTS.dateFormat);
      assert.strictEqual(board.tagLimit, BOARD_DEFAULTS.tagLimit);
      assert.strictEqual(board.titleWrapping, BOARD_DEFAULTS.titleWrapping);
      assert.strictEqual(board.missingValueBehavior, BOARD_DEFAULTS.missingValueBehavior);
      assert.strictEqual(board.cardAccent, BOARD_DEFAULTS.cardAccent);
      assert.strictEqual(board.columnWidth, BOARD_DEFAULTS.columnWidth);
      assert.strictEqual(board.terminalCardLimit, BOARD_DEFAULTS.terminalCardLimit);
      assert.strictEqual(board.grouping, BOARD_DEFAULTS.grouping);
      assert.deepStrictEqual(board.columnSorts, {});
      assert.deepStrictEqual(board.wipLimits, {});
      assert.deepStrictEqual(board.cardFieldOrder, [
        "id", "key", "priority", "group", "blocked", "tags", "createdAt", "updatedAt",
      ]);
      assert.deepStrictEqual(board.hiddenCardFields, ["createdAt", "updatedAt"]);
      assert.deepStrictEqual(board.hiddenStatuses, []);
      assert.deepStrictEqual(board.statusOrder, normalizeBoardStatusOrder([]));
    }
    // Scopes are returned separately, never merged.
    assert.notStrictEqual(info.boards[0].scope, info.boards[1].scope);
  });

  test("getSettingsInfo exposes sonar and update-source fields", async () => {
    const { service } = makeService({
      globalValues: {},
    });
    // values map is empty so get returns undefined; cast to expected types via the fake get
    const info = await service.getSettingsInfo();
    assert.strictEqual(info.workspace.sonarQubeUrl, undefined);
    assert.strictEqual(info.workspace.sonarQubeProjectKey, undefined);
    assert.strictEqual(info.viewOptions.skillUpdateCheck, undefined);
    assert.strictEqual(info.viewOptions.skillUpdateSource, undefined);
    assert.strictEqual(info.viewOptions.canvasUpdateSource, undefined);
  });

  test("defaults reflect global values with package fallbacks", async () => {
    const { service } = makeService({
      globalValues: { root: "custom/root", defaultPriority: "p1", viewMode: "editor" },
    });
    const info = await service.getSettingsInfo();
    assert.deepStrictEqual(info.defaults, {
      root: "custom/root",
      priority: "p1",
      viewMode: "editor",
      skillUpdateCheck: true,
      showAskAgent: true,
      mcpResultFormat: "toon",
    });
  });

  test("defaults fall back to package values when not globally configured", async () => {
    const { service } = makeService({ globalValues: {} });
    const info = await service.getSettingsInfo();
    assert.deepStrictEqual(info.defaults, {
      root: "docs/todos",
      priority: "p3",
      viewMode: "default",
      skillUpdateCheck: true,
      showAskAgent: true,
      mcpResultFormat: "toon",
    });
  });

  test("defaults surface a configured global update-check value", async () => {
    const { service } = makeService({
      globalValues: { skillUpdateCheck: false },
    });
    const info = await service.getSettingsInfo();
    assert.strictEqual(info.defaults.skillUpdateCheck, false);
  });

  test("defaults surface a configured global show-ask-agent value", async () => {
    const { service } = makeService({
      globalValues: { "canvas.showAskAgent": false },
    });
    const info = await service.getSettingsInfo();
    assert.strictEqual(info.defaults.showAskAgent, false);
  });

  test("component status normalizes unknown, versions, and derived availability", async () => {
    const { service } = makeService({
      getSkillStatus: async () => undefined,
      getCanvasStatus: async () => ({
        installed: true,
        installedVersion: "0.1.6",
        bundledVersion: "not-a-version",
        updateAvailable: true,
      }),
    });
    const info = await service.getSettingsInfo();
    assert.deepStrictEqual(info.skill, {
      known: false,
      installed: false,
      bundledUpdateAvailable: false,
      sourceUpdateAvailable: false,
    });
    assert.deepStrictEqual(info.canvas, {
      known: true,
      installed: true,
      installedVersion: "0.1.6",
      bundledUpdateAvailable: false,
      sourceUpdateAvailable: false,
    });
  });

  test("component status derives update availability from valid versions only", async () => {
    const { service } = makeService({
      getSkillStatus: async () => ({
        installed: true,
        installedVersion: "1.5.1",
        bundledVersion: "1.5.0",
        sourceUrl: "https://example.com/skill",
        sourceVersion: "1.6.0",
      }),
    });
    const info = await service.getSettingsInfo();
    assert.deepStrictEqual(info.skill, {
      known: true,
      installed: true,
      installedVersion: "1.5.1",
      bundledVersion: "1.5.0",
      sourceUrl: "https://example.com/skill",
      sourceVersion: "1.6.0",
      bundledUpdateAvailable: false,
      sourceUpdateAvailable: true,
    });
  });

  test("malformed versions read as unknown, never as an available update", async () => {
    const { service } = makeService({
      getSkillStatus: async () => ({
        installed: true,
        installedVersion: "1.5",
        bundledVersion: "1.6",
      }),
    });
    const info = await service.getSettingsInfo();
    assert.deepStrictEqual(info.skill, {
      known: true,
      installed: true,
      bundledUpdateAvailable: false,
      sourceUpdateAvailable: false,
    });
  });

  test("defaults use global values even when workspace overrides exist", async () => {
    const { service } = makeService({
      globalValues: { root: "global/root", defaultPriority: "p1", viewMode: "canvas" },
    });
    // values map simulates workspace overrides being read by `get`.
    // `get` is injected and returns values map; here it's empty so workspace reads undefined.
    // The point: defaults come from globalValue (inspect.globalValue), not workspace.
    const info = await service.getSettingsInfo();
    assert.deepStrictEqual(info.defaults, {
      root: "global/root",
      priority: "p1",
      viewMode: "canvas",
      skillUpdateCheck: true,
      showAskAgent: true,
      mcpResultFormat: "toon",
    });
  });

  test("toggle-criteria-changes alias flips workspace setting", async () => {
    const { service, setCalls } = makeService();
    await service.handleSettingsAction({ action: "toggle-criteria-changes" });
    assert.deepStrictEqual(setCalls, [{ key: "criteriaChanges.enabled", value: true }]);
    await service.handleSettingsAction({ action: "toggle-criteria-changes" });
    assert.deepStrictEqual(setCalls, [
      { key: "criteriaChanges.enabled", value: true },
      { key: "criteriaChanges.enabled", value: false },
    ]);
  });

  test("set-criteria-changes-enabled sets explicit boolean idempotently", async () => {
    const { service, setCalls } = makeService();
    await service.handleSettingsAction({ action: "set-criteria-changes-enabled", value: true });
    assert.deepStrictEqual(setCalls, [{ key: "criteriaChanges.enabled", value: true }]);
    await service.handleSettingsAction({ action: "set-criteria-changes-enabled", value: true });
    assert.deepStrictEqual(setCalls, [
      { key: "criteriaChanges.enabled", value: true },
      { key: "criteriaChanges.enabled", value: true },
    ]);
    await assert.rejects(
      service.handleSettingsAction({ action: "set-criteria-changes-enabled", value: "yes" }),
    );
    assert.strictEqual(setCalls.length, 2);
  });

  test("set-sonarqube-url validates Sonar URL and allows empty", async () => {
    const { service, setCalls } = makeService();
    await service.handleSettingsAction({ action: "set-sonarqube-url", value: "" });
    assert.deepStrictEqual(setCalls, [{ key: "codeScanning.sonarqube.url", value: "" }]);

    await service.handleSettingsAction({
      action: "set-sonarqube-url",
      value: "https://sonar.example.com",
    });
    assert.deepStrictEqual(setCalls, [
      { key: "codeScanning.sonarqube.url", value: "" },
      { key: "codeScanning.sonarqube.url", value: "https://sonar.example.com" },
    ]);

    await assert.rejects(
      service.handleSettingsAction({ action: "set-sonarqube-url", value: "http://evil.com" }),
    );
    await assert.rejects(
      service.handleSettingsAction({ action: "set-sonarqube-url", value: "https://evil.com?x=1" }),
    );
    // no writes on rejection
    assert.strictEqual(setCalls.length, 2);
  });

  test("set-sonarqube-project-key writes workspace setting", async () => {
    const { service, setCalls } = makeService();
    await service.handleSettingsAction({
      action: "set-sonarqube-project-key",
      value: "my-project",
    });
    assert.deepStrictEqual(setCalls, [
      { key: "codeScanning.sonarqube.projectKey", value: "my-project" },
    ]);
  });

  test("set-skill-update-check requires boolean", async () => {
    const { service, setCalls } = makeService();
    await assert.rejects(
      service.handleSettingsAction({ action: "set-skill-update-check", value: "yes" }),
    );
    assert.strictEqual(setCalls.length, 0);

    await service.handleSettingsAction({ action: "set-skill-update-check", value: false });
    assert.deepStrictEqual(setCalls, [{ key: "skillUpdateCheck", value: false }]);
  });

  test("set-skill-update-source requires HTTPS URL or empty", async () => {
    const { service, setCalls } = makeService();
    await service.handleSettingsAction({ action: "set-skill-update-source", value: "" });
    assert.deepStrictEqual(setCalls, [{ key: "skillUpdateSource", value: "" }]);

    await service.handleSettingsAction({
      action: "set-skill-update-source",
      value: "https://raw.githubusercontent.com/x/y",
    });
    assert.deepStrictEqual(setCalls, [
      { key: "skillUpdateSource", value: "" },
      { key: "skillUpdateSource", value: "https://raw.githubusercontent.com/x/y" },
    ]);

    await assert.rejects(
      service.handleSettingsAction({ action: "set-skill-update-source", value: "http://evil.com" }),
    );
    assert.strictEqual(setCalls.length, 2);
  });

  test("set-canvas-update-source requires HTTPS URL or empty", async () => {
    const { service, setCalls } = makeService();
    await service.handleSettingsAction({
      action: "set-canvas-update-source",
      value: "https://raw.githubusercontent.com/x/y",
    });
    assert.deepStrictEqual(setCalls, [
      { key: "canvasUpdateSource", value: "https://raw.githubusercontent.com/x/y" },
    ]);

    await assert.rejects(
      service.handleSettingsAction({ action: "set-canvas-update-source", value: "ftp://evil.com" }),
    );
    assert.strictEqual(setCalls.length, 1);
  });

  test("host capabilities describe the extension host and the open root", async () => {
    const { service } = makeService();
    const info = await service.getSettingsInfo();
    assert.deepStrictEqual(info.host, {
      extensionHost: true,
      workspaceRoot: true,
      boardContext: true,
      secretStorage: true,
    });
  });

  test("host capabilities fail closed when no todos root is open", async () => {
    // `config.root` always falls back to the packaged default, so the root
    // string alone must not be read as an open root.
    const { service } = makeService({ config: configFake("docs/todos", false) });
    const info = await service.getSettingsInfo();
    assert.strictEqual(info.workspace.root, "docs/todos");
    assert.deepStrictEqual(info.host, {
      extensionHost: true,
      workspaceRoot: false,
      boardContext: false,
      secretStorage: true,
    });
  });

  test("board context requires both board providers to be wired", async () => {
    const { service, board } = makeService();
    delete (board as unknown as Record<string, unknown>).handleCanvasMessage;
    const info = await service.getSettingsInfo();
    assert.strictEqual(info.host.workspaceRoot, true);
    assert.strictEqual(info.host.boardContext, false);
  });

  test("host capabilities are typed and never carry credentials", async () => {
    const { service } = makeService();
    const info = await service.getSettingsInfo();
    assert.deepStrictEqual(Object.keys(info.host).sort(), [
      "boardContext",
      "extensionHost",
      "secretStorage",
      "workspaceRoot",
    ]);
    for (const value of Object.values(info.host)) {
      assert.strictEqual(typeof value, "boolean");
    }
  });
});
