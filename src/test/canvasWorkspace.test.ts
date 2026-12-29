import * as assert from "node:assert";
import * as fs from "node:fs";
import type { Server } from "node:http";
import * as os from "node:os";
import * as path from "node:path";
import { pathToFileURL } from "node:url";
import * as vscode from "vscode";
import { Settings } from "../configuration";
import { CanvasViewer } from "../todos/canvasViewer";
import { ConfigService } from "../todos/configService";
import { FilterService } from "../todos/filterService";
import { rootFilterKey } from "../todos/multiRootTreeProvider";
import { StatusService } from "../todos/statusService";
import { parseTodo } from "../todos/todoModel";
import type { WorkspaceView } from "../todos/workspaceNavigation";

const importModule = new Function("url", "return import(url)") as (url: string) => Promise<any>;

function fakeMemento(store: Record<string, unknown>): vscode.Memento {
  return {
    get: <T>(key: string) => store[key] as T | undefined,
    update: async () => {},
    keys: () => Object.keys(store),
  } as unknown as vscode.Memento;
}

function folderA(): vscode.WorkspaceFolder {
  return { name: "folder-a", uri: vscode.Uri.file("/path/a"), index: 0 } as unknown as vscode.WorkspaceFolder;
}

type ScanIssueInternals = {
  root: string;
  registry: { getRoots: () => unknown[]; getActiveRoot: () => { id: string } | undefined };
  openScanIssue: (message: Record<string, unknown>) => Promise<void>;
};

function scanIssueInternals(viewer: CanvasViewer): ScanIssueInternals {
  return viewer as unknown as ScanIssueInternals;
}

type Mocks = {
  config: (scope: string, resource?: vscode.WorkspaceFolder) => { get: (key: string) => unknown };
  openExternal?: (uri: vscode.Uri) => Promise<boolean>;
  showErrorMessage?: (text: string) => void;
};

/** Swap the vscode APIs `openScanIssue` touches, restore them after `run`. */
async function withMocks(mocks: Mocks, run: () => Promise<void>): Promise<void> {
  const targets: Array<[object, string, unknown, unknown]> = [
    [vscode.workspace, "getConfiguration", mocks.config, (vscode.workspace as any).getConfiguration],
  ];
  if (mocks.openExternal) {
    targets.push([vscode.env, "openExternal", mocks.openExternal, (vscode.env as any).openExternal]);
  }
  if (mocks.showErrorMessage) {
    targets.push([vscode.window, "showErrorMessage", mocks.showErrorMessage, (vscode.window as any).showErrorMessage]);
  }
  for (const [target, key, value] of targets) {
    Object.defineProperty(target as any, key, { configurable: true, value });
  }
  try {
    await run();
  } finally {
    for (const [target, key, , original] of targets) {
      Object.defineProperty(target as any, key, { configurable: true, value: original });
    }
  }
}

