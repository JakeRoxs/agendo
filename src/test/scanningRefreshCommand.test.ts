import * as assert from "node:assert";
import { execFile } from "node:child_process";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { promisify } from "node:util";
import * as vscode from "vscode";
import { registerCommands } from "../commandRegistration";
import { Command } from "../commands";
import { importScanningFindings, type ScanningFinding } from "../todos/codeScanningService";
import { ConfigService } from "../todos/configService";
import { InMemoryMemento } from "../todos/inMemoryMemento";
import { ROOT_REGISTRY_KEY, TodoRootRegistry } from "../todos/rootRegistry";
import { scanningIdentity, type ScanningProvenance, type ScanningSnapshot } from "../todos/scanningSnapshot";
import { serializeScannerBranches } from "../todos/scanningBranches";
import { buildFileName } from "../todos/todoModel";
import { TodoRepository } from "../todos/todoRepository";
import { BusyIndicator } from "../busyIndicator";
import { MultiRootTreeProvider } from "../todos/multiRootTreeProvider";
import { FilterService } from "../todos/filterService";
import { TreeStateService } from "../todos/treeStateService";

class TestConfig extends ConfigService {
  constructor(private readonly uri: vscode.Uri) {
    super();
  }
  override getRootUri() {
    return this.uri;
  }
  override async writeConfigFile() {}
  override async applyGitignore() {}
}

class WorkspaceRootsConfig extends ConfigService {
  constructor(
    private readonly folders: readonly vscode.WorkspaceFolder[],
    memento?: vscode.Memento,
  ) {
    super(memento);
  }
  override get workspaceFolders() {
    return this.folders;
  }
  override getRootUri(folder?: vscode.WorkspaceFolder) {
    return folder?.uri;
  }
}

const codeqlFinding: ScanningFinding = {
  id: "100",
  rule: "js/test-rule",
  severity: "high",
  message: "Test finding",
  path: "src/test.ts",
  line: 5,
  url: "https://github.com/owner/repo/security/code-scanning/100",
};

const sonarFinding: ScanningFinding = {
  id: "AYE123",
  rule: "sonar:rule1",
  severity: "CRITICAL",
  message: "Sonar test finding",
  path: "src/main.ts",
  line: 10,
  url: "https://sonar.example.com/project/issues?id=project&issues=AYE123",
};

const fossaFinding: ScanningFinding = {
  id: "vulnerability:101",
  rule: "npm:unpinned-dependency",
  severity: "high",
  message: "lodash is not pinned to an exact version.",
  path: "npm:lodash@4.17.21",
  url: "https://app.fossa.com/issues/vulnerability/101",
};

function mock(target: object, key: string, value: unknown, restore: Array<() => void> = []) {
  const descriptor = Object.getOwnPropertyDescriptor(target, key);
  Object.defineProperty(target, key, { configurable: true, value });
  restore.push(() => {
    if (descriptor) Object.defineProperty(target, key, descriptor);
  });
}

