import * as assert from "node:assert/strict";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { pathToFileURL } from "node:url";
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

/** Three explicitly open alerts on one file: file grouping collapses them into
 * a single todo. */
const trackedFindings: ScanningFinding[] = [
  {
    id: "101",
    rule: "js/test-rule",
    severity: "high",
    message: "First tracked alert.",
    path: "src/private.ts",
    resolved: false,
    url: "https://github.com/example/private/security/101",
  },
  {
    id: "102",
    rule: "js/test-rule",
    severity: "high",
    message: "Second tracked alert.",
    path: "src/private.ts",
    resolved: false,
    url: "https://github.com/example/private/security/102",
  },
  {
    id: "103",
    rule: "js/test-rule",
    severity: "high",
    message: "Third tracked alert.",
    path: "src/private.ts",
    resolved: false,
    url: "https://github.com/example/private/security/103",
  },
];

const loadModule = new Function("url", "return import(url)") as (url: string) => Promise<any>;

/** Scanner todos are written directly under the source folder; only terminal
 * statuses move into subfolders. */
async function findScannerTodo(root: string, id: string): Promise<string> {
  const base = path.join(root, "code-scanning", "codeql");
  for (const dir of ["", "pending", "backlogged", "completed", "cancelled"]) {
    let entries: string[];
    try {
      entries = await fs.readdir(path.join(base, dir));
    } catch {
      continue;
    }
    for (const name of entries) {
      if (name.startsWith(`${id}-`)) return path.join(base, dir, name);
    }
  }
  throw new Error(`No scanner todo ${id} under ${base}`);
}

