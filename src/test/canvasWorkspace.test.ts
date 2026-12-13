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
import { boardReturnTarget } from "../todos/workspaceNavigation";

const importModule = new Function("url", "return import(url)") as (url: string) => Promise<any>;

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

  test("board return is capability-checked and uses host-owned scope, not caller payload", async () => {
    const scopes: string[] = [];
    const entry = await start({
      returnToBoard: async (scope: string) => {
        scopes.push(scope);
      },
    });
    module.navigate(entry, "001", { kind: "board", scope: "code-scanning" });
    const html = await (await fetch(entry.url)).text();
    assert.match(html, /Return to Code Scanning Board/);
    assert.strictEqual((await post(entry, "/return-board", { scope: "todos" }, false)).status, 403);
    assert.strictEqual((await post(entry, "/return-board", { scope: "todos" })).status, 200);
    assert.deepStrictEqual(scopes, ["code-scanning"]);
    assert.strictEqual(entry.todoId, "001");
    module.navigate(entry, "001", null);
    assert.doesNotMatch(await (await fetch(entry.url)).text(), /data-return-board/);
  });

  test("standalone host retains todo access without inventing VS Code board capabilities", async () => {
    const entry = await start();
    module.navigate(entry, "001", { kind: "board", scope: "todos" });
    const html = await (await fetch(entry.url)).text();
    assert.match(html, /First/);
    assert.doesNotMatch(html, /data-return-board/);
    assert.strictEqual((await post(entry, "/return-board", {})).status, 400);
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

  test("board return target contract rejects arbitrary commands and scopes", () => {
    assert.deepStrictEqual(
      boardReturnTarget({ kind: "board", scope: "todos", command: "anything" }),
      { kind: "board", scope: "todos" },
    );
    assert.strictEqual(boardReturnTarget({ kind: "board", scope: "unknown" }), undefined);
    assert.strictEqual(boardReturnTarget({ kind: "todo", todoId: "001" }), undefined);
  });

  test("explicit canvas navigation forwards return context without changing the normal view preference", async () => {
    const config = new ConfigService();
    const previous = config.viewMode;
    const opened: unknown[] = [];
    config.setCanvasOpener(async (uri, returnTo) => {
      opened.push([uri.toString(), returnTo]);
      return true;
    });
    const uri = vscode.Uri.file(todoFile());
    await config.openInCanvas(uri, { kind: "board", scope: "todos" });
    assert.deepStrictEqual(opened, [[uri.toString(), { kind: "board", scope: "todos" }]]);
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

  test("opening Settings reuses the canvas server and preserves or seeds the return view", async () => {
    const viewer = new CanvasViewer(vscode.Uri.file(root));
    const server = { url: "http://127.0.0.1:12345/" };
    const navigated: WorkspaceView[] = [];
    const shown: string[] = [];
    const internals = viewer as unknown as {
      module: { navigate: (entry: unknown, target: WorkspaceView, returnTo: null) => void };
      ensureServer: (workspaceRoot: string) => Promise<typeof server>;
      show: (url: string) => void;
    };
    internals.ensureServer = async (workspaceRoot) => {
      assert.strictEqual(workspaceRoot, root);
      return server;
    };
    internals.module = {
      navigate: (entry, target, returnTo) => {
        assert.strictEqual(entry, server);
        assert.strictEqual(returnTo, null);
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

  test("open passes the workspace root and root mode to the canvas server", async () => {
    const viewer = new CanvasViewer(vscode.Uri.file(root));
    const server = { url: "http://127.0.0.1:12345/" };
    const captured: [string, string][] = [];
    const internals = viewer as unknown as {
      module: { navigate: (entry: unknown, target: unknown, returnTo: unknown) => void };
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
      await viewer.open("/tmp/manual-root", "001", undefined, "manual");
      assert.deepStrictEqual(captured, [["/tmp/manual-root", "manual"]]);
      await viewer.open("/path/a", "002", undefined, "workspace");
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
    module.navigate(entry, "001", { kind: "board", scope: "code-scanning" });
    assert.strictEqual((await post(entry, "/return-board", {})).status, 200);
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
