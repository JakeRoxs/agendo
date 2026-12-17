import * as assert from "node:assert/strict";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import * as vscode from "vscode";
import { suite, test } from "mocha";
import {
  runScanningImportForMcp,
} from "../commandRegistration";
import { ScanningImportError } from "../mcp/scanningImportContract";
import { InMemoryMemento } from "../todos/inMemoryMemento";
import { TodoRootRegistry } from "../todos/rootRegistry";
import { ConfigService } from "../todos/configService";
import type { ScanningFinding } from "../todos/codeScanningService";

class WorkspaceRootsConfig extends ConfigService {
  constructor(
    private readonly folders: readonly vscode.WorkspaceFolder[],
    memento: vscode.Memento,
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

function mock(target: object, key: string, value: unknown, restore: Array<() => void>): void {
  const descriptor = Object.getOwnPropertyDescriptor(target, key);
  Object.defineProperty(target, key, { configurable: true, value });
  restore.push(() => {
    if (descriptor) Object.defineProperty(target, key, descriptor);
  });
}

const codeqlFinding: ScanningFinding = {
  id: "finding-1",
  rule: "js/test-rule",
  severity: "high",
  message: "Sensitive finding details must not leave the extension.",
  path: "src/private.ts",
  url: "https://github.com/example/private/security/1",
};

suite("MCP scanner import headless path", () => {
  let tempRoot: string;
  let workspaceFolders: vscode.WorkspaceFolder[];
  let registry: TodoRootRegistry;
  let memento: InMemoryMemento;
  let restore: Array<() => void>;
  let context: vscode.ExtensionContext;

  setup(async () => {
    tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), "agendo-mcp-scan-"));
    workspaceFolders = ["first", "second"].map((name, index) => ({
      uri: vscode.Uri.file(path.join(tempRoot, name)),
      name,
      index,
    })) as vscode.WorkspaceFolder[];
    for (const folder of workspaceFolders) await fs.mkdir(folder.uri.fsPath, { recursive: true });
    restore = [];
    mock(vscode.workspace, "workspaceFolders", workspaceFolders, restore);
    mock(vscode.workspace, "isTrusted", true, restore);
    mock(vscode.window, "showQuickPick", async () => {
      throw new Error("Headless import must not show quick picks");
    }, restore);
    mock(vscode.window, "showInputBox", async () => {
      throw new Error("Headless import must not show input boxes");
    }, restore);

    memento = new InMemoryMemento();
    registry = new TodoRootRegistry(new WorkspaceRootsConfig(workspaceFolders, memento), memento);
    context = {
      workspaceState: memento,
      secrets: { get: async () => undefined },
    } as unknown as vscode.ExtensionContext;
  });

  teardown(async () => {
    registry?.dispose();
    for (const fn of (restore ?? []).reverse()) fn();
    await fs.rm(tempRoot, { recursive: true, force: true });
  });

