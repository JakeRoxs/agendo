import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as net from "node:net";
import * as os from "node:os";
import * as path from "node:path";
import * as vscode from "vscode";
import { out } from "../output";
import type {
  DiagnosticsService,
  GetProblemsParams,
  GetProblemsResult,
  WorkspaceFoldersResult,
} from "./diagnosticsService";
import { McpError, ProblemErrorCode } from "./diagnosticsService";
import { publishEndpoint } from "./workspaceDiscovery";
import type {
  ScanningImportMcpRequest,
  ScanningImportMcpResult,
  ScanningImportSource,
} from "./scanningImportContract";
import { ScanningImportError } from "./scanningImportContract";

const MAX_FRAME = 64 * 1024; // 64 KiB, aligned with the MCP client's outbound request cap
const MAX_RESPONSE = 1024 * 1024; // 1 MiB, aligned with the MCP client's inbound response cap
const REQUEST_TIMEOUT = 30_000; // 30 seconds
/**
 * Import-specific request timeout for `import_scanning`. The headless import
 * makes network calls to the scanner, so it gets a much longer budget than the
 * read-only diagnostics methods. Mirrored by the MCP client in
 * resources/mcp/ipc.mjs (`SCANNING_IMPORT_TIMEOUT_MS`).
 */
const SCANNING_IMPORT_TIMEOUT = 120_000;

/** Scanner sources accepted by `import_scanning`. */
const SCANNING_IMPORT_SOURCES: readonly ScanningImportSource[] = ["codeql", "sonarqube", "fossa"];

/**
 * Stable error codes the bridge may return for `import_scanning`. Mirrors
 * `ScanningImportErrorCode` in scanningImportContract.ts. The MCP client
 * surfaces these as-is instead of flattening them to `editor_unavailable`.
 */
const ScanningImportErrorCode = {
  INVALID_SOURCE: "invalid_source",
  INVALID_WORKSPACE: "invalid_workspace",
  UNTRUSTED_WORKSPACE: "untrusted_workspace",
  MANUAL_ROOT_NOT_SUPPORTED: "manual_root_not_supported",
  ROOT_NOT_FOUND: "root_not_found",
  CONFIG_MISSING: "config_missing",
  AUTH_REQUIRED: "auth_required",
  SCANNER_FAILED: "scanner_failed",
  EDITOR_UNAVAILABLE: "editor_unavailable",
} as const;

type IpcResult = GetProblemsResult | WorkspaceFoldersResult | ScanningImportMcpResult;
type IpcResponse = {
  id: unknown;
  ok: boolean;
  result?: IpcResult;
  error?: { code: string; message: string };
};

export interface IpcBridgeOptions {
  context: vscode.ExtensionContext;
  diagnostics: DiagnosticsService;
  /**
   * One entry per local discovery directory. `workspace` is the folder's
   * filesystem path and is published in the endpoint registration record so the
   * MCP server can bind the bridge to a specific workspace root.
   */
  discoveryDirectories?: Array<{ directory: string; workspace: string; rootMode?: "workspace" | "manual"; label?: string }>;
  /**
   * Optional headless code-scanning import callback for the `import_scanning`
   * IPC method. Injected by the extension host (not the bridge); when absent,
   * `import_scanning` fails with `editor_unavailable` rather than guessing.
   */
  importScanning?: (request: ScanningImportMcpRequest) => Promise<ScanningImportMcpResult>;
}

/**
 * Windows named-pipe path for the Agendo problems bridge:
 * `\\.\pipe\agendo-<token>`. Pure of `process.platform` so it can be asserted
 * on any host.
 */
export function windowsNamedPipe(token: string): string {
  return String.raw`\\.\pipe\agendo-${token}`;
}

/**
 * Compute a fresh endpoint per start so concurrent/restarted bridges do not
 * collide. Linux: Unix domain socket under a private mode-0700 temp directory.
 * Windows: named pipe `\\.\pipe\agendo-<random-token>`.
 */
function computeEndpoint(): string {
  if (process.platform === "win32") {
    return windowsNamedPipe(crypto.randomUUID());
  }
  const dir = path.join(os.tmpdir(), `agendo-ipc-${crypto.randomUUID()}`);
  return path.join(dir, "socket");
}

