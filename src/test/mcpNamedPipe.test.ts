import * as assert from "node:assert";
import * as fs from "node:fs";
import * as net from "node:net";
import { tmpdir } from "node:os";
import * as path from "node:path";
import * as vscode from "vscode";
import { DiagnosticsService } from "../mcp/diagnosticsService";
import { IpcBridge, windowsNamedPipe } from "../mcp/ipcBridge";

/**
 * Focused named-pipe lifecycle tests for the Windows CI job.
 *
 * The full mcpProblems suite assumes POSIX path serialization (e.g.
 * `/ws` folder URIs) which VS Code normalizes differently on Windows. The
 * tests here assert only on bridge/pipe behavior that is identical on every
 * platform: endpoint reachability, request/response round trips, opt-out
 * re-enabling, discovery-record contents, and disposal. No test asserts on
 * serialized workspace paths derived from vscode URIs.
 *
 * Selected in Windows CI via AGENDO_TEST_INCLUDE=mcpNamedPipe.test.js; the
 * Linux job runs the full suite as before.
 */

function makeUri(p: string): vscode.Uri {
  return vscode.Uri.file(p);
}

const originalGetDiagnostics = vscode.languages.getDiagnostics;
const originalWorkspaceFolders = vscode.workspace.workspaceFolders;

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

/**
 * Polls the endpoint until it stops accepting connections. Used instead of
 * fs.existsSync so the assertion is deterministic on Windows named pipes
 * (where stat on a pipe path does not reflect liveness).
 */
async function waitForNotListening(endpoint: string, timeoutMs = 5000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const stopped = await new Promise<boolean>((resolve) => {
      const socket = net.createConnection(endpoint);
      let settled = false;
      const finish = (value: boolean) => {
        if (settled) return;
        settled = true;
        socket.destroy();
        resolve(value);
      };
      socket.setTimeout(1000);
      socket.on("connect", () => finish(false));
      socket.on("timeout", () => finish(false));
      socket.on("error", (error: NodeJS.ErrnoException) => {
        // ENOENT/ECONNREFUSED mean the server is gone; other errors are
        // treated as "still listening" and retried.
        finish(error.code === "ENOENT" || error.code === "ECONNREFUSED");
      });
    });
    if (stopped) return;
    await new Promise<void>((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Endpoint ${endpoint} still accepting connections after ${timeoutMs}ms`);
}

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

suite("mcpNamedPipe", () => {
  test("windows named pipe path is exact", () => {
    assert.strictEqual(windowsNamedPipe("abc-123"), "\\\\.\\pipe\\agendo-abc-123");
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
        await waitForNotListening(endpoint);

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

  test("bridge publishes a discovery record and clears it on opt-out", async () => {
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

        // Exactly one discovery record exists, carrying the live endpoint,
        // host pid, and the configured workspace path (not derived from a
        // vscode URI, so it is platform-stable).
        const registrations = fs.readdirSync(discoveryDirectory);
        assert.strictEqual(registrations.length, 1);
        const recordPath = path.join(discoveryDirectory, registrations[0]);
        assert.deepStrictEqual(JSON.parse(fs.readFileSync(recordPath, "utf8")), {
          endpoint,
          hostPid: process.pid,
          workspace: path.resolve("/ws").replace(/\\/g, "/"),
        });

        // Opt-out removes the endpoint and the record together.
        problemsEnabled = false;
        configListeners.forEach((l) => {
          l({ affectsConfiguration: () => true } as never);
        });
        await waitForNotListening(endpoint);
        assert.deepStrictEqual(fs.readdirSync(discoveryDirectory), []);

        // Terminal disposal is idempotent after opt-out.
        bridge.dispose();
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

  test("IpcBridge round trip returns a get_problems response", async () => {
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
        id: 42,
        method: "get_problems",
        params: {},
      });
      socket.end();

      assert.strictEqual(response.ok, true);
      assert.strictEqual(response.id, 42);
      const result = response.result as { total: number };
      assert.strictEqual(result.total, 0);
    } finally {
      if (bridge) {
        bridge.dispose();
      }
      for (const r of restore) {
        r();
      }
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

      // The endpoint must stop accepting connections after disposal.
      await assert.doesNotReject(
        waitForNotListening(endpoint),
        "disposed bridge endpoint should stop accepting connections",
      );
    } finally {
      for (const r of restore) {
        r();
      }
    }
  });
});
