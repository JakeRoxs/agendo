import * as assert from "node:assert";
import * as fs from "node:fs";
import * as net from "node:net";
import { tmpdir } from "node:os";
import * as path from "node:path";
import * as vscode from "vscode";
import type { GetProblemsParams, GetProblemsResult } from "../mcp/diagnosticsService";
import {
  DiagnosticsService,
  McpError,
  normalizeFolderKey,
  ProblemErrorCode,
} from "../mcp/diagnosticsService";
import { IpcBridge, windowsNamedPipe } from "../mcp/ipcBridge";
import type {
  ScanningImportMcpRequest,
  ScanningImportMcpResult,
} from "../mcp/scanningImportContract";
import { ScanningImportError } from "../mcp/scanningImportContract";

function makeUri(path: string): vscode.Uri {
  return vscode.Uri.file(path);
}

function makeDiagnostic(
  _uri: vscode.Uri,
  message: string,
  severity: vscode.DiagnosticSeverity,
  source?: string,
  code?: string | number,
): vscode.Diagnostic {
  return {
    range: new vscode.Range(0, 0, 1, 5),
    message,
    severity,
    source,
    code,
  };
}

const originalGetDiagnostics = vscode.languages.getDiagnostics;
const originalWorkspaceFolders = vscode.workspace.workspaceFolders;
const originalWorkspaceName = vscode.workspace.name;

function mockGetDiagnostics(entries: [vscode.Uri, vscode.Diagnostic[]][]): () => void {
  Object.defineProperty(vscode.languages, "getDiagnostics", {
    value: () => entries,
    configurable: true,
  });
  return () => {
    Object.defineProperty(vscode.languages, "getDiagnostics", {
      value: originalGetDiagnostics,
      configurable: true,
    });
  };
}

function mockWorkspaceFolders(folders: vscode.WorkspaceFolder[]): () => void {
  Object.defineProperty(vscode.workspace, "workspaceFolders", {
    value: folders,
    configurable: true,
  });
  return () => {
    Object.defineProperty(vscode.workspace, "workspaceFolders", {
      value: originalWorkspaceFolders,
      configurable: true,
    });
  };
}

function mockWorkspaceName(name: string | undefined): () => void {
  Object.defineProperty(vscode.workspace, "name", {
    value: name,
    configurable: true,
  });
  return () => {
    Object.defineProperty(vscode.workspace, "name", {
      value: originalWorkspaceName,
      configurable: true,
    });
  };
}

/**
 * Containment check mirroring VS Code's getWorkspaceFolder semantics via
 * path.relative: recognizes child paths under the folder root and rejects
 * siblings, outside paths, traversal segments, and cross-root targets. The
 * path implementation is an explicit parameter rather than ambient state, so
 * POSIX and Windows behaviors are both testable on any host (matching
 * normalizeFolderKey's platform-parameter pattern).
 */
type PathImpl = Pick<typeof path, "relative" | "isAbsolute">;

function isContainedBy(base: string, target: string, pathImpl: PathImpl = path): boolean {
  const rel = pathImpl.relative(base, target);
  if (rel === "") return true;
  if (pathImpl.isAbsolute(rel) || rel.split(/[\\/]/).includes("..")) return false;
  return true;
}

function mockGetWorkspaceFolder(folder: vscode.WorkspaceFolder | undefined): () => void {
  const original = vscode.workspace.getWorkspaceFolder;
  Object.defineProperty(vscode.workspace, "getWorkspaceFolder", {
    value: (uri: vscode.Uri) => {
      if (!folder) return undefined;
      return isContainedBy(folder.uri.fsPath, uri.fsPath, path) ? folder : undefined;
    },
    configurable: true,
  });
  return () => {
    Object.defineProperty(vscode.workspace, "getWorkspaceFolder", {
      value: original,
      configurable: true,
    });
  };
}

function mockMcpProblemsEnabled(enabled = true): () => void {
  const original = vscode.workspace.getConfiguration;
  Object.defineProperty(vscode.workspace, "getConfiguration", {
    value: () => ({
      get: (key: string, defaultValue?: unknown) =>
        key === "mcp.problems.enabled" ? enabled : defaultValue,
    }),
    configurable: true,
  });
  return () => {
    Object.defineProperty(vscode.workspace, "getConfiguration", {
      value: original,
      configurable: true,
    });
  };
}

const mockContext: vscode.ExtensionContext = {
  subscriptions: [] as vscode.Disposable[],
} as vscode.ExtensionContext;

async function waitForListening(endpoint: string, timeoutMs = 2000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let lastError: Error | undefined;
  while (Date.now() < deadline) {
    try {
      await new Promise<void>((resolve, reject) => {
        const socket = net.createConnection(endpoint);
        let connected = false;
        socket.on("connect", () => {
          connected = true;
          socket.end();
          resolve();
        });
        socket.on("error", (error) => {
          lastError = error;
          socket.end();
          reject(error);
        });
        socket.on("close", () => {
          if (!connected) resolve();
        });
      });
      return;
    } catch {
      await new Promise<void>((resolve) => setTimeout(resolve, 100));
    }
  }
  throw lastError ?? new Error(`Server not listening on ${endpoint}`);
}

function assertConnectionFails(endpoint: string): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const socket = net.createConnection(endpoint);
    let failed = false;
    socket.on("error", (error) => {
      if (!failed) {
        failed = true;
        const code = (error as { code?: string }).code;
        if (code === "ENOENT" || code === "ECONNREFUSED") {
          resolve();
        } else {
          reject(error);
        }
      }
    });
    socket.on("connect", () => {
      socket.end();
      reject(new Error("connection should not succeed"));
    });
    socket.on("close", () => {
      if (!failed) {
        reject(new Error("connection closed without error"));
      }
    });
    setTimeout(() => {
      if (!failed) {
        reject(new Error("connection attempt timed out"));
      }
    }, 2000);
  });
}

function requestResponse(
  socket: net.Socket,
  request: unknown,
): Promise<{
  id: unknown;
  ok: boolean;
  result?: unknown;
  error?: { code: string; message: string };
}> {
  return new Promise<{
    id: unknown;
    ok: boolean;
    result?: unknown;
    error?: { code: string; message: string };
  }>((resolve, reject) => {
    let buffer = "";
    const handler = (data: Buffer) => {
      buffer += data.toString("utf8");
      const index = buffer.indexOf("\n");
      if (index !== -1) {
        socket.removeListener("data", handler);
        resolve(
          JSON.parse(buffer.slice(0, index)) as {
            id: unknown;
            ok: boolean;
            result?: unknown;
            error?: { code: string; message: string };
          },
        );
      }
    };
    socket.on("data", handler);
    socket.write(`${JSON.stringify(request)}\n`);
    socket.on("close", () => {
      socket.removeListener("data", handler);
      if (buffer) {
        resolve(
          JSON.parse(buffer) as {
            id: unknown;
            ok: boolean;
            result?: unknown;
            error?: { code: string; message: string };
          },
        );
      } else {
        reject(new Error("no response"));
      }
    });
    socket.on("error", reject);
  });
}

