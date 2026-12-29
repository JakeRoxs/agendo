import { randomBytes } from "node:crypto";
import type { Server } from "node:http";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import * as vscode from "vscode";
import { get, Settings } from "../configuration";
import { out } from "../output";
import {
  buildSonarIssueUrl,
  legacySavedScanningImportKey,
  savedScanningImportKey,
  savedSonarServer,
  validSonarProjectKey,
  validateSonarUrl,
} from "./codeScanningService";
import { createCanvasHostActions } from "./canvasHostActions";
import type { CanvasHostActions } from "./canvasHostActions";
import { FilterService } from "./filterService";
import { LinkService } from "./linkService";
import { StatusService } from "./statusService";
import { BoardViewProvider } from "./boardViewProvider";
import { buildTodoDigest } from "./digestService";
import { matchesTodoScope } from "./todoModel";
import { descriptorForRootPath, folderForRootPath } from "./rootRegistry";
import type { TodoRootRegistry } from "./rootRegistry";
import type { WorkspaceView } from "./workspaceNavigation";
import { InMemoryMemento } from "./inMemoryMemento";
import { rootFilterKey } from "./multiRootTreeProvider";

const CANVAS_NAME = "agendo-work-session";

/** The parts of the canvas's `server.mjs` this viewer relies on. */
interface InstanceServer {
  url: string;
  server: Server;
  resetApproval?: () => void;
  disposeProposals?: () => void;
}

interface CanvasServerModule {
  createInstanceServer(
    workspaceRoot: string | undefined,
    actions?: Partial<CanvasHostActions> & {
      edit?: (filePath: string) => Promise<void>;
      getBoardSnapshot?: (scope: "todos" | "code-scanning") => Promise<unknown>;
      handleBoardMessage?: (scope: "todos" | "code-scanning", message: unknown) => Promise<void>;
      getDigest?: (scope: "todos" | "code-scanning") => Promise<{ content: string }>;
      getSettingsInfo?: () => Promise<unknown>;
      handleSettingsAction?: (payload: unknown) => Promise<unknown>;
      getSectionOrders?: () => Promise<unknown>;
      getShowAskAgent?: () => boolean;
    },
    options?: { rootMode?: "workspace" | "manual"; settingsOnly?: boolean },
  ): InstanceServer;
  listen(entry: InstanceServer): Promise<void>;
  navigate(entry: InstanceServer, target: string | WorkspaceView): void;
}

/** Settings actions reachable without a todo root: global defaults, update
 * checks/installs, and navigation. Everything project-scoped is filtered out. */
const ROOTLESS_SETTINGS_ALLOWLIST = new Set([
  "check-components",
  "check-source",
  "install-bundled",
  "install-source",
  "install",
  "set-default-update-check",
  "set-show-ask-agent",
  "set-mcp-result-format",
  "set-sessions-enabled",
  "set-mcp-problems-enabled",
  "set-default-root",
  "set-default-priority",
  "set-default-preview",
  "open-extension-settings",
  "open-tree",
]);

// The extension compiles to CommonJS, where a plain import() becomes require() and cannot load .mjs.
const importModule = new Function("specifier", "return import(specifier)") as (
  specifier: string,
) => Promise<CanvasServerModule>;

/**
 * Shows the bundled work-session canvas inside a VS Code editor tab. It runs the
 * same loopback server the Copilot canvas uses and embeds it in a webview, so
 * the dashboard is available without an agent session.
 */
export class CanvasViewer implements vscode.Disposable {
  private module?: CanvasServerModule;
  private entry?: InstanceServer;
  private root?: string;
  private rootMode: "workspace" | "manual" = "workspace";
  /** True while the open server is the rootless settings-only instance. */
  private settingsOnly = false;
  private panel?: vscode.WebviewPanel;
  /** Root registry used to resolve root-scoped host actions for the opened root. */
  private registry?: TodoRootRegistry;
  private readonly workspaceState: vscode.Memento;

  constructor(
    private readonly extensionUri: vscode.Uri,
    private readonly actions: Partial<CanvasHostActions> & {
      getBoardSnapshot?: (scope: "todos" | "code-scanning") => Promise<unknown>;
      handleBoardMessage?: (scope: "todos" | "code-scanning", message: unknown) => Promise<void>;
      getDigest?: (scope: "todos" | "code-scanning") => Promise<{ content: string }>;
      getSettingsInfo?: () => Promise<unknown>;
      handleSettingsAction?: (payload: unknown) => Promise<unknown>;
      getSectionOrders?: () => Promise<unknown>;
    } = {},
    workspaceState: vscode.Memento = new InMemoryMemento(),
  ) {
    this.workspaceState = workspaceState;
  }