/**
 * Per-window local IPC bridge. Exposes the `get_problems` diagnostics contract
 * over a Node `net` endpoint:
 * - Linux: Unix domain socket under a private mode-0700 temp directory.
 * - Windows: named pipe `\\.\pipe\agendo-<random-token>` (no readableAll/writableAll).
 *
 * One request per connection. Read-only diagnostics methods get a 30 s request
 * timeout; `import_scanning` gets a 120 s import-specific timeout because it
 * makes network calls to the scanner. The bridge observes
 * `agendo.mcp.problems.enabled` (application-scoped, default false) and stops
 * listening on opt-out while keeping the configuration listener alive so a
 * later opt-in re-enables it. It refuses/disables on web or remote hosts.
 * `dispose()` is terminal: it stops listening, unsubscribes the configuration
 * listener, and cleans up only the owned endpoint. It is registered as a
 * `context.subscriptions` disposable so it is torn down on deactivation.
 */
export class IpcBridge implements vscode.Disposable {
  private server: net.Server | undefined;
  private readonly endpoint: string;
  private listening = false;
  private disposed = false;
  private endpointCleaned = false;
  private readonly context: vscode.ExtensionContext;
  private readonly diagnostics: DiagnosticsService;
  private readonly importScanning:
    | ((request: ScanningImportMcpRequest) => Promise<ScanningImportMcpResult>)
    | undefined;
  private configListener: vscode.Disposable | undefined;
  private discoveryDirectories: Array<{ directory: string; workspace: string; rootMode?: "workspace" | "manual"; label?: string }> | undefined;
  private readonly registrations: Array<vscode.Disposable> = [];
  private readonly clients = new Set<net.Socket>();

  /**
   * Create a bridge and await its initial startup. The constructor performs
   * only synchronous initialization and handler registration; startup is
   * asynchronous so callers can observe and handle failures before the bridge
   * is handed off. On a startup failure the bridge is disposed and the error
   * is re-thrown.
   */
  static async create(options: IpcBridgeOptions): Promise<IpcBridge> {
    const bridge = new IpcBridge(options);
    try {
      await bridge.update();
    } catch (error) {
      bridge.dispose();
      throw error;
    }
    return bridge;
  }