suite("scanning refresh command", () => {
  let root: vscode.Uri;
  let config: TestConfig;
  let repository: TodoRepository;
  let restore: Array<() => void>;

  setup(async () => {
    root = vscode.Uri.file(await fs.mkdtemp(path.join(os.tmpdir(), "agendo-refresh-")));
    config = new TestConfig(root);
    repository = new TodoRepository(config);
    restore = [];
    mock(vscode.workspace, "isTrusted", true, restore);
  });

  teardown(async () => {
    repository.dispose();
    for (const fn of restore) fn();
    restore = [];
    await fs.rm(root.fsPath, { recursive: true, force: true });
  });

  async function createScanningTodo(
    source: "codeql" | "sonarqube" | "fossa",
    target: string,
    grouping: string,
    scope: string,
    branch?: string,
    revision?: string,
  ): Promise<{ todo: any; id: string }> {
    const sourceDir = path.join(root.fsPath, "code-scanning", source);
    await fs.mkdir(sourceDir, { recursive: true });
    const idPrefix = source === "codeql" ? "cql" : source === "sonarqube" ? "sq" : "fossa";
    const id = `${idPrefix}-001`;
    const provenance = {
      source,
      scope,
      grouping: grouping as any,
      target,
      ...(branch ? { branch } : {}),
      ...(revision ? { revision } : {}),
    };
    const identity = scanningIdentity(provenance);
    const fileName = buildFileName(id, "pending", "p1", "test");
    const filePath = path.join(sourceDir, fileName);
    const content = [
      "---",
      "status: pending",
      "priority: p1",
      `issue_id: "${id}"`,
      `tags: [code-scanning, ${source}]`,
      "dependencies: []",
      `scan_identity: ${identity}`,
      `scan_source: ${source}`,
      `scan_scope: ${JSON.stringify(scope)}`,
      `scan_grouping: ${grouping}`,
      `scan_target: ${JSON.stringify(target)}`,
      ...(branch ? [`scan_branch: ${JSON.stringify(branch)}`] : []),
      ...(revision ? [`scan_revision: ${JSON.stringify(revision)}`] : []),
      "---",
      `# Test ${id}`,
      "",
      "<!-- agendo:scan-evidence:start -->",
      "## Scanner Evidence",
      "<!-- agendo:scan-evidence:end -->",
      "",
    ].join("\n");
    await fs.writeFile(filePath, content);
    await repository.refresh();
    const todos = repository.getTodos();
    const todo = todos.find((t) => t.id === id);
    assert.ok(todo, `Todo ${id} not found after refresh`);
    return { todo, id };
  }

  /** Create a scanning todo file under the given root directory without
   * refreshing any repository. Returns the todo id and file path. */
  async function createScanningTodoFile(
    root: string,
    source: "codeql" | "sonarqube",
    target: string,
    grouping: string,
    scope: string,
  ): Promise<{ id: string; filePath: string }> {
    const sourceDir = path.join(root, "code-scanning", source);
    await fs.mkdir(sourceDir, { recursive: true });
    const id = `${source === "codeql" ? "cql" : "sq"}-001`;
    const provenance = {
      source,
      scope,
      grouping: grouping as any,
      target,
    };
    const identity = scanningIdentity(provenance);
    const fileName = buildFileName(id, "pending", "p1", "test");
    const filePath = path.join(sourceDir, fileName);
    const content = [
      "---",
      "status: pending",
      "priority: p1",
      `issue_id: "${id}"`,
      `tags: [code-scanning, ${source}]`,
      "dependencies: []",
      `scan_identity: ${identity}`,
      `scan_source: ${source}`,
      `scan_scope: ${JSON.stringify(scope)}`,
      `scan_grouping: ${grouping}`,
      `scan_target: ${JSON.stringify(target)}`,
      "---",
      `# Test ${id}`,
      "",
      "<!-- agendo:scan-evidence:start -->",
      "## Scanner Evidence",
      "<!-- agendo:scan-evidence:end -->",
      "",
    ].join("\n");
    await fs.writeFile(filePath, content);
    return { id, filePath };
  }

  test("resolves todo from TodoNode argument", async () => {
    const { id } = await createScanningTodo("codeql", "src/test.ts", "file", "owner/repo");
    const callbacks = new Map<string, (...args: any[]) => Promise<void>>();
    const subscriptions: vscode.Disposable[] = [];
    mock(
      vscode.commands,
      "registerCommand",
      (id: string, cb: (...args: any[]) => Promise<void>) => {
        callbacks.set(id, cb);
        return new vscode.Disposable(() => {});
      },
    );
    mock(vscode.window, "showErrorMessage", async () => undefined, restore);
    mock(vscode.window, "showInformationMessage", async () => undefined, restore);
    registerCommands(
      { subscriptions } as never,
      {
        config: { getWorkspaceFolder: () => ({ uri: root }) },
        repository: { getTodos: () => repository.getTodos(), refresh: () => repository.refresh() },
      } as never,
    );
    const handler = callbacks.get(Command.RefreshScanningTodo);
    assert.ok(handler, "RefreshScanningTodo not registered");
    const node = { kind: "todo", todo: { id, uri: vscode.Uri.joinPath(root, "x.md") } };
    await handler(node);
  });

  test("resolves todo from board todoId argument", async () => {
    const { id } = await createScanningTodo("codeql", "src/test.ts", "file", "owner/repo", "dev");
    let fetchedBranch: string | undefined;
    let importedBranch: string | undefined;
    mock(
      require("../todos/codeScanningService"),
      "fetchCodeQL",
      async (_cwd: string, _run: unknown, branch?: string) => {
        fetchedBranch = branch;
        return { scope: "owner/repo", branch, findings: [codeqlFinding] };
      },
      restore,
    );
    mock(
      require("../todos/codeScanningService"),
      "importScanningFindings",
      async (
        _config: unknown,
        _repository: unknown,
        _source: unknown,
        _scope: unknown,
        _findings: unknown,
        _grouping: unknown,
        options: { branch?: string },
      ) => {
        importedBranch = options.branch;
        return {
          created: 0,
          updated: 1,
          refreshed: 0,
          changes: { added: 0, changed: 1, unchanged: 0, notReturned: 0, uncompared: 0 },
          reviewRequired: [],
        };
      },
      restore,
    );
    mock(
      vscode.window,
      "withProgress",
      async (_opts: unknown, work: () => Promise<void>) => work(),
      restore,
    );
    const callbacks = new Map<string, (...args: any[]) => Promise<void>>();
    const subscriptions: vscode.Disposable[] = [];
    mock(
      vscode.commands,
      "registerCommand",
      (id: string, cb: (...args: any[]) => Promise<void>) => {
        callbacks.set(id, cb);
        return new vscode.Disposable(() => {});
      },
    );
    mock(vscode.window, "showErrorMessage", async () => undefined, restore);
    mock(vscode.window, "showInformationMessage", async () => undefined, restore);
    registerCommands(
      { subscriptions } as never,
      {
        config: { getWorkspaceFolder: () => ({ uri: root }) },
        repository: { getTodos: () => repository.getTodos(), refresh: () => repository.refresh() },
      } as never,
    );
    const handler = callbacks.get(Command.RefreshScanningTodo) as any;
    await handler({ todoId: id });
    assert.strictEqual(fetchedBranch, "dev");
    assert.strictEqual(importedBranch, "dev");
  });

  test("refreshes a selected non-active workspace todo through its owning root context", async () => {
    const rootA = await fs.mkdtemp(path.join(os.tmpdir(), "agendo-owner-a-"));
    const rootB = await fs.mkdtemp(path.join(os.tmpdir(), "agendo-owner-b-"));
    restore.push(
      () => fs.rm(rootA, { recursive: true, force: true }),
      () => fs.rm(rootB, { recursive: true, force: true }),
    );
    const folders = [rootA, rootB].map((root, index) => ({
      uri: vscode.Uri.file(root),
      name: `root-${index}`,
      index,
    })) as vscode.WorkspaceFolder[];
    const originalWorkspaceFolders = vscode.workspace.workspaceFolders;
    Object.defineProperty(vscode.workspace, "workspaceFolders", {
      value: folders,
      configurable: true,
    });
    restore.push(() => {
      Object.defineProperty(vscode.workspace, "workspaceFolders", {
        value: originalWorkspaceFolders,
        configurable: true,
      });
    });
    const { filePath } = await createScanningTodoFile(
      rootB,
      "codeql",
      "src/test.ts",
      "file",
      "owner/repo",
    );
    const state: Record<string, unknown> = {};
    const memento = {
      get: <T>(key: string) => state[key] as T | undefined,
      update: async (key: string, value: unknown) => {
        state[key] = value;
      },
    } as unknown as vscode.Memento;
    const registryConfig = new WorkspaceRootsConfig(folders, memento);
    const registry = new TodoRootRegistry(registryConfig, memento);
    const descriptors = registry.getRoots();
    assert.strictEqual(descriptors.length, 2);
    registry.setActiveRoot(descriptors[0].id);
    const contexts = registry.getContexts();
    const selectedContext = contexts.find(
      (ctx) => ctx.descriptor.uri.fsPath === rootB,
    );
    assert.ok(selectedContext, "Expected context for the non-active workspace");
    await selectedContext.repository.refresh();
    const todo = selectedContext.repository.getTodos()[0];
    assert.ok(todo, "Expected scanner todo in the non-active root");
    const activeRepository = new TodoRepository(new ConfigService(memento, vscode.Uri.file(rootA)));
    restore.push(() => activeRepository.dispose(), () => registry.dispose());
    await activeRepository.refresh();

    let fetchedWorkspace: string | undefined;
    let importedConfig: ConfigService | undefined;
    let importedRepository: TodoRepository | undefined;
    mock(
      vscode.window,
      "withProgress",
      async (_options: unknown, work: () => Promise<void>) => work(),
      restore,
    );
    mock(vscode.window, "showInformationMessage", async () => undefined, restore);
    mock(
      require("../todos/codeScanningService"),
      "fetchCodeQL",
      async (workspacePath: string) => {
        fetchedWorkspace = workspacePath;
        return { scope: "owner/repo", findings: [codeqlFinding] };
      },
      restore,
    );
    mock(
      require("../todos/codeScanningService"),
      "importScanningFindings",
      async (config: ConfigService, repository: TodoRepository) => {
        importedConfig = config;
        importedRepository = repository;
        return {
          created: 0,
          updated: 0,
          refreshed: 1,
          changes: { added: 0, changed: 1, unchanged: 0, notReturned: 0, uncompared: 0 },
          reviewRequired: [],
        };
      },
      restore,
    );
    const callbacks = new Map<string, (...args: any[]) => Promise<void>>();
    const subscriptions: vscode.Disposable[] = [];
    mock(
      vscode.commands,
      "registerCommand",
      (id: string, callback: (...args: any[]) => Promise<void>) => {
        callbacks.set(id, callback);
        return new vscode.Disposable(() => {});
      },
    );
    registerCommands(
      { subscriptions } as never,
      {
        config: new ConfigService(memento, vscode.Uri.file(rootA)),
        repository: activeRepository,
        rootRegistry: registry,
      } as never,
    );

    await callbacks.get(Command.RefreshScanningTodo)?.({ kind: "todo", todo });
    assert.strictEqual(fetchedWorkspace, rootB);
    assert.strictEqual(importedConfig, selectedContext.config);
    assert.strictEqual(importedRepository, selectedContext.repository);
    assert.strictEqual(filePath.startsWith(rootB), true);
  });

  test("rejects non-scanner todo for refresh", async () => {
    const errors: string[] = [];
    mock(
      vscode.window,
      "showErrorMessage",
      async (msg: string) => {
        errors.push(msg);
      },
      restore,
    );
    const nonScanner = { id: "001", uri: vscode.Uri.joinPath(root, "001-pending-p1-x.md") };
    const callbacks = new Map<string, (...args: any[]) => Promise<void>>();
    const subscriptions: vscode.Disposable[] = [];
    mock(
      vscode.commands,
      "registerCommand",
      (id: string, cb: (...args: any[]) => Promise<void>) => {
        callbacks.set(id, cb);
        return new vscode.Disposable(() => {});
      },
    );
    registerCommands(
      { subscriptions } as never,
      {
        config: { getWorkspaceFolder: () => ({ uri: root }) },
        repository: { getTodos: () => repository.getTodos(), refresh: () => repository.refresh() },
      } as never,
    );
    const handler = callbacks.get(Command.RefreshScanningTodo) as any;
    await handler({ kind: "todo", todo: nonScanner });
    assert.ok(errors.some((e) => e.includes("not a scanner-imported todo")));
  });

  test("CodeQL scope mismatch rejects before importing", async () => {
    const { id } = await createScanningTodo("codeql", "src/test.ts", "file", "owner/repo");
    const errors: string[] = [];
    let importCalled = false;
    mock(
      vscode.window,
      "showErrorMessage",
      async (msg: string) => {
        errors.push(msg);
      },
      restore,
    );
    mock(
      vscode.window,
      "withProgress",
      async (_opts: unknown, work: () => Promise<void>) => work(),
      restore,
    );
    mock(
      require("../todos/codeScanningService"),
      "fetchCodeQL",
      async () => ({ scope: "other/repo", findings: [codeqlFinding] }),
      restore,
    );
    mock(
      require("../todos/codeScanningService"),
      "importScanningFindings",
      async () => {
        importCalled = true;
        return {
          created: 0,
          updated: 0,
          refreshed: 0,
          changes: { added: 0, changed: 0, unchanged: 0, notReturned: 0, uncompared: 0 },
          reviewRequired: [],
        };
      },
      restore,
    );
    const callbacks = new Map<string, (...args: any[]) => Promise<void>>();
    const subscriptions: vscode.Disposable[] = [];
    mock(
      vscode.commands,
      "registerCommand",
      (id: string, cb: (...args: any[]) => Promise<void>) => {
        callbacks.set(id, cb);
        return new vscode.Disposable(() => {});
      },
    );
    registerCommands(
      { subscriptions } as never,
      {
        config: { getWorkspaceFolder: () => ({ uri: root }) },
        repository: { getTodos: () => repository.getTodos(), refresh: () => repository.refresh() },
      } as never,
    );
    const handler = callbacks.get(Command.RefreshScanningTodo) as any;
    await handler({ kind: "todo", todo: repository.getTodos().find((t) => t.id === id) as any });
    assert.ok(
      errors.some((e) => e.includes("other/repo") && e.includes("owner/repo")),
      "Scope mismatch error not shown",
    );
    assert.strictEqual(importCalled, false, "Importer called despite scope mismatch");
  });

  test("CodeQL refresh preserves stored scope and grouping", async () => {
    const { id } = await createScanningTodo("codeql", "js/test-rule", "rule", "owner/repo");
    let capturedGrouping: string | undefined;
    let capturedScope: string | undefined;
    let capturedFindings: ScanningFinding[] | undefined;
    mock(
      require("../todos/codeScanningService"),
      "fetchCodeQL",
      async () => ({ scope: "owner/repo", findings: [codeqlFinding] }),
      restore,
    );
    mock(
      require("../todos/codeScanningService"),
      "importScanningFindings",
      async (
        _c: unknown,
        _r: unknown,
        _s: unknown,
        scope: string,
        findings: ScanningFinding[],
        grouping: string,
        options?: { target?: string },
      ) => {
        capturedScope = scope;
        capturedGrouping = grouping;
        capturedFindings = findings;
        assert.strictEqual(options?.target, "src/test.ts");
        return {
          created: 0,
          updated: 2,
          refreshed: 0,
          changes: { added: 0, changed: 1, unchanged: 0, notReturned: 0, uncompared: 0 },
          reviewRequired: [],
        };
      },
      restore,
    );
    mock(vscode.window, "showErrorMessage", async () => undefined, restore);
    mock(vscode.window, "showInformationMessage", async () => undefined, restore);
    mock(
      vscode.window,
      "withProgress",
      async (_opts: unknown, work: () => Promise<void>) => work(),
      restore,
    );
    const callbacks = new Map<string, (...args: any[]) => Promise<void>>();
    const subscriptions: vscode.Disposable[] = [];
    mock(
      vscode.commands,
      "registerCommand",
      (id: string, cb: (...args: any[]) => Promise<void>) => {
        callbacks.set(id, cb);
        return new vscode.Disposable(() => {});
      },
    );
    registerCommands(
      { subscriptions } as never,
      {
        config: { getWorkspaceFolder: () => ({ uri: root }) },
        repository: { getTodos: () => repository.getTodos(), refresh: () => repository.refresh() },
      } as never,
    );
    const handler = callbacks.get(Command.RefreshScanningTodo) as any;
    await handler({ kind: "todo", todo: repository.getTodos().find((t) => t.id === id) as any });
    assert.strictEqual(capturedScope, "owner/repo");
    assert.strictEqual(capturedGrouping, "rule");
    assert.strictEqual(capturedFindings?.length, 1);
  });

  /**
   * Writes a consolidated CodeQL file todo carrying an additive branch block.
   * `branches` are the lanes; the last one becomes the primary lane stamped in
   * frontmatter, matching what the importer persists.
   */
  async function createConsolidatedCodeqlTodo(branches: string[]): Promise<string> {
    const sourceDir = path.join(root.fsPath, "code-scanning", "codeql");
    await fs.mkdir(sourceDir, { recursive: true });
    const id = "cql-001";
    const primary = branches[branches.length - 1];
    const provenance: ScanningProvenance = {
      source: "codeql",
      scope: "owner/repo",
      grouping: "file",
      target: "src/test.ts",
      ...(primary ? { branch: primary } : {}),
    };
    const identity = scanningIdentity(provenance);
    const lanes = branches.map((branch) => {
      const snapshot: ScanningSnapshot = {
        ...provenance,
        ...(branch ? { branch } : {}),
        version: 1,
        retrievedAt: "2026-10-25T22:00:00.000Z",
        findings: [{ ...codeqlFinding, returned: true }],
        rules: [],
      };
      return { snapshot };
    });
    const fileName = buildFileName(id, "pending", "p1", "test");
    const filePath = path.join(sourceDir, fileName);
    const content = [
      "---",
      "status: pending",
      "priority: p1",
      `issue_id: "${id}"`,
      "tags: [code-scanning, codeql]",
      "dependencies: []",
      `scan_identity: ${identity}`,
      "scan_source: codeql",
      `scan_scope: ${JSON.stringify("owner/repo")}`,
      "scan_grouping: file",
      `scan_target: ${JSON.stringify("src/test.ts")}`,
      ...(primary ? [`scan_branch: ${JSON.stringify(primary)}`] : []),
      "---",
      `# Test ${id}`,
      "",
      "<!-- agendo:scan-evidence:start -->",
      "## Scanner Evidence",
      serializeScannerBranches(lanes),
      "<!-- agendo:scan-evidence:end -->",
      "",
    ].join("\n");
    await fs.writeFile(filePath, content);
    await repository.refresh();
    assert.ok(repository.getTodos().some((t) => t.id === id), `Todo ${id} not found after refresh`);
    return id;
  }

  /** Register commands, invoke the refresh handler for `id`, and report which
   * branch reached the CodeQL adapter. */
  async function runRefresh(
    id: string,
    pick: (items: unknown[]) => unknown,
  ): Promise<{ branch: string | undefined; fetchCalled: boolean; prompts: number }> {
    let branch: string | undefined;
    let fetchCalled = false;
    let prompts = 0;
    mock(
      require("../todos/codeScanningService"),
      "fetchCodeQL",
      async (_cwd: string, _run: unknown, selectedBranch?: string) => {
        fetchCalled = true;
        branch = selectedBranch;
        return { scope: "owner/repo", branch: selectedBranch, findings: [codeqlFinding] };
      },
      restore,
    );
    mock(
      require("../todos/codeScanningService"),
      "importScanningFindings",
      async () => ({
        created: 0,
        updated: 1,
        refreshed: 0,
        changes: { added: 0, changed: 1, unchanged: 0, notReturned: 0, uncompared: 0 },
        reviewRequired: [],
      }),
      restore,
    );
    mock(vscode.window, "showErrorMessage", async () => undefined, restore);
    mock(vscode.window, "showInformationMessage", async () => undefined, restore);
    mock(
      vscode.window,
      "showQuickPick",
      async (items: unknown[]) => {
        prompts++;
        return pick(items);
      },
      restore,
    );
    mock(
      vscode.window,
      "withProgress",
      async (_opts: unknown, work: () => Promise<void>) => work(),
      restore,
    );
    const callbacks = new Map<string, (...args: any[]) => Promise<void>>();
    const subscriptions: vscode.Disposable[] = [];
    mock(
      vscode.commands,
      "registerCommand",
      (cmdId: string, cb: (...args: any[]) => Promise<void>) => {
        callbacks.set(cmdId, cb);
        return new vscode.Disposable(() => {});
      },
    );
    registerCommands(
      { subscriptions } as never,
      {
        config: { getWorkspaceFolder: () => ({ uri: root }) },
        repository: { getTodos: () => repository.getTodos(), refresh: () => repository.refresh() },
      } as never,
    );
    const handler = callbacks.get(Command.RefreshScanningTodo) as any;
    await handler({ kind: "todo", todo: repository.getTodos().find((t) => t.id === id) as any });
    return { branch, fetchCalled, prompts };
  }

  test("targeted refresh chooses the requested consolidated lane", async () => {
    const id = await createConsolidatedCodeqlTodo(["main", "dev"]);
    const result = await runRefresh(id, (items) => {
      assert.deepStrictEqual(
        items.map((item: any) => item.label),
        ["main", "dev"],
        "QuickPick must offer every retained lane",
      );
      return items[1];
    });
    assert.strictEqual(result.prompts, 1, "exactly one lane prompt for a multi-lane todo");
    assert.strictEqual(result.fetchCalled, true);
    assert.strictEqual(
      result.branch,
      "dev",
      "the selected lane's branch must reach the CodeQL adapter, not the stored primary",
    );
  });

  test("cancelling the lane prompt aborts with no scanner call", async () => {
    const id = await createConsolidatedCodeqlTodo(["main", "dev"]);
    const result = await runRefresh(id, () => undefined);
    assert.strictEqual(result.prompts, 1, "the lane prompt is shown before any scanner call");
    assert.strictEqual(result.fetchCalled, false, "cancel must not contact the scanner");
    assert.strictEqual(result.branch, undefined);
  });

  test("single-lane consolidated todo skips the prompt entirely", async () => {
    const id = await createConsolidatedCodeqlTodo(["dev"]);
    const result = await runRefresh(id, () => undefined);
    assert.strictEqual(result.prompts, 0, "one lane means no choice to make");
    assert.strictEqual(result.fetchCalled, true);
    assert.strictEqual(result.branch, "dev");
  });

  /**
   * Writes a consolidated SonarQube file todo carrying an additive branch block.
   * `branches` are the lanes; the last one becomes the primary lane stamped in
   * frontmatter, matching what the importer persists.
   */
  async function createConsolidatedSonarQubeTodo(branches: string[]): Promise<string> {
    const sourceDir = path.join(root.fsPath, "code-scanning", "sonarqube");
    await fs.mkdir(sourceDir, { recursive: true });
    const id = "sq-001";
    const primary = branches[branches.length - 1];
    const scope = "sonarqube:project-key";
    const provenance: ScanningProvenance = {
      source: "sonarqube",
      scope,
      grouping: "file",
      target: "src/main.ts",
      ...(primary ? { branch: primary } : {}),
    };
    const identity = scanningIdentity(provenance);
    const lanes = branches.map((branch) => {
      const snapshot: ScanningSnapshot = {
        ...provenance,
        ...(branch ? { branch } : {}),
        version: 1,
        retrievedAt: "2026-10-25T22:00:00.000Z",
        findings: [{ ...sonarFinding, returned: true }],
        rules: [],
      };
      return { snapshot };
    });
    const fileName = buildFileName(id, "pending", "p1", "test");
    const filePath = path.join(sourceDir, fileName);
    const content = [
      "---",
      "status: pending",
      "priority: p1",
      `issue_id: "${id}"`,
      "tags: [code-scanning, sonarqube]",
      "dependencies: []",
      `scan_identity: ${identity}`,
      "scan_source: sonarqube",
      `scan_scope: ${JSON.stringify(scope)}`,
      "scan_grouping: file",
      `scan_target: ${JSON.stringify("src/main.ts")}`,
      ...(primary ? [`scan_branch: ${JSON.stringify(primary)}`] : []),
      "---",
      `# Test ${id}`,
      "",
      "<!-- agendo:scan-evidence:start -->",
      "## Scanner Evidence",
      serializeScannerBranches(lanes),
      "<!-- agendo:scan-evidence:end -->",
      "",
    ].join("\n");
    await fs.writeFile(filePath, content);
    await repository.refresh();
    assert.ok(repository.getTodos().some((t) => t.id === id), `Todo ${id} not found after refresh`);
    return id;
  }

  /** Register commands, invoke the refresh handler for `id`, and report which
   * branch reached the SonarQube CLI adapter. */
  async function runRefreshSonar(
    id: string,
    pick: (items: unknown[]) => unknown,
  ): Promise<{ branch: string | undefined; fetchCalled: boolean; prompts: number }> {
    let branch: string | undefined;
    let fetchCalled = false;
    let prompts = 0;
    mock(
      require("../todos/codeScanningService"),
      "sonarQubeCliServer",
      async () => "https://sonar.example.com/",
      restore,
    );
    mock(
      require("../todos/codeScanningService"),
      "fetchSonarQubeCli",
      async (_cwd: string, _server: string, _project: string, _undefined: unknown, selectedBranch?: string) => {
        fetchCalled = true;
        branch = selectedBranch;
        return { scope: "sonarqube:project-key", branch: selectedBranch, findings: [sonarFinding] };
      },
      restore,
    );
    mock(
      require("../todos/codeScanningService"),
      "importScanningFindings",
      async () => ({
        created: 0,
        updated: 1,
        refreshed: 0,
        changes: { added: 0, changed: 1, unchanged: 0, notReturned: 0, uncompared: 0 },
        reviewRequired: [],
      }),
      restore,
    );
    mock(vscode.window, "showErrorMessage", async () => undefined, restore);
    mock(vscode.window, "showInformationMessage", async () => undefined, restore);
    mock(
      vscode.window,
      "showQuickPick",
      async (items: Array<{ cli?: boolean }>) => {
        if (items[0]?.cli !== undefined) return items.find((item) => item.cli);
        prompts++;
        return pick(items);
      },
      restore,
    );
    mock(
      vscode.window,
      "withProgress",
      async (_opts: unknown, work: () => Promise<void>) => work(),
      restore,
    );
    const callbacks = new Map<string, (...args: any[]) => Promise<void>>();
    const subscriptions: vscode.Disposable[] = [];
    mock(
      vscode.commands,
      "registerCommand",
      (cmdId: string, cb: (...args: any[]) => Promise<void>) => {
        callbacks.set(cmdId, cb);
        return new vscode.Disposable(() => {});
      },
    );
    registerCommands(
      { subscriptions } as never,
      {
        config: { getWorkspaceFolder: () => ({ uri: root }) },
        repository: { getTodos: () => repository.getTodos(), refresh: () => repository.refresh() },
      } as never,
    );
    const handler = callbacks.get(Command.RefreshScanningTodo) as any;
    await handler({ kind: "todo", todo: repository.getTodos().find((t) => t.id === id) as any });
    return { branch, fetchCalled, prompts };
  }

  test("consolidated SonarQube refresh chooses the requested lane after a different lane was primary", async () => {
    // The todo's frontmatter stamps the last-imported lane ("dev") as primary.
    // The user selects "main" from the picker; the refresh must use main, not dev.
    const id = await createConsolidatedSonarQubeTodo(["main", "dev"]);
    const result = await runRefreshSonar(id, (items) => {
      assert.deepStrictEqual(
        items.map((item: any) => item.label),
        ["main", "dev"],
        "QuickPick must offer every retained lane",
      );
      return items[0]; // user picks "main"
    });
    assert.strictEqual(result.prompts, 1, "exactly one lane prompt for a multi-lane todo");
    assert.strictEqual(result.fetchCalled, true);
    assert.strictEqual(
      result.branch,
      "main",
      "the selected lane's branch must reach the SonarQube CLI adapter, not the stored primary",
    );
  });

  test("cancelling the consolidated SonarQube lane prompt aborts with no scanner call", async () => {
    const id = await createConsolidatedSonarQubeTodo(["main", "dev"]);
    const result = await runRefreshSonar(id, () => undefined);
    assert.strictEqual(result.prompts, 1, "the lane prompt is shown before any scanner call");
    assert.strictEqual(result.fetchCalled, false, "cancel must not contact the scanner");
    assert.strictEqual(result.branch, undefined);
  });

  test("CodeQL refresh handles empty file target", async () => {
    const { id } = await createScanningTodo("codeql", "", "file", "owner/repo");
    let capturedOptions: { target?: string } | undefined;
    mock(
      require("../todos/codeScanningService"),
      "fetchCodeQL",
      async () => ({
        scope: "owner/repo",
        findings: [{ ...codeqlFinding, path: "", line: undefined }],
      }),
      restore,
    );
    mock(
      require("../todos/codeScanningService"),
      "importScanningFindings",
      async (
        _c: unknown,
        _r: unknown,
        _s: unknown,
        _scope: string,
        _findings: ScanningFinding[],
        _grouping: string,
        _options?: { target?: string },
      ) => {
        capturedOptions = _options;
        return {
          created: 0,
          updated: 2,
          refreshed: 0,
          changes: { added: 0, changed: 1, unchanged: 0, notReturned: 0, uncompared: 0 },
          reviewRequired: [],
        };
      },
      restore,
    );
    mock(vscode.window, "showErrorMessage", async () => undefined, restore);
    mock(vscode.window, "showInformationMessage", async () => undefined, restore);
    mock(
      vscode.window,
      "withProgress",
      async (_opts: unknown, work: () => Promise<void>) => work(),
      restore,
    );
    const callbacks = new Map<string, (...args: any[]) => Promise<void>>();
    const subscriptions: vscode.Disposable[] = [];
    mock(
      vscode.commands,
      "registerCommand",
      (id: string, cb: (...args: any[]) => Promise<void>) => {
        callbacks.set(id, cb);
        return new vscode.Disposable(() => {});
      },
    );
    registerCommands(
      { subscriptions } as never,
      {
        config: { getWorkspaceFolder: () => ({ uri: root }) },
        repository: { getTodos: () => repository.getTodos(), refresh: () => repository.refresh() },
      } as never,
    );
    const handler = callbacks.get(Command.RefreshScanningTodo) as any;
    await handler({ kind: "todo", todo: repository.getTodos().find((t) => t.id === id) as any });
    assert.strictEqual(capturedOptions?.target, "");
  });

  test("CodeQL refresh handles finding no longer returned", async () => {
    await importScanningFindings(config, repository, "codeql", "owner/repo", [codeqlFinding]);
    const { id, uri } = repository.getTodos()[0];
    const verified = (await fs.readFile(uri.fsPath, "utf8"))
      .replace("- [ ] Review each finding", "- [x] Review each finding")
      .replace("- [ ] Verify changes", "- [x] Verify changes");
    await fs.writeFile(uri.fsPath, verified);
    const infoMessages: string[] = [];
    mock(
      require("../todos/codeScanningService"),
      "fetchCodeQL",
      async () => ({
        scope: "owner/repo",
        findings: [{ ...codeqlFinding, id: "999", path: "other.ts" }],
      }),
      restore,
    );
    mock(vscode.window, "showErrorMessage", async () => undefined, restore);
    mock(
      vscode.window,
      "showInformationMessage",
      async (msg: string) => {
        infoMessages.push(msg);
      },
      restore,
    );
    mock(
      vscode.window,
      "withProgress",
      async (_opts: unknown, work: () => Promise<void>) => work(),
      restore,
    );
    const callbacks = new Map<string, (...args: any[]) => Promise<void>>();
    const subscriptions: vscode.Disposable[] = [];
    mock(
      vscode.commands,
      "registerCommand",
      (id: string, cb: (...args: any[]) => Promise<void>) => {
        callbacks.set(id, cb);
        return new vscode.Disposable(() => {});
      },
    );
    registerCommands(
      { subscriptions } as never,
      {
        config: Object.assign(config, { getWorkspaceFolder: () => ({ uri: root }) }),
        repository,
      } as never,
    );
    const handler = callbacks.get(Command.RefreshScanningTodo) as any;
    await handler({ kind: "todo", todo: repository.getTodos().find((t) => t.id === id) as any });
    assert.ok(
      infoMessages.some((m) => m.includes("1 no longer returned") && m.includes(id)),
      "No-longer-returned message not shown",
    );
    const refreshed = repository.getTodos().find((todo) => todo.id === id);
    assert.ok(refreshed);
    const content = await fs.readFile(refreshed.uri.fsPath, "utf8");
    assert.strictEqual(refreshed.status, "completed");
    assert.match(content, /- \[x\] \[100\].*\(not returned\)/);
    assert.match(content, /1 cleared \(not returned\)/);
    assert.match(content, /scan_review_required: false/);

    await handler({ kind: "todo", todo: refreshed });
    assert.match(infoMessages[infoMessages.length - 1] ?? "", /0 updated, 1 existing checked/);
    assert.strictEqual(await fs.readFile(refreshed.uri.fsPath, "utf8"), content);
  });

  test("missing scan_scope shows re-import diagnostic", async () => {
    const sourceDir = path.join(root.fsPath, "code-scanning", "codeql");
    await fs.mkdir(sourceDir, { recursive: true });
    const filePath = path.join(sourceDir, "cql-001-pending-p1-test.md");
    const content = [
      "---",
      "status: pending",
      "priority: p1",
      'issue_id: "cql-001"',
      "tags: [code-scanning, codeql]",
      "dependencies: []",
      "scan_source: codeql",
      "scan_grouping: file",
      'scan_target: "src/test.ts"',
      "---",
      "# Test cql-001",
      "",
      "<!-- agendo:scan-evidence:start -->",
      "## Scanner Evidence",
      "<!-- agendo:scan-evidence:end -->",
      "",
    ].join("\n");
    await fs.writeFile(filePath, content);
    await repository.refresh();
    const errors: string[] = [];
    mock(
      vscode.window,
      "showErrorMessage",
      async (msg: string) => {
        errors.push(msg);
      },
      restore,
    );
    const callbacks = new Map<string, (...args: any[]) => Promise<void>>();
    const subscriptions: vscode.Disposable[] = [];
    mock(
      vscode.commands,
      "registerCommand",
      (id: string, cb: (...args: any[]) => Promise<void>) => {
        callbacks.set(id, cb);
        return new vscode.Disposable(() => {});
      },
    );
    registerCommands(
      { subscriptions } as never,
      {
        config: { getWorkspaceFolder: () => ({ uri: root }) },
        repository: { getTodos: () => repository.getTodos(), refresh: () => repository.refresh() },
      } as never,
    );
    const handler = callbacks.get(Command.RefreshScanningTodo) as any;
    await handler({
      kind: "todo",
      todo: repository.getTodos().find((t) => t.id === "cql-001") as any,
    });
    assert.ok(
      errors.some((e) => e.includes("provenance") || e.includes("re-import")),
      "No provenance diagnostic shown",
    );
  });

  test("untrusted workspace blocks refresh", async () => {
    mock(vscode.workspace, "isTrusted", false, restore);
    const warnings: string[] = [];
    mock(
      vscode.window,
      "showWarningMessage",
      async (msg: string) => {
        warnings.push(msg);
      },
      restore,
    );
    const { id } = await createScanningTodo("codeql", "src/test.ts", "file", "owner/repo");
    const callbacks = new Map<string, (...args: any[]) => Promise<void>>();
    const subscriptions: vscode.Disposable[] = [];
    mock(
      vscode.commands,
      "registerCommand",
      (id: string, cb: (...args: any[]) => Promise<void>) => {
        callbacks.set(id, cb);
        return new vscode.Disposable(() => {});
      },
    );
    registerCommands(
      { subscriptions } as never,
      {
        config: { getWorkspaceFolder: () => ({ uri: root }) },
        repository: { getTodos: () => repository.getTodos(), refresh: () => repository.refresh() },
      } as never,
    );
    const handler = callbacks.get(Command.RefreshScanningTodo) as any;
    await handler({ kind: "todo", todo: repository.getTodos().find((t) => t.id === id) as any });
    assert.ok(warnings.some((w) => w.includes("Trust this workspace")));
  });

  test("import and refresh share lock until repository refresh finishes", async () => {
    const errors: string[] = [];
    const warnings: string[] = [];
    mock(
      vscode.window,
      "showErrorMessage",
      async (msg: string) => {
        errors.push(msg);
      },
      restore,
    );
    mock(
      vscode.window,
      "showWarningMessage",
      async (msg: string) => {
        warnings.push(msg);
      },
      restore,
    );
    mock(
      vscode.window,
      "showQuickPick",
      async () => undefined,
      restore,
    );
    const callbacks = new Map<string, (...args: any[]) => Promise<void>>();
    const subscriptions: vscode.Disposable[] = [];
    let refreshCount = 0;
    let refreshResolve: (() => void) | undefined;
    const refreshPromise = new Promise<void>((resolve) => {
      refreshResolve = resolve;
    });
    let notifyRefreshStarted: () => void = () => {};
    const refreshStarted = new Promise<void>((resolve) => {
      notifyRefreshStarted = resolve;
    });
    mock(
      vscode.commands,
      "registerCommand",
      (id: string, cb: (...args: any[]) => Promise<void>) => {
        callbacks.set(id, cb);
        return new vscode.Disposable(() => {});
      },
    );
    registerCommands(
      { subscriptions } as never,
      {
        config: { getWorkspaceFolder: () => ({ uri: root }) },
        repository: {
          refresh: () => {
            refreshCount++;
            notifyRefreshStarted();
            return refreshPromise;
          },
        },
      } as never,
    );
    const importHandler = callbacks.get(Command.ImportCodeScanning) as any;
    const refreshHandler = callbacks.get(Command.RefreshScanningTodo) as any;
    const first = importHandler();
    await refreshStarted;
    await refreshHandler();
    assert.strictEqual(refreshCount, 1, "Second command ran while first held lock");
    refreshResolve?.();
    await first;
    refreshResolve = undefined;
  });

  test("Sonar refresh uses fixed server/project from provenance", async () => {
    const scope = "https://sonar.example.com/#project";
    const { id } = await createScanningTodo("sonarqube", "AYE123", "finding", scope, "dev");
    let capturedServer: string | undefined;
    let capturedProject: string | undefined;
    let capturedBranch: string | undefined;
    let importedBranch: string | undefined;
    mock(
      require("../todos/codeScanningService"),
      "fetchSonarQube",
      async (
        server: string,
        project: string,
        _token: string,
        _request: unknown,
        { branch }: Pick<NonNullable<Parameters<typeof import("../todos/codeScanningService").fetchSonarQube>[4]>, "branch">,
      ) => {
        capturedServer = server;
        capturedProject = project;
        capturedBranch = branch;
        return { scope, branch, findings: [sonarFinding] };
      },
      restore,
    );
    mock(
      vscode.window,
      "showQuickPick",
      async (items: Array<{ cli?: boolean }>) => {
        if (items[0]?.cli !== undefined) {
          return { cli: false };
        }
        return undefined;
      },
      restore,
    );
    mock(
      vscode.window,
      "showInputBox",
      async (opts: { prompt?: string; value?: string }) => {
        if (opts.prompt?.includes("token")) return "test-token";
        return undefined;
      },
      restore,
    );
    mock(
      require("../todos/codeScanningService"),
      "importScanningFindings",
      async (
        _c: unknown,
        _r: unknown,
        _s: unknown,
        _scope: string,
        _findings: ScanningFinding[],
        _grouping: string,
        options?: { target?: string; branch?: string },
      ) => {
        importedBranch = options?.branch;
        return {
          created: 0,
          updated: 2,
          refreshed: 0,
          changes: { added: 0, changed: 1, unchanged: 0, notReturned: 0, uncompared: 0 },
          reviewRequired: [],
        };
      },
      restore,
    );
    mock(vscode.window, "showErrorMessage", async () => undefined, restore);
    mock(vscode.window, "showInformationMessage", async () => undefined, restore);
    mock(
      vscode.window,
      "withProgress",
      async (_opts: unknown, work: () => Promise<void>) => work(),
      restore,
    );
    mock(
      vscode.workspace,
      "getConfiguration",
      () => ({
        get: () => undefined,
        update: async () => undefined,
        has: () => false,
        inspect: () => undefined,
      }),
      restore,
    );
    const callbacks = new Map<string, (...args: any[]) => Promise<void>>();
    const subscriptions: vscode.Disposable[] = [];
    const secretsStore = new Map<string, string>();
    const secrets = {
      get: async (key: string) => {
        return secretsStore.get(key);
      },
      store: async (key: string, value: string) => {
        secretsStore.set(key, value);
      },
      delete: async (key: string) => {
        secretsStore.delete(key);
      },
    };
    mock(
      vscode.commands,
      "registerCommand",
      (id: string, cb: (...args: any[]) => Promise<void>) => {
        callbacks.set(id, cb);
        return new vscode.Disposable(() => {});
      },
    );
    registerCommands(
      {
        subscriptions,
        secrets,
      } as never,
      {
        config: { getWorkspaceFolder: () => ({ uri: root }) },
        repository: { getTodos: () => repository.getTodos(), refresh: () => repository.refresh() },
      } as never,
    );
    const handler = callbacks.get(Command.RefreshScanningTodo) as any;
    await handler({ kind: "todo", todo: repository.getTodos().find((t) => t.id === id) as any });
    assert.strictEqual(capturedServer, "https://sonar.example.com/");
    assert.strictEqual(capturedProject, "project");
    assert.strictEqual(capturedBranch, "dev");
    assert.strictEqual(importedBranch, "dev");
  });

  test("Sonar CLI mismatch aborts before fetch", async () => {
    const scope = "https://sonar.example.com/project";
    const { id } = await createScanningTodo("sonarqube", "AYE123", "finding", scope);
    const errors: string[] = [];
    let fetchCalled = false;
    mock(
      require("../todos/codeScanningService"),
      "fetchCodeQL",
      async () => ({ scope: "owner/repo", findings: [codeqlFinding] }),
      restore,
    );
    mock(
      require("../todos/codeScanningService"),
      "fetchSonarQube",
      async () => {
        fetchCalled = true;
        return { scope, findings: [] };
      },
      restore,
    );
    mock(
      require("../todos/codeScanningService"),
      "sonarQubeCliServer",
      async () => "https://other-server.example.com/",
      restore,
    );
    mock(
      vscode.window,
      "showErrorMessage",
      async (msg: string) => {
        errors.push(msg);
      },
      restore,
    );
    mock(
      vscode.window,
      "showQuickPick",
      async (items: Array<{ cli?: boolean }>) => {
        if (items[0]?.cli !== undefined) {
          return { cli: true };
        }
        return undefined;
      },
      restore,
    );
    mock(
      vscode.window,
      "withProgress",
      async (_opts: unknown, work: () => Promise<void>) => work(),
      restore,
    );
    const callbacks = new Map<string, (...args: any[]) => Promise<void>>();
    const subscriptions: vscode.Disposable[] = [];
    mock(
      vscode.commands,
      "registerCommand",
      (id: string, cb: (...args: any[]) => Promise<void>) => {
        callbacks.set(id, cb);
        return new vscode.Disposable(() => {});
      },
    );
    registerCommands(
      { subscriptions } as never,
      {
        config: { getWorkspaceFolder: () => ({ uri: root }) },
        repository: { getTodos: () => repository.getTodos(), refresh: () => repository.refresh() },
      } as never,
    );
    const handler = callbacks.get(Command.RefreshScanningTodo) as any;
    await handler({ kind: "todo", todo: repository.getTodos().find((t) => t.id === id) as any });
    assert.strictEqual(fetchCalled, false, "Fetch called after CLI mismatch");
    assert.ok(errors.some((e) => e.includes("CLI connection") || e.includes("different server")));
  });

  test("FOSSA refresh dispatches to the FOSSA adapter at the current analyzed revision", async () => {
    const scope = "https://app.fossa.com/#git+github.com/owner/repo";
    const { id } = await createScanningTodo(
      "fossa",
      "npm:lodash@4.17.21",
      "package",
      scope,
      undefined,
      "stored-rev",
    );
    let metadataRef: string | undefined;
    let metadataCalls = 0;
    let fetchedRevision: string | undefined;
    let importedSource: string | undefined;
    let importedRevision: string | undefined;
    let importedGrouping: string | undefined;
    mock(
      require("../todos/fossaApi"),
      "fetchFossaProjectMetadata",
      async (
        _server: string,
        _locator: string,
        _token: string,
        _request: unknown,
        ref?: string,
      ) => {
        metadataCalls++;
        metadataRef = ref;
        return {
          locator: "git+github.com/owner/repo",
          defaultBranch: "main",
          trackingBranches: ["main"],
          lastAnalyzedRevision: "current-rev",
        };
      },
      restore,
    );
    mock(
      require("../todos/fossaApi"),
      "fetchFossaFindings",
      async (_server: string, options: { revision: string }) => {
        fetchedRevision = options.revision;
        return {
          scope,
          revision: options.revision,
          categories: ["vulnerability"],
          findings: [fossaFinding],
          ignored: 2,
        };
      },
      restore,
    );
    mock(
      require("../todos/codeScanningService"),
      "importScanningFindings",
      async (
        _config: unknown,
        _repository: unknown,
        source: string,
        _scanScope: string,
        _findings: ScanningFinding[],
        grouping: string,
        options?: { revision?: string },
      ) => {
        importedSource = source;
        importedGrouping = grouping;
        importedRevision = options?.revision;
        return {
          created: 0,
          updated: 0,
          refreshed: 1,
          changes: { added: 0, changed: 0, unchanged: 1, notReturned: 0, uncompared: 0 },
          reviewRequired: [],
        };
      },
      restore,
    );
    const infoMessages: string[] = [];
    mock(vscode.window, "showErrorMessage", async () => undefined, restore);
    mock(
      vscode.window,
      "showInformationMessage",
      async (msg: string) => {
        infoMessages.push(msg);
      },
      restore,
    );
    mock(
      vscode.window,
      "withProgress",
      async (_opts: unknown, work: () => Promise<void>) => work(),
      restore,
    );
    const callbacks = new Map<string, (...args: any[]) => Promise<void>>();
    const subscriptions: vscode.Disposable[] = [];
    mock(
      vscode.commands,
      "registerCommand",
      (id: string, cb: (...args: any[]) => Promise<void>) => {
        callbacks.set(id, cb);
        return new vscode.Disposable(() => {});
      },
    );
    registerCommands(
      {
        subscriptions,
        secrets: {
          get: async (key: string) => (key === `agendo.fossa:git+github.com/owner/repo` ? "token" : undefined),
          store: async () => undefined,
        },
      } as never,
      {
        config: { getWorkspaceFolder: () => ({ uri: root }) },
        repository: { getTodos: () => repository.getTodos(), refresh: () => repository.refresh() },
      } as never,
    );
    const handler = callbacks.get(Command.RefreshScanningTodo) as any;
    await handler({ kind: "todo", todo: repository.getTodos().find((t) => t.id === id) as any });
    assert.strictEqual(metadataCalls, 1, "FOSSA metadata not fetched");
    assert.strictEqual(metadataRef, undefined, "no branch provenance means no branch ref");
    assert.strictEqual(
      fetchedRevision,
      "current-rev",
      "refresh must use the current analyzed revision, not the stored one",
    );
    assert.strictEqual(importedSource, "fossa");
    assert.strictEqual(importedGrouping, "package");
    assert.strictEqual(importedRevision, "current-rev");
    assert.ok(
      infoMessages.some((m) => m.includes("2 ignored in FOSSA remain included for review")),
      "Ignored-count notice not shown",
    );
  });

  test("FOSSA refresh with a branch provenance uses that branch's revision", async () => {
    // Regression: a todo stamped `scan_branch: dev` must refresh at the dev
    // reference revision. Falling back to the project-wide main revision would
    // silently re-import main's findings under the dev label.
    const scope = "https://app.fossa.com/#git+github.com/owner/repo";
    const { id } = await createScanningTodo(
      "fossa",
      "npm:lodash@4.17.21",
      "package",
      scope,
      "dev",
      "stored-rev",
    );
    let metadataRef: string | undefined;
    let fetchedRevision: string | undefined;
    let importedRevision: string | undefined;
    let importedAnalysisBranch: string | undefined;
    mock(
      require("../todos/fossaApi"),
      "fetchFossaProjectMetadata",
      async (
        _server: string,
        _locator: string,
        _token: string,
        _request: unknown,
        ref?: string,
      ) => {
        metadataRef = ref;
        return {
          locator: "git+github.com/owner/repo",
          defaultBranch: "main",
          trackingBranches: ["main", "dev"],
          lastAnalyzedRevision: "dev-rev",
        };
      },
      restore,
    );
    mock(
      require("../todos/fossaApi"),
      "fetchFossaFindings",
      async (_server: string, options: { revision: string }) => {
        fetchedRevision = options.revision;
        return {
          scope,
          revision: options.revision,
          categories: ["vulnerability"],
          findings: [fossaFinding],
          ignored: 0,
        };
      },
      restore,
    );
    mock(
      require("../todos/codeScanningService"),
      "importScanningFindings",
      async (
        _config: unknown,
        _repository: unknown,
        _source: string,
        _scanScope: string,
        _findings: ScanningFinding[],
        _grouping: string,
        options?: { revision?: string; analysisBranch?: string },
      ) => {
        importedRevision = options?.revision;
        importedAnalysisBranch = options?.analysisBranch;
        return {
          created: 0,
          updated: 0,
          refreshed: 1,
          changes: { added: 0, changed: 0, unchanged: 1, notReturned: 0, uncompared: 0 },
          reviewRequired: [],
        };
      },
      restore,
    );
    mock(vscode.window, "showErrorMessage", async () => undefined, restore);
    mock(vscode.window, "showInformationMessage", async () => undefined, restore);
    mock(
      vscode.window,
      "withProgress",
      async (_opts: unknown, work: () => Promise<void>) => work(),
      restore,
    );
    const callbacks = new Map<string, (...args: any[]) => Promise<void>>();
    const subscriptions: vscode.Disposable[] = [];
    mock(
      vscode.commands,
      "registerCommand",
      (id: string, cb: (...args: any[]) => Promise<void>) => {
        callbacks.set(id, cb);
        return new vscode.Disposable(() => {});
      },
    );
    registerCommands(
      {
        subscriptions,
        secrets: {
          get: async (key: string) => (key === `agendo.fossa:git+github.com/owner/repo` ? "token" : undefined),
          store: async () => undefined,
        },
      } as never,
      {
        config: { getWorkspaceFolder: () => ({ uri: root }) },
        repository: { getTodos: () => repository.getTodos(), refresh: () => repository.refresh() },
      } as never,
    );
    const handler = callbacks.get(Command.RefreshScanningTodo) as any;
    await handler({ kind: "todo", todo: repository.getTodos().find((t) => t.id === id) as any });
    assert.strictEqual(metadataRef, "dev", "metadata ref must carry the todo's branch");
    assert.strictEqual(fetchedRevision, "dev-rev", "findings must use the branch revision");
    assert.strictEqual(importedRevision, "dev-rev", "provenance revision must match the branch");
    assert.strictEqual(importedAnalysisBranch, "dev", "provenance analysis branch must match");
  });

  test("FOSSA scope mismatch rejects before importing", async () => {
    const scope = "https://app.fossa.com/#git+github.com/owner/repo";
    const { id } = await createScanningTodo(
      "fossa",
      "npm:lodash@4.17.21",
      "package",
      scope,
      undefined,
      "stored-rev",
    );
    const errors: string[] = [];
    let importCalled = false;
    mock(
      require("../todos/fossaApi"),
      "fetchFossaProjectMetadata",
      async () => ({
        locator: "git+github.com/owner/repo",
        defaultBranch: "main",
        trackingBranches: ["main"],
        lastAnalyzedRevision: "current-rev",
      }),
      restore,
    );
    mock(
      require("../todos/fossaApi"),
      "fetchFossaFindings",
      async () => ({
        scope: "https://app.fossa.com/#git+github.com/other/repo",
        revision: "current-rev",
        categories: ["vulnerability"],
        findings: [fossaFinding],
        ignored: 0,
      }),
      restore,
    );
    mock(
      require("../todos/codeScanningService"),
      "importScanningFindings",
      async () => {
        importCalled = true;
        return {
          created: 0,
          updated: 0,
          refreshed: 0,
          changes: { added: 0, changed: 0, unchanged: 0, notReturned: 0, uncompared: 0 },
          reviewRequired: [],
        };
      },
      restore,
    );
    mock(
      vscode.window,
      "showErrorMessage",
      async (msg: string) => {
        errors.push(msg);
      },
      restore,
    );
    mock(
      vscode.window,
      "withProgress",
      async (_opts: unknown, work: () => Promise<void>) => work(),
      restore,
    );
    const callbacks = new Map<string, (...args: any[]) => Promise<void>>();
    const subscriptions: vscode.Disposable[] = [];
    mock(
      vscode.commands,
      "registerCommand",
      (id: string, cb: (...args: any[]) => Promise<void>) => {
        callbacks.set(id, cb);
        return new vscode.Disposable(() => {});
      },
    );
    registerCommands(
      {
        subscriptions,
        secrets: {
          get: async (key: string) => (key === `agendo.fossa:git+github.com/owner/repo` ? "token" : undefined),
          store: async () => undefined,
        },
      } as never,
      {
        config: { getWorkspaceFolder: () => ({ uri: root }) },
        repository: { getTodos: () => repository.getTodos(), refresh: () => repository.refresh() },
      } as never,
    );
    const handler = callbacks.get(Command.RefreshScanningTodo) as any;
    await handler({ kind: "todo", todo: repository.getTodos().find((t) => t.id === id) as any });
    assert.ok(
      errors.some((e) => e.includes("git+github.com/other/repo") && e.includes("git+github.com/owner/repo")),
      "Scope mismatch error not shown",
    );
    assert.strictEqual(importCalled, false, "Importer called despite scope mismatch");
  });

  test("reviewRequired IDs are shown with warning, no status change", async () => {
    const { id } = await createScanningTodo("codeql", "src/test.ts", "file", "owner/repo");
    const infoMessages: string[] = [];
    mock(
      require("../todos/codeScanningService"),
      "fetchCodeQL",
      async () => ({ scope: "owner/repo", findings: [codeqlFinding] }),
      restore,
    );
    mock(
      require("../todos/codeScanningService"),
      "importScanningFindings",
      async () => ({
        created: 0,
        updated: 1,
        refreshed: 0,
        changes: { added: 0, changed: 1, unchanged: 0, notReturned: 0, uncompared: 0 },
        reviewRequired: [id],
      }),
      restore,
    );
    mock(vscode.window, "showErrorMessage", async () => undefined, restore);
    mock(
      vscode.window,
      "showInformationMessage",
      async (msg: string) => {
        infoMessages.push(msg);
      },
      restore,
    );
    mock(
      vscode.window,
      "withProgress",
      async (_opts: unknown, work: () => Promise<void>) => work(),
      restore,
    );
    const callbacks = new Map<string, (...args: any[]) => Promise<void>>();
    const subscriptions: vscode.Disposable[] = [];
    mock(
      vscode.commands,
      "registerCommand",
      (id: string, cb: (...args: any[]) => Promise<void>) => {
        callbacks.set(id, cb);
        return new vscode.Disposable(() => {});
      },
    );
    registerCommands(
      { subscriptions } as never,
      {
        config: { getWorkspaceFolder: () => ({ uri: root }) },
        repository: { getTodos: () => repository.getTodos(), refresh: () => repository.refresh() },
      } as never,
    );
    const handler = callbacks.get(Command.RefreshScanningTodo) as any;
    await handler({ kind: "todo", todo: repository.getTodos().find((t) => t.id === id) as any });
    const msg = infoMessages.find((m) => m.includes("Requires review"));
    assert.ok(msg, "No review required message");
    assert.ok(msg.includes("retrieves current scanner results"));
  });

  test("refresh notification reports the auto-backlogged count", async () => {
    const { id } = await createScanningTodo("codeql", "src/test.ts", "file", "owner/repo");
    const infoMessages: string[] = [];
    mock(
      require("../todos/codeScanningService"),
      "fetchCodeQL",
      async () => ({ scope: "owner/repo", findings: [codeqlFinding] }),
      restore,
    );
    mock(
      require("../todos/codeScanningService"),
      "importScanningFindings",
      async () => ({
        created: 0,
        updated: 0,
        refreshed: 1,
        autoCompleted: 0,
        autoBacklogged: 2,
        reopened: 0,
        changes: { added: 0, changed: 0, unchanged: 1, notReturned: 0, uncompared: 0 },
        reviewRequired: [],
      }),
      restore,
    );
    mock(vscode.window, "showErrorMessage", async () => undefined, restore);
    mock(
      vscode.window,
      "showInformationMessage",
      async (msg: string) => {
        infoMessages.push(msg);
      },
      restore,
    );
    mock(
      vscode.window,
      "withProgress",
      async (_opts: unknown, work: () => Promise<void>) => work(),
      restore,
    );
    const callbacks = new Map<string, (...args: any[]) => Promise<void>>();
    const subscriptions: vscode.Disposable[] = [];
    mock(
      vscode.commands,
      "registerCommand",
      (id: string, cb: (...args: any[]) => Promise<void>) => {
        callbacks.set(id, cb);
        return new vscode.Disposable(() => {});
      },
    );
    registerCommands(
      { subscriptions } as never,
      {
        config: { getWorkspaceFolder: () => ({ uri: root }) },
        repository: { getTodos: () => repository.getTodos(), refresh: () => repository.refresh() },
      } as never,
    );
    const handler = callbacks.get(Command.RefreshScanningTodo) as any;
    await handler({ kind: "todo", todo: repository.getTodos().find((t) => t.id === id) as any });
    const msg = infoMessages.find((m) => m.includes("refresh for"));
    assert.ok(msg, "No refresh result message");
    assert.ok(msg.includes("2 auto-backlogged"), "Auto-backlogged count missing from notification");
  });

  test("ambiguous board todoId is rejected", async () => {
    await createScanningTodo("codeql", "src/a.ts", "file", "owner/repo");
    const errors: string[] = [];
    mock(
      vscode.window,
      "showErrorMessage",
      async (msg: string) => {
        errors.push(msg);
      },
      restore,
    );
    const callbacks = new Map<string, (...args: any[]) => Promise<void>>();
    const subscriptions: vscode.Disposable[] = [];
    mock(
      vscode.commands,
      "registerCommand",
      (id: string, cb: (...args: any[]) => Promise<void>) => {
        callbacks.set(id, cb);
        return new vscode.Disposable(() => {});
      },
    );
    registerCommands(
      { subscriptions } as never,
      {
        config: { getWorkspaceFolder: () => ({ uri: root }) },
        repository: {
          getTodos: () => repository.getTodos(),
          refresh: () => repository.refresh(),
        },
      } as never,
    );
    const handler = callbacks.get(Command.RefreshScanningTodo) as any;
    await handler({ todoId: "nonexistent" });
    assert.ok(errors.some((e) => e.includes("Could not resolve")));
  });

  test("command palette (no arg) shows picker of imported todos", async () => {
    await createScanningTodo("codeql", "src/test.ts", "file", "owner/repo");
    const pickerItems: Array<{ label?: string }> = [];
    mock(
      vscode.window,
      "showQuickPick",
      async (items: Array<{ label?: string }>) => {
        pickerItems.push(...items);
        return undefined;
      },
      restore,
    );
    mock(vscode.window, "showErrorMessage", async () => undefined, restore);
    const callbacks = new Map<string, (...args: any[]) => Promise<void>>();
    const subscriptions: vscode.Disposable[] = [];
    mock(
      vscode.commands,
      "registerCommand",
      (id: string, cb: (...args: any[]) => Promise<void>) => {
        callbacks.set(id, cb);
        return new vscode.Disposable(() => {});
      },
    );
    registerCommands(
      { subscriptions } as never,
      {
        config: { getWorkspaceFolder: () => ({ uri: root }) },
        repository: { getTodos: () => repository.getTodos(), refresh: () => repository.refresh() },
      } as never,
    );
    const handler = callbacks.get(Command.RefreshScanningTodo) as any;
    await handler();
    assert.ok(pickerItems.length > 0, "Picker not shown for command palette invocation");
  });

  test("ImportCodeScanning is blocked when the active root is a manual todo directory", async () => {
    const manualDir = await fs.mkdtemp(path.join(os.tmpdir(), "agendo-manual-import-"));
    restore.push(() => fs.rm(manualDir, { recursive: true, force: true }));

    const store: Record<string, unknown> = {};
    const memento: vscode.Memento = {
      get: <T>(key: string) => store[key] as T | undefined,
      update: async (_key: string, value: unknown) => {
        store[_key] = value;
      },
    } as unknown as vscode.Memento;
    memento.update(ROOT_REGISTRY_KEY, [{ uri: manualDir, label: "Manual Root" }]);
    memento.update("agendo.activeRootId", manualDir);

    const registryConfig = new ConfigService(memento);
    const registry = new TodoRootRegistry(registryConfig, memento);
    assert.strictEqual(registry.getActiveRoot()?.source, "manual");
    assert.strictEqual(registry.getActiveRoot()?.uri.fsPath, manualDir);

    const warnings: string[] = [];
    mock(vscode.window, "showWarningMessage", async (msg: string) => {
      warnings.push(msg);
    }, restore);

    let fetchCalled = false;
    mock(
      require("../todos/codeScanningService"),
      "fetchCodeQL",
      async () => {
        fetchCalled = true;
        return { scope: "owner/repo", findings: [] };
      },
      restore,
    );
    mock(
      vscode.window,
      "showQuickPick",
      async () => undefined,
      restore,
    );

    const callbacks = new Map<string, (...args: any[]) => Promise<void>>();
    const subscriptions: vscode.Disposable[] = [];
    mock(
      vscode.commands,
      "registerCommand",
      (id: string, cb: (...args: any[]) => Promise<void>) => {
        callbacks.set(id, cb);
        return new vscode.Disposable(() => {});
      },
    );
    registerCommands(
      { subscriptions } as never,
      {
        config: { getWorkspaceFolder: () => ({ uri: root }) },
        repository: { getTodos: () => repository.getTodos(), refresh: () => repository.refresh() },
        rootRegistry: registry,
      } as never,
    );

    const handler = callbacks.get(Command.ImportCodeScanning) as any;
    await handler();

    assert.ok(
      warnings.some((w) => w.includes("manual todo directory")),
      "Manual root warning not shown for import",
    );
    assert.strictEqual(fetchCalled, false, "Scanner should not be called for manual root");
  });

  test("RefreshScanningTodo is blocked when the active root is a manual todo directory", async () => {
    const manualDir = await fs.mkdtemp(path.join(os.tmpdir(), "agendo-manual-refresh-"));
    restore.push(() => fs.rm(manualDir, { recursive: true, force: true }));

    const store: Record<string, unknown> = {};
    const memento: vscode.Memento = {
      get: <T>(key: string) => store[key] as T | undefined,
      update: async (_key: string, value: unknown) => {
        store[_key] = value;
      },
    } as unknown as vscode.Memento;
    memento.update(ROOT_REGISTRY_KEY, [{ uri: manualDir, label: "Manual Root" }]);
    memento.update("agendo.activeRootId", manualDir);

    const registryConfig = new ConfigService(memento);
    const registry = new TodoRootRegistry(registryConfig, memento);
    assert.strictEqual(registry.getActiveRoot()?.source, "manual");

    const warnings: string[] = [];
    mock(vscode.window, "showWarningMessage", async (msg: string) => {
      warnings.push(msg);
    }, restore);

    let fetchCalled = false;
    mock(
      require("../todos/codeScanningService"),
      "fetchCodeQL",
      async () => {
        fetchCalled = true;
        return { scope: "owner/repo", findings: [] };
      },
      restore,
    );

    const callbacks = new Map<string, (...args: any[]) => Promise<void>>();
    const subscriptions: vscode.Disposable[] = [];
    mock(
      vscode.commands,
      "registerCommand",
      (id: string, cb: (...args: any[]) => Promise<void>) => {
        callbacks.set(id, cb);
        return new vscode.Disposable(() => {});
      },
    );
    registerCommands(
      { subscriptions } as never,
      {
        config: { getWorkspaceFolder: () => ({ uri: root }) },
        repository: { getTodos: () => repository.getTodos(), refresh: () => repository.refresh() },
        rootRegistry: registry,
      } as never,
    );

    const handler = callbacks.get(Command.RefreshScanningTodo) as any;
    await handler(undefined);

    assert.ok(
      warnings.some((w) => w.includes("manual todo directory")),
      "Manual root warning not shown for refresh",
    );
    assert.strictEqual(fetchCalled, false, "Scanner should not be called for manual root");
  });

  test("CodeScanningRefresh removes deleted SonarQube files from the root-scoped tree", async () => {
    // Create two root directories
    const rootA = await fs.mkdtemp(path.join(os.tmpdir(), "agendo-root-a-"));
    const rootB = await fs.mkdtemp(path.join(os.tmpdir(), "agendo-root-b-"));
    restore.push(() => fs.rm(rootA, { recursive: true, force: true }));
    restore.push(() => fs.rm(rootB, { recursive: true, force: true }));

    // Create scanning todo files in both roots
    await createScanningTodoFile(
      rootA,
      "sonarqube",
      "AYE123",
      "finding",
      "https://sonar.example.com/#project",
    );
    await createScanningTodoFile(rootB, "codeql", "src/test.ts", "file", "owner/repo");

    // Set up registry with both roots as manual roots (persisted in memento)
    const store: Record<string, unknown> = {};
    const memento: vscode.Memento = {
      get: <T>(key: string) => store[key] as T | undefined,
      update: async (_key: string, value: unknown) => {
        store[_key] = value;
      },
    } as unknown as vscode.Memento;
    memento.update(ROOT_REGISTRY_KEY, [
      { uri: rootA, label: "Root A" },
      { uri: rootB, label: "Root B" },
    ]);

    const registryConfig = new ConfigService(memento);
    const registry = new TodoRootRegistry(registryConfig, memento);
    registry.setMode("multi");

    // Get contexts to create one repository per root
    const contexts = registry.getContexts();
    const descriptorA = registry.getRoots().find((root) => root.uri.fsPath === rootA);
    const descriptorB = registry.getRoots().find((root) => root.uri.fsPath === rootB);
    assert.ok(descriptorA, "Expected a descriptor for root A");
    assert.ok(descriptorB, "Expected a descriptor for root B");
    registry.setActiveRoot(descriptorA.id);
    const repoA = contexts.find((context) => context.descriptor.id === descriptorA.id)?.repository;
    const repoB = contexts.find((context) => context.descriptor.id === descriptorB.id)?.repository;
    assert.ok(repoA, "Expected a root context for root A");
    assert.ok(repoB, "Expected a root context for root B");

    // Refresh repositories to populate the cache from disk
    await repoA.refresh();
    await repoB.refresh();
    const activeConfig = new ConfigService(memento, vscode.Uri.file(rootA));
    const activeRepository = new TodoRepository(activeConfig);
    await activeRepository.refresh();
    restore.push(() => activeRepository.dispose(), () => registry.dispose());

    // Verify todos exist in both roots before deletion
    assert.ok(
      repoA.getTodos().some((t) => t.id === "sq-001"),
      "Todo sq-001 not found in root A after initial refresh",
    );
    assert.ok(
      repoB.getTodos().some((t) => t.id === "cql-001"),
      "Todo cql-001 not found in root B after initial refresh",
    );

    // Delete a todo file from root A externally (simulating external deletion)
    const todoFileA = path.join(rootA, "code-scanning", "sonarqube", "sq-001-pending-p1-test.md");
    await fs.unlink(todoFileA);

    // Track refresh calls to verify every repository is refreshed
    let activeRefreshCount = 0;
    let rootARefreshCount = 0;
    let rootBRefreshCount = 0;
    const originalActiveRefresh = activeRepository.refresh.bind(activeRepository);
    const originalRefreshA = repoA.refresh.bind(repoA);
    const originalRefreshB = repoB.refresh.bind(repoB);
    activeRepository.refresh = async () => {
      activeRefreshCount++;
      await originalActiveRefresh();
    };
    repoA.refresh = async () => {
      rootARefreshCount++;
      await originalRefreshA();
    };
    repoB.refresh = async () => {
      rootBRefreshCount++;
      await originalRefreshB();
    };

    // Set up services and register commands
    const busy = new BusyIndicator();
    const scanningTreeProvider = new MultiRootTreeProvider(
      registry,
      new InMemoryMemento(),
      busy,
      "code-scanning",
    );
    restore.push(() => scanningTreeProvider.dispose());
    const rootNodeA = { kind: "root" as const, rootId: descriptorA.id };
    const rootNodeB = { kind: "root" as const, rootId: descriptorB.id };
    assert.ok(
      scanningTreeProvider.getChildren(rootNodeA).length > 0,
      "Expected root A to contain a visible code-scanning source before deletion",
    );
    assert.ok(
      scanningTreeProvider.getChildren(rootNodeB).length > 0,
      "Expected root B to contain a visible code-scanning source before deletion",
    );
    let treeRefreshCount = 0;
    const treeRefreshSubscription = scanningTreeProvider.onDidChangeTreeData(() => {
      treeRefreshCount++;
    });
    const scanningFilter = new FilterService(new InMemoryMemento());
    const scanningTreeState = new TreeStateService(new InMemoryMemento());

    const callbacks = new Map<string, (...args: any[]) => Promise<void>>();
    const subscriptions: vscode.Disposable[] = [];
    mock(
      vscode.commands,
      "registerCommand",
      (id: string, cb: (...args: any[]) => Promise<void>) => {
        callbacks.set(id, cb);
        return new vscode.Disposable(() => {});
      },
    );
    mock(vscode.commands, "executeCommand", async () => undefined, restore);
    mock(vscode.window, "showErrorMessage", async () => undefined, restore);
    mock(vscode.window, "showInformationMessage", async () => undefined, restore);

    registerCommands(
      { subscriptions } as never,
      {
        config: activeConfig,
        repository: activeRepository,
        rootRegistry: registry,
        busy,
        treeProvider: {
          refresh: () => {},
          getActiveFilter: () => scanningFilter,
        },
        scanning: {
          filter: scanningFilter,
          treeState: scanningTreeState,
          treeProvider: scanningTreeProvider,
          boardViewProvider: { refresh: () => {} } as never,
        },
      } as never,
    );

    // Execute CodeScanningRefresh
    const handler = callbacks.get(Command.CodeScanningRefresh);
    assert.ok(handler, "CodeScanningRefresh not registered");
    await handler();

    assert.strictEqual(
      scanningTreeProvider.getChildren(rootNodeA).length,
      0,
      "Deleted todo still appears in root A's code-scanning tree",
    );
    assert.ok(
      scanningTreeProvider.getChildren(rootNodeB).length > 0,
      "Root B's code-scanning tree no longer shows its todo",
    );
    assert.ok(treeRefreshCount > 0, "Code-scanning tree did not receive a refresh event");
    treeRefreshSubscription.dispose();

    // Verify the deleted todo is gone from root A's repository cache
    assert.ok(
      !repoA.getTodos().some((t) => t.id === "sq-001"),
      "Deleted todo still present in root A cache after refresh",
    );
    // Verify root B's todo still exists (not affected by root A deletion)
    assert.ok(
      repoB.getTodos().some((t) => t.id === "cql-001"),
      "Root B todo disappeared after refresh",
    );

    // Verify all repositories were refreshed (legacy + both roots)
    assert.strictEqual(activeRefreshCount, 1, "Active root should be scanned only once");
    assert.strictEqual(
      rootARefreshCount,
      0,
      "Active root context should receive the shared repository snapshot instead of scanning again",
    );
    assert.strictEqual(rootBRefreshCount, 1, "Root B repository was not refreshed");
  });
});