  async open(
    workspaceRoot: string,
    target: string | WorkspaceView,
    rootMode: "workspace" | "manual" = "workspace",
  ): Promise<void> {
    // Reuse an already-open server for the same root without rebuilding
    // root-scoped host actions (which subscribe to the root's repository).
    if (this.entry && this.root === workspaceRoot && this.rootMode === rootMode) {
      const server = this.entry;
      this.module?.navigate(server, target);
      const external = await vscode.env.asExternalUri(vscode.Uri.parse(server.url));
      this.show(external.toString());
      return;
    }
    const actions = this.registry ? this.rootActions(workspaceRoot) : this.actions;
    const server = await this.ensureServer(workspaceRoot, rootMode, actions);
    this.module?.navigate(server, target);
    const external = await vscode.env.asExternalUri(vscode.Uri.parse(server.url));
    this.show(external.toString());
  }

  async openSettings(
    workspaceRoot: string | undefined,
    seedView?: WorkspaceView,
    rootMode: "workspace" | "manual" = "workspace",
  ): Promise<void> {
    if (workspaceRoot === undefined) {
      await this.openRootlessSettings();
      return;
    }
    const actions = this.registry ? this.rootActions(workspaceRoot) : this.actions;
    const server = await this.ensureServer(workspaceRoot, rootMode, actions);
    if (seedView) {
      this.module?.navigate(server, seedView);
    }
    const external = await vscode.env.asExternalUri(
      vscode.Uri.parse(new URL("/settings", server.url).href),
    );
    this.show(external.toString());
  }

  /** Open the settings canvas without a todo root: a settings-only server
   * that exposes just the settings page and allowlisted global actions. */
  private async openRootlessSettings(): Promise<void> {
    if (this.entry && this.settingsOnly) {
      const external = await vscode.env.asExternalUri(
        vscode.Uri.parse(new URL("/settings", this.entry.url).href),
      );
      this.show(external.toString());
      return;
    }
    await this.stopServer();
    this.module ??= await importModule(
      pathToFileURL(
        join(this.extensionUri.fsPath, "resources", "canvas", CANVAS_NAME, "server.mjs"),
      ).href,
    );
    const entry = this.module.createInstanceServer(undefined, this.rootlessActions(), {
      settingsOnly: true,
    });
    await this.module.listen(entry);
    this.entry = entry;
    this.root = undefined;
    this.settingsOnly = true;
    out`Work-session canvas server listening at ${entry.url}`;
    const external = await vscode.env.asExternalUri(
      vscode.Uri.parse(new URL("/settings", entry.url).href),
    );
    this.show(external.toString());
  }

  /**
   * Wrap the base settings actions for the rootless canvas: flag the info
   * with `settingsOnly`, override the root/board capabilities the canvas cannot
   * satisfy here, and allowlist the actions reachable without a root.
   *
   * The rootless canvas still runs inside the extension host, so the host and
   * SecretStorage capabilities stay true even though no todo root is open.
   * When the host exposes no settings bridge at all there is nothing to infer
   * from, so the page is explicitly marked hostless rather than assuming.
   */
  private rootlessActions(): {
    getSettingsInfo?: () => Promise<unknown>;
    handleSettingsAction?: (payload: unknown) => Promise<unknown>;
  } {
    return {
      getSettingsInfo: async () => {
        const info = (await this.actions.getSettingsInfo?.()) ?? {};
        const host = (info as { host?: Record<string, unknown> }).host;
        const extensionHost = this.actions.getSettingsInfo
          ? host?.extensionHost !== false
          : false;
        return {
          ...(info as Record<string, unknown>),
          settingsOnly: true,
          host: {
            extensionHost,
            workspaceRoot: false,
            boardContext: false,
            secretStorage: extensionHost && host?.secretStorage !== false,
          },
        };
      },
      handleSettingsAction: async (payload: unknown) => {
        const action =
          payload && typeof payload === "object" && !Array.isArray(payload)
            ? (payload as { action?: unknown }).action
            : undefined;
        if (typeof action !== "string" || !ROOTLESS_SETTINGS_ALLOWLIST.has(action)) {
          throw new Error(
            `Settings action "${String(action)}" is not available without a todo root`,
          );
        }
        if (!this.actions.handleSettingsAction) {
          throw new Error("Settings actions are not available in this host");
        }
        return this.actions.handleSettingsAction(payload);
      },
    };
  }