/** The importer's persisted scanner summary as the MCP read path reports it. */
async function scannerSummary(root: string, id: string) {
  const todos = await loadModule(
    pathToFileURL(path.resolve(__dirname, "../../resources/canvas/agendo-work-session/todos.mjs")).href,
  );
  const record = todos
    .listTodoRecords(path.join(root, "code-scanning", "codeql"), "manual")
    .get(id);
  assert.ok(record, `the MCP read path sees ${id}`);
  return { status: record.status, scanner: record.scanner };
}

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
    assert.ok(codeqlFinding.url);
    assert.equal(JSON.stringify(result).includes(codeqlFinding.url), false);
    assert.equal(JSON.stringify(result).includes(codeqlFinding.message), false);
    assert.ok(memento.get(secondKey), "successful legacy/config reads remain root-scoped");
  });

  test("leaves todos unchanged when a CodeQL alert fetch fails mid-pagination", async () => {
    const [root] = registry.getRoots();
    const folder = root.folder;
    assert.ok(folder, "workspace roots have a folder");
    const key = `agendo.codeScanningImportBySource.${encodeURIComponent(root.id)}.codeql`;
    await memento.update(key, {
      source: "codeql",
      branch: "release",
      grouping: "file",
    });

    const service = require("../todos/codeScanningService") as typeof import("../todos/codeScanningService");
    let fetches = 0;
    mock(service, "fetchCodeQL", async () => {
      fetches++;
      // The first retrieval succeeds; the next one fails after the simulated
      // first page, so the importer never sees a complete alert set.
      if (fetches > 1) {
        throw new Error("GitHub code-scanning pagination failed after page 1.");
      }
      return { scope: "owner/repo", branch: "release", findings: trackedFindings };
    }, restore);

    const request = {
      source: "codeql" as const,
      workspaceRoot: folder.uri.fsPath,
      rootMode: "workspace" as const,
    };

    // A complete retrieval establishes the file-grouped todo with three open
    // findings.
    const baseline = await runScanningImportForMcp(context, registry, request);
    assert.equal(baseline.created, 1);
    assert.equal(baseline.outcomes[0].todoId, "cql-001");
    assert.deepStrictEqual(baseline.outcomes[0].findingCounts, {
      resolved: 0,
      ignored: 0,
      open: 3,
      unknown: 0,
      clearedByAbsence: 0,
    });

    const todoPath = await findScannerTodo(folder.uri.fsPath, "cql-001");
    const before = await fs.readFile(todoPath, "utf8");
    const baselineSummary = await scannerSummary(folder.uri.fsPath, "cql-001");

    // The failed retrieval must abort before any reconciliation or write.
    await assert.rejects(
      runScanningImportForMcp(context, registry, request),
      (error: unknown) =>
        error instanceof ScanningImportError && error.code === "scanner_failed",
    );
    assert.equal(fetches, 2, "the second import reached the scanner fetch and failed there");

    const after = await fs.readFile(todoPath, "utf8");
    assert.equal(after, before, "a failed retrieval must not rewrite the todo");
    assert.deepStrictEqual(await scannerSummary(folder.uri.fsPath, "cql-001"), baselineSummary);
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

  // ─── Current-branch-first fallback tests ───────────────────────────────────

  function cannedImportResult(todoId: string) {
    return {
      created: 1,
      updated: 0,
      refreshed: 0,
      autoCompleted: 0,
      autoBacklogged: 0,
      reopened: 0,
      changes: { added: 1, changed: 0, unchanged: 0, notReturned: 0, uncompared: 0 },
      reviewRequired: [todoId],
      outcomes: [
        {
          todoId,
          findingCounts: { resolved: 0, ignored: 0, open: 1, unknown: 0, clearedByAbsence: 0 },
          retrievedAt: "2026-12-25T12:00:00.000Z",
          completionEligible: false,
          lifecycle: { after: "pending" as const, action: "created" as const },
        },
      ],
    };
  }

  test("FOSSA uses the current branch when FOSSA confirms an analyzed revision", async () => {
    const descriptor = registry.getRoots()[0];
    const folder = descriptor.folder;
    assert.ok(folder);
    const project = "custom+https://app.fossa.com/org/project";
    const key = `agendo.codeScanningImportBySource.${encodeURIComponent(descriptor.id)}.fossa`;
    await memento.update(key, {
      source: "fossa",
      branch: "main",
      grouping: "package",
      fossa: { project },
    });
    mock(context.secrets, "get", async (k: string) =>
      k === `agendo.fossa:${project}` ? "fossa-token" : undefined, restore,
    );
    const gitBranch = require("../todos/gitBranch");
    mock(gitBranch, "detectCurrentGitBranch", async () => "dev", restore);
    const fossaApi = require("../todos/fossaApi");
    mock(fossaApi, "fetchFossaProjectMetadata", async () => ({
      locator: project,
      defaultBranch: "main",
      trackingBranches: [],
      lastAnalyzedRevision: "abc123",
    }), restore);
    mock(fossaApi, "fetchFossaScanEvidence", async () => ({
      scanId: "scan-1",
      scannedAt: "2026-12-25T12:00:00.000Z",
    }), restore);
    mock(fossaApi, "fetchFossaFindings", async () => ({
      scope: `https://app.fossa.com#${project}`,
      revision: "abc123",
      categories: ["licensing", "vulnerability", "quality"],
      findings: [],
      ignored: 0,
    }), restore);
    const service = require("../todos/codeScanningService");
    mock(service, "importScanningFindings", async () => cannedImportResult("fossa-001"), restore);

    const result = await runScanningImportForMcp(context, registry, {
      source: "fossa",
      workspaceRoot: folder.uri.fsPath,
      rootMode: "workspace",
    });

    assert.equal(result.branch, "dev", "current branch was used");
    assert.equal(result.branchFallback, undefined, "no fallback notice");
    assert.equal(result.created, 1);
  });

  test("FOSSA falls back to saved config when FOSSA reports no reference for the current branch", async () => {
    const descriptor = registry.getRoots()[0];
    const folder = descriptor.folder;
    assert.ok(folder);
    const project = "custom+https://app.fossa.com/org/project";
    const key = `agendo.codeScanningImportBySource.${encodeURIComponent(descriptor.id)}.fossa`;
    await memento.update(key, {
      source: "fossa",
      branch: "main",
      grouping: "package",
      fossa: { project },
    });
    mock(context.secrets, "get", async (k: string) =>
      k === `agendo.fossa:${project}` ? "fossa-token" : undefined, restore,
    );
    const gitBranch = require("../todos/gitBranch");
    mock(gitBranch, "detectCurrentGitBranch", async () => "dev", restore);
    const fossaApi = require("../todos/fossaApi");
    mock(fossaApi, "fetchFossaProjectMetadata", async (_s: string, _l: string, _t: string, _r: unknown, ref?: string) => {
      if (ref === "dev") {
        throw new fossaApi.FossaBranchUnavailableError(
          'FOSSA has no analyzed revision for branch "dev" of test.',
        );
      }
      return { locator: project, defaultBranch: "main", trackingBranches: [], lastAnalyzedRevision: "abc123" };
    }, restore);
    mock(fossaApi, "fetchFossaScanEvidence", async () => ({
      scanId: "scan-1",
      scannedAt: "2026-12-25T12:00:00.000Z",
    }), restore);
    mock(fossaApi, "fetchFossaFindings", async () => ({
      scope: `https://app.fossa.com#${project}`,
      revision: "abc123",
      categories: ["licensing", "vulnerability", "quality"],
      findings: [],
      ignored: 0,
    }), restore);
    const service = require("../todos/codeScanningService");
    mock(service, "importScanningFindings", async () => cannedImportResult("fossa-002"), restore);

    const result = await runScanningImportForMcp(context, registry, {
      source: "fossa",
      workspaceRoot: folder.uri.fsPath,
      rootMode: "workspace",
    });

    assert.equal(result.branch, "main", "saved config branch was used");
    const branchFallback = result.branchFallback;
    assert.ok(branchFallback, "fallback notice present");
    assert.equal(branchFallback.requestedBranch, "dev");
    assert.equal(branchFallback.usedBranch, "main");
    assert.equal(branchFallback.code, "scanner_branch_not_analyzed");
    assert.ok(branchFallback.reason.includes("dev"));
  });

  test("FOSSA propagates scanner_failed on a non-branch metadata error (no fallback)", async () => {
    const descriptor = registry.getRoots()[0];
    const folder = descriptor.folder;
    assert.ok(folder);
    const project = "custom+https://app.fossa.com/org/project";
    const key = `agendo.codeScanningImportBySource.${encodeURIComponent(descriptor.id)}.fossa`;
    await memento.update(key, {
      source: "fossa",
      branch: "main",
      grouping: "package",
      fossa: { project },
    });
    mock(context.secrets, "get", async (k: string) =>
      k === `agendo.fossa:${project}` ? "fossa-token" : undefined, restore,
    );
    const gitBranch = require("../todos/gitBranch");
    mock(gitBranch, "detectCurrentGitBranch", async () => "dev", restore);
    const fossaApi = require("../todos/fossaApi");
    mock(fossaApi, "fetchFossaProjectMetadata", async () => {
      throw new Error("FOSSA returned an unexpected payload.");
    }, restore);

    await assert.rejects(
      runScanningImportForMcp(context, registry, {
        source: "fossa",
        workspaceRoot: folder.uri.fsPath,
        rootMode: "workspace",
      }),
      (error: unknown) =>
        error instanceof ScanningImportError && error.code === "scanner_failed",
    );
  });

  test("CodeQL falls back to saved config when the analyses endpoint returns zero analyses", async () => {
    const descriptor = registry.getRoots()[0];
    const folder = descriptor.folder;
    assert.ok(folder);
    const key = `agendo.codeScanningImportBySource.${encodeURIComponent(descriptor.id)}.codeql`;
    await memento.update(key, {
      source: "codeql",
      branch: "release",
      grouping: "file",
    });
    const gitBranch = require("../todos/gitBranch");
    mock(gitBranch, "detectCurrentGitBranch", async () => "dev", restore);
    const service = require("../todos/codeScanningService");
    mock(service, "fetchCodeQLBranchAnalysisStatus", async () => "not_analyzed", restore);
    mock(service, "fetchCodeQL", async () => ({
      scope: "owner/repo",
      branch: "release",
      findings: [codeqlFinding],
    }), restore);
    mock(service, "importScanningFindings", async () => cannedImportResult("cql-fb"), restore);

    const result = await runScanningImportForMcp(context, registry, {
      source: "codeql",
      workspaceRoot: folder.uri.fsPath,
      rootMode: "workspace",
    });

    assert.equal(result.branch, "release", "saved config branch was used");
    const branchFallback = result.branchFallback;
    assert.ok(branchFallback);
    assert.equal(branchFallback.requestedBranch, "dev");
    assert.equal(branchFallback.usedBranch, "release");
    assert.equal(branchFallback.code, "scanner_branch_not_analyzed");
  });

  test("CodeQL uses the current branch when the analyses endpoint confirms it", async () => {
    const descriptor = registry.getRoots()[0];
    const folder = descriptor.folder;
    assert.ok(folder);
    const key = `agendo.codeScanningImportBySource.${encodeURIComponent(descriptor.id)}.codeql`;
    await memento.update(key, {
      source: "codeql",
      branch: "main",
      grouping: "file",
    });
    const gitBranch = require("../todos/gitBranch");
    mock(gitBranch, "detectCurrentGitBranch", async () => "dev", restore);
    const service = require("../todos/codeScanningService");
    mock(service, "fetchCodeQLBranchAnalysisStatus", async () => "analyzed", restore);
    let importedBranch: string | undefined;
    mock(service, "fetchCodeQL", async (_cwd: string, _config: unknown, branch?: string) => {
      importedBranch = branch;
      return { scope: "owner/repo", branch, findings: [codeqlFinding] };
    }, restore);
    mock(service, "importScanningFindings", async () => cannedImportResult("cql-current"), restore);

    const result = await runScanningImportForMcp(context, registry, {
      source: "codeql",
      workspaceRoot: folder.uri.fsPath,
      rootMode: "workspace",
    });

    assert.equal(importedBranch, "dev");
    assert.equal(result.branch, "dev");
    assert.equal(result.branchFallback, undefined);
  });

  test("CodeQL propagates scanner_failed when branch evidence is unknown (no fallback)", async () => {
    const descriptor = registry.getRoots()[0];
    const folder = descriptor.folder;
    assert.ok(folder);
    const key = `agendo.codeScanningImportBySource.${encodeURIComponent(descriptor.id)}.codeql`;
    await memento.update(key, {
      source: "codeql",
      branch: "release",
      grouping: "file",
    });
    const gitBranch = require("../todos/gitBranch");
    mock(gitBranch, "detectCurrentGitBranch", async () => "dev", restore);
    const service = require("../todos/codeScanningService");
    mock(service, "fetchCodeQLBranchAnalysisStatus", async () => "unknown", restore);

    await assert.rejects(
      runScanningImportForMcp(context, registry, {
        source: "codeql",
        workspaceRoot: folder.uri.fsPath,
        rootMode: "workspace",
      }),
      (error: unknown) =>
        error instanceof ScanningImportError && error.code === "scanner_failed",
    );
  });

  test("CodeQL maps branch-evidence transport errors to scanner_failed", async () => {
    const descriptor = registry.getRoots()[0];
    const folder = descriptor.folder;
    assert.ok(folder);
    const key = `agendo.codeScanningImportBySource.${encodeURIComponent(descriptor.id)}.codeql`;
    await memento.update(key, {
      source: "codeql",
      branch: "release",
      grouping: "file",
    });
    const gitBranch = require("../todos/gitBranch");
    mock(gitBranch, "detectCurrentGitBranch", async () => "dev", restore);
    const service = require("../todos/codeScanningService");
    mock(service, "fetchCodeQLBranchAnalysisStatus", async () => {
      throw new Error("GitHub API unavailable");
    }, restore);

    await assert.rejects(
      runScanningImportForMcp(context, registry, {
        source: "codeql",
        workspaceRoot: folder.uri.fsPath,
        rootMode: "workspace",
      }),
      (error: unknown) =>
        error instanceof ScanningImportError && error.code === "scanner_failed",
    );
  });

  test("CodeQL skips the evidence check when the current branch matches the saved config", async () => {
    const descriptor = registry.getRoots()[0];
    const folder = descriptor.folder;
    assert.ok(folder);
    const key = `agendo.codeScanningImportBySource.${encodeURIComponent(descriptor.id)}.codeql`;
    await memento.update(key, {
      source: "codeql",
      branch: "dev",
      grouping: "file",
    });
    const gitBranch = require("../todos/gitBranch");
    mock(gitBranch, "detectCurrentGitBranch", async () => "dev", restore);
    const service = require("../todos/codeScanningService");
    let evidenceCalls = 0;
    mock(service, "fetchCodeQLBranchAnalysisStatus", async () => {
      evidenceCalls++;
      return "not_analyzed";
    }, restore);
    mock(service, "fetchCodeQL", async () => ({
      scope: "owner/repo",
      branch: "dev",
      findings: [codeqlFinding],
    }), restore);
    mock(service, "importScanningFindings", async () => cannedImportResult("cql-match"), restore);

    const result = await runScanningImportForMcp(context, registry, {
      source: "codeql",
      workspaceRoot: folder.uri.fsPath,
      rootMode: "workspace",
    });

    assert.equal(evidenceCalls, 0, "no evidence check when branches match");
    assert.equal(result.branch, "dev");
    assert.equal(result.branchFallback, undefined);
  });

  test("SonarQube falls back when the current branch is not in the project branches list", async () => {
    const descriptor = registry.getRoots()[0];
    const folder = descriptor.folder;
    assert.ok(folder);
    const server = "https://sonar.example.com";
    const key = `agendo.codeScanningImportBySource.${encodeURIComponent(descriptor.id)}.sonarqube`;
    await memento.update(key, {
      source: "sonarqube",
      branch: "main",
      grouping: "file",
      sonar: { server, project: "proj", cli: false },
    });
    mock(context.secrets, "get", async (k: string) =>
      k === `agendo.sonarqube:${server}` ? "sonar-token" : undefined, restore,
    );
    const gitBranch = require("../todos/gitBranch");
    mock(gitBranch, "detectCurrentGitBranch", async () => "dev", restore);
    const service = require("../todos/codeScanningService");
    mock(service, "fetchSonarQubeBranches", async () => ({
      defaultBranch: "main",
      branches: ["main"],
    }), restore);
    mock(service, "getTrackedSonarDuplications", async () => [], restore);
    mock(service, "fetchSonarQube", async () => ({
      scope: `${server}#proj`,
      branch: "main",
      findings: [],
    }), restore);
    mock(service, "importScanningFindings", async () => cannedImportResult("sq-fb"), restore);

    const result = await runScanningImportForMcp(context, registry, {
      source: "sonarqube",
      workspaceRoot: folder.uri.fsPath,
      rootMode: "workspace",
    });

    assert.equal(result.branch, "main", "saved config branch was used");
    const branchFallback = result.branchFallback;
    assert.ok(branchFallback);
    assert.equal(branchFallback.requestedBranch, "dev");
    assert.equal(branchFallback.usedBranch, "main");
    assert.equal(branchFallback.code, "scanner_branch_not_analyzed");
  });

  test("SonarQube uses the current branch when it is in the project branches list", async () => {
    const descriptor = registry.getRoots()[0];
    const folder = descriptor.folder;
    assert.ok(folder);
    const server = "https://sonar.example.com";
    const key = `agendo.codeScanningImportBySource.${encodeURIComponent(descriptor.id)}.sonarqube`;
    await memento.update(key, {
      source: "sonarqube",
      branch: "main",
      grouping: "file",
      sonar: { server, project: "proj", cli: false },
    });
    mock(context.secrets, "get", async (k: string) =>
      k === `agendo.sonarqube:${server}` ? "sonar-token" : undefined, restore,
    );
    const gitBranch = require("../todos/gitBranch");
    mock(gitBranch, "detectCurrentGitBranch", async () => "dev", restore);
    const service = require("../todos/codeScanningService");
    mock(service, "fetchSonarQubeBranches", async () => ({
      defaultBranch: "main",
      branches: ["main", "dev"],
    }), restore);
    mock(service, "getTrackedSonarDuplications", async () => [], restore);
    let importedBranch: string | undefined;
    mock(
      service,
      "fetchSonarQube",
      async (
        _server: string,
        _project: string,
        _token: string,
        _request: unknown,
        options?: { branch?: string },
      ) => {
        importedBranch = options?.branch;
        return { scope: `${server}#proj`, branch: options?.branch, findings: [] };
      },
      restore,
    );
    mock(service, "importScanningFindings", async () => cannedImportResult("sq-current"), restore);

    const result = await runScanningImportForMcp(context, registry, {
      source: "sonarqube",
      workspaceRoot: folder.uri.fsPath,
      rootMode: "workspace",
    });

    assert.equal(importedBranch, "dev");
    assert.equal(result.branch, "dev");
    assert.equal(result.branchFallback, undefined);
  });

  test("detection unavailable falls back with branch_detection_unavailable notice", async () => {
    const descriptor = registry.getRoots()[0];
    const folder = descriptor.folder;
    assert.ok(folder);
    const key = `agendo.codeScanningImportBySource.${encodeURIComponent(descriptor.id)}.codeql`;
    await memento.update(key, {
      source: "codeql",
      branch: "release",
      grouping: "file",
    });
    const gitBranch = require("../todos/gitBranch");
    mock(gitBranch, "detectCurrentGitBranch", async () => undefined, restore);
    const service = require("../todos/codeScanningService");
    mock(service, "fetchCodeQL", async () => ({
      scope: "owner/repo",
      branch: "release",
      findings: [codeqlFinding],
    }), restore);
    mock(service, "importScanningFindings", async () => cannedImportResult("cql-nodet"), restore);

    const result = await runScanningImportForMcp(context, registry, {
      source: "codeql",
      workspaceRoot: folder.uri.fsPath,
      rootMode: "workspace",
    });

    assert.equal(result.branch, "release");
    const branchFallback = result.branchFallback;
    assert.ok(branchFallback);
    assert.equal(branchFallback.code, "branch_detection_unavailable");
    assert.equal(branchFallback.requestedBranch, undefined);
    assert.equal(branchFallback.usedBranch, "release");
  });

  test("branchFallback survives JSON serialization for the MCP wire format", async () => {
    const descriptor = registry.getRoots()[0];
    const folder = descriptor.folder;
    assert.ok(folder);
    const key = `agendo.codeScanningImportBySource.${encodeURIComponent(descriptor.id)}.codeql`;
    await memento.update(key, {
      source: "codeql",
      branch: "release",
      grouping: "file",
    });
    const gitBranch = require("../todos/gitBranch");
    mock(gitBranch, "detectCurrentGitBranch", async () => "dev", restore);
    const service = require("../todos/codeScanningService");
    mock(service, "fetchCodeQLBranchAnalysisStatus", async () => "not_analyzed", restore);
    mock(service, "fetchCodeQL", async () => ({
      scope: "owner/repo",
      branch: "release",
      findings: [codeqlFinding],
    }), restore);
    mock(service, "importScanningFindings", async () => cannedImportResult("cql-ser"), restore);

    const result = await runScanningImportForMcp(context, registry, {
      source: "codeql",
      workspaceRoot: folder.uri.fsPath,
      rootMode: "workspace",
    });

    const wire = JSON.parse(JSON.stringify(result));
    assert.ok(wire.branchFallback, "branchFallback present on wire");
    assert.equal(wire.branchFallback.code, "scanner_branch_not_analyzed");
    assert.equal(wire.branchFallback.requestedBranch, "dev");
    assert.equal(wire.branchFallback.usedBranch, "release");
    assert.equal(wire.branch, "release");
  });
});
