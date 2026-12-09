import * as assert from "node:assert";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import * as vscode from "vscode";
import { syncAllRootConfigProjections } from "../extension";
import { ConfigService } from "../todos/configService";
import { TodoRootRegistry } from "../todos/rootRegistry";

function makeFolder(name: string, fsPath: string): vscode.WorkspaceFolder {
  return { name, uri: vscode.Uri.file(fsPath), index: 0 } as unknown as vscode.WorkspaceFolder;
}

function makeMemento(): vscode.Memento {
  const store: Record<string, unknown> = {};
  return {
    get: <T>(key: string) => store[key] as T | undefined,
    update: async (_key: string, value: unknown) => {
      store[_key] = value;
    },
  } as unknown as vscode.Memento;
}

function mockWorkspaceFolders(folders: vscode.WorkspaceFolder[]): () => void {
  const original = vscode.workspace.workspaceFolders;
  Object.defineProperty(vscode.workspace, "workspaceFolders", {
    value: folders,
    configurable: true,
  });
  return () => {
    Object.defineProperty(vscode.workspace, "workspaceFolders", {
      value: original,
      configurable: true,
    });
  };
}

function mockGetConfiguration(
  gitignoreTodos: boolean,
  sessionsEnabled = true,
): () => void {
  const original = vscode.workspace.getConfiguration;
  Object.defineProperty(vscode.workspace, "getConfiguration", {
    value: () =>
      ({
        get: (key: string) => {
          if (key === "gitignoreTodos") return gitignoreTodos;
          if (key === "sessions.enabled") return sessionsEnabled;
          return undefined;
        },
        update: () => Promise.resolve(),
        inspect: () => ({ workspaceFolderValue: "docs/todos" }),
      }) as unknown as vscode.WorkspaceConfiguration,
    configurable: true,
  });
  return () => {
    Object.defineProperty(vscode.workspace, "getConfiguration", {
      value: original,
      configurable: true,
    });
  };
}

/**
 * Regression coverage for the multi-root projection sync: when the config
 * sync updates every registered root, the gitignoreTodos projection must be
 * applied to all roots — and removed from all roots when disabled — not just
 * the active root.
 */