  private async ensureServer(
    workspaceRoot: string,
    rootMode: "workspace" | "manual" = "workspace",
    actions?: Partial<CanvasHostActions> & {
      getBoardSnapshot?: (scope: "todos" | "code-scanning") => Promise<unknown>;
      handleBoardMessage?: (scope: "todos" | "code-scanning", message: unknown) => Promise<void>;
      getDigest?: (scope: "todos" | "code-scanning") => Promise<{ content: string }>;
      getSettingsInfo?: () => Promise<unknown>;
      handleSettingsAction?: (payload: unknown) => Promise<unknown>;
      getSectionOrders?: () => Promise<unknown>;
    },
  ): Promise<InstanceServer> {
    if (
      this.entry &&
      !this.settingsOnly &&
      this.root === workspaceRoot &&
      this.rootMode === rootMode
    ) {
      return this.entry;
    }
    await this.stopServer();
    this.module ??= await importModule(
      pathToFileURL(
        join(this.extensionUri.fsPath, "resources", "canvas", CANVAS_NAME, "server.mjs"),
      ).href,
    );
    const entry = this.module.createInstanceServer(workspaceRoot, {
      ...(actions ?? this.actions),
      getShowAskAgent: () => get<boolean>(Settings.ShowAskAgent) !== false,
      edit: async (filePath) => {
        const document = await vscode.workspace.openTextDocument(vscode.Uri.file(filePath));
        await vscode.window.showTextDocument(document, vscode.ViewColumn.Beside);
      },
    }, { rootMode });
    await this.module.listen(entry);
    this.entry = entry;
    this.root = workspaceRoot;
    this.rootMode = rootMode;
    out`Work-session canvas server listening at ${entry.url}`;
    return entry;
  }

  /** Make the registry available so opened canvases use root-scoped host actions. */
  setRootRegistry(registry: TodoRootRegistry): void {
    this.registry = registry;
  }

  /** Build root-scoped host actions for the root whose todo directory is `workspaceRoot`.
   * Falls back to the base actions when no registry is bound or the root is unknown. */
  private rootActions(workspaceRoot: string): Partial<CanvasHostActions> & {
    getBoardSnapshot?: (scope: "todos" | "code-scanning") => Promise<unknown>;
    handleBoardMessage?: (scope: "todos" | "code-scanning", message: unknown) => Promise<void>;
    getDigest?: (scope: "todos" | "code-scanning") => Promise<{ content: string }>;
    getSettingsInfo?: () => Promise<unknown>;
    handleSettingsAction?: (payload: unknown) => Promise<unknown>;
    getSectionOrders?: () => Promise<unknown>;
  } {
    const registry = this.registry;
    if (!registry) return this.actions;
    const descriptor = descriptorForRootPath(registry.getRoots(), workspaceRoot);
    if (!descriptor) return this.actions;
    const context = registry.getContext(descriptor.id);
    if (!context) return this.actions;
    const rootStatus = new StatusService(context.config, context.repository);
    const rootLinks = new LinkService(context.config);
    const rootTaskActions = createCanvasHostActions({
      repository: context.repository,
      status: rootStatus,
      links: rootLinks,
    });
    const rootFilter = new FilterService(
      this.workspaceState,
      rootFilterKey(descriptor.id, "todos"),
    );
    const rootBoardProvider = new BoardViewProvider(
      context.repository,
      rootFilter,
      rootStatus,
      this.workspaceState,
      "todos",
      rootTaskActions,
    );
    const rootScanningFilter = new FilterService(
      this.workspaceState,
      rootFilterKey(descriptor.id, "code-scanning"),
    );
    const rootScanningBoardProvider = new BoardViewProvider(
      context.repository,
      rootScanningFilter,
      rootStatus,
      this.workspaceState,
      "code-scanning",
      rootTaskActions,
    );
    return {
      ...rootTaskActions,
      getBoardSnapshot: async (scope) => {
        const filter = scope === "code-scanning" ? rootScanningFilter : rootFilter;
        filter.reload();
        const provider = scope === "code-scanning" ? rootScanningBoardProvider : rootBoardProvider;
        return provider.getSnapshot();
      },
      handleBoardMessage: async (scope, message) => {
        const provider = scope === "code-scanning" ? rootScanningBoardProvider : rootBoardProvider;
        await provider.handleCanvasMessage(message);
      },
      getDigest: async (scope) => {
        const todos = context.repository.getTodos().filter((todo) => matchesTodoScope(todo, scope));
        const content = buildTodoDigest(todos, context.repository.getDependencyGraph());
        return { content };
      },
      getSettingsInfo: this.actions.getSettingsInfo,
      handleSettingsAction: this.actions.handleSettingsAction,
      getSectionOrders: this.actions.getSectionOrders,
    };
  }