suite("Shared workspace host boundary", () => {
  let root: string;
  let module: any;
  const servers: Server[] = [];
  const todoFile = () => path.join(root, "docs", "todos", "001-pending-p2-first.md");

  setup(async () => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "agendo-workspace-"));
    const dir = path.dirname(todoFile());
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      todoFile(),
      "---\nstatus: pending\npriority: p2\ngroup: team\n---\n# First\n\n## Acceptance Criteria\n\n- [ ] Done\n",
    );
    fs.writeFileSync(
      path.join(dir, "002-ready-p1-second.md"),
      "---\nstatus: ready\npriority: p1\ngroup: team\n---\n# Second\n",
    );
    module = await importModule(
      pathToFileURL(
        path.resolve(__dirname, "../../resources/canvas/agendo-work-session/server.mjs"),
      ).href,
    );
  });
  teardown(async () => {
    await Promise.all(
      servers.splice(0).map(
        (server) =>
          new Promise<void>((resolve, reject) => {
            server.close((error) => (error ? reject(error) : resolve()));
            server.closeAllConnections();
          }),
      ),
    );
    fs.rmSync(root, { recursive: true, force: true });
  });

  async function start(actions = {}) {
    const entry = module.createInstanceServer(root, actions);
    await module.listen(entry);
    servers.push(entry.server);
    module.navigate(entry, "001");
    return entry;
  }

  async function post(entry: any, route: string, body: unknown, guarded = true) {
    return fetch(new URL(route, entry.url), {
      method: "POST",
      headers: guarded ? { "X-Agendo-Canvas": "1" } : {},
      body: JSON.stringify(body),
    });
  }

  test("typed todo/group navigation supports back, forward and recent views without fake todo IDs", async () => {
    const entry = await start();
    assert.strictEqual(
      (await post(entry, "/open", { view: { kind: "group", groupName: "team" } })).status,
      200,
    );
    assert.deepStrictEqual(entry.view, { kind: "group", groupName: "team" });
    assert.strictEqual(entry.todoId, undefined);
    assert.strictEqual((await post(entry, "/open", { todoId: "002" })).status, 200);
    assert.strictEqual((await post(entry, "/nav", { direction: "back" })).status, 200);
    assert.strictEqual(entry.groupName, "team");
    let html = await (await fetch(entry.url)).text();
    assert.match(html, /Group: team/);
    assert.doesNotMatch(html, /data-edit/);
    await post(entry, "/nav", { direction: "back" });
    assert.strictEqual(entry.todoId, "001");
    assert.strictEqual(entry.groupName, undefined);
    await post(entry, "/nav", { direction: "forward" });
    assert.strictEqual(entry.groupName, "team");
    await post(entry, "/open", { todoId: "001" });
    html = await (await fetch(entry.url)).text();
    assert.match(html, /data-open-group="team"/);
    assert.strictEqual(entry.history.length, 3);
    assert.strictEqual((await post(entry, "/nav", { direction: "forward" })).status, 400);
    assert.strictEqual((await post(entry, "/open", { todoId: "group:team" })).status, 400);
  });

  test("a todo opened from a board returns through ordinary history, not a dedicated control", async () => {
    const entry = await start();
    module.navigate(entry, { kind: "board", scope: "code-scanning" });
    module.navigate(entry, "001");
    const html = await (await fetch(entry.url)).text();
    assert.doesNotMatch(html, /data-return-board/);
    assert.doesNotMatch(html, /Return to/);
    assert.strictEqual((await post(entry, "/return-board", {})).status, 404);
    await post(entry, "/nav", { direction: "back" });
    assert.deepStrictEqual(entry.view, { kind: "board", scope: "code-scanning" });
    await post(entry, "/nav", { direction: "forward" });
    assert.strictEqual(entry.todoId, "001");
  });

  test("standalone host retains todo access without inventing VS Code board capabilities", async () => {
    const entry = await start();
    module.navigate(entry, "001");
    const html = await (await fetch(entry.url)).text();
    assert.match(html, /First/);
    assert.doesNotMatch(html, /data-return-board/);
    assert.strictEqual((await post(entry, "/return-board", {})).status, 404);
  });

  test("native lifecycle operations replace, rather than accompany, direct server file writes", async () => {
    const calls: unknown[] = [];
    const original = fs.readFileSync(todoFile(), "utf8");
    const entry = await start({
      setStatus: async (id: string, value: unknown) => {
        calls.push(["status", id, value]);
      },
      setPriority: async (id: string, value: unknown) => {
        calls.push(["priority", id, value]);
      },
      setGroup: async (id: string, value: unknown) => {
        calls.push(["group", id, value]);
      },
    });
    for (const [route, body] of [
      ["/status", { status: "completed" }],
      ["/priority", { priority: "p1" }],
      ["/group", { group: "other" }],
    ] as const) {
      assert.strictEqual((await post(entry, route, body)).status, 200);
    }
    assert.deepStrictEqual(calls, [
      ["status", "001", "completed"],
      ["priority", "001", "p1"],
      ["group", "001", "other"],
    ]);
    assert.strictEqual(fs.readFileSync(todoFile(), "utf8"), original);
  });

  test("native guard refusal prevents checklist and lifecycle fallback writes", async () => {
    const entry = await start({
      assertWritable: async () => {
        throw new Error("Unsaved editor changes");
      },
      setStatus: async () => {
        throw new Error("Workspace untrusted");
      },
    });
    assert.strictEqual((await post(entry, "/toggle", { index: 0, met: true })).status, 500);
    assert.strictEqual((await post(entry, "/status", { status: "completed" })).status, 500);
    assert.match(fs.readFileSync(todoFile(), "utf8"), /- \[ \] Done/);
    assert.strictEqual((await post(entry, "/open", null)).status, 400);
  });

  test("opening a todo in the canvas forwards only the URI and keeps the view preference", async () => {
    const config = new ConfigService();
    const previous = config.viewMode;
    const opened: string[] = [];
    config.setCanvasOpener(async (uri) => {
      opened.push(uri.toString());
      return true;
    });
    const uri = vscode.Uri.file(todoFile());
    await config.openInCanvas(uri);
    assert.deepStrictEqual(opened, [uri.toString()]);
    assert.strictEqual(config.viewMode, previous);
  });

  test("canvas wrapper prevents outer scrolling and removes the iframe baseline gap", () => {
    const viewer = new CanvasViewer(vscode.Uri.file(root));
    const internals = viewer as unknown as { html: (url: string) => string };
    try {
      const html = internals.html("http://127.0.0.1:12345/");
      assert.match(html, /html,body\{[^}]*height:100%;[^}]*overflow:hidden;/);
      assert.match(html, /iframe\{[^}]*display:block;[^}]*width:100%;height:100%;/);
      assert.doesNotMatch(html, /<iframe[^>]*scrolling="no"/);
    } finally {
      viewer.dispose();
    }
  });

  test("opening Settings reuses the canvas server and seeds the requested view", async () => {
    const viewer = new CanvasViewer(vscode.Uri.file(root));
    const server = { url: "http://127.0.0.1:12345/" };
    const navigated: WorkspaceView[] = [];
    const shown: string[] = [];
    const internals = viewer as unknown as {
      module: { navigate: (entry: unknown, target: WorkspaceView) => void };
      ensureServer: (workspaceRoot: string) => Promise<typeof server>;
      show: (url: string) => void;
    };
    internals.ensureServer = async (workspaceRoot) => {
      assert.strictEqual(workspaceRoot, root);
      return server;
    };
    internals.module = {
      navigate: (entry, target) => {
        assert.strictEqual(entry, server);
        navigated.push(target);
      },
    };
    internals.show = (url) => shown.push(url);
    const original = Object.getOwnPropertyDescriptor(vscode.env, "asExternalUri");
    Object.defineProperty(vscode.env, "asExternalUri", {
      configurable: true,
      value: async (uri: vscode.Uri) => uri,
    });
    try {
      await viewer.openSettings(root);
      assert.deepStrictEqual(navigated, [], "Existing selection must survive opening Settings");
      await viewer.openSettings(root, { kind: "board", scope: "code-scanning" });
      assert.deepStrictEqual(navigated, [{ kind: "board", scope: "code-scanning" }]);
      assert.deepStrictEqual(shown, [
        "http://127.0.0.1:12345/settings",
        "http://127.0.0.1:12345/settings",
      ]);
    } finally {
      if (original) Object.defineProperty(vscode.env, "asExternalUri", original);
      viewer.dispose();
    }
  });

  test("rootless settings opens a settings-only server and filters actions through the allowlist", async () => {
    const handled: unknown[] = [];
    const viewer = new CanvasViewer(vscode.Uri.file(root), {
      getSettingsInfo: async () => ({ extensionVersion: "1.0.0" }),
      handleSettingsAction: async (payload: unknown) => {
        handled.push(payload);
        return { success: true };
      },
    });
    const created: Array<{ root: unknown; options: unknown }> = [];
    let actions: {
      getSettingsInfo?: () => Promise<unknown>;
      handleSettingsAction?: (payload: unknown) => Promise<unknown>;
      getShowAskAgent?: () => boolean;
    } = {};
    const shown: string[] = [];
    const internals = viewer as unknown as {
      module: {
        createInstanceServer: (
          root: unknown,
          wrapped: typeof actions,
          options: unknown,
        ) => { url: string; server: { close: (callback: () => void) => void } };
        listen: (entry: { url: string }) => Promise<void>;
      };
      show: (url: string) => void;
    };
    internals.module = {
      createInstanceServer: (root, wrapped, options) => {
        created.push({ root, options });
        actions = wrapped;
        return {
          url: "http://127.0.0.1:12345/",
          server: { close: (callback) => callback() },
        };
      },
      listen: async () => {},
    };
    internals.show = (url) => shown.push(url);
    const original = Object.getOwnPropertyDescriptor(vscode.env, "asExternalUri");
    const originalConfig = Object.getOwnPropertyDescriptor(vscode.workspace, "getConfiguration");
    let showAskAgent: boolean | undefined;
    Object.defineProperty(vscode.env, "asExternalUri", {
      configurable: true,
      value: async (uri: vscode.Uri) => uri,
    });
    Object.defineProperty(vscode.workspace, "getConfiguration", {
      configurable: true,
      value: () => ({
        get: (key: string) => (key === Settings.ShowAskAgent ? showAskAgent : undefined),
      }),
    });
    try {
      await viewer.openSettings(undefined);
      assert.strictEqual(created.length, 1, "A settings-only server should be created");
      assert.strictEqual(created[0].root, undefined, "Rootless server has no workspace root");
      assert.deepStrictEqual(created[0].options, { settingsOnly: true });
      assert.deepStrictEqual(shown, ["http://127.0.0.1:12345/settings"]);

      const info = (await actions.getSettingsInfo?.()) as Record<string, unknown>;
      assert.strictEqual(info.settingsOnly, true, "Info must carry the settingsOnly flag");
      assert.strictEqual(info.extensionVersion, "1.0.0");
      // The rootless canvas is still the extension host; only the root and
      // board capabilities are withheld.
      assert.deepStrictEqual(info.host, {
        extensionHost: true,
        workspaceRoot: false,
        boardContext: false,
        secretStorage: true,
      });

      await actions.handleSettingsAction?.({ action: "set-default-root", value: "docs/todos" });
      await actions.handleSettingsAction?.({ action: "set-show-ask-agent", value: false });
      await actions.handleSettingsAction?.({ action: "set-mcp-result-format", value: "json" });
      await actions.handleSettingsAction?.({ action: "set-sessions-enabled", value: false });
      assert.deepStrictEqual(handled, [
        { action: "set-default-root", value: "docs/todos" },
        { action: "set-show-ask-agent", value: false },
        { action: "set-mcp-result-format", value: "json" },
        { action: "set-sessions-enabled", value: false },
      ]);

      await assert.rejects(
        async () => {
          await actions.handleSettingsAction?.({ action: "set-root", value: "docs/todos" });
        },
        /not available without a todo root/,
        "Workspace-scoped actions must be filtered out",
      );
      assert.strictEqual(handled.length, 4, "Filtered actions never reach the host handler");

      // Re-opening reuses the settings-only server instead of rebuilding it.
      await viewer.openSettings(undefined);
      assert.strictEqual(created.length, 1, "Rootless server should be reused");

      await viewer.openSettings(root);
      await viewer.openSettings(root);
      assert.strictEqual(created.length, 2, "Rooted server should also be reused");
      assert.strictEqual(created[1].root, root);
      assert.deepStrictEqual(await actions.getSettingsInfo?.(), { extensionVersion: "1.0.0" });
      assert.strictEqual(actions.getShowAskAgent?.(), true);
      showAskAgent = false;
      assert.strictEqual(actions.getShowAskAgent?.(), false);

      await viewer.openSettings(undefined);
      assert.strictEqual(created.length, 3, "Returning to rootless must create a restricted server");
      assert.deepStrictEqual(created[2], { root: undefined, options: { settingsOnly: true } });
    } finally {
      if (original) Object.defineProperty(vscode.env, "asExternalUri", original);
      if (originalConfig) Object.defineProperty(vscode.workspace, "getConfiguration", originalConfig);
      viewer.dispose();
    }
  });

  test("openScanIssue falls back to the saved CLI import server when no setting exists", async () => {
    const viewer = new CanvasViewer(vscode.Uri.file(root), {}, fakeMemento({
      "agendo.codeScanningImportBySource.r1.sonarqube": {
        source: "sonarqube",
        grouping: "file",
        sonar: { server: "https://cli-server.example.com", project: "p", cli: true },
      },
    }));
    const opened: string[] = [];
    const errors: string[] = [];
    const internals = scanIssueInternals(viewer);
    internals.root = "/path/a";
    internals.registry = {
      getRoots: () => [{ id: "r1", label: "a", uri: vscode.Uri.file("/path/a"), source: "workspace", folder: folderA(), available: true }],
      getActiveRoot: () => ({ id: "r1" }),
    };
    await withMocks({
      config: () => ({ get: () => undefined }),
      openExternal: async (uri: vscode.Uri) => {
        opened.push(uri.toString());
        return true;
      },
      showErrorMessage: (text: string) => {
        errors.push(text);
      },
    }, async () => {
      await internals.openScanIssue({ key: "42", project: "org:proj" });
      assert.deepStrictEqual(errors, [], "a saved CLI server must resolve the click, not error");
      assert.ok(opened.length === 1, "exactly one finding URL must be opened");
      const issue = new URL(decodeURIComponent(opened[0]));
      assert.strictEqual(issue.origin, "https://cli-server.example.com");
      assert.strictEqual(issue.searchParams.get("issues"), "42");
    });
  });

  test("openScanIssue prefers the active root's setting over the saved CLI server", async () => {
    const viewer = new CanvasViewer(vscode.Uri.file(root), {}, fakeMemento({
      "agendo.codeScanningImportBySource.r1.sonarqube": {
        source: "sonarqube",
        grouping: "file",
        sonar: { server: "https://cli-server.example.com", project: "p", cli: true },
      },
    }));
    const opened: string[] = [];
    const internals = scanIssueInternals(viewer);
    internals.root = "/path/a";
    internals.registry = {
      getRoots: () => [{ id: "r1", label: "a", uri: vscode.Uri.file("/path/a"), source: "workspace", folder: folderA(), available: true }],
      getActiveRoot: () => ({ id: "r1" }),
    };
    await withMocks({
      config: () => ({ get: () => "https://folder-scoped.example.com" }),
      openExternal: async (uri: vscode.Uri) => {
        opened.push(uri.toString());
        return true;
      },
    }, async () => {
      await internals.openScanIssue({ key: "42", project: "org:proj" });
      assert.ok(opened.length === 1);
      const issue = new URL(decodeURIComponent(opened[0]));
      assert.strictEqual(issue.origin, "https://folder-scoped.example.com");
    });
  });

  test("openScanIssue ignores a corrupt saved record and reports a missing server", async () => {
    const viewer = new CanvasViewer(vscode.Uri.file(root), {}, fakeMemento({
      "agendo.codeScanningImportBySource.r1.sonarqube": {
        source: "sonarqube",
        grouping: "file",
        // Not a valid SonarQube URL; must not be trusted from workspaceState.
        sonar: { server: "https://cli-server.example.com?redirect=evil", project: "p", cli: true },
      },
    }));
    const opened: string[] = [];
    const errors: string[] = [];
    const internals = scanIssueInternals(viewer);
    internals.root = "/path/a";
    internals.registry = {
      getRoots: () => [{ id: "r1", label: "a", uri: vscode.Uri.file("/path/a"), source: "workspace", folder: folderA(), available: true }],
      getActiveRoot: () => ({ id: "r1" }),
    };
    await withMocks({
      config: () => ({ get: () => undefined }),
      openExternal: async (uri: vscode.Uri) => {
        opened.push(uri.toString());
        return true;
      },
      showErrorMessage: (text: string) => {
        errors.push(text);
      },
    }, async () => {
      await internals.openScanIssue({ key: "42", project: "org:proj" });
      assert.deepStrictEqual(opened, [], "a corrupt saved server must not open a URL");
      assert.strictEqual(errors.length, 1);
      assert.doesNotMatch(errors[0], /example\.com|http/, "the diagnostic must not leak the server URL");
    });
  });

  test("openScanIssue only uses a saved record unambiguously tied to the active root", async () => {
    const viewer = new CanvasViewer(vscode.Uri.file(root), {}, fakeMemento({
      "agendo.codeScanningImportBySource.r1.sonarqube": {
        source: "sonarqube",
        grouping: "file",
        sonar: { server: "https://cli-server.example.com", project: "p", cli: true },
      },
    }));
    const opened: string[] = [];
    const errors: string[] = [];
    const internals = scanIssueInternals(viewer);
    internals.root = "/path/a";
    internals.registry = {
      getRoots: () => [{ id: "r1", label: "a", uri: vscode.Uri.file("/path/a"), source: "workspace", folder: folderA(), available: true }],
      // Active root differs from the descriptor serving the canvas.
      getActiveRoot: () => ({ id: "r2" }),
    };
    await withMocks({
      config: () => ({ get: () => undefined }),
      openExternal: async (uri: vscode.Uri) => {
        opened.push(uri.toString());
        return true;
      },
      showErrorMessage: (text: string) => {
        errors.push(text);
      },
    }, async () => {
      await internals.openScanIssue({ key: "42", project: "org:proj" });
      assert.deepStrictEqual(opened, [], "a saved record for another root must not be reused");
      assert.strictEqual(errors.length, 1);
    });
  });

  test("openScanIssue resolves the SonarQube URL from the active root's folder scope", async () => {
    const viewer = new CanvasViewer(vscode.Uri.file(root));
    const opened: string[] = [];
    const queries: Array<{ scope: string; folder?: vscode.WorkspaceFolder }> = [];
    const internals = viewer as unknown as {
      root: string;
      registry: { getRoots: () => unknown[] };
      openScanIssue: (message: Record<string, unknown>) => Promise<void>;
    };
    const folder = { name: "folder-a", uri: vscode.Uri.file("/path/a"), index: 0 } as unknown as vscode.WorkspaceFolder;
    internals.root = "/path/a";
    internals.registry = {
      getRoots: () => [{ id: "r1", label: "a", uri: vscode.Uri.file("/path/a"), source: "workspace", folder, available: true }],
    };
    const originalConfig = Object.getOwnPropertyDescriptor(vscode.workspace, "getConfiguration");
    const originalOpen = Object.getOwnPropertyDescriptor(vscode.env, "openExternal");
    Object.defineProperty(vscode.workspace, "getConfiguration", {
      configurable: true,
      value: (scope: string, resource?: vscode.WorkspaceFolder) => {
        queries.push({ scope, folder: resource });
        const scoped = resource ? "https://folder-scoped.example.com" : "https://workspace-scoped.example.com";
        return { get: (key: string) => (key === Settings.SonarQubeUrl ? scoped : undefined) };
      },
    });
    Object.defineProperty(vscode.env, "openExternal", {
      configurable: true,
      value: async (uri: vscode.Uri) => {
        opened.push(uri.toString());
        return true;
      },
    });
    try {
      await internals.openScanIssue({ key: "42", project: "org:proj", branch: "dev" });
      assert.deepStrictEqual(
        queries,
        [{ scope: Settings.Identifier, folder }],
        "the lookup must be scoped to the active root's workspace folder",
      );
      assert.ok(opened.length === 1, "exactly one finding URL must be opened");
      const issue = new URL(decodeURIComponent(opened[0]));
      assert.strictEqual(issue.origin, "https://folder-scoped.example.com");
      assert.strictEqual(issue.pathname, "/project/issues");
      assert.strictEqual(issue.searchParams.get("id"), "org:proj");
      assert.strictEqual(issue.searchParams.get("issues"), "42");
      assert.strictEqual(issue.searchParams.get("branch"), "dev");
    } finally {
      if (originalConfig) Object.defineProperty(vscode.workspace, "getConfiguration", originalConfig);
      if (originalOpen) Object.defineProperty(vscode.env, "openExternal", originalOpen);
      viewer.dispose();
    }
  });

  test("openScanIssue falls back to workspace scope for manual roots", async () => {
    const viewer = new CanvasViewer(vscode.Uri.file(root));
    const opened: string[] = [];
    const queries: Array<{ scope: string; folder?: vscode.WorkspaceFolder }> = [];
    const internals = viewer as unknown as {
      root: string;
      registry: { getRoots: () => unknown[] };
      openScanIssue: (message: Record<string, unknown>) => Promise<void>;
    };
    internals.root = "/tmp/manual-root";
    internals.registry = {
      getRoots: () => [{ id: "r1", label: "a", uri: vscode.Uri.file("/path/a"), source: "workspace", folder: { name: "a", uri: vscode.Uri.file("/path/a"), index: 0 }, available: true }],
    };
    const originalConfig = Object.getOwnPropertyDescriptor(vscode.workspace, "getConfiguration");
    const originalOpen = Object.getOwnPropertyDescriptor(vscode.env, "openExternal");
    Object.defineProperty(vscode.workspace, "getConfiguration", {
      configurable: true,
      value: (scope: string, resource?: vscode.WorkspaceFolder) => {
        queries.push({ scope, folder: resource });
        return { get: (key: string) => (key === Settings.SonarQubeUrl ? "https://workspace-scoped.example.com" : undefined) };
      },
    });
    Object.defineProperty(vscode.env, "openExternal", {
      configurable: true,
      value: async (uri: vscode.Uri) => {
        opened.push(uri.toString());
        return true;
      },
    });
    try {
      await internals.openScanIssue({ key: "42", project: "org:proj" });
      assert.deepStrictEqual(queries, [{ scope: Settings.Identifier, folder: undefined }]);
      assert.ok(opened.length === 1, "exactly one finding URL must be opened");
      const issue = new URL(decodeURIComponent(opened[0]));
      assert.strictEqual(issue.origin, "https://workspace-scoped.example.com");
      assert.strictEqual(issue.pathname, "/project/issues");
      assert.strictEqual(issue.searchParams.get("id"), "org:proj");
      assert.strictEqual(issue.searchParams.get("issues"), "42");
      assert.strictEqual(issue.searchParams.get("branch"), null);
    } finally {
      if (originalConfig) Object.defineProperty(vscode.workspace, "getConfiguration", originalConfig);
      if (originalOpen) Object.defineProperty(vscode.env, "openExternal", originalOpen);
      viewer.dispose();
    }
  });

  test("open passes the workspace root and root mode to the canvas server", async () => {
    const viewer = new CanvasViewer(vscode.Uri.file(root));
    const server = { url: "http://127.0.0.1:12345/" };
    const captured: [string, string][] = [];
    const internals = viewer as unknown as {
      module: { navigate: (entry: unknown, target: unknown) => void };
      ensureServer: (workspaceRoot: string, rootMode: string, actions: unknown) => Promise<typeof server>;
      show: (url: string) => void;
    };
    internals.ensureServer = async (workspaceRoot, rootMode) => {
      captured.push([workspaceRoot, rootMode]);
      return server;
    };
    internals.module = { navigate: () => {} };
    internals.show = () => {};
    const original = Object.getOwnPropertyDescriptor(vscode.env, "asExternalUri");
    Object.defineProperty(vscode.env, "asExternalUri", {
      configurable: true,
      value: async (uri: vscode.Uri) => uri,
    });
    try {
      await viewer.open("/tmp/manual-root", "001", "manual");
      assert.deepStrictEqual(captured, [["/tmp/manual-root", "manual"]]);
      await viewer.open("/path/a", "002", "workspace");
      assert.deepStrictEqual(captured, [["/tmp/manual-root", "manual"], ["/path/a", "workspace"]]);
    } finally {
      if (original) Object.defineProperty(vscode.env, "asExternalUri", original);
      viewer.dispose();
    }
  });

  test("registered-root boards read their scoped toolbar filters without cross-scope leakage", async () => {
    const todos = [
      parseTodo(vscode.Uri.file(todoFile()), fs.readFileSync(todoFile(), "utf8"), "docs/todos"),
      parseTodo(
        vscode.Uri.file(path.join(root, "docs", "todos", "002-ready-p1-second.md")),
        fs.readFileSync(path.join(root, "docs", "todos", "002-ready-p1-second.md"), "utf8"),
        "docs/todos",
      ),
      parseTodo(
        vscode.Uri.file(path.join(root, "code-scanning", "codeql", "cql-001-pending-p2-codeql.md")),
        "---\nstatus: pending\npriority: p2\n---\n# CodeQL\n",
        "code-scanning/codeql",
      ),
      parseTodo(
        vscode.Uri.file(path.join(root, "code-scanning", "sonarqube", "sq-001-pending-p2-sonar.md")),
        "---\nstatus: pending\npriority: p2\n---\n# Sonar\n",
        "code-scanning/sonarqube",
      ),
    ].filter((todo) => todo !== undefined);
    const values = new Map<string, unknown>();
    const state = {
      get: (key: string, defaultValue?: unknown) => values.get(key) ?? defaultValue,
      update: async (key: string, value: unknown) => {
        values.set(key, value);
      },
    } as unknown as vscode.Memento;
    const repository = {
      getTodos: () => todos,
      getDependencyGraph: () => ({ blockedBy: new Map(), blocking: new Map() }),
      onDidChange: () => new vscode.Disposable(() => {}),
    };
    const descriptor = { id: "root-1", source: "workspace", folder: { uri: vscode.Uri.file(root) } };
    const context = { config: {}, repository };
    const viewer = new CanvasViewer(vscode.Uri.file(root), {}, state);
    viewer.setRootRegistry({
      getRoots: () => [descriptor],
      getContext: () => context,
    } as never);
    try {
      await new FilterService(state, rootFilterKey("root-1", "code-scanning")).set({
        sources: ["sonarqube"],
      });
      await new FilterService(state, rootFilterKey("root-1", "todos")).set({
        priorities: ["p2"],
      });
      const actions = (viewer as unknown as {
        rootActions: (workspaceRoot: string) => {
          getBoardSnapshot: (scope: "todos" | "code-scanning") => Promise<any>;
        };
      }).rootActions(root);
      const todosSnapshot = await actions.getBoardSnapshot("todos");
      assert.deepStrictEqual(
        todosSnapshot.columns.flatMap((column: { todos: Array<{ title: string }> }) =>
          column.todos.map((todo) => todo.title),
        ),
        ["First"],
      );

      await new FilterService(state, rootFilterKey("root-1", "todos")).set({
        priorities: ["p1"],
      });
      const updatedTodosSnapshot = await actions.getBoardSnapshot("todos");
      assert.deepStrictEqual(
        updatedTodosSnapshot.columns.flatMap((column: { todos: Array<{ title: string }> }) =>
          column.todos.map((todo) => todo.title),
        ),
        ["Second"],
      );

      const scanningSnapshot = await actions.getBoardSnapshot("code-scanning");
      assert.deepStrictEqual(
        scanningSnapshot.sections.map((section: { source: string }) => section.source),
        ["sonarqube"],
      );
      assert.strictEqual(scanningSnapshot.sections[0].columns[0].todos[0].title, "Sonar");
    } finally {
      viewer.dispose();
    }
  });

  test("native group updates preserve special characters and create missing frontmatter", async () => {
    fs.writeFileSync(todoFile(), "# First\n");
    const uri = vscode.Uri.file(todoFile());
    const todo = parseTodo(uri, "# First\n", "");
    assert.ok(todo);
    const service = new StatusService({
      getRootUri: () => vscode.Uri.file(path.dirname(todoFile())),
    } as never);
    await service.setGroup(todo, "team: shared #1");
    const parsed = parseTodo(uri, fs.readFileSync(todoFile(), "utf8"), "");
    assert.strictEqual(parsed?.group, "team: shared #1");
  });

  test("a navigation request cannot retarget a checklist write while its native guard is pending", async () => {
    let entered!: () => void;
    const guardEntered = new Promise<void>((resolve) => {
      entered = resolve;
    });
    let release!: () => void;
    const allowed = new Promise<void>((resolve) => {
      release = resolve;
    });
    const entry = await start({
      assertWritable: async (id: string) => {
        assert.strictEqual(id, "001");
        entered();
        await allowed;
      },
    });
    const toggle = post(entry, "/toggle", { index: 0, met: true });
    await guardEntered;
    await post(entry, "/open", { todoId: "002" });
    release();
    assert.strictEqual((await toggle).status, 200);
    assert.match(fs.readFileSync(todoFile(), "utf8"), /- \[x\] Done/);
    assert.strictEqual(entry.todoId, "002");
  });

  test("shared board/todo/group round trips keep board scopes and dispatch host-owned actions", async () => {
    const calls: unknown[] = [];
    const entry = await start({
      getBoardSnapshot: async (scope: string) => ({ scope, columns: [], hiddenStatuses: [] }),
      handleBoardMessage: async (scope: string, message: unknown) => {
        calls.push([scope, message]);
      },
    });
    module.navigate(entry, { kind: "board", scope: "code-scanning" });
    assert.deepStrictEqual(entry.view, { kind: "board", scope: "code-scanning" });
    const response = await fetch(entry.url);
    const html = await response.text();
    assert.match(html, /id="board"/);
    assert.doesNotMatch(html, /acquireVsCodeApi|__AGENDO_BOARD_/);
    const nonce = html.match(/<script nonce="([a-f0-9]+)"/);
    assert.ok(nonce);
    assert.match(
      response.headers.get("Content-Security-Policy") ?? "",
      new RegExp(`nonce-${nonce[1]}`),
    );
    assert.strictEqual(
      (
        (await (await fetch(new URL("/board-snapshot?scope=todos", entry.url))).json()) as {
          scope: string;
        }
      ).scope,
      "code-scanning",
    );
    assert.strictEqual(
      (
        await post(
          entry,
          "/board-message",
          { type: "setBoardSort", sort: "title", scope: "todos" },
          false,
        )
      ).status,
      403,
    );
    assert.strictEqual(
      (await post(entry, "/board-message", { type: "setBoardSort", sort: "title", scope: "todos" }))
        .status,
      200,
    );
    assert.deepStrictEqual(calls, [
      ["code-scanning", { type: "setBoardSort", sort: "title", scope: "todos" }],
    ]);
    await post(entry, "/open", { view: { kind: "group", groupName: "team" } });
    await post(entry, "/open", { todoId: "002" });
    const todoPage = await (await fetch(entry.url)).text();
    assert.match(todoPage, /data-open-board="code-scanning"/);
    await post(entry, "/nav", { direction: "back" });
    assert.strictEqual(entry.groupName, "team");
    await post(entry, "/nav", { direction: "back" });
    assert.deepStrictEqual(entry.view, { kind: "board", scope: "code-scanning" });
    await post(entry, "/open", { view: { kind: "board", scope: "todos" } });
    assert.strictEqual(
      ((await (await fetch(new URL("/board-snapshot", entry.url))).json()) as { scope: string })
        .scope,
      "todos",
    );
  });

  test("board capabilities require both snapshot and action support and are unavailable in standalone hosts", async () => {
    const entry = await start();
    assert.strictEqual(
      (await post(entry, "/open", { view: { kind: "board", scope: "todos" } })).status,
      400,
    );
    assert.strictEqual((await fetch(new URL("/board-snapshot", entry.url))).status, 400);
    assert.strictEqual((await post(entry, "/board-message", { type: "ready" })).status, 400);
    assert.strictEqual(entry.todoId, "001");
    const readonly = await start({ getBoardSnapshot: async () => ({ columns: [] }) });
    assert.strictEqual(
      (await post(readonly, "/open", { view: { kind: "board", scope: "todos" } })).status,
      400,
    );
    assert.strictEqual(
      (await post(entry, "/open", { view: { kind: "board", scope: "invalid" } })).status,
      400,
    );
  });

  test("group labels cannot substitute shared board template tokens or inject markup", async () => {
    const entry = await start({
      getBoardSnapshot: async () => ({ scope: "todos", columns: [] }),
      handleBoardMessage: async () => {},
    });
    await post(entry, "/open", {
      view: { kind: "group", groupName: "$&__AGENDO_BOARD_HOST__<unsafe>" },
    });
    await post(entry, "/open", { view: { kind: "board", scope: "todos" } });
    const html = await (await fetch(entry.url)).text();
    assert.match(html, /__AGENDO_BOARD_HOST__&lt;unsafe&gt;/);
    assert.doesNotMatch(html, /<unsafe>/);
    assert.strictEqual(html.match(/globalThis\.agendoBoardHost =/g)?.length, 1);
  });
});