// ---------------------------------------------------------------------------
// FOSSA import discovery: automatic project selection from the git remote
// ---------------------------------------------------------------------------

const GIT_ORIGIN = "https://github.com/JakeRoxs/agendo.git";
const CANONICAL_ID = "git+github.com/JakeRoxs/agendo";

interface ImportProbe {
  discoveryCalls: Array<Record<string, unknown>>;
  metadataLocators: string[];
  metadataRefs: Array<string | undefined>;
  findingsLocator: string | undefined;
  importedScope: string | undefined;
  importedGrouping: string | undefined;
  importedRevision: string | undefined;
  importedAnalysisBranch: string | undefined;
  warnings: string[];
  errors: string[];
  inputTitles: string[];
  quickPickTitles: string[];
}

async function initGitOrigin(dir: string): Promise<void> {
  const exec = promisify(execFile);
  await exec("git", ["init", "-q"], { cwd: dir });
  await exec("git", ["remote", "add", "origin", GIT_ORIGIN], { cwd: dir });
}

function savedFossaImportKey(root: vscode.Uri): string {
  const normalized = path.resolve(root.fsPath).split("\\").join("/").replace(/\/+$/, "");
  return `agendo.codeScanningImportBySource.${encodeURIComponent(normalized)}.fossa`;
}