  private show(url: string): void {
    const html = this.html(url);
    if (this.panel && this.tryShow(this.panel, html)) {
      return;
    }
    const panel = vscode.window.createWebviewPanel(
      "agendo.workSessionCanvas",
      "Agendo",
      vscode.ViewColumn.Active,
      { enableScripts: true, retainContextWhenHidden: true },
    );
    this.panel = panel;
    panel.iconPath = {
      light: vscode.Uri.joinPath(this.extensionUri, "resources", "images", "agendo-icon.svg"),
      dark: vscode.Uri.joinPath(this.extensionUri, "resources", "images", "agendo-icon.svg"),
    };
    panel.onDidDispose(() => {
      if (this.panel === panel) {
        this.panel = undefined;
        this.entry?.resetApproval?.();
      }
    });
    panel.webview.onDidReceiveMessage((message: unknown) => {
      if (typeof message !== "object" || !message) return;
      const msg = message as { type?: string; url?: string; text?: string };
      if (msg.type === "openExternal") {
        const url = externalHttpsUrl(message);
        if (url) {
          void vscode.env.openExternal(vscode.Uri.parse(url));
        }
      } else if (msg.type === "openScanIssue") {
        void this.openScanIssue(message as Record<string, unknown>);
      } else if (msg.type === "copyToClipboard" && typeof msg.text === "string") {
        void vscode.env.clipboard.writeText(msg.text).then(
          () => {
            this.panel?.webview.postMessage({ type: "clipboardResult", success: true });
          },
          (err) => {
            out`Canvas clipboard copy failed: ${err}`;
            this.panel?.webview.postMessage({ type: "clipboardResult", success: false });
          },
        );
      }
    });
    this.showPanel(panel, html);
  }

  private tryShow(panel: vscode.WebviewPanel, html: string): boolean {
    try {
      this.showPanel(panel, html);
      return true;
    } catch (error) {
      if (!isDisposedWebviewError(error)) throw error;
      if (this.panel === panel) this.panel = undefined;
      return false;
    }
  }

  private showPanel(panel: vscode.WebviewPanel, html: string): void {
    panel.title = "Agendo";
    panel.webview.html = html;
    panel.reveal(undefined, false);
  }