  constructor(options: IpcBridgeOptions) {
    this.context = options.context;
    this.diagnostics = options.diagnostics;
    this.importScanning = options.importScanning;
    this.discoveryDirectories = options.discoveryDirectories;
    this.endpoint = computeEndpoint();

    const configListener = vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration("agendo.mcp.problems.enabled")) {
        void this.update().catch((error) => {
          out`Failed to update problems bridge: ${error}`;
        });
      }
    });
    this.configListener = configListener;
    this.context.subscriptions.push(configListener);

    // Terminal disposal on extension deactivation.
    const lifecycleDisposable = new vscode.Disposable(() => this.dispose());
    this.context.subscriptions.push(lifecycleDisposable);
  }

  /** Endpoint the MCP server connects to via `--endpoint`. */
  getEndpoint(): string {
    return this.endpoint;
  }

  /**
   * Replace the live discovery registrations with the supplied directories.
   * Existing registrations are disposed; the endpoint itself is left running so
   * MCP clients keep their connection. The supplied set is remembered so a
   * later (re)start republishes it. No-op when the bridge is not listening.
   */
  refreshDiscoveryDirectories(directories: Array<{ directory: string; workspace: string; rootMode?: "workspace" | "manual"; label?: string }>): void {
    for (const registration of this.registrations) {
      try {
        registration.dispose();
      } catch (error) {
        out`Failed to remove diagnostics endpoint registration: ${error}`;
      }
    }
    this.registrations.length = 0;
    this.discoveryDirectories = directories;
    if (!this.listening || !this.isEnabled()) {
      return;
    }
    for (const { directory, workspace, rootMode, label } of directories) {
      const registration = publishEndpoint(directory, this.endpoint, workspace, { rootMode, label });
      this.registrations.push(registration);
    }
  }

  /** Terminal disposal: stop listening, drop the config listener, clean up. */
  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.stopListening();
    // Clean up the owned endpoint/temp directory on terminal disposal even when
    // the bridge was already stopped (no server-close callback will fire).
    this.cleanupEndpoint();
    if (this.configListener) {
      this.configListener.dispose();
      this.configListener = undefined;
    }
  }

  private isEnabled(): boolean {
    return (
      isLocalDesktopHost() &&
      vscode.workspace.getConfiguration("agendo").get("mcp.problems.enabled", false)
    );
  }

  private async update(): Promise<void> {
    if (!this.isEnabled()) {
      // Opt-out or non-local host: stop listening but keep the config listener
      // alive so a later opt-in re-enables the bridge.
      if (this.listening) this.stopListening();
      return;
    }
    if (this.listening) {
      return;
    }
    await this.start();
  }

  private async start(): Promise<void> {
    if (this.disposed || this.server) {
      return;
    }
    // Remove any stale socket left by an unclean shutdown so the server can
    // rebind to the same endpoint after a stop/start cycle.
    if (process.platform !== "win32") {
      try {
        fs.mkdirSync(path.dirname(this.endpoint), { mode: 0o700 });
        fs.rmSync(this.endpoint, { force: true });
      } catch {
        /* ignore */
      }
    }
    let server: net.Server;
    try {
      server = net.createServer((socket) => {
        this.handleConnection(socket);
      });
    } catch (error) {
      throw new McpError(
        ProblemErrorCode.INTERNAL,
        `Failed to create IPC server: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
    this.server = server;
    try {
      await new Promise<void>((resolve, reject) => {
        server.once("close", resolve);
        server.on("error", (error) => {
          reject(
            new McpError(
              ProblemErrorCode.INTERNAL,
              `Failed to listen on IPC endpoint: ${error.message}`,
            ),
          );
        });
        server.listen({ path: this.endpoint }, resolve);
      });
      if (this.server !== server) return;
      this.listening = true;
      if (!this.isEnabled()) {
        this.stopListening();
        return;
      }
      if (this.discoveryDirectories) {
        for (const { directory, workspace, rootMode, label } of this.discoveryDirectories) {
          const registration = publishEndpoint(directory, this.endpoint, workspace, { rootMode, label });
          this.registrations.push(registration);
        }
      }
    } catch (error) {
      if (this.server === server) this.stopListening();
      throw error;
    }
  }

  /** Stop listening and clean up all registrations; keep the config listener alive. */
  private stopListening(): void {
    for (const registration of this.registrations) {
      try {
        registration.dispose();
      } catch (error) {
        out`Failed to remove diagnostics endpoint registration: ${error}`;
      }
    }
    this.registrations.length = 0;
    this.listening = false;
    for (const client of this.clients) {
      client.destroy();
    }
    this.clients.clear();
    if (this.server) {
      const server = this.server;
      this.server = undefined;
      server.close(() => {
        this.cleanupEndpoint();
      });
    } else {
      this.cleanupEndpoint();
    }
  }

  /** Remove the owned endpoint and, on Unix, the private temp directory.
   * Runs at most once and only on terminal disposal; a temporary opt-out
   * intentionally leaves the temp directory so a later opt-in can reuse the
   * same endpoint. */
  private cleanupEndpoint(): void {
    if (!this.disposed || this.endpointCleaned) {
      return;
    }
    if (process.platform === "win32") {
      this.removeNamedPipeEndpoint();
    } else {
      this.removeUnixSocketEndpoint();
    }
    this.endpointCleaned = true;
  }

  private removeNamedPipeEndpoint(): void {
    try {
      fs.rmSync(this.endpoint, { recursive: true, force: true });
    } catch {
      /* ignore */
    }
  }

  private removeUnixSocketEndpoint(): void {
    try {
      const stat = fs.statSync(this.endpoint);
      if (stat.isSocket()) {
        fs.rmSync(this.endpoint, { force: true });
      }
    } catch {
      /* ignore */
    }
    try {
      fs.rmSync(path.dirname(this.endpoint), { recursive: true, force: true });
    } catch {
      /* ignore */
    }
  }

  private handleConnection(socket: net.Socket): void {
    if (this.disposed || !this.listening || !this.isEnabled()) {
      socket.destroy();
      return;
    }
    this.clients.add(socket);
    socket.once("close", () => this.clients.delete(socket));
    let buffer: Buffer | undefined;
    let timer: NodeJS.Timeout | undefined;
    // Longest timeout requested by any handler on this connection. `handleRequest`
    // raises this to the import budget; later data chunks must not shorten it.
    let requestedTimeout = REQUEST_TIMEOUT;
    const refresh = (timeout: number = requestedTimeout): void => {
      requestedTimeout = Math.max(requestedTimeout, timeout);
      if (timer) {
        clearTimeout(timer);
      }
      timer = setTimeout(() => socket.destroy(), requestedTimeout);
    };
    refresh();

    const processLine = (lineBuf: Buffer): void => {
      try {
        void this.handleRequest(socket, lineBuf.toString("utf8"), refresh);
      } catch {
        // handleRequest converts all errors into a wire response internally.
      }
    };

    socket.on("data", (data: Buffer) => {
      if (timer) clearTimeout(timer);
      buffer = buffer ? Buffer.concat([buffer, data]) : data;
      if (buffer.length > MAX_FRAME) {
        socket.destroy();
        buffer = undefined;
        return;
      }
      buffer = this.processBufferedLines(buffer, processLine);
      refresh();
    });

    socket.on("close", () => {
      if (timer) {
        clearTimeout(timer);
      }
    });
    socket.on("error", () => {
      if (timer) {
        clearTimeout(timer);
      }
    });
  }

  private processBufferedLines(buffer: Buffer, processLine: (line: Buffer) => void): Buffer {
    let remaining = buffer;
    let index = remaining.indexOf(0x0a);
    while (index !== -1) {
      processLine(remaining.subarray(0, index));
      remaining = remaining.subarray(index + 1);
      index = remaining.indexOf(0x0a);
    }
    return remaining;
  }

  /** Validate IPC params/fields before using them, so malformed caller input
   * yields a stable INVALID_PARAMS wire error instead of an INTERNAL TypeError. */
  private validateParams(params: unknown): void {
    this.requireJsonObject(params);
    const p = params as {
      path?: unknown;
      workspaceFolder?: unknown;
      severity?: unknown;
      limit?: unknown;
    };
    if (p.path !== undefined) {
      this.requireString(p.path, "path must be a string.");
    }
    if (p.workspaceFolder !== undefined) {
      this.requireString(p.workspaceFolder, "workspaceFolder must be a string.");
    }
    if (p.severity !== undefined) {
      this.requireSeverityArray(p.severity);
    }
    if (p.limit !== undefined) {
      this.requireLimit(p.limit);
    }
  }

  private requireJsonObject(params: unknown): void {
    if (!params || typeof params !== "object" || Array.isArray(params)) {
      throw new McpError(ProblemErrorCode.INVALID_PARAMS, "params must be a JSON object.");
    }
  }

  private requireString(value: unknown, message: string): void {
    if (typeof value !== "string") {
      throw new McpError(ProblemErrorCode.INVALID_PARAMS, message);
    }
  }

  private requireSeverityArray(severity: unknown): void {
    if (!Array.isArray(severity)) {
      throw new McpError(ProblemErrorCode.INVALID_PARAMS, "severity must be an array.");
    }
    const valid = new Set(["error", "warning", "information", "hint"]);
    for (const item of severity) {
      if (typeof item !== "string" || !valid.has(item)) {
        throw new McpError(ProblemErrorCode.INVALID_PARAMS, `Invalid severity: ${String(item)}.`);
      }
    }
  }

  private requireLimit(limit: unknown): void {
    if (typeof limit !== "number" || !Number.isFinite(limit) || !Number.isInteger(limit)) {
      throw new McpError(ProblemErrorCode.INVALID_PARAMS, "limit must be an integer.");
    }
    if (limit < 1 || limit > 500) {
      throw new McpError(ProblemErrorCode.INVALID_PARAMS, "limit must be between 1 and 500.");
    }
  }

  /** Bound the serialized response to the 1 MiB frame by truncating the
   * unbounded portion of the result when it is large. Each result shape has its
   * own helper so the truncation policy stays local to it; `total` stays the
   * count of all matching items and `truncated` is true whenever any are
   * dropped. */
  private boundResponse(response: IpcResponse): IpcResponse {
    if (!response.ok || !response.result) {
      return response;
    }
    const result = response.result;
    if ("folders" in result) {
      return this.boundFolders(response, result);
    }
    if (isScanningImportResult(result)) {
      return this.boundImportOutcomes(response, result);
    }
    return this.boundProblems(response, result);
  }

  /** Halve `folders` (and its `availableWorkspaceFolders` alias) until the
   * serialized response fits the frame. */
  private boundFolders(response: IpcResponse, result: WorkspaceFoldersResult): IpcResponse {
    let folders = result.folders;
    // `availableWorkspaceFolders` is an explicit alias for `folders` and must
    // stay in lockstep: truncating one without the other would desynchronize
    // the two arrays on the wire.
    let available = result.availableWorkspaceFolders;
    let truncated = result.truncated;
    let payload = `${JSON.stringify(response)}\n`;
    while (Buffer.byteLength(payload) > MAX_RESPONSE && folders.length > 0) {
      folders = folders.slice(0, Math.floor(folders.length / 2));
      available = available.slice(0, Math.floor(available.length / 2));
      truncated = true;
      response = {
        ...response,
        result: { ...result, folders, availableWorkspaceFolders: available, truncated },
      };
      payload = `${JSON.stringify(response)}\n`;
    }
    if (Buffer.byteLength(payload) > MAX_RESPONSE) {
      // Last resort: report an empty result so the reply always fits the frame.
      response = {
        ...response,
        result: {
          ...result,
          workspaceName: null,
          folders: [],
          availableWorkspaceFolders: [],
          truncated: true,
        },
      };
    }
    return response;
  }

  /** Halve the per-todo outcomes of an `import_scanning` result until the
   * serialized response fits the frame; counts stay authoritative and
   * `outcomesTruncated` reports the drop. */
  private boundImportOutcomes(response: IpcResponse, result: ScanningImportMcpResult): IpcResponse {
    let outcomes = result.outcomes;
    let truncated = result.outcomesTruncated;
    let payload = `${JSON.stringify(response)}\n`;
    while (Buffer.byteLength(payload) > MAX_RESPONSE && outcomes.length > 0) {
      outcomes = outcomes.slice(0, Math.floor(outcomes.length / 2));
      truncated = true;
      response = {
        ...response,
        result: { ...result, outcomes, outcomesTruncated: truncated },
      };
      payload = `${JSON.stringify(response)}\n`;
    }
    if (Buffer.byteLength(payload) > MAX_RESPONSE) {
      // Last resort: report no per-todo outcomes so the reply always fits.
      response = {
        ...response,
        result: { ...result, outcomes: [], outcomesTruncated: true },
      };
    }
    return response;
  }

  /** Halve the diagnostics of a `get_problems` result until the serialized
   * response fits the frame; `total` stays authoritative. */
  private boundProblems(response: IpcResponse, result: GetProblemsResult): IpcResponse {
    const total = result.total;
    let truncated = result.truncated;
    let kept = result.diagnostics;
    let payload = `${JSON.stringify(response)}\n`;
    while (Buffer.byteLength(payload) > MAX_RESPONSE && kept.length > 0) {
      kept = kept.slice(0, kept.length / 2);
      truncated = true;
      response = { ...response, result: { ...result, diagnostics: kept, total, truncated } };
      payload = `${JSON.stringify(response)}\n`;
    }
    if (Buffer.byteLength(payload) > MAX_RESPONSE) {
      // Last resort: report an empty result so the reply always fits the frame.
      response = {
        ...response,
        result: { ...result, workspaceName: null, diagnostics: [], total, truncated: true },
      };
    }
    return response;
  }

  /** Handle one JSONL request and send one JSONL response, then close. */
  private async handleRequest(
    socket: net.Socket,
    line: string,
    refresh: (timeout: number) => void,
  ): Promise<void> {
    if (this.disposed || !this.listening || !this.isEnabled()) {
      socket.destroy();
      return;
    }
    let id: unknown;
    let response: IpcResponse;
    try {
      const parsed = JSON.parse(line);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new McpError(ProblemErrorCode.INVALID_PARAMS, "Request must be a JSON object.");
      }
      id = (parsed as { id?: unknown }).id;
      const method = (parsed as { method?: unknown }).method;
      if (method === "get_problems") {
        const params = (parsed as { params?: unknown }).params ?? {};
        this.validateParams(params);
        const result = await this.diagnostics.getProblems(params as GetProblemsParams);
        response = { id, ok: true, result };
      } else if (method === "list_workspace_folders") {
        const result = this.diagnostics.getWorkspaceFolders();
        response = { id, ok: true, result };
      } else if (method === "import_scanning") {
        // Raise the connection budget before awaiting the scanner: the import
        // makes network calls and must not be cut short by the 30 s default.
        refresh(SCANNING_IMPORT_TIMEOUT);
        const params = (parsed as { params?: unknown }).params ?? {};
        const request = this.validateImportScanningParams(params);
        response = { id, ok: true, result: await this.runScanningImport(request) };
      } else {
        throw new McpError(ProblemErrorCode.INVALID_PARAMS, `Unknown method: ${String(method)}`);
      }
    } catch (error) {
      response = {
        id: id ?? null,
        ok: false,
        error: this.toError(error),
      };
    }
    if (this.disposed || !this.listening || !this.isEnabled() || socket.destroyed) {
      socket.destroy();
      return;
    }
    response = this.boundResponse(response);
    const payload = `${JSON.stringify(response)}\n`;
    socket.write(payload, () => {
      // One request per connection: close after the response is flushed.
      socket.end();
    });
  }

  /**
   * Validate and normalize the `import_scanning` params. Only the three
   * contract fields are read; every other key on the wire is ignored, so a
   * caller cannot smuggle scanner configuration through. Unknown methods stay
   * rejected by the dispatcher above.
   */
  private validateImportScanningParams(params: unknown): ScanningImportMcpRequest {
    this.requireJsonObject(params);
    const p = params as {
      source?: unknown;
      workspaceRoot?: unknown;
      rootMode?: unknown;
    };

    if (typeof p.source !== "string" || !SCANNING_IMPORT_SOURCES.includes(p.source as ScanningImportSource)) {
      throw new McpError(
        ScanningImportErrorCode.INVALID_SOURCE,
        `source must be one of ${SCANNING_IMPORT_SOURCES.join(", ")}.`,
      );
    }
    if (typeof p.workspaceRoot !== "string" || p.workspaceRoot.length === 0) {
      throw new McpError(ScanningImportErrorCode.INVALID_WORKSPACE, "workspaceRoot must be a non-empty string.");
    }
    const rootMode = p.rootMode;
    if (rootMode !== "workspace" && rootMode !== "manual") {
      throw new McpError(ScanningImportErrorCode.INVALID_WORKSPACE, "rootMode must be workspace or manual.");
    }
    if (rootMode === "manual") {
      throw new McpError(
        ScanningImportErrorCode.MANUAL_ROOT_NOT_SUPPORTED,
        "import_scanning requires a workspace root registered by the VS Code extension; manually added roots are not supported.",
      );
    }
    return {
      source: p.source as ScanningImportSource,
      workspaceRoot: p.workspaceRoot,
      rootMode,
    };
  }

  /**
   * Confirm the resolved root is one of the workspace paths this bridge
   * publishes. The MCP server resolves roots from registration records it did
   * not create, so the bridge re-checks identity here rather than trusting the
   * caller.
   */
  private requireRegisteredWorkspace(workspaceRoot: string): void {
    const directories = this.discoveryDirectories ?? [];
    const requested = normalizeWorkspacePath(workspaceRoot);
    const registered = directories.some((entry) => normalizeWorkspacePath(entry.workspace) === requested);
    if (!registered) {
      throw new McpError(
        ScanningImportErrorCode.INVALID_WORKSPACE,
        "workspaceRoot is not a workspace registered by this bridge.",
      );
    }
  }

  /** Run the injected headless import callback, or fail when it is absent. */
  private async runScanningImport(request: ScanningImportMcpRequest): Promise<ScanningImportMcpResult> {
    this.requireRegisteredWorkspace(request.workspaceRoot);
    const callback = this.importScanning;
    if (!callback) {
      throw new McpError(
        ScanningImportErrorCode.EDITOR_UNAVAILABLE,
        "The headless code-scanning import handler is not configured.",
      );
    }
    return callback(request);
  }

  private toError(error: unknown): { code: string; message: string } {
    if (error instanceof McpError) {
      return { code: error.code, message: error.message };
    }
    if (error instanceof ScanningImportError) {
      return { code: error.code, message: error.message };
    }
    if (error instanceof Error) {
      return { code: "INTERNAL", message: error.message };
    }
    return { code: "INTERNAL", message: String(error) };
  }
}

function isLocalDesktopHost(): boolean {
  return vscode.env.uiKind === vscode.UIKind.Desktop && vscode.env.remoteName === undefined;
}

/**
 * Normalize a workspace path for identity comparison. Separators are unified to
 * `/` on every platform and the path is folded to lower case on Windows so
 * drive-letter case differences do not break the match.
 */
function normalizeWorkspacePath(workspaceRoot: string): string {
  const unified = workspaceRoot.replace(/\\/g, "/");
  return process.platform === "win32" ? unified.toLowerCase() : unified;
}

/** Distinguish a scanning-import result from the other IPC result shapes. */
function isScanningImportResult(result: unknown): result is ScanningImportMcpResult {
  return (
    typeof result === "object" &&
    result !== null &&
    "source" in result &&
    "outcomes" in result &&
    Array.isArray((result as { outcomes: unknown }).outcomes)
  );
}