/**
 * Drives the full `ImportCodeScanning` flow with every external dependency
 * mocked. Returns a probe capturing what the command layer actually did.
 */
async function runFossaImport(
  restore: Array<() => void>,
  root: vscode.Uri,
  repository: TodoRepository,
  options: {
    saved?: Record<string, unknown>;
    discovery: (call: Record<string, unknown>) => { projects: unknown[]; total: number };
    projectChoice?: number;
    manualLocator?: string;
    grouping?: string;
    branch?: string;
  },
): Promise<ImportProbe> {
  const probe: ImportProbe = {
    discoveryCalls: [],
    metadataLocators: [],
    metadataRefs: [],
    findingsLocator: undefined,
    importedScope: undefined,
    importedGrouping: undefined,
    importedRevision: undefined,
    importedAnalysisBranch: undefined,
    warnings: [],
    errors: [],
    inputTitles: [],
    quickPickTitles: [],
  };

  const store = new Map<string, string>();
  const state: Record<string, unknown> = options.saved ? { [savedFossaImportKey(root)]: options.saved } : {};

  mock(
    vscode.window,
    "showQuickPick",
    async (items: Array<Record<string, unknown>>) => {
      const first = items[0] as Record<string, unknown> | undefined;
      if (first && "reuse" in first) {
        return items.find((item) => item.reuse === true);
      }
      if (first && "source" in first) {
        return items.find((item) => item.source === "fossa");
      }
      if (first && "branch" in first) {
        return options.branch
          ? items.find((item) => item.branch === options.branch)
          : items[0];
      }
      if (first && "grouping" in first) {
        return items.find((item) => item.grouping === (options.grouping ?? "package"));
      }
      if (first && "project" in first) {
        probe.quickPickTitles.push("Select the FOSSA project");
        return items[options.projectChoice ?? 0];
      }
      return undefined;
    },
    restore,
  );

  mock(
    vscode.window,
    "showInputBox",
    async (opts: { title?: string }) => {
      probe.inputTitles.push(opts.title ?? "");
      if (opts.title === "FOSSA authentication") return "test-token";
      if (opts.title === "FOSSA project") return options.manualLocator ?? "git+github.com/manual/repo";
      return undefined;
    },
    restore,
  );

  mock(
    vscode.window,
    "withProgress",
    async (
      _opts: unknown,
      work: (progress: { report: (message: string) => void }, token: { isCancellationRequested: boolean }) => Promise<void>,
    ) => work({ report: () => undefined }, { isCancellationRequested: false }),
    restore,
  );

  mock(vscode.window, "showWarningMessage", async (msg: string) => {
    probe.warnings.push(msg);
  }, restore);
  mock(vscode.window, "showErrorMessage", async (msg: string) => {
    probe.errors.push(msg);
  }, restore);
  mock(vscode.window, "showInformationMessage", async () => undefined, restore);

  mock(
    require("../todos/fossaApi"),
    "discoverFossaProjects",
    async (_server: string, call: Record<string, unknown>) => {
      probe.discoveryCalls.push(call);
      return options.discovery(call);
    },
    restore,
  );

  mock(
    require("../todos/fossaApi"),
    "fetchFossaProjectMetadata",
    async (_server: string, locator: string, _token: string, _request: unknown, ref?: string) => {
      probe.metadataLocators.push(locator);
      probe.metadataRefs.push(ref);
      return {
        locator,
        defaultBranch: "main",
        trackingBranches: ["main", "dev"],
        lastAnalyzedRevision: ref === "dev" ? "dev-rev" : "rev-1",
      };
    },
    restore,
  );

  mock(
    require("../todos/fossaApi"),
    "fetchFossaFindings",
    async (_server: string, call: { locator: string; revision: string }) => {
      probe.findingsLocator = call.locator;
      return {
        scope: `https://app.fossa.com/#${call.locator}`,
        revision: call.revision,
        categories: ["vulnerability"],
        findings: [fossaFinding],
        ignored: 0,
      };
    },
    restore,
  );

  mock(
    require("../todos/codeScanningService"),
    "importScanningFindings",
    async (
      _c: unknown,
      _r: unknown,
      _s: unknown,
      scope: string,
      _f: unknown,
      grouping: string,
      options?: { revision?: string; analysisBranch?: string },
    ) => {
      probe.importedScope = scope;
      probe.importedGrouping = grouping;
      probe.importedRevision = options?.revision;
      probe.importedAnalysisBranch = options?.analysisBranch;
      return {
        created: 1,
        updated: 0,
        refreshed: 0,
        changes: { added: 1, changed: 0, unchanged: 0, notReturned: 0, uncompared: 0 },
        reviewRequired: [],
        autoCompleted: 0,
        reopened: 0,
      };
    },
    restore,
  );

  const callbacks = new Map<string, (...args: any[]) => Promise<void>>();
  const subscriptions: vscode.Disposable[] = [];
  mock(
    vscode.commands,
    "registerCommand",
    (id: string, cb: (...args: any[]) => Promise<void>) => {
      callbacks.set(id, cb);
      return new vscode.Disposable(() => {});
    },
  );

  registerCommands(
    {
      subscriptions,
      secrets: {
        get: async (key: string) => store.get(key),
        store: async (key: string, value: string) => {
          store.set(key, value);
        },
      },
      workspaceState: {
        get: <T>(key: string) => state[key] as T | undefined,
        update: async (key: string, value: unknown) => {
          state[key] = value;
        },
      },
    } as never,
    {
      config: { getWorkspaceFolder: () => ({ uri: root }) },
      repository: { getTodos: () => repository.getTodos(), refresh: () => repository.refresh() },
    } as never,
  );

  await (callbacks.get(Command.ImportCodeScanning) as any)();
  return probe;
}