  test("runs saved CodeQL configuration for the selected non-active root without UI", async () => {
    const [first, second] = registry.getRoots();
    const secondFolder = second.folder;
    assert.ok(secondFolder, "workspace roots have a folder");
    registry.setActiveRoot(first.id);
    const secondKey = `agendo.codeScanningImportBySource.${encodeURIComponent(second.id)}.codeql`;
    await memento.update(secondKey, {
      source: "codeql",
      branch: "release",
      grouping: "file",
    });

    const service = require("../todos/codeScanningService") as typeof import("../todos/codeScanningService");
    let fetchedWorkspace: string | undefined;
    let importedConfig: ConfigService | undefined;
    let importedRepository: unknown;
    mock(service, "fetchCodeQL", async (workspace: string) => {
      fetchedWorkspace = workspace;
      return { scope: "owner/repo", branch: "release", findings: [codeqlFinding] };
    }, restore);
    mock(service, "importScanningFindings", async (config: ConfigService, repository: unknown) => {
      importedConfig = config;
      importedRepository = repository;
      return {
        created: 1,
        updated: 0,
        refreshed: 0,
        autoCompleted: 0,
        reopened: 0,
        changes: { added: 1, changed: 0, unchanged: 0, notReturned: 0, uncompared: 0 },
        reviewRequired: ["cql-001"],
        outcomes: [{
          todoId: "cql-001",
          findingCounts: { resolved: 0, ignored: 0, open: 1, unknown: 0, clearedByAbsence: 0 },
          retrievedAt: "2026-12-13T12:00:00.000Z",
          completionEligible: false,
          lifecycle: { after: "pending", action: "created" },
        }],
      };
    }, restore);

    const result = await runScanningImportForMcp(context, registry, {
      source: "codeql",
      workspaceRoot: secondFolder.uri.fsPath,
      rootMode: "workspace",
    });

    assert.equal(fetchedWorkspace, secondFolder.uri.fsPath);
    assert.ok(importedConfig);
    assert.ok(importedRepository);
    assert.equal(result.source, "codeql");
    assert.equal(result.branch, "release");
    assert.equal(result.created, 1);
    assert.equal(result.reviewRequiredCount, 1);
    assert.equal(result.todoCount, 1);
    assert.equal(result.outcomes[0].todoId, "cql-001");
    assert.equal(JSON.stringify(result).includes(codeqlFinding.url!), false);
    assert.equal(JSON.stringify(result).includes(codeqlFinding.message), false);
    assert.ok(memento.get(secondKey), "successful legacy/config reads remain root-scoped");
  });

  test("returns a stable missing-config error without invoking scanner tools", async () => {
    const descriptor = registry.getRoots()[0];
    const folder = descriptor.folder;
    assert.ok(folder, "workspace roots have a folder");
    await assert.rejects(
      runScanningImportForMcp(context, registry, {
        source: "codeql",
        workspaceRoot: folder.uri.fsPath,
        rootMode: "workspace",
      }),
      (error: unknown) =>
        error instanceof ScanningImportError &&
        error.code === "config_missing",
    );
  });

  test("rejects invalid sources and manual roots before dispatch", async () => {
    const descriptor = registry.getRoots()[0];
    const folder = descriptor.folder;
    assert.ok(folder, "workspace roots have a folder");
    await assert.rejects(
      runScanningImportForMcp(context, registry, {
        source: "invalid" as "codeql",
        workspaceRoot: folder.uri.fsPath,
        rootMode: "workspace",
      }),
      (error: unknown) =>
        error instanceof ScanningImportError &&
        error.code === "invalid_source",
    );
    await assert.rejects(
      runScanningImportForMcp(context, registry, {
        source: "codeql",
        workspaceRoot: path.join(tempRoot, "manual"),
        rootMode: "manual",
      }),
      (error: unknown) =>
        error instanceof ScanningImportError &&
        error.code === "manual_root_not_supported",
    );
  });

  test("fails closed when saved FOSSA configuration has no SecretStorage credential", async () => {
    const descriptor = registry.getRoots()[0];
    const folder = descriptor.folder;
    assert.ok(folder, "workspace roots have a folder");
    const key = `agendo.codeScanningImportBySource.${encodeURIComponent(descriptor.id)}.fossa`;
    await memento.update(key, {
      source: "fossa",
      grouping: "package",
      fossa: { project: "custom+https://app.fossa.com/org/project" },
    });
    await assert.rejects(
      runScanningImportForMcp(context, registry, {
        source: "fossa",
        workspaceRoot: folder.uri.fsPath,
        rootMode: "workspace",
      }),
      (error: unknown) =>
        error instanceof ScanningImportError &&
        error.code === "auth_required",
    );
  });

  test("rejects imports from untrusted workspaces", async () => {
    const descriptor = registry.getRoots()[0];
    const folder = descriptor.folder;
    assert.ok(folder, "workspace roots have a folder");
    mock(vscode.workspace, "isTrusted", false, restore);
    await assert.rejects(
      runScanningImportForMcp(context, registry, {
        source: "codeql",
        workspaceRoot: folder.uri.fsPath,
        rootMode: "workspace",
      }),
      (error: unknown) =>
        error instanceof ScanningImportError &&
        error.code === "untrusted_workspace",
    );
  });
});