suite("mcpProblems", () => {
  test("getProblems returns all diagnostics for a single root", async () => {
    const restore = [
      mockWorkspaceFolders([{ uri: makeUri("/ws"), name: "ws", index: 0 }]),
      mockGetDiagnostics([
        [
          makeUri("/ws/a.ts"),
          [makeDiagnostic(makeUri("/ws/a.ts"), "x", vscode.DiagnosticSeverity.Error)],
        ],
        [
          makeUri("/ws/b.ts"),
          [makeDiagnostic(makeUri("/ws/b.ts"), "y", vscode.DiagnosticSeverity.Warning)],
        ],
      ]),
    ];
    try {
      const service = new DiagnosticsService();
      const result = await service.getProblems({});

      assert.strictEqual(result.workspaceFolder, "ws");
      assert.strictEqual(result.total, 2);
      assert.strictEqual(result.truncated, false);
      assert.strictEqual(result.diagnostics.length, 2);
      assert.strictEqual(result.diagnostics[0].message, "x");
      assert.strictEqual(result.diagnostics[0].severity, "error");
      assert.strictEqual(result.diagnostics[0].path, "a.ts");
      // zero-based (0,0)-(1,5) becomes 1-based (1,1)-(2,6)
      assert.deepStrictEqual(result.diagnostics[0].range, {
        start: { line: 1, character: 1 },
        end: { line: 2, character: 6 },
      });
    } finally {
      for (const r of restore) {
        r();
      }
    }
  });

  test("getProblems reports a workspace-relative path for nested files", async () => {
    const restore = [
      mockWorkspaceFolders([{ uri: makeUri("/ws"), name: "ws", index: 0 }]),
      mockGetDiagnostics([
        [
          makeUri("/ws/sub/c.ts"),
          [makeDiagnostic(makeUri("/ws/sub/c.ts"), "c", vscode.DiagnosticSeverity.Error)],
        ],
      ]),
    ];
    try {
      const service = new DiagnosticsService();
      const result = await service.getProblems({});
      assert.strictEqual(result.total, 1);
      assert.strictEqual(result.diagnostics[0].path, "sub/c.ts");
    } finally {
      for (const r of restore) {
        r();
      }
    }
  });

  test("getProblems filters by path (file and directory)", async () => {
    const restore = [
      mockWorkspaceFolders([{ uri: makeUri("/ws"), name: "ws", index: 0 }]),
      mockGetDiagnostics([
        [
          makeUri("/ws/a.ts"),
          [makeDiagnostic(makeUri("/ws/a.ts"), "a", vscode.DiagnosticSeverity.Error)],
        ],
        [
          makeUri("/ws/sub/c.ts"),
          [makeDiagnostic(makeUri("/ws/sub/c.ts"), "c", vscode.DiagnosticSeverity.Error)],
        ],
        [
          makeUri("/ws/b.ts"),
          [makeDiagnostic(makeUri("/ws/b.ts"), "b", vscode.DiagnosticSeverity.Error)],
        ],
      ]),
    ];
    try {
      const service = new DiagnosticsService();
      // directory path includes nested files
      let result = await service.getProblems({ path: "sub" });
      assert.strictEqual(result.total, 1);
      assert.strictEqual(result.diagnostics[0].message, "c");

      // file path includes only that file
      result = await service.getProblems({ path: "a.ts" });
      assert.strictEqual(result.total, 1);
      assert.strictEqual(result.diagnostics[0].message, "a");
    } finally {
      for (const r of restore) {
        r();
      }
    }
  });

  test("getProblems filters by severity", async () => {
    const restore = [
      mockWorkspaceFolders([{ uri: makeUri("/ws"), name: "ws", index: 0 }]),
      mockGetDiagnostics([
        [
          makeUri("/ws/a.ts"),
          [makeDiagnostic(makeUri("/ws/a.ts"), "err", vscode.DiagnosticSeverity.Error)],
        ],
        [
          makeUri("/ws/b.ts"),
          [makeDiagnostic(makeUri("/ws/b.ts"), "war", vscode.DiagnosticSeverity.Warning)],
        ],
        [
          makeUri("/ws/c.ts"),
          [makeDiagnostic(makeUri("/ws/c.ts"), "inf", vscode.DiagnosticSeverity.Information)],
        ],
      ]),
    ];
    try {
      const service = new DiagnosticsService();
      const result = await service.getProblems({ severity: ["error", "warning"] });
      assert.strictEqual(result.total, 2);
      assert.ok(
        result.diagnostics.every((d) => d.severity === "error" || d.severity === "warning"),
      );
    } finally {
      for (const r of restore) {
        r();
      }
    }
  });

  test("getProblems applies limit and truncation", async () => {
    const restore = [
      mockWorkspaceFolders([{ uri: makeUri("/ws"), name: "ws", index: 0 }]),
      mockGetDiagnostics([
        [
          makeUri("/ws/a.ts"),
          [makeDiagnostic(makeUri("/ws/a.ts"), "d", vscode.DiagnosticSeverity.Error)],
        ],
        [
          makeUri("/ws/b.ts"),
          [makeDiagnostic(makeUri("/ws/b.ts"), "d", vscode.DiagnosticSeverity.Error)],
        ],
        [
          makeUri("/ws/c.ts"),
          [makeDiagnostic(makeUri("/ws/c.ts"), "d", vscode.DiagnosticSeverity.Error)],
        ],
      ]),
    ];
    try {
      const service = new DiagnosticsService();
      const result = await service.getProblems({ limit: 2 });
      assert.strictEqual(result.total, 3);
      assert.strictEqual(result.truncated, true);
      assert.strictEqual(result.diagnostics.length, 2);
    } finally {
      for (const r of restore) {
        r();
      }
    }
  });

  test("getProblems clamps limit to 1..500", async () => {
    const restore = [
      mockWorkspaceFolders([{ uri: makeUri("/ws"), name: "ws", index: 0 }]),
      mockGetDiagnostics([]),
    ];
    try {
      const service = new DiagnosticsService();
      await assert.rejects(service.getProblems({ limit: 0 }), (error) => {
        assert.ok(
          error instanceof Error &&
            (error as { code?: string }).code === ProblemErrorCode.INVALID_PARAMS,
        );
        return true;
      });
      await assert.rejects(service.getProblems({ limit: 501 }), (error) => {
        assert.ok(
          error instanceof Error &&
            (error as { code?: string }).code === ProblemErrorCode.INVALID_PARAMS,
        );
        return true;
      });
    } finally {
      for (const r of restore) {
        r();
      }
    }
  });

  test("getProblems requires workspaceFolder for multiple roots", async () => {
    const restore = [
      mockWorkspaceFolders([
        { uri: makeUri("/ws1"), name: "ws1", index: 0 },
        { uri: makeUri("/ws2"), name: "ws2", index: 1 },
      ]),
      mockGetDiagnostics([]),
    ];
    try {
      const service = new DiagnosticsService();
      await assert.rejects(service.getProblems({}), (error) => {
        assert.ok(
          error instanceof Error &&
            (error as { code?: string }).code === ProblemErrorCode.MULTIPLE_ROOTS_REQUIRED,
        );
        assert.match((error as Error).message, /ws1 \(\/ws1\)/);
        assert.match((error as Error).message, /ws2 \(\/ws2\)/);
        return true;
      });
    } finally {
      for (const r of restore) {
        r();
      }
    }
  });

  test("getProblems resolves workspaceFolder by name", async () => {
    const restore = [
      mockWorkspaceName("Random Workspace"),
      mockWorkspaceFolders([
        { uri: makeUri("/ws1"), name: "ws1", index: 0 },
        { uri: makeUri("/ws2"), name: "ws2", index: 1 },
      ]),
      mockGetDiagnostics([
        [
          makeUri("/ws2/a.ts"),
          [makeDiagnostic(makeUri("/ws2/a.ts"), "x", vscode.DiagnosticSeverity.Error)],
        ],
      ]),
    ];
    try {
      const service = new DiagnosticsService();
      const result = await service.getProblems({ workspaceFolder: "ws2" });
      assert.strictEqual(result.workspaceFolder, "ws2");
      assert.strictEqual(result.workspaceName, "Random Workspace");
      assert.deepStrictEqual(result.workspaceFolderDetails, { name: "ws2", path: "/ws2" });
      assert.strictEqual(result.total, 1);
    } finally {
      for (const r of restore) {
        r();
      }
    }
  });

  test("getWorkspaceFolders reports the live VS Code workspace and available folders", () => {
    const restore = [
      mockWorkspaceName("Random Workspace"),
      mockWorkspaceFolders([
        { uri: makeUri("/home/jake/repos/random"), name: "random", index: 0 },
        { uri: makeUri("/home/jake/repos/llama-catalog-proxy"), name: "llama-catalog-proxy", index: 1 },
      ]),
    ];
    try {
      const result = new DiagnosticsService().getWorkspaceFolders();
      assert.deepStrictEqual(result, {
        workspaceName: "Random Workspace",
        folders: [
          { name: "random", path: "/home/jake/repos/random" },
          { name: "llama-catalog-proxy", path: "/home/jake/repos/llama-catalog-proxy" },
        ],
        availableWorkspaceFolders: [
          { name: "random", path: "/home/jake/repos/random" },
          { name: "llama-catalog-proxy", path: "/home/jake/repos/llama-catalog-proxy" },
        ],
        defaultWorkspaceFolder: null,
        truncated: false,
      });
    } finally {
      for (const r of restore) r();
    }
  });

  test("getProblems rejects unknown workspaceFolder", async () => {
    const restore = [
      mockWorkspaceFolders([
        { uri: makeUri("/ws1"), name: "ws1", index: 0 },
        { uri: makeUri("/ws2"), name: "ws2", index: 1 },
      ]),
      mockGetDiagnostics([]),
    ];
    try {
      const service = new DiagnosticsService();
      await assert.rejects(service.getProblems({ workspaceFolder: "nope" }), (error) => {
        assert.ok(
          error instanceof Error &&
            (error as { code?: string }).code === ProblemErrorCode.WORKSPACE_NOT_FOUND,
        );
        assert.match((error as Error).message, /Available workspace folders: ws1 \(\/ws1\), ws2 \(\/ws2\)/);
        return true;
      });
    } finally {
      for (const r of restore) {
        r();
      }
    }
  });

  test("getProblems rejects a mismatched workspaceFolder even with one open folder", async () => {
    const restore = [
      mockWorkspaceFolders([{ uri: makeUri("/ws1"), name: "ws1", index: 0 }]),
      mockGetDiagnostics([]),
    ];
    try {
      const service = new DiagnosticsService();
      await assert.rejects(service.getProblems({ workspaceFolder: "/different" }), (error) => {
        assert.ok(
          error instanceof Error &&
            (error as { code?: string }).code === ProblemErrorCode.WORKSPACE_NOT_FOUND,
        );
        assert.match((error as Error).message, /Available workspace folders: ws1 \(\/ws1\)/);
        return true;
      });
    } finally {
      for (const r of restore) r();
    }
  });

  test("getProblems resolves workspaceFolder by absolute path", async () => {
    const restore = [
      mockWorkspaceFolders([
        { uri: makeUri("/ws1"), name: "ws1", index: 0 },
        { uri: makeUri("/ws2"), name: "ws2", index: 1 },
      ]),
      mockGetDiagnostics([
        [
          makeUri("/ws2/a.ts"),
          [makeDiagnostic(makeUri("/ws2/a.ts"), "x", vscode.DiagnosticSeverity.Error)],
        ],
      ]),
    ];
    try {
      const service = new DiagnosticsService();
      const result = await service.getProblems({ workspaceFolder: "/ws2" });
      assert.strictEqual(result.workspaceFolder, "ws2");
      assert.strictEqual(result.total, 1);
    } finally {
      for (const r of restore) {
        r();
      }
    }
  });

  test("getProblems resolves workspaceFolder by file URI", async () => {
    const restore = [
      mockWorkspaceFolders([
        { uri: makeUri("/ws1"), name: "ws1", index: 0 },
        { uri: makeUri("/ws2"), name: "ws2", index: 1 },
      ]),
      mockGetDiagnostics([
        [
          makeUri("/ws2/a.ts"),
          [makeDiagnostic(makeUri("/ws2/a.ts"), "x", vscode.DiagnosticSeverity.Error)],
        ],
      ]),
    ];
    try {
      const service = new DiagnosticsService();
      const result = await service.getProblems({ workspaceFolder: "file:///ws2" });
      assert.strictEqual(result.workspaceFolder, "ws2");
      assert.strictEqual(result.total, 1);
    } finally {
      for (const r of restore) {
        r();
      }
    }
  });

  test("normalizeFolderKey unifies separators on every platform", () => {
    // Backslash unification is platform-independent: a Windows-style spelling
    // never keys differently from its forward-slash equivalent.
    assert.strictEqual(normalizeFolderKey("/ws\\sub\\file.ts", "linux"), "/ws/sub/file.ts");
    assert.strictEqual(normalizeFolderKey("C:\\TSS_Website", "darwin"), "C:/TSS_Website");
  });

  test("normalizeFolderKey folds case only on Windows", () => {
    // Windows: drive-letter case is folded so equivalent spellings collate equal.
    assert.strictEqual(normalizeFolderKey("C:\\TSS_Website", "win32"), "c:/tss_website");
    assert.strictEqual(
      normalizeFolderKey("C:\\TSS_Website\\src", "win32"),
      normalizeFolderKey("c:\\tss_website\\SRC", "win32"),
    );
    // UNC-style paths fold the same way.
    assert.strictEqual(
      normalizeFolderKey("\\\\server\\Share\\Proj", "win32"),
      normalizeFolderKey("\\\\SERVER\\share\\proj", "win32"),
    );
    // POSIX: case is significant; nothing is folded.
    for (const platform of ["linux", "darwin"] as const) {
      assert.strictEqual(normalizeFolderKey("/WS/Proj", platform), "/WS/Proj");
      assert.notStrictEqual(
        normalizeFolderKey("/WS", platform),
        normalizeFolderKey("/ws", platform),
      );
    }
  });

  test("workspace-folder containment recognizes children and rejects escapes on every platform", () => {
    // The mock's containment semantics are exercised through explicit path
    // implementations so both platforms are verified on any host runner.
    const win = path.win32;
    const posix = path.posix;
    // Windows: child paths under the root in either separator style, plus
    // case-folded spellings, resolve to the folder.
    for (const target of [
      "C:\\ws",
      "C:\\ws\\a.ts",
      "C:\\ws\\sub\\c.ts",
      "C:/ws/inside/file.ts",
      "c:\\WS\\nested\\d.ts",
    ]) {
      assert.ok(isContainedBy("C:\\ws", target, win), target);
    }
    // Windows: siblings, outside paths, traversal, and cross-root targets
    // never resolve to the folder.
    for (const target of ["D:\\ws\\a.ts", "C:\\wsx", "C:\\elsewhere\\a.ts", "C:\\ws\\..\\etc\\passwd"]) {
      assert.ok(!isContainedBy("C:\\ws", target, win), target);
    }
    // POSIX: children resolve; siblings, outside paths, traversal, and
    // case-differing spellings do not.
    for (const target of ["/ws", "/ws/a.ts", "/ws/sub/c.ts"]) {
      assert.ok(isContainedBy("/ws", target, posix), target);
    }
    for (const target of ["/elsewhere/x.ts", "/wsx", "/WS/a.ts", "/ws/../etc/passwd"]) {
      assert.ok(!isContainedBy("/ws", target, posix), target);
    }
  });

  test("getProblems resolves equivalent workspaceFolder spellings on the host platform", async () => {
    // Windows folders differ only in drive-letter case and separator style;
    // POSIX folders differ only between bare-path and file-URI spellings.
    // Every equivalent spelling must resolve to the same folder on any runner.
    const isWindows = process.platform === "win32";
    const folder = isWindows
      ? { uri: makeUri("C:\\TSS_Website"), name: "TSS_Website", index: 0 }
      : { uri: makeUri("/ws2"), name: "ws2", index: 0 };
    const second = isWindows
      ? { uri: makeUri("D:\\Other"), name: "Other", index: 1 }
      : { uri: makeUri("/ws3"), name: "ws3", index: 1 };
    const restore = [mockWorkspaceFolders([folder, second]), mockGetDiagnostics([])];
    try {
      const service = new DiagnosticsService();
      const spellings = isWindows
        ? ["C:\\TSS_Website", "c:\\TSS_Website", "file:///c%3A/TSS_Website"]
        : ["/ws2", "file:///ws2"];
      for (const workspaceFolder of spellings) {
        const result = await service.getProblems({ workspaceFolder });
        assert.strictEqual(
          result.workspaceFolder,
          isWindows ? "TSS_Website" : "ws2",
          workspaceFolder,
        );
      }
      if (!isWindows) {
        // POSIX keys keep case: a differently-cased path must not resolve.
        await assert.rejects(service.getProblems({ workspaceFolder: "/WS2" }), (error) => {
          assert.ok(
            error instanceof Error &&
              (error as { code?: string }).code === ProblemErrorCode.WORKSPACE_NOT_FOUND,
          );
          return true;
        });
      }
    } finally {
      for (const restoreMock of restore) {
        restoreMock();
      }
    }
  });

  test("getProblems infers workspaceFolder from an absolute path when omitted", async () => {
    const restore = [
      mockWorkspaceFolders([
        { uri: makeUri("/ws1"), name: "ws1", index: 0 },
        { uri: makeUri("/ws2"), name: "ws2", index: 1 },
      ]),
      mockGetDiagnostics([
        [
          makeUri("/ws2/a.ts"),
          [makeDiagnostic(makeUri("/ws2/a.ts"), "x", vscode.DiagnosticSeverity.Error)],
        ],
      ]),
      mockGetWorkspaceFolder({ uri: makeUri("/ws2"), name: "ws2", index: 1 }),
    ];
    try {
      const service = new DiagnosticsService();
      const result = await service.getProblems({ path: "/ws2/a.ts" });
      assert.strictEqual(result.workspaceFolder, "ws2");
      assert.strictEqual(result.total, 1);
      assert.strictEqual(result.diagnostics[0].path, "a.ts");
    } finally {
      for (const r of restore) {
        r();
      }
    }
  });

  test("getProblems requires workspaceFolder in multi-root mode when a path cannot be inferred", async () => {
    const restore = [
      mockWorkspaceFolders([
        { uri: makeUri("/ws1"), name: "ws1", index: 0 },
        { uri: makeUri("/ws2"), name: "ws2", index: 1 },
      ]),
      mockGetDiagnostics([]),
      // No folder contains the hinted path, so no inference is possible.
      mockGetWorkspaceFolder(undefined),
    ];
    try {
      const service = new DiagnosticsService();
      await assert.rejects(service.getProblems({ path: "/elsewhere/x.ts" }), (error) => {
        assert.ok(
          error instanceof Error &&
            (error as { code?: string }).code === ProblemErrorCode.MULTIPLE_ROOTS_REQUIRED,
        );
        return true;
      });
    } finally {
      for (const r of restore) {
        r();
      }
    }
  });

  test("getProblems does not infer a root from a relative path in multi-root mode", async () => {
    const restore = [
      mockWorkspaceFolders([
        { uri: makeUri("/ws1"), name: "ws1", index: 0 },
        { uri: makeUri("/ws2"), name: "ws2", index: 1 },
      ]),
      mockGetDiagnostics([]),
      // A relative hint must not be interpreted against the extension host CWD.
      mockGetWorkspaceFolder({ uri: makeUri("/ws1"), name: "ws1", index: 0 }),
    ];
    try {
      const service = new DiagnosticsService();
      await assert.rejects(service.getProblems({ path: "src/app.ts" }), (error) => {
        assert.ok(
          error instanceof Error &&
            (error as { code?: string }).code === ProblemErrorCode.MULTIPLE_ROOTS_REQUIRED,
        );
        return true;
      });
    } finally {
      for (const r of restore) {
        r();
      }
    }
  });

  test("getProblems accepts absolute paths contained by the workspace", async () => {
    const restore = [
      mockWorkspaceFolders([{ uri: makeUri("/ws"), name: "ws", index: 0 }]),
      mockGetDiagnostics([
        [
          makeUri("/ws/inside/file.ts"),
          [
            makeDiagnostic(
              makeUri("/ws/inside/file.ts"),
              "inside",
              vscode.DiagnosticSeverity.Error,
            ),
          ],
        ],
      ]),
    ];
    try {
      const service = new DiagnosticsService();
      const result = await service.getProblems({ path: "/ws/inside/file.ts" });
      assert.strictEqual(result.total, 1);
      assert.strictEqual(result.diagnostics[0].path, "inside/file.ts");
    } finally {
      for (const r of restore) {
        r();
      }
    }
  });

  test("getProblems rejects path traversal and absolute paths outside the workspace", async () => {
    const restore = [
      mockWorkspaceFolders([{ uri: makeUri("/ws"), name: "ws", index: 0 }]),
      mockGetDiagnostics([]),
    ];
    try {
      const service = new DiagnosticsService();
      await assert.rejects(service.getProblems({ path: "../../etc/passwd" }), (error) => {
        assert.ok(
          error instanceof Error &&
            (error as { code?: string }).code === ProblemErrorCode.PATH_TRAVERSAL,
        );
        return true;
      });
      await assert.rejects(service.getProblems({ path: "/outside/foo" }), (error) => {
        assert.ok(
          error instanceof Error &&
            (error as { code?: string }).code === ProblemErrorCode.PATH_TRAVERSAL,
        );
        return true;
      });
    } finally {
      for (const r of restore) {
        r();
      }
    }
  });

  test("getProblems excludes diagnostics outside the workspace folder", async () => {
    const restore = [
      mockWorkspaceFolders([{ uri: makeUri("/ws"), name: "ws", index: 0 }]),
      mockGetDiagnostics([
        [
          makeUri("/ws/a.ts"),
          [makeDiagnostic(makeUri("/ws/a.ts"), "inside", vscode.DiagnosticSeverity.Error)],
        ],
        [
          makeUri("/outside/x.ts"),
          [makeDiagnostic(makeUri("/outside/x.ts"), "outside", vscode.DiagnosticSeverity.Error)],
        ],
      ]),
    ];
    try {
      const service = new DiagnosticsService();
      const result = await service.getProblems({});
      assert.strictEqual(result.total, 1);
      assert.strictEqual(result.diagnostics[0].message, "inside");
    } finally {
      for (const r of restore) {
        r();
      }
    }
  });

  test("getProblems includes source and code", async () => {
    const restore = [
      mockWorkspaceFolders([{ uri: makeUri("/ws"), name: "ws", index: 0 }]),
      mockGetDiagnostics([
        [
          makeUri("/ws/a.ts"),
          [
            makeDiagnostic(
              makeUri("/ws/a.ts"),
              "msg",
              vscode.DiagnosticSeverity.Error,
              "typescript",
              123,
            ),
          ],
        ],
      ]),
    ];
    try {
      const service = new DiagnosticsService();
      const result = await service.getProblems({});
      assert.strictEqual(result.diagnostics[0].source, "typescript");
      assert.strictEqual(result.diagnostics[0].code, 123);
    } finally {
      for (const r of restore) {
        r();
      }
    }
  });

  test("getProblems applies severity per diagnostic within one file", async () => {
    const restore = [
      mockWorkspaceFolders([{ uri: makeUri("/ws"), name: "ws", index: 0 }]),
      mockGetDiagnostics([
        [
          makeUri("/ws/a.ts"),
          [
            makeDiagnostic(makeUri("/ws/a.ts"), "err", vscode.DiagnosticSeverity.Error),
            makeDiagnostic(makeUri("/ws/a.ts"), "war", vscode.DiagnosticSeverity.Warning),
            makeDiagnostic(makeUri("/ws/a.ts"), "inf", vscode.DiagnosticSeverity.Information),
          ],
        ],
      ]),
    ];
    try {
      const service = new DiagnosticsService();
      // Only errors are requested.
      let result = await service.getProblems({ severity: ["error"] });
      assert.strictEqual(result.total, 1);
      assert.strictEqual(result.diagnostics[0].message, "err");
      // Multiple severities requested: each matching diagnostic is returned.
      result = await service.getProblems({ severity: ["error", "warning"] });
      assert.strictEqual(result.total, 2);
      assert.strictEqual(result.diagnostics[0].message, "err");
      assert.strictEqual(result.diagnostics[1].message, "war");
      // Empty severity array matches nothing.
      result = await service.getProblems({ severity: [] });
      assert.strictEqual(result.total, 0);
    } finally {
      for (const r of restore) {
        r();
      }
    }
  });

  test("getProblems counts and truncates individual diagnostics, not files", async () => {
    const restore = [
      mockWorkspaceFolders([{ uri: makeUri("/ws"), name: "ws", index: 0 }]),
      mockGetDiagnostics([
        [
          makeUri("/ws/a.ts"),
          [makeDiagnostic(makeUri("/ws/a.ts"), "d1", vscode.DiagnosticSeverity.Error)],
        ],
        [
          makeUri("/ws/a.ts"),
          [makeDiagnostic(makeUri("/ws/a.ts"), "d2", vscode.DiagnosticSeverity.Error)],
        ],
        [
          makeUri("/ws/b.ts"),
          [makeDiagnostic(makeUri("/ws/b.ts"), "d3", vscode.DiagnosticSeverity.Error)],
        ],
      ]),
    ];
    try {
      const service = new DiagnosticsService();
      const result = await service.getProblems({ limit: 2 });
      // Three individual diagnostics match; two are returned.
      assert.strictEqual(result.total, 3);
      assert.strictEqual(result.truncated, true);
      assert.strictEqual(result.diagnostics.length, 2);
      assert.deepStrictEqual(
        result.diagnostics.map((d) => d.message),
        ["d1", "d2"],
      );
    } finally {
      for (const r of restore) {
        r();
      }
    }
  });

  test("getProblems validates params before using them", async () => {
    const restore = [
      mockWorkspaceFolders([{ uri: makeUri("/ws"), name: "ws", index: 0 }]),
      mockGetDiagnostics([]),
    ];
    try {
      const service = new DiagnosticsService();
      await assert.rejects(
        service.getProblems({ path: 1 } as unknown as GetProblemsParams),
        (error) => {
          assert.ok(
            error instanceof Error &&
              (error as { code?: string }).code === ProblemErrorCode.INVALID_PARAMS,
          );
          return true;
        },
      );
      await assert.rejects(
        service.getProblems({ workspaceFolder: 1 } as unknown as GetProblemsParams),
        (error) => {
          assert.ok(
            error instanceof Error &&
              (error as { code?: string }).code === ProblemErrorCode.INVALID_PARAMS,
          );
          return true;
        },
      );
      await assert.rejects(
        service.getProblems({ severity: ["bogus"] } as unknown as GetProblemsParams),
        (error) => {
          assert.ok(
            error instanceof Error &&
              (error as { code?: string }).code === ProblemErrorCode.INVALID_PARAMS,
          );
          return true;
        },
      );
      await assert.rejects(
        service.getProblems({ severity: "error" } as unknown as GetProblemsParams),
        (error) => {
          assert.ok(
            error instanceof Error &&
              (error as { code?: string }).code === ProblemErrorCode.INVALID_PARAMS,
          );
          return true;
        },
      );
      await assert.rejects(
        service.getProblems({ limit: 1.5 } as unknown as GetProblemsParams),
        (error) => {
          assert.ok(
            error instanceof Error &&
              (error as { code?: string }).code === ProblemErrorCode.INVALID_PARAMS,
          );
          return true;
        },
      );
      await assert.rejects(
        service.getProblems({ limit: "2" } as unknown as GetProblemsParams),
        (error) => {
          assert.ok(
            error instanceof Error &&
              (error as { code?: string }).code === ProblemErrorCode.INVALID_PARAMS,
          );
          return true;
        },
      );
    } finally {
      for (const r of restore) {
        r();
      }
    }
  });

  test("windows named pipe path is exact", () => {
    assert.strictEqual(windowsNamedPipe("abc-123"), "\\\\.\\pipe\\agendo-abc-123");
  });

  test("default-off bridge creates no endpoint or discovery registration", async () => {
    const restore = [
      mockWorkspaceFolders([{ uri: makeUri("/ws"), name: "ws", index: 0 }]),
      mockGetDiagnostics([]),
    ];
    const discoveryDirectory = fs.mkdtempSync(path.join(tmpdir(), "agendo-discovery-off-"));
    const originalGetConfiguration = vscode.workspace.getConfiguration;
    let bridge: IpcBridge | undefined;
    try {
      Object.defineProperty(vscode.workspace, "getConfiguration", {
        value: () => ({
          get: (_key: string, defaultValue?: unknown) => defaultValue,
        }),
        configurable: true,
      });
      bridge = await IpcBridge.create({
        context: mockContext,
        diagnostics: new DiagnosticsService(),
        discoveryDirectories: [{ directory: discoveryDirectory, workspace: "/ws" }],
      });
      assert.strictEqual(fs.existsSync(bridge.getEndpoint()), false);
      assert.deepStrictEqual(fs.readdirSync(discoveryDirectory), []);
      await assertConnectionFails(bridge.getEndpoint());
    } finally {
      bridge?.dispose();
      Object.defineProperty(vscode.workspace, "getConfiguration", {
        value: originalGetConfiguration,
        configurable: true,
      });
      fs.rmSync(discoveryDirectory, { recursive: true, force: true });
      for (const r of restore) r();
    }
  });

  test("bridge stops on opt-out and re-enables on opt-in", async () => {
    const restore = [
      mockWorkspaceFolders([{ uri: makeUri("/ws"), name: "ws", index: 0 }]),
      mockGetDiagnostics([]),
    ];
    let bridge: IpcBridge | undefined;
    try {
      // Intercept config reads and config-change notifications so we can drive
      // the enabled flag through the bridge's update() path.
      const originalOnDidChangeConfiguration = vscode.workspace.onDidChangeConfiguration;
      const originalGetConfiguration = vscode.workspace.getConfiguration;
      const configListeners: Array<(event: never) => void> = [];
      let problemsEnabled = true;
      Object.defineProperty(vscode.workspace, "onDidChangeConfiguration", {
        value: (listener: (event: never) => void) => {
          configListeners.push(listener);
          return { dispose() {} };
        },
        configurable: true,
      });
      Object.defineProperty(vscode.workspace, "getConfiguration", {
        value: () => ({
          get: (key: string, defaultValue?: unknown) =>
            key === "mcp.problems.enabled" ? problemsEnabled : defaultValue,
        }),
        configurable: true,
      });
      try {
        const service = new DiagnosticsService();
        bridge = await IpcBridge.create({ context: mockContext, diagnostics: service });
        if (!bridge) {
          throw new Error("bridge not created");
        }
        const endpoint = bridge.getEndpoint();
        await waitForListening(endpoint);

        // Opt-out: the bridge must stop listening but keep the config listener
        // alive so it can be re-enabled.
        problemsEnabled = false;
        configListeners.forEach((l) => {
          l({ affectsConfiguration: () => true } as never);
        });
        let removed = false;
        for (let i = 0; i < 100 && !removed; i++) {
          removed = !fs.existsSync(endpoint);
          if (!removed) await new Promise<void>((resolve) => setTimeout(resolve, 50));
        }
        assert.ok(removed, "endpoint socket should be removed on opt-out");
        await assertConnectionFails(endpoint);

        // Opt-in: the bridge must restart and serve requests again.
        problemsEnabled = true;
        configListeners.forEach((l) => {
          l({ affectsConfiguration: () => true } as never);
        });
        await waitForListening(endpoint);
        const socket = net.createConnection(endpoint);
        const response = await requestResponse(socket, {
          id: 1,
          method: "get_problems",
          params: {},
        });
        socket.end();
        assert.strictEqual(response.ok, true);
        assert.strictEqual(response.id, 1);
      } finally {
        Object.defineProperty(vscode.workspace, "onDidChangeConfiguration", {
          value: originalOnDidChangeConfiguration,
          configurable: true,
        });
        Object.defineProperty(vscode.workspace, "getConfiguration", {
          value: originalGetConfiguration,
          configurable: true,
        });
        if (bridge) {
          bridge.dispose();
        }
        for (const r of restore) {
          r();
        }
      }
    } finally {
      for (const r of restore) {
        r();
      }
    }
  });

  test("bridge retains temp directory on opt-out and removes it on dispose", async () => {
    const restore = [
      mockWorkspaceFolders([{ uri: makeUri("/ws"), name: "ws", index: 0 }]),
      mockGetDiagnostics([]),
    ];
    let bridge: IpcBridge | undefined;
      const discoveryDirectory = fs.mkdtempSync(path.join(tmpdir(), "agendo-discovery-test-"));
      try {
        const originalOnDidChangeConfiguration = vscode.workspace.onDidChangeConfiguration;
        const originalGetConfiguration = vscode.workspace.getConfiguration;
        const configListeners: Array<(event: never) => void> = [];
        let problemsEnabled = true;
        Object.defineProperty(vscode.workspace, "onDidChangeConfiguration", {
          value: (listener: (event: never) => void) => {
            configListeners.push(listener);
            return { dispose() {} };
          },
          configurable: true,
        });
        Object.defineProperty(vscode.workspace, "getConfiguration", {
          value: () => ({
            get: (key: string, defaultValue?: unknown) =>
              key === "mcp.problems.enabled" ? problemsEnabled : defaultValue,
          }),
          configurable: true,
        });
        try {
          const service = new DiagnosticsService();
          bridge = await IpcBridge.create({
            context: mockContext,
            diagnostics: service,
            discoveryDirectories: [{ directory: discoveryDirectory, workspace: "/ws" }],
          });
          if (!bridge) {
            throw new Error("bridge not created");
          }
          const endpoint = bridge.getEndpoint();
          await waitForListening(endpoint);
          const registrations = fs.readdirSync(discoveryDirectory);
          assert.strictEqual(registrations.length, 1);
          const recordPath = path.join(discoveryDirectory, registrations[0]);
          assert.deepStrictEqual(JSON.parse(fs.readFileSync(recordPath, "utf8")), {
            endpoint,
            hostPid: process.pid,
            workspace: "/ws",
          });

        // The private temp directory is only meaningful on Unix; Windows uses
        // an OS named pipe with no per-window temp directory.
        const parentDir = process.platform !== "win32" ? path.dirname(endpoint) : undefined;

        // Opt-out: the socket is removed but the private temp directory is
        // retained so a later opt-in can reuse the same endpoint.
        problemsEnabled = false;
        configListeners.forEach((l) => {
          l({ affectsConfiguration: () => true } as never);
        });
        let removed = false;
        for (let i = 0; i < 100 && !removed; i++) {
          removed = !fs.existsSync(endpoint);
          if (!removed) await new Promise<void>((resolve) => setTimeout(resolve, 50));
        }
        assert.ok(removed, "endpoint socket should be removed on opt-out");
        assert.deepStrictEqual(fs.readdirSync(discoveryDirectory), []);
        if (parentDir) {
          assert.ok(
            fs.existsSync(parentDir),
            "private temp directory should remain reusable during opt-out",
          );
        }

        // Terminal disposal removes the owned endpoint/temp directory even
        // though the bridge was already stopped.
        bridge.dispose();
        if (parentDir) {
          let gone = false;
          for (let i = 0; i < 100 && !gone; i++) {
            gone = !fs.existsSync(parentDir);
            if (!gone) await new Promise<void>((resolve) => setTimeout(resolve, 50));
          }
          assert.ok(gone, "private temp directory should be removed on dispose");
        }
      } finally {
        Object.defineProperty(vscode.workspace, "onDidChangeConfiguration", {
          value: originalOnDidChangeConfiguration,
          configurable: true,
        });
        Object.defineProperty(vscode.workspace, "getConfiguration", {
          value: originalGetConfiguration,
          configurable: true,
        });
        if (bridge) {
          bridge.dispose();
        }
        for (const r of restore) {
          r();
        }
      }
    } finally {
      fs.rmSync(discoveryDirectory, { recursive: true, force: true });
      for (const r of restore) {
        r();
      }
    }
  });

  test("bridge publishes to all discovery directories and cleans them together on dispose", async () => {
    const restore = [
      mockWorkspaceFolders([{ uri: makeUri("/ws"), name: "ws", index: 0 }]),
      mockGetDiagnostics([]),
    ];
    let bridge: IpcBridge | undefined;
    const discoveryDirectories = [
      { directory: fs.mkdtempSync(path.join(tmpdir(), "agendo-discovery-test-")), workspace: "/ws1" },
      { directory: fs.mkdtempSync(path.join(tmpdir(), "agendo-discovery-test-")), workspace: "/ws2" },
    ];
    try {
      const originalOnDidChangeConfiguration = vscode.workspace.onDidChangeConfiguration;
      const originalGetConfiguration = vscode.workspace.getConfiguration;
      const configListeners: Array<(event: never) => void> = [];
      const problemsEnabled = true;
      Object.defineProperty(vscode.workspace, "onDidChangeConfiguration", {
        value: (listener: (event: never) => void) => {
          configListeners.push(listener);
          return { dispose() {} };
        },
        configurable: true,
      });
      Object.defineProperty(vscode.workspace, "getConfiguration", {
        value: () => ({
          get: (key: string, defaultValue?: unknown) =>
            key === "mcp.problems.enabled" ? problemsEnabled : defaultValue,
        }),
        configurable: true,
      });
      try {
        const service = new DiagnosticsService();
        bridge = await IpcBridge.create({
          context: mockContext,
          diagnostics: service,
          discoveryDirectories,
        });
        if (!bridge) {
          throw new Error("bridge not created");
        }
        const endpoint = bridge.getEndpoint();
        await waitForListening(endpoint);

        // One registration per discovery directory, same endpoint + hostPid,
        // each carrying its own workspace path without cross-substitution.
        for (const { directory, workspace } of discoveryDirectories) {
          const registrations = fs.readdirSync(directory);
          assert.strictEqual(registrations.length, 1);
          const recordPath = path.join(directory, registrations[0]);
          assert.deepStrictEqual(JSON.parse(fs.readFileSync(recordPath, "utf8")), {
            endpoint,
            hostPid: process.pid,
            workspace,
          });
        }

        // Terminal disposal cleans up registrations in every directory.
        bridge.dispose();
        for (const { directory } of discoveryDirectories) {
          assert.deepStrictEqual(fs.readdirSync(directory), []);
        }
      } finally {
        Object.defineProperty(vscode.workspace, "onDidChangeConfiguration", {
          value: originalOnDidChangeConfiguration,
          configurable: true,
        });
        Object.defineProperty(vscode.workspace, "getConfiguration", {
          value: originalGetConfiguration,
          configurable: true,
        });
        if (bridge) {
          bridge.dispose();
        }
        for (const r of restore) {
          r();
        }
      }
    } finally {
      for (const { directory } of discoveryDirectories) {
        fs.rmSync(directory, { recursive: true, force: true });
      }
      for (const r of restore) {
        r();
      }
    }
  });

  test("bridge publishes each discovery directory's own workspace path without cross-root substitution", async () => {
    const restore = [
      mockWorkspaceFolders([
        { uri: makeUri("/ws1"), name: "ws1", index: 0 },
        { uri: makeUri("/ws2"), name: "ws2", index: 1 },
      ]),
      mockGetDiagnostics([]),
      mockMcpProblemsEnabled(),
    ];
    let bridge: IpcBridge | undefined;
    const dir1 = fs.mkdtempSync(path.join(tmpdir(), "agendo-discovery-test-"));
    const dir2 = fs.mkdtempSync(path.join(tmpdir(), "agendo-discovery-test-"));
    try {
      const service = new DiagnosticsService();
      bridge = await IpcBridge.create({
        context: mockContext,
        diagnostics: service,
        discoveryDirectories: [
          { directory: dir1, workspace: "/ws1" },
          { directory: dir2, workspace: "/ws2" },
        ],
      });
      if (!bridge) {
        throw new Error("bridge not created");
      }
      const endpoint = bridge.getEndpoint();
      await waitForListening(endpoint);

      const readRecord = (directory: string) => {
        const registrations = fs.readdirSync(directory);
        assert.strictEqual(registrations.length, 1);
        return JSON.parse(fs.readFileSync(path.join(directory, registrations[0]), "utf8"));
      };

      // Each record maps to its own root: no cross-root substitution.
      assert.deepStrictEqual(readRecord(dir1), {
        endpoint,
        hostPid: process.pid,
        workspace: "/ws1",
      });
      assert.deepStrictEqual(readRecord(dir2), {
        endpoint,
        hostPid: process.pid,
        workspace: "/ws2",
      });

      bridge.dispose();
    } finally {
      if (bridge) {
        bridge.dispose();
      }
      fs.rmSync(dir1, { recursive: true, force: true });
      fs.rmSync(dir2, { recursive: true, force: true });
      for (const r of restore) {
        r();
      }
    }
  });

  test("bridge refreshes discovery directories while the endpoint stays live", async () => {
    const restore = [
      mockWorkspaceFolders([{ uri: makeUri("/ws"), name: "ws", index: 0 }]),
      mockGetDiagnostics([]),
      mockMcpProblemsEnabled(),
    ];
    let bridge: IpcBridge | undefined;
    const dir1 = fs.mkdtempSync(path.join(tmpdir(), "agendo-discovery-test-"));
    const dir2 = fs.mkdtempSync(path.join(tmpdir(), "agendo-discovery-test-"));
    const dir3 = fs.mkdtempSync(path.join(tmpdir(), "agendo-discovery-test-"));
    try {
      const service = new DiagnosticsService();
      bridge = await IpcBridge.create({
        context: mockContext,
        diagnostics: service,
        discoveryDirectories: [{ directory: dir1, workspace: "/ws1" }],
      });
      if (!bridge) {
        throw new Error("bridge not created");
      }
      const endpoint = bridge.getEndpoint();
      await waitForListening(endpoint);

      const readRecord = (directory: string) => {
        const registrations = fs.readdirSync(directory);
        assert.strictEqual(registrations.length, 1);
        return JSON.parse(fs.readFileSync(path.join(directory, registrations[0]), "utf8"));
      };

      // Initial: only dir1 registered.
      assert.deepStrictEqual(readRecord(dir1), {
        endpoint,
        hostPid: process.pid,
        workspace: "/ws1",
      });
      assert.strictEqual(fs.readdirSync(dir2).length, 0);
      assert.strictEqual(fs.readdirSync(dir3).length, 0);

      // Refresh to a new set: dir1 + dir2. The endpoint stays live and dir3 is
      // never touched; stale registrations are unlinked.
      bridge.refreshDiscoveryDirectories([
        { directory: dir1, workspace: "/ws1" },
        { directory: dir2, workspace: "/ws2" },
      ]);
      assert.deepStrictEqual(readRecord(dir1), {
        endpoint,
        hostPid: process.pid,
        workspace: "/ws1",
      });
      assert.deepStrictEqual(readRecord(dir2), {
        endpoint,
        hostPid: process.pid,
        workspace: "/ws2",
      });
      assert.strictEqual(fs.readdirSync(dir3).length, 0);

      // The endpoint is still accepting connections after the refresh.
      const socket = net.createConnection(endpoint);
      const response = await requestResponse(socket, {
        id: 1,
        method: "get_problems",
        params: {},
      });
      socket.end();
      assert.strictEqual(response.ok, true);
      assert.strictEqual(response.id, 1);

      bridge.dispose();
    } finally {
      if (bridge) {
        bridge.dispose();
      }
      fs.rmSync(dir1, { recursive: true, force: true });
      fs.rmSync(dir2, { recursive: true, force: true });
      fs.rmSync(dir3, { recursive: true, force: true });
      for (const r of restore) {
        r();
      }
    }
  });

  test("bridge publishes records carrying root mode and label and refreshes the set", async () => {
    const restore = [
      mockWorkspaceFolders([{ uri: makeUri("/ws"), name: "ws", index: 0 }]),
      mockGetDiagnostics([]),
      mockMcpProblemsEnabled(),
    ];
    let bridge: IpcBridge | undefined;
    const dir1 = fs.mkdtempSync(path.join(tmpdir(), "agendo-discovery-test-"));
    const dir2 = fs.mkdtempSync(path.join(tmpdir(), "agendo-discovery-test-"));
    try {
      const service = new DiagnosticsService();
      bridge = await IpcBridge.create({
        context: mockContext,
        diagnostics: service,
        discoveryDirectories: [
          { directory: dir1, workspace: "/ws1", rootMode: "workspace", label: "Workspace Root" },
          { directory: dir2, workspace: "/ws2", rootMode: "manual", label: "Manual Root" },
        ],
      });
      if (!bridge) {
        throw new Error("bridge not created");
      }
      const endpoint = bridge.getEndpoint();
      await waitForListening(endpoint);

      const readRecord = (directory: string) => {
        const registrations = fs.readdirSync(directory);
        assert.strictEqual(registrations.length, 1);
        return JSON.parse(fs.readFileSync(path.join(directory, registrations[0]), "utf8"));
      };

      // Each record carries its own root mode and label.
      assert.deepStrictEqual(readRecord(dir1), {
        endpoint,
        hostPid: process.pid,
        workspace: "/ws1",
        rootMode: "workspace",
        label: "Workspace Root",
      });
      assert.deepStrictEqual(readRecord(dir2), {
        endpoint,
        hostPid: process.pid,
        workspace: "/ws2",
        rootMode: "manual",
        label: "Manual Root",
      });

      // Refresh to a new set: the endpoint stays live, dir2's stale record is
      // removed, and the new manual root is published with its mode/label.
      const dir3 = fs.mkdtempSync(path.join(tmpdir(), "agendo-discovery-test-"));
      bridge.refreshDiscoveryDirectories([
        { directory: dir1, workspace: "/ws1", rootMode: "workspace", label: "Workspace Root" },
        { directory: dir3, workspace: "/ws3", rootMode: "manual", label: "Manual Root" },
      ]);
      assert.deepStrictEqual(readRecord(dir1), {
        endpoint,
        hostPid: process.pid,
        workspace: "/ws1",
        rootMode: "workspace",
        label: "Workspace Root",
      });
      assert.strictEqual(fs.readdirSync(dir2).length, 0);
      assert.deepStrictEqual(readRecord(dir3), {
        endpoint,
        hostPid: process.pid,
        workspace: "/ws3",
        rootMode: "manual",
        label: "Manual Root",
      });

      // The endpoint is still accepting connections after the refresh.
      const socket = net.createConnection(endpoint);
      const response = await requestResponse(socket, {
        id: 1,
        method: "get_problems",
        params: {},
      });
      socket.end();
      assert.strictEqual(response.ok, true);
      assert.strictEqual(response.id, 1);

      bridge.dispose();
      fs.rmSync(dir3, { recursive: true, force: true });
    } finally {
      if (bridge) {
        bridge.dispose();
      }
      fs.rmSync(dir1, { recursive: true, force: true });
      fs.rmSync(dir2, { recursive: true, force: true });
      for (const r of restore) {
        r();
      }
    }
  });

  test("IpcBridge rejects oversized request frames and bounds responses", async () => {
    const restore = [
      mockWorkspaceFolders([{ uri: makeUri("/ws"), name: "ws", index: 0 }]),
      mockGetDiagnostics([
        [
          makeUri("/ws/a.ts"),
          [
            makeDiagnostic(
              makeUri("/ws/a.ts"),
              "x".repeat(2 * 1024 * 1024),
              vscode.DiagnosticSeverity.Error,
              undefined,
              undefined,
            ),
          ],
        ],
      ]),
      mockMcpProblemsEnabled(),
    ];
    let bridge: IpcBridge | undefined;
    try {
      const service = new DiagnosticsService();
      bridge = await IpcBridge.create({ context: mockContext, diagnostics: service });
      if (!bridge) {
        throw new Error("bridge not created");
      }
      const endpoint = bridge.getEndpoint();
      await waitForListening(endpoint);

      // Oversized request frame (> 64 KiB) is rejected promptly.
      const oversizeRequest =
        JSON.stringify({
          id: 1,
          method: "get_problems",
          params: {},
        }) +
        "x".repeat(70000) +
        "\n";
      await new Promise<void>((resolve, reject) => {
        const socket = net.createConnection(endpoint);
        let failed = false;
        let closed = false;
        socket.on("error", () => {
          if (!failed) {
            failed = true;
            // Connection should be destroyed/closed by the bridge.
            if (closed) resolve();
            else {
              closed = true;
              // Wait for the close event to fire before resolving.
              socket.once("close", resolve);
            }
          }
        });
        socket.on("connect", () => {
          socket.write(oversizeRequest);
        });
        socket.on("close", () => {
          if (!failed) {
            failed = true;
            resolve();
          }
        });
        setTimeout(() => {
          if (!failed) {
            reject(new Error("connection attempt timed out"));
          }
        }, 2000);
      });

      // Response is bounded: a large diagnostic message is byte-trimmed and
      // reports truncated=true while total stays the pre-truncation count.
      const socket2 = net.createConnection(endpoint);
      const response2 = await requestResponse(socket2, {
        id: 2,
        method: "get_problems",
        params: {},
      });
      socket2.end();
      assert.strictEqual(response2.ok, true);
      const result = response2.result as GetProblemsResult;
      assert.strictEqual(result.total, 1);
      assert.strictEqual(result.truncated, true);
      assert.strictEqual(result.diagnostics.length, 0);
      const body = Buffer.from(`${JSON.stringify(response2)}\n`);
      assert.ok(
        Buffer.byteLength(body) <= 1024 * 1024,
        `response body ${body.length} bytes exceeds 1 MiB response cap`,
      );
    } finally {
      if (bridge) {
        bridge.dispose();
      }
      for (const r of restore) {
        r();
      }
    }
  });

  test("IpcBridge round trip returns a get_problems response", async () => {
    const restore = [
      mockWorkspaceFolders([{ uri: makeUri("/ws"), name: "ws", index: 0 }]),
      mockGetDiagnostics([
        [
          makeUri("/ws/a.ts"),
          [makeDiagnostic(makeUri("/ws/a.ts"), "problem", vscode.DiagnosticSeverity.Error)],
        ],
      ]),
      mockMcpProblemsEnabled(),
    ];
    let bridge: IpcBridge | undefined;
    try {
      const service = new DiagnosticsService();
      bridge = await IpcBridge.create({ context: mockContext, diagnostics: service });
      if (!bridge) {
        throw new Error("bridge not created");
      }
      const endpoint = bridge.getEndpoint();
      await waitForListening(endpoint);

      const socket = net.createConnection(endpoint);
      const response = await requestResponse(socket, {
        id: 42,
        method: "get_problems",
        params: {},
      });
      socket.end();

      assert.strictEqual(response.ok, true);
      assert.strictEqual(response.id, 42);
      const result = response.result as GetProblemsResult;
      assert.strictEqual(result.workspaceFolder, "ws");
      assert.strictEqual(result.total, 1);
    } finally {
      if (bridge) {
        bridge.dispose();
      }
      for (const r of restore) {
        r();
      }
    }
  });

  test("IpcBridge lists live VS Code workspace folders", async () => {
    const restore = [
      mockWorkspaceName("Random Workspace"),
      mockWorkspaceFolders([
        { uri: makeUri("/home/jake/repos/random"), name: "random", index: 0 },
        { uri: makeUri("/home/jake/repos/llama-catalog-proxy"), name: "llama-catalog-proxy", index: 1 },
      ]),
      mockGetDiagnostics([]),
      mockMcpProblemsEnabled(),
    ];
    let bridge: IpcBridge | undefined;
    try {
      bridge = await IpcBridge.create({ context: mockContext, diagnostics: new DiagnosticsService() });
      const endpoint = bridge.getEndpoint();
      await waitForListening(endpoint);

      const socket = net.createConnection(endpoint);
      const response = await requestResponse(socket, {
        id: 43,
        method: "list_workspace_folders",
        params: {},
      });
      socket.end();

      assert.strictEqual(response.ok, true);
      assert.deepStrictEqual(response.result, {
        workspaceName: "Random Workspace",
        folders: [
          { name: "random", path: "/home/jake/repos/random" },
          { name: "llama-catalog-proxy", path: "/home/jake/repos/llama-catalog-proxy" },
        ],
        availableWorkspaceFolders: [
          { name: "random", path: "/home/jake/repos/random" },
          { name: "llama-catalog-proxy", path: "/home/jake/repos/llama-catalog-proxy" },
        ],
        defaultWorkspaceFolder: null,
        truncated: false,
      });
    } finally {
      bridge?.dispose();
      for (const r of restore) r();
    }
  });

  test("IpcBridge truncates folders and availableWorkspaceFolders together on overflow", async () => {
    // 100 folders with oversized names push the serialized response past the
    // 1 MiB cap. The halving loop must shrink both arrays by the same factor
    // so they never desynchronize on the wire.
    const oversizedName = "x".repeat(10_000);
    const folders: vscode.WorkspaceFolder[] = Array.from({ length: 100 }, (_, i) => ({
      uri: makeUri(`/ws${i}/${oversizedName}`),
      name: oversizedName,
      index: i,
    }));
    const restore = [
      mockWorkspaceName("Random Workspace"),
      mockWorkspaceFolders(folders),
      mockGetDiagnostics([]),
      mockMcpProblemsEnabled(),
    ];
    let bridge: IpcBridge | undefined;
    try {
      bridge = await IpcBridge.create({ context: mockContext, diagnostics: new DiagnosticsService() });
      const endpoint = bridge.getEndpoint();
      await waitForListening(endpoint);

      const socket = net.createConnection(endpoint);
      const response = await requestResponse(socket, {
        id: 44,
        method: "list_workspace_folders",
        params: {},
      });
      socket.end();

      assert.strictEqual(response.ok, true);
      const result = response.result as {
        folders: unknown[];
        availableWorkspaceFolders: unknown[];
        truncated: boolean;
      };
      assert.strictEqual(result.truncated, true, "overflowing folder list must report truncation");
      assert.ok(
        result.folders.length < folders.length,
        `expected folders to be truncated below ${folders.length}, got ${result.folders.length}`,
      );
      assert.strictEqual(
        result.folders.length,
        result.availableWorkspaceFolders.length,
        "folders and availableWorkspaceFolders must be truncated in lockstep",
      );
      const body = Buffer.from(`${JSON.stringify(response)}\n`);
      assert.ok(
        Buffer.byteLength(body) <= 1024 * 1024,
        `response body ${body.length} bytes exceeds 1 MiB response cap`,
      );
    } finally {
      bridge?.dispose();
      for (const r of restore) r();
    }
  });

  test("IpcBridge last-resort fallback clears folders and availableWorkspaceFolders", async () => {
    // An oversized workspace name keeps the payload above the cap even after
    // the folder arrays are empty, forcing the fallback branch. It must clear
    // both arrays and null the workspace name.
    const hugeName = "y".repeat(2 * 1024 * 1024);
    const restore = [
      mockWorkspaceName(hugeName),
      mockWorkspaceFolders([
        { uri: makeUri("/ws1"), name: "ws1", index: 0 },
        { uri: makeUri("/ws2"), name: "ws2", index: 1 },
      ]),
      mockGetDiagnostics([]),
      mockMcpProblemsEnabled(),
    ];
    let bridge: IpcBridge | undefined;
    try {
      bridge = await IpcBridge.create({ context: mockContext, diagnostics: new DiagnosticsService() });
      const endpoint = bridge.getEndpoint();
      await waitForListening(endpoint);

      const socket = net.createConnection(endpoint);
      const response = await requestResponse(socket, {
        id: 45,
        method: "list_workspace_folders",
        params: {},
      });
      socket.end();

      assert.strictEqual(response.ok, true);
      const result = response.result as {
        workspaceName: string | null;
        folders: unknown[];
        availableWorkspaceFolders: unknown[];
        truncated: boolean;
      };
      assert.strictEqual(result.workspaceName, null, "fallback must null the workspace name");
      assert.deepStrictEqual(result.folders, []);
      assert.deepStrictEqual(result.availableWorkspaceFolders, []);
      assert.strictEqual(result.truncated, true);
      const body = Buffer.from(`${JSON.stringify(response)}\n`);
      assert.ok(
        Buffer.byteLength(body) <= 1024 * 1024,
        `response body ${body.length} bytes exceeds 1 MiB response cap`,
      );
    } finally {
      bridge?.dispose();
      for (const r of restore) r();
    }
  });

  test("IpcBridge last-resort fallback nulls workspaceName for get_problems", async () => {
    // An oversized workspace name keeps the payload above the cap even after
    // the diagnostics array is empty, forcing the fallback branch.
    const hugeName = "y".repeat(2 * 1024 * 1024);
    const restore = [
      mockWorkspaceName(hugeName),
      mockWorkspaceFolders([{ uri: makeUri("/ws1"), name: "ws1", index: 0 }]),
      mockGetDiagnostics([]),
      mockMcpProblemsEnabled(),
    ];
    let bridge: IpcBridge | undefined;
    try {
      bridge = await IpcBridge.create({ context: mockContext, diagnostics: new DiagnosticsService() });
      const endpoint = bridge.getEndpoint();
      await waitForListening(endpoint);
      const socket = net.createConnection(endpoint);
      const response = await requestResponse(socket, {
        id: 46,
        method: "get_problems",
        params: { workspaceFolder: "ws1" },
      });
      socket.end();
      assert.strictEqual(response.ok, true);
      const result = response.result as {
        workspaceName: string | null;
        diagnostics: unknown[];
        truncated: boolean;
      };
      assert.strictEqual(result.workspaceName, null, "fallback must null the workspace name");
      assert.deepStrictEqual(result.diagnostics, []);
      assert.strictEqual(result.truncated, true);
      const body = Buffer.from(`${JSON.stringify(response)}\n`);
      assert.ok(
        Buffer.byteLength(body) <= 1024 * 1024,
        `response body ${body.length} bytes exceeds 1 MiB response cap`,
      );
    } finally {
      bridge?.dispose();
      for (const r of restore) r();
    }
  });

  test("IpcBridge returns error response for unknown method", async () => {
    const restore = [
      mockWorkspaceFolders([{ uri: makeUri("/ws"), name: "ws", index: 0 }]),
      mockGetDiagnostics([]),
      mockMcpProblemsEnabled(),
    ];
    let bridge: IpcBridge | undefined;
    try {
      const service = new DiagnosticsService();
      bridge = await IpcBridge.create({ context: mockContext, diagnostics: service });
      if (!bridge) {
        throw new Error("bridge not created");
      }
      const endpoint = bridge.getEndpoint();
      await waitForListening(endpoint);

      const socket = net.createConnection(endpoint);
      const response = await requestResponse(socket, {
        id: 7,
        method: "unknown_method",
        params: {},
      });
      socket.end();

      assert.strictEqual(response.ok, false);
      assert.strictEqual(response.id, 7);
      assert.ok(response.error?.code);
      assert.ok(response.error?.message);
    } finally {
      if (bridge) {
        bridge.dispose();
      }
      for (const r of restore) {
        r();
      }
    }
  });

  test("IpcBridge dispatches import_scanning to the injected callback with a fixed request", async () => {
    const restore = [
      mockWorkspaceFolders([{ uri: makeUri("/ws"), name: "ws", index: 0 }]),
      mockGetDiagnostics([]),
      mockMcpProblemsEnabled(),
    ];
    const received: ScanningImportMcpRequest[] = [];
    let bridge: IpcBridge | undefined;
    try {
      bridge = await IpcBridge.create({
        context: mockContext,
        diagnostics: new DiagnosticsService(),
        discoveryDirectories: [{ directory: fs.mkdtempSync(path.join(tmpdir(), "agendo-scan-test-")), workspace: "/ws" }],
        importScanning: async (request) => {
          received.push(request);
          return {
            source: request.source,
            created: 1,
            updated: 0,
            refreshed: 0,
            autoCompleted: 0,
            autoBacklogged: 0,
            reopened: 0,
            reviewRequiredCount: 0,
            todoCount: 1,
            outcomes: [],
            outcomesTruncated: false,
          };
        },
      });
      const endpoint = bridge.getEndpoint();
      await waitForListening(endpoint);

      const socket = net.createConnection(endpoint);
      const response = await requestResponse(socket, {
        id: 91,
        method: "import_scanning",
        params: { source: "codeql", workspaceRoot: "/ws", rootMode: "workspace" },
      });
      socket.end();

      assert.strictEqual(response.ok, true);
      assert.strictEqual(response.id, 91);
      assert.deepStrictEqual(received, [{ source: "codeql", workspaceRoot: "/ws", rootMode: "workspace" }]);
      assert.strictEqual((response.result as ScanningImportMcpResult).source, "codeql");
    } finally {
      bridge?.dispose();
      for (const r of restore) r();
    }
  });

  test("IpcBridge rejects an invalid scanning source", async () => {
    const restore = [
      mockWorkspaceFolders([{ uri: makeUri("/ws"), name: "ws", index: 0 }]),
      mockGetDiagnostics([]),
      mockMcpProblemsEnabled(),
    ];
    let bridge: IpcBridge | undefined;
    try {
      bridge = await IpcBridge.create({
        context: mockContext,
        diagnostics: new DiagnosticsService(),
        discoveryDirectories: [{ directory: fs.mkdtempSync(path.join(tmpdir(), "agendo-scan-test-")), workspace: "/ws" }],
        importScanning: async () => {
          throw new Error("callback must not be reached");
        },
      });
      const endpoint = bridge.getEndpoint();
      await waitForListening(endpoint);

      const socket = net.createConnection(endpoint);
      const response = await requestResponse(socket, {
        id: 92,
        method: "import_scanning",
        params: { source: "github", workspaceRoot: "/ws", rootMode: "workspace" },
      });
      socket.end();

      assert.strictEqual(response.ok, false);
      assert.strictEqual(response.id, 92);
      assert.strictEqual(response.error?.code, "invalid_source");
    } finally {
      bridge?.dispose();
      for (const r of restore) r();
    }
  });

  test("IpcBridge refuses a manual root for import_scanning", async () => {
    const restore = [
      mockWorkspaceFolders([{ uri: makeUri("/ws"), name: "ws", index: 0 }]),
      mockGetDiagnostics([]),
      mockMcpProblemsEnabled(),
    ];
    let bridge: IpcBridge | undefined;
    try {
      bridge = await IpcBridge.create({
        context: mockContext,
        diagnostics: new DiagnosticsService(),
        discoveryDirectories: [{ directory: fs.mkdtempSync(path.join(tmpdir(), "agendo-scan-test-")), workspace: "/ws" }],
        importScanning: async () => {
          throw new Error("callback must not be reached");
        },
      });
      const endpoint = bridge.getEndpoint();
      await waitForListening(endpoint);

      const socket = net.createConnection(endpoint);
      const response = await requestResponse(socket, {
        id: 93,
        method: "import_scanning",
        params: { source: "codeql", workspaceRoot: "/ws", rootMode: "manual" },
      });
      socket.end();

      assert.strictEqual(response.ok, false);
      assert.strictEqual(response.id, 93);
      assert.strictEqual(response.error?.code, "manual_root_not_supported");
    } finally {
      bridge?.dispose();
      for (const r of restore) r();
    }
  });

  test("IpcBridge rejects a workspace root it does not publish", async () => {
    const restore = [
      mockWorkspaceFolders([{ uri: makeUri("/ws"), name: "ws", index: 0 }]),
      mockGetDiagnostics([]),
      mockMcpProblemsEnabled(),
    ];
    let bridge: IpcBridge | undefined;
    try {
      bridge = await IpcBridge.create({
        context: mockContext,
        diagnostics: new DiagnosticsService(),
        discoveryDirectories: [{ directory: fs.mkdtempSync(path.join(tmpdir(), "agendo-scan-test-")), workspace: "/ws" }],
        importScanning: async () => {
          throw new Error("callback must not be reached");
        },
      });
      const endpoint = bridge.getEndpoint();
      await waitForListening(endpoint);

      const socket = net.createConnection(endpoint);
      const response = await requestResponse(socket, {
        id: 94,
        method: "import_scanning",
        params: { source: "codeql", workspaceRoot: "/somewhere/else", rootMode: "workspace" },
      });
      socket.end();

      assert.strictEqual(response.ok, false);
      assert.strictEqual(response.id, 94);
      assert.strictEqual(response.error?.code, "invalid_workspace");
    } finally {
      bridge?.dispose();
      for (const r of restore) r();
    }
  });

  test("IpcBridge ignores unknown params on import_scanning", async () => {
    const restore = [
      mockWorkspaceFolders([{ uri: makeUri("/ws"), name: "ws", index: 0 }]),
      mockGetDiagnostics([]),
      mockMcpProblemsEnabled(),
    ];
    const received: ScanningImportMcpRequest[] = [];
    let bridge: IpcBridge | undefined;
    try {
      bridge = await IpcBridge.create({
        context: mockContext,
        diagnostics: new DiagnosticsService(),
        discoveryDirectories: [{ directory: fs.mkdtempSync(path.join(tmpdir(), "agendo-scan-test-")), workspace: "/ws" }],
        importScanning: async (request) => {
          received.push(request);
          return {
            source: request.source,
            created: 0,
            updated: 0,
            refreshed: 0,
            autoCompleted: 0,
            autoBacklogged: 0,
            reopened: 0,
            reviewRequiredCount: 0,
            todoCount: 0,
            outcomes: [],
            outcomesTruncated: false,
          };
        },
      });
      const endpoint = bridge.getEndpoint();
      await waitForListening(endpoint);

      const socket = net.createConnection(endpoint);
      const response = await requestResponse(socket, {
        id: 95,
        method: "import_scanning",
        params: {
          source: "fossa",
          workspaceRoot: "/ws",
          rootMode: "workspace",
          token: "super-secret",
          url: "https://fossa.example.com",
          project: "acme",
          branch: "main",
          groupBy: "status",
        },
      });
      socket.end();

      assert.strictEqual(response.ok, true);
      // Only the three contract fields reach the callback.
      assert.deepStrictEqual(received, [{ source: "fossa", workspaceRoot: "/ws", rootMode: "workspace" }]);
      assert.deepStrictEqual(response.result, {
        source: "fossa",
        created: 0,
        updated: 0,
        refreshed: 0,
        autoCompleted: 0,
        autoBacklogged: 0,
        reopened: 0,
        reviewRequiredCount: 0,
        todoCount: 0,
        outcomes: [],
        outcomesTruncated: false,
      });
    } finally {
      bridge?.dispose();
      for (const r of restore) r();
    }
  });

  test("IpcBridge reports editor_unavailable when no import callback is configured", async () => {
    const restore = [
      mockWorkspaceFolders([{ uri: makeUri("/ws"), name: "ws", index: 0 }]),
      mockGetDiagnostics([]),
      mockMcpProblemsEnabled(),
    ];
    let bridge: IpcBridge | undefined;
    try {
      bridge = await IpcBridge.create({
        context: mockContext,
        diagnostics: new DiagnosticsService(),
        discoveryDirectories: [{ directory: fs.mkdtempSync(path.join(tmpdir(), "agendo-scan-test-")), workspace: "/ws" }],
      });
      const endpoint = bridge.getEndpoint();
      await waitForListening(endpoint);

      const socket = net.createConnection(endpoint);
      const response = await requestResponse(socket, {
        id: 96,
        method: "import_scanning",
        params: { source: "codeql", workspaceRoot: "/ws", rootMode: "workspace" },
      });
      socket.end();

      assert.strictEqual(response.ok, false);
      assert.strictEqual(response.id, 96);
      assert.strictEqual(response.error?.code, "editor_unavailable");
    } finally {
      bridge?.dispose();
      for (const r of restore) r();
    }
  });

  test("IpcBridge propagates a stable scanner error code from the callback", async () => {
    const restore = [
      mockWorkspaceFolders([{ uri: makeUri("/ws"), name: "ws", index: 0 }]),
      mockGetDiagnostics([]),
      mockMcpProblemsEnabled(),
    ];
    let bridge: IpcBridge | undefined;
    try {
      bridge = await IpcBridge.create({
        context: mockContext,
        diagnostics: new DiagnosticsService(),
        discoveryDirectories: [{ directory: fs.mkdtempSync(path.join(tmpdir(), "agendo-scan-test-")), workspace: "/ws" }],
        importScanning: async () => {
          throw new McpError("scanner_failed", "SonarQube returned HTTP 503 for the configured project.");
        },
      });
      const endpoint = bridge.getEndpoint();
      await waitForListening(endpoint);

      const socket = net.createConnection(endpoint);
      const response = await requestResponse(socket, {
        id: 97,
        method: "import_scanning",
        params: { source: "sonarqube", workspaceRoot: "/ws", rootMode: "workspace" },
      });
      socket.end();

      assert.strictEqual(response.ok, false);
      assert.strictEqual(response.id, 97);
      assert.strictEqual(response.error?.code, "scanner_failed");
      assert.ok(response.error?.message.includes("HTTP 503"));
    } finally {
      bridge?.dispose();
      for (const r of restore) r();
    }
  });

  test("IpcBridge preserves typed headless import errors", async () => {
    const restore = [
      mockWorkspaceFolders([{ uri: makeUri("/ws"), name: "ws", index: 0 }]),
      mockGetDiagnostics([]),
      mockMcpProblemsEnabled(),
    ];
    let bridge: IpcBridge | undefined;
    try {
      bridge = await IpcBridge.create({
        context: mockContext,
        diagnostics: new DiagnosticsService(),
        discoveryDirectories: [{ directory: fs.mkdtempSync(path.join(tmpdir(), "agendo-scan-test-")), workspace: "/ws" }],
        importScanning: async () => {
          throw new ScanningImportError("auth_required", "FOSSA credentials are unavailable.");
        },
      });
      const endpoint = bridge.getEndpoint();
      await waitForListening(endpoint);

      const socket = net.createConnection(endpoint);
      const response = await requestResponse(socket, {
        id: 98,
        method: "import_scanning",
        params: { source: "fossa", workspaceRoot: "/ws", rootMode: "workspace" },
      });
      socket.end();

      assert.strictEqual(response.ok, false);
      assert.strictEqual(response.id, 98);
      assert.strictEqual(response.error?.code, "auth_required");
      assert.strictEqual(response.error?.message, "FOSSA credentials are unavailable.");
    } finally {
      bridge?.dispose();
      for (const r of restore) r();
    }
  });

  test("IpcBridge truncates scanning outcomes on overflow", async () => {
    const restore = [
      mockWorkspaceFolders([{ uri: makeUri("/ws"), name: "ws", index: 0 }]),
      mockGetDiagnostics([]),
      mockMcpProblemsEnabled(),
    ];
    const oversizedId = "x".repeat(5_000);
    let bridge: IpcBridge | undefined;
    try {
      bridge = await IpcBridge.create({
        context: mockContext,
        diagnostics: new DiagnosticsService(),
        discoveryDirectories: [{ directory: fs.mkdtempSync(path.join(tmpdir(), "agendo-scan-test-")), workspace: "/ws" }],
        importScanning: async () => ({
          source: "codeql" as const,
          created: 7,
          updated: 3,
          refreshed: 1,
          autoCompleted: 0,
          autoBacklogged: 0,
          reopened: 0,
          reviewRequiredCount: 2,
          todoCount: 11,
          outcomes: Array.from({ length: 500 }, (_, i) => ({
            todoId: `${i}-${oversizedId}`,
            findingCounts: { resolved: 0, ignored: 0, open: 0, unknown: 0, clearedByAbsence: 0 },
            retrievedAt: "2026-01-01T00:00:00Z",
            completionEligible: false,
            lifecycle: { after: "pending" as const, action: "created" as const },
          })),
          outcomesTruncated: false,
        }),
      });
      const endpoint = bridge.getEndpoint();
      await waitForListening(endpoint);

      const socket = net.createConnection(endpoint);
      const response = await requestResponse(socket, {
        id: 98,
        method: "import_scanning",
        params: { source: "codeql", workspaceRoot: "/ws", rootMode: "workspace" },
      });
      socket.end();

      assert.strictEqual(response.ok, true);
      const result = response.result as ScanningImportMcpResult;
      // Counts stay authoritative; only the per-todo detail is dropped.
      assert.strictEqual(result.created, 7);
      assert.strictEqual(result.todoCount, 11);
      assert.strictEqual(result.outcomesTruncated, true);
      assert.ok(result.outcomes.length < 500);
    } finally {
      bridge?.dispose();
      for (const r of restore) r();
    }
  });

  test("IpcBridge is disposed on deactivation", async () => {
    const restore = [
      mockWorkspaceFolders([{ uri: makeUri("/ws"), name: "ws", index: 0 }]),
      mockGetDiagnostics([]),
      mockMcpProblemsEnabled(),
    ];
    try {
      const service = new DiagnosticsService();
      const bridge = await IpcBridge.create({ context: mockContext, diagnostics: service });
      const endpoint = bridge.getEndpoint();
      await waitForListening(endpoint);

      bridge.dispose();

      // Wait for the endpoint socket to be cleaned up.
      let gone = false;
      for (let i = 0; i < 100 && !gone; i++) {
        gone = !fs.existsSync(endpoint);
        if (!gone) await new Promise<void>((resolve) => setTimeout(resolve, 50));
      }
      assert.ok(gone, "endpoint socket should be removed on dispose");

      // Connecting to the removed endpoint should fail quickly.
      await new Promise<void>((resolve, reject) => {
        const socket = net.createConnection(endpoint);
        let failed = false;
        socket.on("error", (error) => {
          if (!failed) {
            failed = true;
            const code = (error as { code?: string }).code;
            if (code === "ENOENT" || code === "ECONNREFUSED") {
              resolve();
            } else {
              reject(error);
            }
          }
        });
        socket.on("connect", () => {
          socket.end();
          reject(new Error("connection should not succeed after dispose"));
        });
        socket.on("close", () => {
          if (!failed) {
            reject(new Error("connection closed without error"));
          }
        });
        setTimeout(() => {
          if (!failed) {
            reject(new Error("connection attempt timed out"));
          }
        }, 2000);
      });
    } finally {
      for (const r of restore) {
        r();
      }
    }
  });
});