suite("root config projection sync", () => {
  let restore: Array<() => void> = [];

  teardown(() => {
    for (const fn of restore.reverse()) {
      fn();
    }
    restore = [];
  });

  async function setupTwoRoots(): Promise<{
    registry: TodoRootRegistry;
    config: ConfigService;
    setGitignore: (enabled: boolean) => void;
  }> {
    const dirA = await fs.mkdtemp(path.join(os.tmpdir(), "agendo-sync-a-"));
    const dirB = await fs.mkdtemp(path.join(os.tmpdir(), "agendo-sync-b-"));
    restore.push(
      () => fs.rm(dirA, { recursive: true, force: true }),
      () => fs.rm(dirB, { recursive: true, force: true }),
    );

    // Seed a todo file in each root so shouldWriteProjection() considers both
    // roots projection-worthy, mirroring real workspaces.
    for (const dir of [dirA, dirB]) {
      const rootDir = path.join(dir, "docs", "todos");
      await vscode.workspace.fs.createDirectory(vscode.Uri.file(rootDir));
      await vscode.workspace.fs.writeFile(
        vscode.Uri.file(path.join(rootDir, "001-pending-p3-sync.md")),
        Buffer.from("---\nstatus: pending\n---\n# Sync\n\nBody", "utf8"),
      );
    }

    restore.push(
      mockWorkspaceFolders([makeFolder("folder-a", dirA), makeFolder("folder-b", dirB)]),
    );

    let restoreConfig = mockGetConfiguration(true);
    restore.push(() => restoreConfig());
    const setGitignore = (enabled: boolean) => {
      restoreConfig();
      restoreConfig = mockGetConfiguration(enabled);
      restore.push(() => restoreConfig());
    };

    const memento = makeMemento();
    const config = new ConfigService(memento);
    const registry = new TodoRootRegistry(config, memento);
    return { registry, config, setGitignore };
  }

  test("gitignoreTodos writes .gitignore to all roots and removes it from all roots", async () => {
    const { registry, config, setGitignore } = await setupTwoRoots();

    await syncAllRootConfigProjections(registry, config);
    const roots = registry.getRoots();
    assert.strictEqual(roots.length, 2);
    for (const root of roots) {
      const gitignoreUri = vscode.Uri.joinPath(root.uri, ".gitignore");
      const content = Buffer.from(await vscode.workspace.fs.readFile(gitignoreUri)).toString(
        "utf8",
      );
      assert.strictEqual(content, "*\n!.gitignore\n!.agendo-config.json\n");
    }

    // Disabling the projection must clear .gitignore in every root, not leave
    // stale files behind in the non-active roots.
    setGitignore(false);
    await syncAllRootConfigProjections(registry, config);
    for (const root of roots) {
      const gitignoreUri = vscode.Uri.joinPath(root.uri, ".gitignore");
      let exists = true;
      try {
        await vscode.workspace.fs.stat(gitignoreUri);
      } catch {
        exists = false;
      }
      assert.strictEqual(exists, false, `.gitignore should be removed in ${root.uri.fsPath}`);
    }
  });

  test("sync phases projections: an empty root with sessions disabled ends up fully projected", async () => {
    // Regression for the check-then-act race: with sessions.enabled=false,
    // writeConfigFile creates .agendo-config.json in a root that has no todo
    // files, and applyGitignore's shouldWriteProjection gate then sees that
    // file. Concurrent Promise.all evaluation could observe the gate before
    // the write landed and skip the .gitignore; sequential phasing must not.
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "agendo-sync-empty-"));
    restore.push(() => fs.rm(dir, { recursive: true, force: true }));
    const rootDir = path.join(dir, "docs", "todos");
    await vscode.workspace.fs.createDirectory(vscode.Uri.file(rootDir));
    // Intentionally no todo files: the root is otherwise empty.

    restore.push(mockWorkspaceFolders([makeFolder("folder-a", dir)]));
    let restoreConfig = mockGetConfiguration(true, false);
    restore.push(() => restoreConfig());
    const setSessionsEnabled = (enabled: boolean) => {
      restoreConfig();
      restoreConfig = mockGetConfiguration(true, enabled);
      restore.push(() => restoreConfig());
    };

    const memento = makeMemento();
    const config = new ConfigService(memento);
    const registry = new TodoRootRegistry(config, memento);
    const roots = registry.getRoots();
    assert.strictEqual(roots.length, 1);

    await syncAllRootConfigProjections(registry, config);

    const configFile = vscode.Uri.joinPath(roots[0].uri, ".agendo-config.json");
    const written = JSON.parse(
      Buffer.from(await vscode.workspace.fs.readFile(configFile)).toString("utf8"),
    );
    assert.deepStrictEqual(written, { sessionsEnabled: false });

    const gitignoreUri = vscode.Uri.joinPath(roots[0].uri, ".gitignore");
    const content = Buffer.from(await vscode.workspace.fs.readFile(gitignoreUri)).toString(
      "utf8",
    );
    assert.strictEqual(content, "*\n!.gitignore\n!.agendo-config.json\n");

    // Re-enabling sessions removes the config projection again; the
    // .gitignore itself persists because gitignoreTodos is still enabled.
    setSessionsEnabled(true);
    await syncAllRootConfigProjections(registry, config);
    let configExists = true;
    try {
      await vscode.workspace.fs.stat(configFile);
    } catch {
      configExists = false;
    }
    assert.strictEqual(configExists, false, ".agendo-config.json should be removed");
    const gitignoreExists = await vscode.workspace.fs.stat(gitignoreUri).then(
      () => true,
      () => false,
    );
    assert.strictEqual(gitignoreExists, true, ".gitignore should persist while gitignoreTodos is enabled");
  });

  test("concurrent projection syncs apply in invocation order", async () => {
    const root = { id: "root" };
    const events: string[] = [];
    let currentValue = "old";
    let releaseFirst!: () => void;
    let markFirstStarted!: () => void;
    const firstStarted = new Promise<void>((resolve) => {
      markFirstStarted = resolve;
    });
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    const config = {
      writeConfigFile: async () => {
        const value = currentValue;
        events.push(`write:start:${value}`);
        if (value === "old") {
          markFirstStarted();
          await firstGate;
        }
        events.push(`write:end:${value}`);
      },
    };
    const registry = {
      getRoots: () => [root],
      getContexts: () => [
        {
          config: {
            applyGitignore: async () => {
              events.push(`gitignore:${currentValue}`);
            },
          },
        },
      ],
    };

    const first = syncAllRootConfigProjections(registry as never, config as never);
    await firstStarted;
    currentValue = "new";
    const second = syncAllRootConfigProjections(registry as never, config as never);
    releaseFirst();
    await Promise.all([first, second]);

    assert.deepStrictEqual(events, [
      "write:start:old",
      "write:end:old",
      "gitignore:new",
      "write:start:new",
      "write:end:new",
      "gitignore:new",
    ]);
  });
});