  // The cache-busting query makes an already-open panel reload to the newly selected todo at once.
  private html(url: string): string {
    const target = new URL(url);
    const origin = target.origin;
    const nonce = randomBytes(16).toString("base64");
    target.searchParams.set("t", String(Date.now()));
    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; frame-src ${origin}; frame-ancestors * vscode-webview: vscode-file:; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';">
<style>html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;}iframe{display:block;width:100%;height:100%;border:0;}</style></head>
<body><iframe src="${target.toString()}" title="Agendo work session"></iframe>
<script nonce="${nonce}">
const vscode = acquireVsCodeApi();
const frame = document.querySelector('iframe');
window.addEventListener('message', event => {
  if (event.source !== frame.contentWindow || event.origin !== origin) return;
  if (event.data?.type === 'agendo:openExternal') {
    try {
      const url = new URL(event.data.url);
      if (url.protocol === 'https:') vscode.postMessage({ type: 'openExternal', url: url.href });
    } catch {}
  } else if (event.data?.type === 'agendo:copyToClipboard') {
    vscode.postMessage({ type: 'copyToClipboard', text: event.data.text });
  } else if (event.data?.type === 'agendo:openScanIssue') {
    vscode.postMessage({
      type: 'openScanIssue',
      key: event.data.key,
      project: event.data.project,
      branch: event.data.branch ?? null,
    });
  }
});
</script></body></html>`;
  }

  private async stopServer(): Promise<void> {
    const entry = this.entry;
    this.entry = undefined;
    this.settingsOnly = false;
    if (entry) {
      entry.disposeProposals?.();
      await new Promise<void>((resolve) => entry.server.close(() => resolve()));
    }
  }

  /** Workspace folder for the root the canvas is currently serving, so
   * root-scoped settings (SonarQube URL) resolve against the right folder.
   * Manual roots and unknown roots return `undefined`, falling back to
   * workspace-level configuration. */
  private settingsFolder(): vscode.WorkspaceFolder | undefined {
    const root = this.root;
    const registry = this.registry;
    if (!root || !registry) return undefined;
    return folderForRootPath(registry.getRoots(), root);
  }

  /** Server URL from the root's saved SonarQube import record. CLI-authenticated
   * imports do not write `agendo.codeScanning.sonarqube.url`; the server lives
   * only in the saved record, so finding navigation must read it from here.
   * The record is re-validated rather than trusted, and is only consulted when
   * the descriptor is unambiguously the active root. */
  private savedImportServer(): string | undefined {
    const root = this.root;
    const registry = this.registry;
    if (!root || !registry) return undefined;
    const descriptor = descriptorForRootPath(registry.getRoots(), root);
    if (!descriptor || descriptor.id !== registry.getActiveRoot()?.id) return undefined;
    const saved =
      this.workspaceState.get<unknown>(savedScanningImportKey(descriptor.id, "sonarqube")) ??
      this.workspaceState.get<unknown>(legacySavedScanningImportKey(descriptor.id));
    return savedSonarServer(saved);
  }

  /** Resolve the SonarQube server for finding navigation: the active root's
   * setting wins when present and valid, otherwise the saved import record.
   * Returns `undefined` when neither is available. */
  private resolveSonarServer(): string | undefined {
    const configured = get<string>(Settings.SonarQubeUrl, this.settingsFolder());
    if (configured) {
      try {
        return validateSonarUrl(configured).toString();
      } catch {
        // Invalid setting: fall through to the saved record rather than
        // failing the click outright.
      }
    }
    return this.savedImportServer();
  }

  /** Resolves a URL-free SonarQube finding reference (issue key, project key,
   * optional branch) into the full project/issues URL using the workspace
   * SonarQube settings. The todo file never stores the server hostname. */
  private async openScanIssue(message: Record<string, unknown>): Promise<void> {
    const key = typeof message.key === "string" ? message.key.trim() : "";
    const project = typeof message.project === "string" ? message.project.trim() : "";
    const rawBranch = typeof message.branch === "string" ? message.branch.trim() : "";
    if (!key || key.length > 200 || /[\s\0]/.test(key)) {
      vscode.window.showErrorMessage("Could not open the finding: invalid issue key.");
      return;
    }
    if (!validSonarProjectKey(project)) {
      vscode.window.showErrorMessage("Could not open the finding: invalid SonarQube project key.");
      return;
    }
    if (rawBranch && (rawBranch.length > 200 || /[\s\0]/.test(rawBranch))) {
      vscode.window.showErrorMessage("Could not open the finding: invalid branch name.");
      return;
    }
    const server = this.resolveSonarServer();
    if (!server) {
      vscode.window.showErrorMessage(
        "The SonarQube server URL is not configured. Set agendo.codeScanning.sonarqube.url in settings.",
      );
      return;
    }
    const url = buildSonarIssueUrl(server, {
      key,
      project,
      branch: rawBranch || undefined,
    });
    void vscode.env.openExternal(vscode.Uri.parse(url));
  }

  dispose(): void {
    const panel = this.panel;
    this.panel = undefined;
    panel?.dispose();
    void this.stopServer();
  }
}

function isDisposedWebviewError(error: unknown): boolean {
  return String(error).toLowerCase().includes("webview is disposed");
}

function externalHttpsUrl(value: unknown): string | undefined {
  if (!value || typeof value !== "object" || !("type" in value) || value.type !== "openExternal") {
    return undefined;
  }
  if (!("url" in value) || typeof value.url !== "string") {
    return undefined;
  }
  try {
    const url = new URL(value.url);
    return url.protocol === "https:" ? url.href : undefined;
  } catch {
    return undefined;
  }
}