suite("FOSSA import discovery", () => {
  let root: vscode.Uri;
  let config: TestConfig;
  let repository: TodoRepository;
  let restore: Array<() => void>;

  setup(async () => {
    root = vscode.Uri.file(await fs.mkdtemp(path.join(os.tmpdir(), "agendo-fossa-import-")));
    config = new TestConfig(root);
    repository = new TodoRepository(config);
    restore = [];
    mock(vscode.workspace, "isTrusted", true, restore);
    await initGitOrigin(root.fsPath);
  });

  teardown(async () => {
    repository.dispose();
    for (const fn of restore) fn();
    restore = [];
    await fs.rm(root.fsPath, { recursive: true, force: true });
  });

  test("first-time import auto-discovers the project from the git remote", async () => {
    const probe = await runFossaImport(restore, root, repository, {
      discovery: () => ({ projects: [{ id: CANONICAL_ID, title: "agendo", url: "https://app.fossa.com/projects/x" }], total: 1 }),
    });

    assert.deepStrictEqual(
      probe.discoveryCalls.map((call) => call.locators),
      [[CANONICAL_ID]],
      "Discovery must query the exact locator derived from the git remote",
    );
    assert.strictEqual(probe.discoveryCalls[0]?.token, "test-token");
    assert.strictEqual(probe.metadataLocators.includes(CANONICAL_ID), true, "canonical id must be metadata-confirmed");
    assert.strictEqual(probe.findingsLocator, CANONICAL_ID, "findings must use the server-returned canonical id");
    assert.strictEqual(probe.importedScope, `https://app.fossa.com/#${CANONICAL_ID}`);
    assert.strictEqual(probe.importedGrouping, "package");
    assert.strictEqual(
      probe.inputTitles.includes("FOSSA project"),
      false,
      "manual locator entry must not be required when discovery is unique",
    );
    assert.strictEqual(probe.quickPickTitles.length, 0, "no ambiguity picker for a unique match");
  });

  test("multiple matches require an explicit user selection", async () => {
    const projects = [
      { id: "git+github.com/JakeRoxs/agendo", title: "agendo (fork)", url: "https://app.fossa.com/projects/a" },
      { id: "git+github.com/JakeRoxs/agendo-mirror", title: "agendo mirror", url: "https://app.fossa.com/projects/b" },
    ];
    const probe = await runFossaImport(restore, root, repository, {
      discovery: () => ({ projects, total: 2 }),
      projectChoice: 1,
    });

    assert.strictEqual(
      probe.quickPickTitles.length,
      1,
      "ambiguity must surface a selection picker",
    );
    assert.strictEqual(
      probe.findingsLocator,
      "git+github.com/JakeRoxs/agendo-mirror",
      "the user's choice must drive the import, not the first match",
    );
    assert.strictEqual(probe.metadataLocators.includes("git+github.com/JakeRoxs/agendo-mirror"), true);
  });

  test("a title-only match requires confirmation before importing", async () => {
    const probe = await runFossaImport(restore, root, repository, {
      discovery: (call) =>
        call.title
          ? {
              projects: [
                {
                  id: "git+github.com/OtherOrg/agendo",
                  title: "agendo",
                  url: "https://app.fossa.com/projects/other",
                },
              ],
              total: 1,
            }
          : { projects: [], total: 0 },
    });

    assert.strictEqual(probe.discoveryCalls.length, 2, "exact locator and title fallback should both run");
    assert.strictEqual(probe.discoveryCalls[1]?.title, "agendo");
    assert.strictEqual(
      probe.quickPickTitles.length,
      1,
      "a title-only candidate must be explicitly confirmed even when it is the sole result",
    );
    assert.strictEqual(probe.findingsLocator, "git+github.com/OtherOrg/agendo");
    assert.strictEqual(probe.inputTitles.includes("FOSSA project"), false);
  });

  test("no match falls back to manual locator entry with an actionable message", async () => {
    const probe = await runFossaImport(restore, root, repository, {
      discovery: () => ({ projects: [], total: 0 }),
      manualLocator: "git+github.com/manual/repo",
    });

    assert.ok(
      probe.warnings.some((w) => w.includes("No FOSSA project matches") && w.includes("manually")),
      "no-match warning must tell the user how to proceed",
    );
    assert.strictEqual(probe.inputTitles.includes("FOSSA project"), true, "manual locator prompt must appear");
    assert.strictEqual(probe.findingsLocator, "git+github.com/manual/repo");
    assert.strictEqual(probe.quickPickTitles.length, 0, "no ambiguity picker when nothing matched");
  });

  test("saved configuration is reused without contacting FOSSA", async () => {
    const saved = {
      source: "fossa",
      grouping: "package",
      fossa: { project: "git+github.com/saved/repo" },
    };
    const probe = await runFossaImport(restore, root, repository, {
      saved,
      discovery: () => ({ projects: [{ id: CANONICAL_ID, title: "agendo", url: "https://app.fossa.com/projects/x" }], total: 1 }),
    });

    assert.strictEqual(
      probe.discoveryCalls.length,
      0,
      "reuse path must not run discovery",
    );
    assert.strictEqual(probe.findingsLocator, "git+github.com/saved/repo");
    assert.strictEqual(probe.inputTitles.includes("FOSSA project"), false, "reuse path must not prompt for locator");
  });

  test("initial import forwards the selected branch and its resolved revision", async () => {
    // Regression: selecting a non-default branch must reach the adapter as the
    // `ref` and the adapter's branch-specific revision must reach provenance.
    // Echoing the project-wide revision here is what stamped main's scan as `dev`.
    const probe = await runFossaImport(restore, root, repository, {
      discovery: () => ({ projects: [{ id: CANONICAL_ID, title: "agendo", url: "https://app.fossa.com/projects/x" }], total: 1 }),
      branch: "dev",
    });

    assert.ok(
      probe.metadataRefs.includes("dev"),
      "the selected branch must be forwarded to fetchFossaProjectMetadata",
    );
    assert.strictEqual(
      probe.importedRevision,
      "dev-rev",
      "provenance revision must be the selected branch's revision, not the project-wide one",
    );
    assert.strictEqual(probe.importedAnalysisBranch, "dev", "provenance analysis branch must match the selection");
  });

  test("default-branch import keeps the project-wide revision", async () => {
    const probe = await runFossaImport(restore, root, repository, {
      discovery: () => ({ projects: [{ id: CANONICAL_ID, title: "agendo", url: "https://app.fossa.com/projects/x" }], total: 1 }),
    });

    // FOSSA's default-branch option forwards the default branch name; the
    // adapter falls back to the project-wide revision for it.
    assert.ok(
      probe.metadataRefs.every((ref) => ref === undefined || ref === "main"),
      "only the default branch may be forwarded",
    );
    assert.strictEqual(probe.importedRevision, "rev-1");
    assert.strictEqual(probe.importedAnalysisBranch, "main");
  });
});
