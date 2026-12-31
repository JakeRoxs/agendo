import * as vscode from "vscode";
import { execFile } from "node:child_process";
import * as path from "node:path";
import { promisify } from "node:util";
import type { BusyIndicator } from "./busyIndicator";
import { Command } from "./commands";
import { get, Settings, set, setDefault } from "./configuration";
import { installMcpServer } from "./mcp/installServer";
import { ScanningImportError } from "./mcp/scanningImportContract";
import type {
  ScanningImportBranchFallback,
  ScanningImportMcpRequest,
  ScanningImportMcpResult,
} from "./mcp/scanningImportContract";
import {
  type AccomplishmentsFilter,
  buildAccomplishmentsPacket,
} from "./todos/accomplishmentsService";
import type { BoardViewProvider } from "./todos/boardViewProvider";
import type { CanvasManager } from "./todos/canvasManager";
import type { CanvasViewer } from "./todos/canvasViewer";
import {
  fetchCodeQL,
  fetchCodeQLBranches,
  fetchCodeQLBranchAnalysisStatus,
  fetchSonarQube,
  fetchSonarQubeBranches,
  fetchSonarQubeCli,
  fetchSonarQubeCliBranches,
  getTrackedSonarDuplications,
  importScanningFindings,
  legacySavedScanningImportKey,
  savedScanningImportKey,
  ScanningImportCancelledError,
  sonarQubeCliServer,
  sonarQubeDefaults,
  sonarQubeEnvironmentToken,
  validateSonarUrl,
} from "./todos/codeScanningService";
import {
  discoverFossaProjects,
  type FossaDiscoveredProject,
  fetchFossaFindings,
  fetchFossaProjectMetadata,
  fetchFossaScanEvidence,
  FossaBranchUnavailableError,
} from "./todos/fossaApi";
import { detectCurrentGitBranch } from "./todos/gitBranch";
import {
  compareVersions,
  isValidComponentVersion,
  versionRelationship,
} from "./todos/componentVersions";
import {
  type ConfigService,
  VIEW_MODES,
  type ViewMode,
  viewModeLabel,
} from "./todos/configService";
import { TodoRootRegistry, type RootContext, type TodoRootDescriptor } from "./todos/rootRegistry";
import type { FilterService } from "./todos/filterService";
import { LinkService } from "./todos/linkService";
import { readScannerBranches } from "./todos/scanningBranches";
import {
  canonicalSonarScope,
  sonarProjectFromScope,
  type FindingChanges,
  readScanningProvenance,
  type ScanEvidence,
  type ScanningProvenance,
  SONAR_SCOPE_PREFIX,
} from "./todos/scanningSnapshot";
import type { SkillManager, SkillStatus } from "./todos/skillManager";
import { StatusService } from "./todos/statusService";
import { buildCollisionReconcileContext, findTodoCollisions } from "./todos/todoCollisions";
import {
  buildFileName,
  getTodoSource,
  matchesTodoScope,
  SCANNING_SOURCES,
  SCANNING_SOURCE_LABEL,
  type ScanningSource,
  TERMINAL_STATUSES,
  TODO_PRIORITIES,
  TODO_STATUSES,
  type Todo,
  type TodoPriority,
  type TodoStatus,
  type TodoViewScope,
} from "./todos/todoModel";
import type { TodoRepository } from "./todos/todoRepository";
import { getTreeNodeKey, type TreeNode } from "./todos/todoTreeProvider";

/** Hardcoded FOSSA API server. Tokens are stored per project locator in
 * VS Code SecretStorage and never in workspace settings. */
const FOSSA_SERVER = "https://app.fossa.com";

/** Bounded page size for the repository-title fallback discovery query. */
const FOSSA_TITLE_DISCOVERY_COUNT = 25;

const exec = promisify(execFile);

/** Minimal structural interface for the tree provider used by commands.
 * `refresh()` is always required; collapse/expand are optional so providers
 * that cannot route a node to their own state can be detected and skipped. */
export interface RefreshableTreeProvider {
  refresh(): void;
  getActiveFilter?(): FilterService | undefined;
  collapse?(node: unknown): void;
  expand?(node: unknown): void;
}

export interface CommandServices {
  config: ConfigService;
  repository: TodoRepository;
  rootRegistry?: TodoRootRegistry;
  filter: FilterService;
  status: StatusService;
  links: LinkService;
  skill: SkillManager;
  canvas: CanvasManager;
  canvasViewer: CanvasViewer;
  busy: BusyIndicator;
  treeProvider: RefreshableTreeProvider;
  boardViewProvider: BoardViewProvider;
  scanning?: Pick<CommandServices, "filter" | "treeProvider" | "boardViewProvider">;
}

type Register = (command: string, callback: (...args: any[]) => any) => void;

export function registerCommands(
  context: vscode.ExtensionContext,
  services: CommandServices,
): void {
  const registry = services.rootRegistry ?? new TodoRootRegistry(services.config, context.workspaceState);
  const register: Register = (command, callback) => {
    context.subscriptions.push(vscode.commands.registerCommand(command, callback));
  };
  const { busy } = services;

  registerLoadingCommands(register);
  registerFilterCommands(register, services, busy);
  registerBoardCommands(register, services, busy);
  registerTodoCommands(register, services, registry, busy);
  registerConfigCommands(register, services, registry);
  registerManualRootCommands(register, services, registry);
  registerSkillCommands(register, services, busy);
  registerTreeCommands(register, services);
  register(Command.ToggleTreeMode, async () => {
    const current = registry.getMode();
    const next = current === "single" ? "multi" : "single";
    registry.setMode(next);
    await vscode.window.showInformationMessage(
      `Agendo: Tree mode is now ${next}.`,
    );
  });
  register(Command.FocusCollision, async (arg: unknown) => {
    await services.repository.refresh();
    const todo = resolveTodo(arg);
    const context = arg as { todoId?: unknown; collisionSource?: unknown } | undefined;
    const collision = findTodoCollisions(services.repository.getTodos()).find((group) =>
      todo
        ? group.todos.some((candidate) => candidate.uri.toString() === todo.uri.toString())
        : group.id === context?.todoId &&
          (!context?.collisionSource || group.source === context.collisionSource),
    );
    if (!collision) {
      return;
    }
    const target = collision.source === "todo" ? services : services.scanning;
    if (!target) {
      return;
    }
    await target.filter.set({ collision: { id: collision.id, source: collision.source } });
    await updateFilterContexts(
      target.filter,
      collision.source === "todo" ? "agendo" : "agendo.codeScanning",
    );
    target.treeProvider.refresh();
    target.boardViewProvider.refresh();
  });
  register(Command.CopyCollisionContext, async (arg: unknown) => {
    await services.repository.refresh();
    const todo = resolveTodo(arg);
    const todoId = (arg as { todoId?: unknown } | undefined)?.todoId;
    const collisions = findTodoCollisions(services.repository.getTodos()).filter((collision) => {
      if (todo) {
        return collision.todos.some(
          (candidate) => candidate.uri.toString() === todo.uri.toString(),
        );
      }
      return typeof todoId !== "string" || collision.id === todoId;
    });
    if (!collisions.length) {
      vscode.window.showInformationMessage("No duplicate todo IDs detected for this selection.");
      return;
    }
    await vscode.env.clipboard.writeText(
      buildCollisionReconcileContext(collisions, services.config.root),
    );
    vscode.window.showInformationMessage(
      `Copied reconciliation context for ${collisions.length} ID collision(s).`,
    );
  });
  register(Command.CopyAccomplishmentsContext, async () => {
    await services.repository.refresh();
    const todos = services.repository.getTodos();
    const filter = await promptAccomplishmentsFilter();
    const packet = buildAccomplishmentsPacket(todos, filter);
    await vscode.env.clipboard.writeText(packet.text);
    const omittedSuffix = packet.omittedCount > 0 ? `, ${packet.omittedCount} omitted` : "";
    vscode.window.showInformationMessage(
      `Copied accomplishments context: ${packet.matched} completed todo(s), ${packet.included.length} included${omittedSuffix}.`,
    );
  });
  if (services.scanning) {
    const scanningServices = { ...services, ...services.scanning };
    registerFilterCommands(register, scanningServices, busy, "code-scanning");
    registerBoardCommands(register, scanningServices, busy, "code-scanning");
    register(Command.CodeScanningToggleSortDate, async () => {
      await set(Settings.CodeScanningSortByDate, !get<boolean>(Settings.CodeScanningSortByDate));
      scanningServices.treeProvider.refresh();
    });
  }
  let scanning = false;
  register(Command.ImportCodeScanning, async () => {
    if (scanning) {
      return;
    }
    scanning = true;
    try {
      try {
        await runCodeScanningImport(context, services);
      } finally {
        await services.repository.refresh();
      }
    } catch (error) {
      vscode.window.showErrorMessage(
        `Code-scanning import failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    } finally {
      scanning = false;
    }
  });
  register(Command.ForgetScanningCredential, async () => {
    const provider = await vscode.window.showQuickPick(
      [
        { label: "SonarQube", value: "sonarqube" },
        { label: "FOSSA", value: "fossa" },
      ],
      { title: "Forget a saved scanner credential" },
    );
    if (!provider) return;
    const identifier = await vscode.window.showInputBox({
      title: provider.value === "sonarqube" ? "SonarQube server" : "FOSSA project locator",
      prompt: provider.value === "sonarqube"
        ? "Enter the exact server URL used when saving the token"
        : "Enter the exact FOSSA project locator used when saving the token",
      ignoreFocusOut: true,
      validateInput: (value) => {
        if (!value.trim()) return "An identifier is required.";
        if (provider.value === "sonarqube") {
          try {
            validateSonarUrl(value.trim());
          } catch {
            return "Enter a valid HTTPS SonarQube server URL.";
          }
        }
        return undefined;
      },
    });
    if (identifier === undefined) return;
    const normalizedIdentifier = identifier.trim();
    const key = provider.value === "sonarqube"
      ? `agendo.sonarqube:${validateSonarUrl(normalizedIdentifier).toString()}`
      : `agendo.fossa:${normalizedIdentifier}`;
    const confirmation = await vscode.window.showWarningMessage(
      provider.value === "sonarqube"
        ? "Forget the saved Agendo SonarQube token for this server? Other workspaces using it will also need to authenticate again. This does not revoke the token or remove imported findings."
        : "Forget the saved Agendo FOSSA token for this project? Other workspaces using it will also need to authenticate again. This does not revoke the token or remove imported findings.",
      { modal: true },
      "Forget credential",
    );
    if (confirmation !== "Forget credential") return;
    try {
      const existed = await context.secrets.get(key);
      await context.secrets.delete(key);
      await vscode.window.showInformationMessage(
        existed
          ? "The selected Agendo scanner credential was forgotten. Provider access and imported findings are unchanged."
          : "No saved Agendo credential existed for that identifier. Provider access and imported findings are unchanged.",
      );
    } catch {
      await vscode.window.showErrorMessage(
        "Agendo could not update VS Code SecretStorage. No provider credential or imported finding was changed.",
      );
    }
  });
  register(Command.RefreshScanningTodo, async (arg: unknown) => {
    if (scanning) {
      return;
    }
    scanning = true;
    try {
      await runScanningTodoRefresh(context, services, arg);
    } catch (error) {
      vscode.window.showErrorMessage(
        `Scanner refresh failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      );
    } finally {
      scanning = false;
    }
  });
  async function prepareMcpServer(): Promise<string | undefined> {
    try {
      return await installMcpServer(context);
    } catch (error) {
      void vscode.window.showErrorMessage(
        `Could not prepare the Agendo MCP server: ${String(error)}`,
      );
      return undefined;
    }
  }

  register(Command.ShowMcpConfig, async () => {
    const serverPath = await prepareMcpServer();
    if (!serverPath) return;
    // Generic MCP client configuration shape: no workspace, socket, or PID
    // values are needed; the server discovers the matching VS Code diagnostics
    // bridge from the client's working directory and inherited environment.
    const mcpConfig = {
      mcpServers: {
        agendo: {
          command: "node",
          args: [serverPath],
          description: "Agendo todo management",
        },
      },
    };
    const json = JSON.stringify(mcpConfig, null, 2);
    const doc = await vscode.workspace.openTextDocument({
      content: json,
      language: "json",
    });
    vscode.window.showTextDocument(doc, { preview: false });
    await vscode.window.showInformationMessage(
      "The server bundle was prepared at its stable path; no client settings or process were changed. The Agendo MCP bridge is off by default. Enable agendo.mcp.problems.enabled in User Settings before using live workspace discovery, diagnostics, or scanner refresh.",
    );
  });
  register(Command.ShowKiloMcpConfig, async () => {
    const serverPath = await prepareMcpServer();
    if (!serverPath) return;
    // Kilo-compatible shape: Kilo supplies the launching window's identity
    // automatically through the inherited KILO_PARENT_PID environment variable.
    const mcpConfig = {
      mcp: {
        agendo: {
          type: "local",
          command: ["node", serverPath],
          enabled: true,
          description: "Agendo todo management and diagnostics",
        },
      },
    };
    const json = JSON.stringify(mcpConfig, null, 2);
    const doc = await vscode.workspace.openTextDocument({
      content: json,
      language: "json",
    });
    await vscode.window.showTextDocument(doc, { preview: false });
    void vscode.window.showInformationMessage(
      "Use this entry in Kilo's user-level configuration, not project config. No client settings or process were changed. The Agendo MCP bridge is off by default; enable agendo.mcp.problems.enabled in VS Code User Settings before using live workspace discovery, diagnostics, or scanner refresh.",
    );
  });
}

async function runCodeScanningImport(
  context: vscode.ExtensionContext,
  services: CommandServices,
): Promise<void> {
  const workspace = getCodeScanningWorkspace(services);
  if (!workspace) return;
  const source = await chooseScanningSource();
  if (!source) return;
  const savedConfig = readSavedScanningImport(context, services, workspace, source.source);
  const selection = await chooseScanningImport(context, workspace, source, savedConfig.value);
  if (!selection) return;
  await runScanningImport(context, services, workspace, savedConfig.key, selection);
}

type SavedScanningImport = {
  source: ScanningSource;
  branch?: string;
  grouping: "file" | "rule" | "finding" | "package";
  sonar?: { server: string; project: string; cli: boolean };
  fossa?: { project: string };
};

type ScanningImportSource = { label: string; source: ScanningSource };
type FossaSettings = { project: string; token: string };
type ScanningSelection = {
  source: ScanningImportSource;
  sonar?: Awaited<ReturnType<typeof promptSonarQubeSettings>>;
  fossa?: FossaSettings;
  branch: { label: string; branch?: string };
  grouping: { label: string; grouping: SavedScanningImport["grouping"] };
};

function getCodeScanningWorkspace(
  services: CommandServices,
): vscode.WorkspaceFolder | undefined {
  const { config } = services;
  if (!vscode.workspace.isTrusted) {
    vscode.window.showWarningMessage(
      "Trust this workspace before importing code-scanning findings.",
    );
    return undefined;
  }
  const { path: rootPath, rootMode } = resolveActiveRoot(services.rootRegistry, config);
  if (rootMode === "manual") {
    vscode.window.showWarningMessage(
      "The active root is a manual todo directory with no associated workspace folder. " +
        "Code-scanning import operates on source-code workspaces; select a workspace folder root instead.",
    );
    return undefined;
  }
  if (!rootPath) {
    return undefined;
  }
  const workspace = { uri: vscode.Uri.file(rootPath) } as vscode.WorkspaceFolder;
  if (workspace.uri.scheme !== "file") {
    vscode.window.showWarningMessage(
      "Open a filesystem workspace before importing code-scanning findings.",
    );
    return undefined;
  }
  return workspace;
}

function readSavedScanningImport(
  context: vscode.ExtensionContext,
  services: CommandServices,
  workspace: vscode.WorkspaceFolder,
  source: SavedScanningImport["source"],
): { key: string; value?: SavedScanningImport } {
  const normalizedWorkspacePath = path
    .resolve(workspace.uri.fsPath)
    .split("\\")
    .join("/");
  let normalizedRootId = normalizedWorkspacePath;
  while (normalizedRootId.endsWith("/") && normalizedRootId.length > 1) {
    normalizedRootId = normalizedRootId.slice(0, -1);
  }
  const rootId =
    services.rootRegistry?.getActiveRoot()?.id ??
    (normalizedRootId || "/");
  return readSavedScanningImportForRoot(context, rootId, source);
}

function readSavedScanningImportForRoot(
  context: vscode.ExtensionContext,
  rootId: string,
  source: SavedScanningImport["source"],
): { key: string; value?: SavedScanningImport } {
  const legacyKey = legacySavedScanningImportKey(rootId);
  const key = savedScanningImportKey(rootId, source);
  const saved = validateSavedScanningImport(context.workspaceState.get<unknown>(key));
  const legacy = validateSavedScanningImport(context.workspaceState.get<unknown>(legacyKey));
  if (saved?.source === source) return { key, value: saved };
  return { key, value: legacy?.source === source ? legacy : undefined };
}

function validateSavedScanningImport(value: unknown): SavedScanningImport | undefined {
  if (!value || typeof value !== "object") return undefined;
  const candidate = value as Partial<SavedScanningImport>;
  if (
    !SCANNING_SOURCES.includes(candidate.source as ScanningSource) ||
    !["file", "rule", "finding", "package"].includes(candidate.grouping as string) ||
    (candidate.branch !== undefined && typeof candidate.branch !== "string") ||
    (candidate.source === "sonarqube" &&
      (!candidate.sonar || typeof candidate.sonar.server !== "string" ||
        typeof candidate.sonar.project !== "string" || !candidate.sonar.project.trim() ||
        typeof candidate.sonar.cli !== "boolean" ||
        !isValidSavedSonarServer(candidate.sonar.server))) ||
    (candidate.source === "fossa" &&
      (!candidate.fossa || typeof candidate.fossa.project !== "string" || !candidate.fossa.project.trim())) ||
    (candidate.grouping === "package" && candidate.source !== "fossa")
  ) return undefined;
  return candidate as SavedScanningImport;
}

function isValidSavedSonarServer(server: string): boolean {
  try {
    validateSonarUrl(server);
    return true;
  } catch {
    return false;
  }
}

async function chooseScanningImport(
  context: vscode.ExtensionContext,
  workspace: vscode.WorkspaceFolder,
  source: ScanningImportSource,
  saved?: SavedScanningImport,
): Promise<ScanningSelection | undefined> {
  let reuse = false;
  if (saved) {
    const mode = await vscode.window.showQuickPick(
      [
        {
          label: "Use last configuration",
          description: `${saved.branch ?? "Default branch"} · by ${saved.grouping}`,
          detail: saved.sonar ? `${saved.sonar.project} · ${saved.sonar.server}` : undefined,
          reuse: true,
        },
        { label: "Choose configuration", reuse: false },
      ],
      { title: `${source.label} import configuration` },
    );
    if (!mode) return undefined;
    reuse = mode.reuse;
  }
  const sonar = await chooseScanningSonar(context, workspace, source, reuse, saved);
  if (source.source === "sonarqube" && !sonar) return undefined;
  const fossa = await chooseScanningFossa(context, workspace, source, reuse, saved);
  if (source.source === "fossa" && !fossa) return undefined;
  const branches = await loadScanningBranches(workspace, source, sonar, fossa);
  return chooseScanningBranchAndGrouping(source, branches, reuse, saved, sonar, fossa);
}

async function chooseScanningSource(): Promise<ScanningImportSource | undefined> {
  return vscode.window.showQuickPick(
    [
      {
        label: "CodeQL",
        description: "GitHub code-scanning alerts (requires gh auth login)",
        source: "codeql" as const,
      },
      {
        label: "SonarQube",
        description: "Unresolved issues from a SonarQube project",
        source: "sonarqube" as const,
      },
      {
        label: "FOSSA",
        description: "License, vulnerability, and dependency-quality issues",
        source: "fossa" as const,
      },
    ],
    { placeHolder: "Import code-scanning todos from..." },
  );
}

async function chooseScanningBranchAndGrouping(
  source: ScanningImportSource,
  branches: Awaited<ReturnType<typeof fetchCodeQLBranches>>,
  reuse: boolean,
  saved: SavedScanningImport | undefined,
  sonar: ScanningSelection["sonar"],
  fossa: ScanningSelection["fossa"],
): Promise<ScanningSelection | undefined> {
  let branch = reuse && saved ? reuseScanningBranch(branches, saved, source) : undefined;
  branch ??= await promptScanningBranch(source, branches);
  if (!branch) return undefined;
  let grouping = reuse && saved ? reuseScanningGrouping(saved, source) : undefined;
  grouping ??= await promptScanningGrouping(source);
  if (!grouping) return undefined;
  return { source, sonar, fossa, branch, grouping };
}

async function chooseScanningSonar(
  context: vscode.ExtensionContext,
  workspace: vscode.WorkspaceFolder,
  source: ScanningImportSource,
  reuse: boolean,
  saved?: SavedScanningImport,
): Promise<Awaited<ReturnType<typeof promptSonarQubeSettings>> | undefined> {
  if (source.source !== "sonarqube") return undefined;
  if (!reuse || !saved?.sonar) return promptSonarQubeSettings(context, workspace.uri);
  try {
    return await promptSonarQubeSettings(context, workspace.uri, saved.sonar);
  } catch {
    // Saved CLI server/configuration may have gone stale since the last import.
    return promptSonarQubeSettings(context, workspace.uri);
  }
}

async function resolveReusedFossaProject(
  context: vscode.ExtensionContext,
  saved?: SavedScanningImport,
): Promise<FossaSettings | undefined> {
  const savedProject = saved?.fossa?.project;
  if (!savedProject) return undefined;
  const token = await promptFossaToken(context, `agendo.fossa:${savedProject}`);
  if (!token) return undefined;
  return { project: savedProject, token };
}

async function chooseScanningFossa(
  context: vscode.ExtensionContext,
  workspace: vscode.WorkspaceFolder,
  source: ScanningImportSource,
  reuse: boolean,
  saved?: SavedScanningImport,
): Promise<FossaSettings | undefined> {
  if (source.source !== "fossa") return undefined;

  // Saved configuration wins: reuse it verbatim without contacting FOSSA.
  if (reuse && saved?.fossa?.project) {
    return resolveReusedFossaProject(context, saved);
  }

  // Automatic discovery from the workspace git remote.
  const candidate = await deriveFossaLocatorCandidate(workspace);
  const token = await promptFossaToken(
    context,
    candidate ? `agendo.fossa:${candidate.locator}` : undefined,
  );
  if (!token) return undefined;

  if (candidate) {
    const exact = await discoverFossaProject(context, candidate.locator, token);
    if (exact) return exact;

    // Zero exact matches: retry once with a bounded title search on the repo name.
    const byTitle = await discoverFossaProjectByTitle(candidate, token);
    if (byTitle) {
      const confirmed = await confirmFossaProject(context, byTitle.id, token);
      if (confirmed) return confirmed;
    }
  } else {
    vscode.window.showWarningMessage(
      "No GitHub remote was found for this workspace, so the FOSSA project could not be " +
        "discovered automatically. Enter the project locator manually to continue.",
    );
  }

  return promptFossaLocatorManually(context, token);
}

interface FossaLocatorCandidate {
  /** FOSSA locator, e.g. `git+github.com/owner/repo`. */
  locator: string;
  /** Repository name used for the bounded title fallback search. */
  title: string;
}

/**
 * Reads the workspace's `origin` remote with a fixed-argument git invocation
 * (no shell interpolation) and maps it to a FOSSA locator. Returns
 * `undefined` when the remote is missing, unreadable, or not on github.com;
 * the caller then falls back to manual locator entry.
 */
async function deriveFossaLocatorCandidate(
  workspace: vscode.WorkspaceFolder,
): Promise<FossaLocatorCandidate | undefined> {
  let stdout: string;
  try {
    ({ stdout } = await exec("git", ["remote", "get-url", "origin"], {
      cwd: workspace.uri.fsPath,
      timeout: 10_000,
    }));
  } catch {
    return undefined;
  }
  return parseGithubRemoteLocator(stdout.trim());
}

/** Parses a GitHub remote URL (HTTPS, SSH, or scp-style) into a FOSSA locator. */
function parseGithubRemoteLocator(remote: string): FossaLocatorCandidate | undefined {
  const value = remote.trim();
  if (!value) return undefined;
  let host: string | undefined;
  let path: string | undefined;
  const scp = /^(?:[^@/]+@)?([^:/]+):(.+)$/.exec(value);
  if (scp && !value.includes("://")) {
    host = scp[1];
    path = scp[2];
  } else {
    try {
      const url = new URL(value);
      host = url.hostname;
      path = url.pathname;
    } catch {
      return undefined;
    }
  }
  if (!host || !/^github\.com$/i.test(host)) return undefined;
  const parts = path
    .replace(/^\/+/, "")
    .replace(/\.git$/, "")
    .split("/")
    .filter(Boolean);
  if (parts.length !== 2) return undefined;
  const [owner, repo] = parts;
  if (!owner || !repo) return undefined;
  return { locator: `git+github.com/${owner}/${repo}`, title: repo };
}

/** Runs a discovery query, reporting failures as actionable manual fallback. */
async function runFossaDiscovery(
  options: Parameters<typeof discoverFossaProjects>[1],
): Promise<Awaited<ReturnType<typeof discoverFossaProjects>> | undefined> {
  try {
    return await discoverFossaProjects(FOSSA_SERVER, options);
  } catch (error) {
    vscode.window.showErrorMessage(
      `FOSSA project discovery failed: ${error instanceof Error ? error.message : String(error)}. ` +
        "Enter the project locator manually to continue.",
    );
    return undefined;
  }
}

async function discoverFossaProject(
  context: vscode.ExtensionContext,
  locator: string,
  token: string,
): Promise<FossaSettings | undefined> {
  const exact = await runFossaDiscovery({ token, locators: [locator] });
  if (!exact || exact.projects.length === 0) return undefined;

  const chosen =
    exact.projects.length === 1 ? exact.projects[0] : await selectDiscoveredFossaProject(exact.projects);
  if (!chosen) return undefined;

  return confirmFossaProject(context, chosen.id, token);
}

/** Confirms the server-returned canonical id resolves before it is persisted. */
async function confirmFossaProject(
  context: vscode.ExtensionContext,
  locator: string,
  token: string,
): Promise<FossaSettings | undefined> {
  try {
    const metadata = await fetchFossaProjectMetadata(FOSSA_SERVER, locator, token);
    if (metadata.locator !== locator) {
      vscode.window.showErrorMessage(
        `FOSSA returned project "${locator}" but its metadata reports "${metadata.locator}". ` +
          "Enter the project locator manually to continue.",
      );
      return undefined;
    }
  } catch (error) {
    vscode.window.showErrorMessage(
      `Could not confirm FOSSA project "${locator}": ` +
        `${error instanceof Error ? error.message : String(error)}. ` +
        "Enter the project locator manually to continue.",
    );
    return undefined;
  }
  await context.secrets.store(`agendo.fossa:${locator}`, token);
  return { project: locator, token };
}

/** Zero exact matches: retry once with a bounded title search on the repo name. */
async function discoverFossaProjectByTitle(
  candidate: FossaLocatorCandidate,
  token: string,
): Promise<FossaDiscoveredProject | undefined> {
  const result = await runFossaDiscovery({
    token,
    title: candidate.title,
    count: FOSSA_TITLE_DISCOVERY_COUNT,
  });
  if (!result) return undefined;
  if (result.projects.length === 0) {
    vscode.window.showWarningMessage(
      `No FOSSA project matches "${candidate.locator}" or a title search for ` +
        `"${candidate.title}". Enter the project locator manually to continue.`,
    );
    return undefined;
  }
  // A title is a weaker match than the exact git locator; require confirmation
  // even when only one result currently matches the repository name.
  return selectDiscoveredFossaProject(result.projects);
}

/** Never silently picks between multiple matches; the user must choose. */
async function selectDiscoveredFossaProject(
  projects: readonly FossaDiscoveredProject[],
): Promise<FossaDiscoveredProject | undefined> {
  const picked = await vscode.window.showQuickPick(
    projects.map((project) => ({
      label: project.title || project.id,
      description: project.id,
      detail: project.url,
      project,
    })),
    {
      title: "Select the FOSSA project",
      placeHolder: `${projects.length} projects matched; choose one to import`,
    },
  );
  return picked?.project;
}

async function promptFossaToken(
  context: vscode.ExtensionContext,
  secretKey: string | undefined,
): Promise<string | undefined> {
  const savedToken = secretKey ? await context.secrets.get(secretKey) : undefined;
  const tokenInput = await vscode.window.showInputBox({
    title: "FOSSA authentication",
    prompt: savedToken
      ? "FOSSA API token (leave blank to reuse saved token)"
      : "FOSSA API token (stored securely in VS Code)",
    password: true,
    ignoreFocusOut: true,
  });
  if (tokenInput === undefined) return undefined;
  const token = tokenInput.trim() || savedToken;
  if (!token) {
    vscode.window.showWarningMessage("A FOSSA API token is required to read project findings.");
    return undefined;
  }
  if (secretKey) await context.secrets.store(secretKey, token);
  return token;
}

/** Manual locator entry, used when discovery cannot produce a unique match. */
async function promptFossaLocatorManually(
  context: vscode.ExtensionContext,
  token: string,
): Promise<FossaSettings | undefined> {
  const projectInput = await vscode.window.showInputBox({
    title: "FOSSA project",
    prompt: "Project locator (for example git+github.com/owner/repo)",
    value: "",
    ignoreFocusOut: true,
    validateInput: (value) => {
      const trimmed = value.trim();
      if (!trimmed) return "Enter a FOSSA project locator.";
      if (/\s/.test(trimmed)) return "Project locators cannot contain whitespace.";
      return undefined;
    },
  });
  if (projectInput === undefined) return undefined;
  const project = projectInput.trim();
  await context.secrets.store(`agendo.fossa:${project}`, token);
  return { project, token };
}

async function loadScanningBranches(
  workspace: vscode.WorkspaceFolder,
  source: ScanningImportSource,
  sonar: ScanningSelection["sonar"],
  fossa: ScanningSelection["fossa"],
) {
  return vscode.window.withProgress(
    {
      location: vscode.ProgressLocation.Notification,
      title: `Loading ${source.label} branches...`,
    },
    async () => {
      if (source.source === "codeql") return fetchCodeQLBranches(workspace.uri.fsPath);
      if (source.source === "sonarqube") {
        if (!sonar) throw new Error("SonarQube settings are missing.");
        return sonar.cli
          ? fetchSonarQubeCliBranches(workspace.uri.fsPath, sonar.server, sonar.project)
          : fetchSonarQubeBranches(sonar.server, sonar.project, sonar.token);
      }
      if (!fossa) throw new Error("FOSSA settings are missing.");
      const metadata = await fetchFossaProjectMetadata(
        "https://app.fossa.com",
        fossa.project,
        fossa.token,
      );
      const branches = [...new Set([metadata.defaultBranch, ...metadata.trackingBranches])];
      return { defaultBranch: metadata.defaultBranch, branches };
    },
  );
}

function reuseScanningBranch(
  branches: Awaited<ReturnType<typeof loadScanningBranches>>,
  saved: SavedScanningImport,
  source: ScanningImportSource,
): ScanningSelection["branch"] | undefined {
  const selected = source.source === "fossa" ? saved.branch ?? branches.defaultBranch : saved.branch;
  if (selected !== undefined && !branches.branches.includes(selected)) return undefined;
  return {
    label: selected ?? `${branches.defaultBranch} (default)`,
    branch: selected,
  };
}

async function promptScanningBranch(
  source: ScanningImportSource,
  branches: Awaited<ReturnType<typeof loadScanningBranches>>,
): Promise<ScanningSelection["branch"] | undefined> {
  return vscode.window.showQuickPick(
    [
      {
        label: `${branches.defaultBranch} (default)`,
        description: "Use the scanner's default branch",
        branch: source.source === "fossa" ? branches.defaultBranch : undefined,
      },
      ...branches.branches
        .filter((branch) => branch !== branches.defaultBranch)
        .sort((a, b) => a.localeCompare(b))
        .map((branch) => ({ label: branch, branch })),
    ],
    {
      title: `Select ${source.label} branch`,
      placeHolder: `Choose the branch to import from; default is ${branches.defaultBranch}`,
      },
    );
}

function reuseScanningGrouping(
  saved: SavedScanningImport,
  source: ScanningImportSource,
): ScanningSelection["grouping"] | undefined {
  if (!["file", "rule", "finding", "package"].includes(saved.grouping)) return undefined;
  if (saved.grouping === "package" && source.source !== "fossa") return undefined;
  if (saved.grouping === "file" && source.source === "fossa") return undefined;
  return { label: `By ${saved.grouping}`, grouping: saved.grouping };
}

async function promptScanningGrouping(
  source: ScanningImportSource,
): Promise<ScanningSelection["grouping"] | undefined> {
  const options = source.source === "fossa"
    ? [
        {
          label: "By package (default)",
          description: "One todo per affected dependency package",
          detail: "Keep findings for each dependency version together.",
          grouping: "package" as const,
        },
        {
          label: "By issue type",
          description: "One todo per FOSSA issue type",
          detail: "Review related license, vulnerability, or quality findings together.",
          grouping: "rule" as const,
        },
        {
          label: "By individual issue",
          description: "One todo per FOSSA issue",
          detail: "Track each finding independently.",
          grouping: "finding" as const,
        },
      ]
    : [
        {
          label: "By file (default)",
          description: "One todo per affected file",
          detail: "Keep related changes together, with separate context for each rule.",
          grouping: "file" as const,
        },
        {
          label: "By rule/type",
          description: "One todo per rule across files",
          detail: "Review or resolve the same kind of issue across the project.",
          grouping: "rule" as const,
        },
        {
          label: "By individual issue",
          description: "One todo per scanner issue or alert",
          detail: "Track each finding independently, including multiple findings on the same line.",
          grouping: "finding" as const,
        },
      ];
  return vscode.window.showQuickPick<
    { label: string; description: string; detail: string; grouping: ScanningSelection["grouping"]["grouping"] }
  >(
    options,
    {
      title: "Group imported findings",
      placeHolder: source.source === "fossa"
        ? "Default: by package. Changing grouping creates separate todos; previous imports remain."
        : "Default: by file. Changing grouping creates separate todos; previous imports remain.",
      },
  );
}

async function executeScanningImport(
  config: ConfigService,
  repository: TodoRepository,
  workspace: vscode.WorkspaceFolder,
  selection: ScanningSelection,
  reportProgress?: (message: string) => void,
  isCancellationRequested?: () => boolean,
): Promise<{
  scan: NonNullable<Awaited<ReturnType<typeof loadScanningFindings>>>;
  result: Awaited<ReturnType<typeof importScanningFindings>>;
}> {
  const { source, sonar, fossa, branch, grouping } = selection;
  const scan = await loadScanningFindings(
    repository,
    workspace,
    source,
    sonar,
    fossa,
    branch.branch,
    { reportProgress, grouping: grouping.grouping },
  );
  if (!scan) {
    throw new ScanningImportError(
      "scanner_failed",
      "The scanner did not return results for the saved configuration.",
    );
  }
  if (isCancellationRequested?.()) {
    throw new ScanningImportCancelledError();
  }
  reportProgress?.("Preparing findings…");
  const result = await importScanningFindings(
    config,
    repository,
    source.source,
    scan.scope,
    scan.findings,
    grouping.grouping,
    {
      branch: branch.branch,
      revision: scan.revision,
      analyzedAt: scan.analyzedAt,
      analysisBranch: scan.analysisBranch,
      ...(scan.scanEvidence ? { scan: scan.scanEvidence } : {}),
      ...(scan.incomplete ? { incomplete: true } : {}),
      isCancellationRequested,
      onWriting: () => reportProgress?.("Writing todos…"),
      onProgress: ({ completed, total, label }) => {
        reportProgress?.(
          total === 0
            ? "No findings to import"
            : `Preparing groups: ${completed}/${total} · ${label}`,
        );
      },
    },
  );
  return { scan, result };
}

function savedScanningImportFromSelection(selection: ScanningSelection): SavedScanningImport {
  const { source, sonar, fossa, branch, grouping } = selection;
  return {
    source: source.source,
    branch: branch.branch,
    grouping: grouping.grouping,
    ...(sonar ? { sonar: { server: sonar.server, project: sonar.project, cli: sonar.cli } } : {}),
    ...(fossa ? { fossa: { project: fossa.project } } : {}),
  };
}

async function runScanningImport(
  context: vscode.ExtensionContext,
  services: CommandServices,
  workspace: vscode.WorkspaceFolder,
  configKey: string,
  selection: ScanningSelection,
): Promise<void> {
  const { config, repository } = services;
  const { source, branch, grouping } = selection;
  await vscode.window.withProgress(
    { location: vscode.ProgressLocation.Notification, title: `Importing ${source.label} todos...` },
    async (progress, token) => {
      let execution: Awaited<ReturnType<typeof executeScanningImport>>;
      try {
        execution = await executeScanningImport(
          config,
          repository,
          workspace,
          selection,
          (message) => progress.report({ message }),
          () => token.isCancellationRequested,
        );
      } catch (error) {
        if (!(error instanceof ScanningImportCancelledError)) throw error;
        vscode.window.showInformationMessage(`${source.label} import cancelled before any todos were written.`);
        return;
      }
      const { scan, result } = execution;
      vscode.window.showInformationMessage(
        `${source.label} (${branch.label}, ${grouping.label}): ${result.created} todos created, ${result.updated} updated from ${scan.findings.length} findings.` +
          (scan.ignored ? ` ${scan.ignored} ignored in FOSSA are included for review, not marked fixed.` : "") +
          (scan.message ? ` ${scan.message}` : "") +
          (result.autoBacklogged ? ` ${result.autoBacklogged} auto-backlogged,` : "") +
          ` ${result.autoCompleted} completed, ${result.reopened} reopened, ${result.reviewRequired.length} need review.`,
      );
      await context.workspaceState.update(
        configKey,
        savedScanningImportFromSelection(selection),
      );
    },
  );
}

const MAX_MCP_SCANNING_OUTCOMES = 1000;

function canonicalWorkspacePath(value: string): string {
  const resolved = path.resolve(value);
  return process.platform === "win32" ? resolved.toLocaleLowerCase("en-US") : resolved;
}

function selectionFromSavedConfig(
  saved: SavedScanningImport,
  context: vscode.ExtensionContext,
): Promise<ScanningSelection> {
  return (async () => {
    let sonar: ScanningSelection["sonar"];
    if (saved.sonar) {
      const token = saved.sonar.cli
        ? ""
        : await context.secrets.get(`agendo.sonarqube:${saved.sonar.server}`);
      if (!saved.sonar.cli && !token) {
        throw new ScanningImportError(
          "auth_required",
          "SonarQube credentials are unavailable in VS Code SecretStorage.",
        );
      }
      sonar = { ...saved.sonar, token: token ?? "" };
    }

    let fossa: ScanningSelection["fossa"];
    if (saved.fossa) {
      const token = await context.secrets.get(`agendo.fossa:${saved.fossa.project}`);
      if (!token) {
        throw new ScanningImportError(
          "auth_required",
          "FOSSA credentials are unavailable in VS Code SecretStorage.",
        );
      }
      fossa = { ...saved.fossa, token };
    }

    const source = { source: saved.source, label: SCANNING_SOURCE_LABEL[saved.source] };
    const groupingLabel = saved.grouping;
    return {
      source,
      ...(sonar ? { sonar } : {}),
      ...(fossa ? { fossa } : {}),
      branch: {
        label: saved.branch ?? "Default branch",
        branch: saved.branch,
      },
      grouping: { label: groupingLabel, grouping: saved.grouping },
    };
  })();
}

/** Per-source authoritative evidence for whether the scanner has an applicable
 * analysis for a branch. Only `not_analyzed` triggers the saved-config
 * fallback; `unknown` (auth, network, 5xx, malformed response) propagates as
 * `scanner_failed` so an infrastructure error never silently falls back. */
async function checkBranchEvidence(
  source: ScanningSource,
  workspacePath: string,
  branch: string,
  selection: ScanningSelection,
): Promise<"analyzed" | "not_analyzed" | "unknown"> {
  if (source === "fossa") {
    if (!selection.fossa) return "unknown";
    try {
      await fetchFossaProjectMetadata(
        FOSSA_SERVER,
        selection.fossa.project,
        selection.fossa.token,
        undefined,
        branch,
      );
      return "analyzed";
    } catch (error) {
      if (error instanceof FossaBranchUnavailableError) return "not_analyzed";
      return "unknown";
    }
  }
  if (source === "codeql") {
    try {
      return await fetchCodeQLBranchAnalysisStatus(workspacePath, branch);
    } catch {
      // Repository discovery, gh auth, and transport failures are not evidence
      // that the branch has no analysis. Let the caller fail closed as a
      // scanner error instead of falling back to the saved branch.
      return "unknown";
    }
  }
  // sonarqube: the project-branches list is the only authoritative per-branch
  // signal available (CE exposes the main branch; EE exposes configured
  // long-term branches). CLI configs route through the sonar CLI.
  if (!selection.sonar) return "unknown";
  try {
    const branches = selection.sonar.cli
      ? await fetchSonarQubeCliBranches(workspacePath, selection.sonar.server, selection.sonar.project)
      : await fetchSonarQubeBranches(
          selection.sonar.server,
          selection.sonar.project,
          selection.sonar.token,
        );
    return branches.branches.includes(branch) ? "analyzed" : "not_analyzed";
  } catch {
    return "unknown";
  }
}

async function selectMcpImportBranch(
  source: ScanningSource,
  workspacePath: string,
  savedBranch: string | undefined,
  savedSelection: ScanningSelection,
): Promise<{
  selection: ScanningSelection;
  branchFallback?: ScanningImportBranchFallback;
}> {
  const currentBranch = await detectCurrentGitBranch(workspacePath);
  if (currentBranch === undefined) {
    return {
      selection: savedSelection,
      branchFallback: {
        usedBranch: savedBranch,
        reason:
          "Could not determine the workspace's current Git branch; the saved import configuration was used.",
        code: "branch_detection_unavailable",
      },
    };
  }
  if (currentBranch === savedBranch) return { selection: savedSelection };

  const evidence = await checkBranchEvidence(source, workspacePath, currentBranch, savedSelection);
  if (evidence === "analyzed") {
    return {
      selection: { ...savedSelection, branch: { label: currentBranch, branch: currentBranch } },
    };
  }
  if (evidence === "not_analyzed") {
    return {
      selection: savedSelection,
      branchFallback: {
        requestedBranch: currentBranch,
        usedBranch: savedBranch,
        reason: `The scanner has no analysis for branch "${currentBranch}"; the saved import configuration was used.`,
        code: "scanner_branch_not_analyzed",
      },
    };
  }
  throw new ScanningImportError(
    "scanner_failed",
    "Scanner import failed; verify saved configuration and authentication, then retry.",
  );
}

/**
 * Headless MCP entrypoint. The caller supplies only a source and the resolved
 * registered workspace root; configuration and credentials are read from the
 * extension's root-scoped workspaceState and SecretStorage. No UI prompts or
 * dialogs are used.
 *
 * Current-branch-first: the workspace's current Git branch is tried when the
 * scanner confirms an applicable analysis exists. Branch-unavailability
 * evidence (FOSSA typed error, CodeQL empty analyses, SonarQube branch not
 * listed) falls back to the root's saved configuration with a structured
 * notice. Non-branch failures propagate unchanged.
 */
export async function runScanningImportForMcp(
  context: vscode.ExtensionContext,
  registry: TodoRootRegistry,
  request: ScanningImportMcpRequest,
): Promise<ScanningImportMcpResult> {
  if (!SCANNING_SOURCES.includes(request.source)) {
    throw new ScanningImportError("invalid_source", "Select a supported scanner source.");
  }
  if (!vscode.workspace.isTrusted) {
    throw new ScanningImportError(
      "untrusted_workspace",
      "Trust the workspace before importing scanner findings.",
    );
  }
  if (request.rootMode === "manual") {
    throw new ScanningImportError(
      "manual_root_not_supported",
      "Scanner imports require a registered source-code workspace, not a manual todo root.",
    );
  }
  if (
    request.rootMode !== "workspace" ||
    typeof request.workspaceRoot !== "string" ||
    !path.isAbsolute(request.workspaceRoot) ||
    request.workspaceRoot.length > 4096
  ) {
    throw new ScanningImportError("invalid_workspace", "Select a registered local workspace.");
  }
  const selectedPath = canonicalWorkspacePath(request.workspaceRoot);
  const descriptor = registry.getRoots().find((root) =>
    root.source === "workspace" &&
    root.folder?.uri.scheme === "file" &&
    canonicalWorkspacePath(root.folder.uri.fsPath) === selectedPath,
  );
  if (!descriptor?.folder) {
    throw new ScanningImportError(
      "root_not_found",
      "The selected workspace is not a registered Agendo workspace root.",
    );
  }

  const rootContext = registry.resolveContext(descriptor);
  const savedConfig = readSavedScanningImportForRoot(
    context,
    descriptor.id,
    request.source,
  );
  if (!savedConfig.value) {
    throw new ScanningImportError(
      "config_missing",
      `No saved ${request.source} import configuration exists for the selected workspace.`,
    );
  }

  const savedSelection = await selectionFromSavedConfig(savedConfig.value, context);
  const { selection, branchFallback } = await selectMcpImportBranch(
    request.source,
    descriptor.folder.uri.fsPath,
    savedConfig.value.branch,
    savedSelection,
  );

  let execution: Awaited<ReturnType<typeof executeScanningImport>>;
  try {
    execution = await executeScanningImport(
      rootContext.config,
      rootContext.repository,
      descriptor.folder,
      selection,
    );
  } catch (error) {
    if (error instanceof ScanningImportError) throw error;
    // Never reflect scanner URLs, remote error bodies, or other config-bearing
    // details through the IPC response.
    throw new ScanningImportError(
      "scanner_failed",
      "Scanner import failed; verify saved configuration and authentication, then retry.",
    );
  }

  // Persist the unchanged saved configuration; the current-branch selection is
  // never written back.
  await context.workspaceState.update(savedConfig.key, savedConfig.value);
  const { result } = execution;
  const outcomes = result.outcomes.slice(0, MAX_MCP_SCANNING_OUTCOMES);
  const usedBranch = selection.branch.branch;
  return {
    source: request.source,
    ...(usedBranch !== undefined ? { branch: usedBranch } : {}),
    ...(branchFallback ? { branchFallback } : {}),
    created: result.created,
    updated: result.updated,
    refreshed: result.refreshed,
    autoCompleted: result.autoCompleted,
    autoBacklogged: result.autoBacklogged,
    reopened: result.reopened,
    reviewRequiredCount: result.reviewRequired.length,
    todoCount: result.outcomes.length,
    outcomes,
    outcomesTruncated: outcomes.length < result.outcomes.length,
  };
}

async function loadScanningFindings(
  repository: TodoRepository,
  workspace: vscode.WorkspaceFolder,
  source: ScanningImportSource,
  sonar: ScanningSelection["sonar"],
  fossa: ScanningSelection["fossa"],
  branch: string | undefined,
  options: { reportProgress?: (message: string) => void; target?: string; grouping: SavedScanningImport["grouping"] },
): Promise<{
  scope: string;
  branch?: string;
  revision?: string;
  analysisBranch?: string;
  analyzedAt?: string;
  ignored?: number;
  message?: string;
  incomplete?: boolean;
  scanEvidence?: ScanEvidence;
  findings: Awaited<ReturnType<typeof fetchSonarQube>>["findings"];
} | undefined> {
  const { reportProgress, target, grouping } = options;
  if (source.source === "codeql") return fetchCodeQL(workspace.uri.fsPath, undefined, branch);
  if (source.source === "fossa") {
    if (!fossa) return undefined;
    const metadata = await fetchFossaProjectMetadata(
      "https://app.fossa.com",
      fossa.project,
      fossa.token,
      undefined,
      branch,
    );
    const revision = metadata.lastAnalyzedRevision;
    if (!revision) {
      throw new Error(`FOSSA has no analyzed revision for ${branch ?? metadata.defaultBranch}.`);
    }
    let scanEvidence: ScanEvidence | undefined;
    try {
      scanEvidence = await fetchFossaScanEvidence("https://app.fossa.com", {
        locator: fossa.project,
        revision,
        token: fossa.token,
      });
    } catch {
      // Fail closed: no verified scan evidence, so no absence-based clearance.
    }
    const scan = await fetchFossaFindings("https://app.fossa.com", {
      locator: fossa.project,
      revision,
      token: fossa.token,
      reportProgress,
      ...(scanEvidence ? { scanId: scanEvidence.scanId } : {}),
    });
    return {
      ...scan,
      branch,
      analysisBranch: branch ?? metadata.defaultBranch,
      ...(scanEvidence ? { scanEvidence } : {}),
    };
  }
  if (!sonar) return undefined;
  const tracked = await getTrackedSonarDuplications(
    repository, sonar.server, sonar.project, grouping, branch, target,
  );
  return sonar.cli
    ? fetchSonarQubeCli(workspace.uri.fsPath, sonar.server, sonar.project, undefined, branch, reportProgress, tracked)
    : fetchSonarQube(sonar.server, sonar.project, sonar.token, undefined, { branch, reportProgress, trackedDuplications: tracked });
}

async function resolveSonarServerAndProject(
  workspace: vscode.Uri,
  auth: { cli: boolean },
  defaults: { server: string; project: string },
  fixed?: { server?: string; project?: string },
): Promise<{ server: string; project: string } | undefined> {
  // A fixed server (legacy todo scope or saved import) pins the server and
  // aborts on a CLI mismatch before any further prompting. A fixed project
  // key pins the project; the server may still be prompted when no validated
  // fixed server is available.
  const fixedProject = fixed?.project;
  const fixedServer = fixed?.server ? validateSonarUrl(fixed.server).toString() : undefined;
  if (fixedServer && auth.cli) {
    const active = await sonarQubeCliServer(workspace.fsPath);
    if (active !== fixedServer) {
      throw new Error(
        `SonarQube CLI is connected to a different server (${active}). Log in to ${fixedServer} and retry.`,
      );
    }
  }
  let server: string;
  if (fixedServer) {
    server = fixedServer;
  } else if (auth.cli) {
    server = await sonarQubeCliServer(workspace.fsPath);
  } else {
    const input = await vscode.window.showInputBox({
      prompt: "SonarQube server URL",
        value:
          get<string>(Settings.SonarQubeUrl, vscode.workspace.getWorkspaceFolder(workspace)) ||
          defaults.server,
      validateInput: (value) => {
        try {
          validateSonarUrl(value);
          return undefined;
        } catch {
          return "Enter an HTTPS URL, or HTTP on loopback";
        }
      },
    });
    if (!input) {
      return undefined;
    }
    server = validateSonarUrl(input).toString();
  }
  const project =
    fixedProject ??
    (await vscode.window.showInputBox({
      prompt: `SonarQube project key (${server})`,
    value:
      get<string>(Settings.SonarQubeProjectKey, vscode.workspace.getWorkspaceFolder(workspace)) ||
      defaults.project,
      validateInput: (value) => (value.trim() ? undefined : "Enter the project key"),
    }));
  if (!project?.trim()) {
    return undefined;
  }
  return { server, project: project.trim() };
}

async function promptForSonarToken(
  saved: string | undefined,
  environmentToken: string | undefined,
): Promise<string | undefined> {
  let tokenPrompt: string;
  if (saved) {
    tokenPrompt = "SonarQube token (leave blank to reuse saved token)";
  } else if (environmentToken) {
    tokenPrompt = "SonarQube token (leave blank to import environment token into secure storage)";
  } else {
    tokenPrompt = "SonarQube user token (stored securely in VS Code)";
  }
  const tokenInput = await vscode.window.showInputBox({
    prompt: tokenPrompt,
    password: true,
    ignoreFocusOut: true,
  });
  if (tokenInput === undefined) {
    return undefined;
  }
  const token = tokenInput.trim() || saved || environmentToken;
  if (!token) {
    return undefined;
  }
  return token;
}

async function promptSonarQubeSettings(
  context: vscode.ExtensionContext,
  workspace: vscode.Uri,
  fixed?: { server?: string; project: string; cli?: boolean },
): Promise<{ server: string; project: string; token: string; cli: boolean } | undefined> {
  const defaults = await sonarQubeDefaults(workspace);
  const auth = fixed?.cli !== undefined
    ? { cli: fixed.cli }
    : await vscode.window.showQuickPick(
    [
      { label: "SonarQube CLI", description: "Reuse sonar auth login (no token entry)", cli: true },
      {
        label: "Direct token",
        description: "Use a saved, environment, or entered token",
        cli: false,
      },
    ],
    { placeHolder: "Choose SonarQube authentication" },
  );
  if (!auth) {
    return;
  }
  const resolved = await resolveSonarServerAndProject(workspace, auth, defaults, fixed);
  if (!resolved) {
    return undefined;
  }
  const { server, project } = resolved;
  if (auth.cli) {
    return { server, project, token: "", cli: true };
  }
  const secretKey = `agendo.sonarqube:${server}`;
  const saved = await context.secrets.get(secretKey);
  const environmentToken = sonarQubeEnvironmentToken(server, defaults);
  const token = await promptForSonarToken(saved, environmentToken);
  if (!token) {
    return undefined;
  }
  await context.secrets.store(secretKey, token);
  await set(Settings.SonarQubeUrl, server);
  await set(Settings.SonarQubeProjectKey, project);
  return { server, project, token, cli: false };
}

async function runScanningTodoRefresh(
  context: vscode.ExtensionContext,
  services: CommandServices,
  arg: unknown,
): Promise<void> {
  if (!vscode.workspace.isTrusted) {
    vscode.window.showWarningMessage("Trust this workspace before refreshing scanner todos.");
    return;
  }
  const registry = services.rootRegistry;
  if (arg === undefined && registry?.getActiveRoot()?.source === "manual") {
    vscode.window.showWarningMessage(
      "The active root is a manual todo directory with no associated workspace folder. " +
        "Scanner refresh operates on source-code workspaces; select a workspace folder root instead.",
    );
    return;
  }
  const todo = await selectTodoForRefresh(arg, services.repository);
  if (!todo) {
    return;
  }

  const target = resolveScannerRefreshTarget(services, todo);
  if (!target) {
    return;
  }

  const provenance = await readTodoScanningProvenance(todo);
  if (!provenance) {
    return;
  }

  if (provenance.source === "codeql") {
    await refreshCodeQLTodo(target.services, todo, provenance, target.workspace);
  } else if (provenance.source === "fossa") {
    await refreshFossaTodo(context, target.services, todo, provenance);
  } else {
    await refreshSonarTodo(context, target.services, todo, provenance, target.workspace);
  }

  // Keep the active-root board cache in sync without another disk scan. The
  // root-context repository performed the import refresh above.
  const rootContext = target.rootContext;
  if (rootContext && rootContext.descriptor.id === registry?.getActiveRootId()) {
    services.repository.copySnapshotFrom(rootContext.repository);
  }
}

interface ScannerRefreshTarget {
  services: CommandServices;
  workspace: vscode.WorkspaceFolder;
  rootContext?: RootContext;
}

async function selectTodoForRefresh(
  arg: unknown,
  repository: CommandServices["repository"],
): Promise<Todo | undefined> {
  const todos = repository.getTodos();
  const todo = resolveRefreshableTodo(arg, todos);
  if (todo || arg !== undefined) {
    return todo;
  }
  const scanningTodos = todos.filter((candidate) => matchesTodoScope(candidate, "code-scanning"));
  const picked = await vscode.window.showQuickPick(
    scanningTodos.map((candidate) => ({
      label: `${candidate.id} · ${candidate.title}`,
      description: `[${candidate.status}] ${candidate.folder}`,
      todo: candidate,
    })),
    { placeHolder: "Select an imported scanner todo to refresh" },
  );
  return picked?.todo;
}

function resolveScannerRefreshTarget(
  services: CommandServices,
  todo: Todo,
): ScannerRefreshTarget | undefined {
  const registry = services.rootRegistry;
  registry?.getContexts();
  const rootContext = registry?.resolveRootForTodo(todo);
  if (registry && !rootContext) {
    vscode.window.showErrorMessage(
      `Could not resolve the owning workspace root for ${todo.id}; refresh was cancelled.`,
    );
    return undefined;
  }

  let targetServices = services;
  let workspace: vscode.WorkspaceFolder;
  if (rootContext) {
    const descriptor = rootContext.descriptor;
    if (descriptor.source !== "workspace" || !descriptor.folder) {
      vscode.window.showWarningMessage(
        "The selected todo belongs to a manual todo directory with no associated workspace folder. " +
          "Scanner refresh operates on source-code workspaces.",
      );
      return undefined;
    }
    if (!descriptor.available) {
      vscode.window.showWarningMessage(
        `Workspace root ${descriptor.label} is not available on disk.`,
      );
      return undefined;
    }
    workspace = descriptor.folder;
    targetServices = {
      ...services,
      config: rootContext.config,
      repository: rootContext.repository,
    };
  } else {
    const { path: source, rootMode } = resolveActiveRoot(registry, services.config);
    if (rootMode === "manual") {
      vscode.window.showWarningMessage(
        "The active root is a manual todo directory with no associated workspace folder. " +
          "Scanner refresh operates on source-code workspaces; select a workspace folder root instead.",
      );
      return undefined;
    }
    if (!source) {
      return undefined;
    }
    workspace = { uri: vscode.Uri.file(source) } as vscode.WorkspaceFolder;
  }
  if (workspace.uri.scheme !== "file") {
    vscode.window.showWarningMessage(
      "Open a filesystem workspace before refreshing scanner todos.",
    );
    return undefined;
  }
  return { services: targetServices, workspace, rootContext };
}

async function readTodoScanningProvenance(todo: Todo): Promise<ScanningProvenance | undefined> {
  if (!getTodoSource(todo)) {
    vscode.window.showErrorMessage(`Todo ${todo.id} is not a scanner-imported todo.`);
    return undefined;
  }
  try {
    const bytes = await vscode.workspace.fs.readFile(todo.uri);
    const content = Buffer.from(bytes).toString("utf8");
    const provenance = readScanningProvenance(content);
    if (!provenance) {
      vscode.window.showErrorMessage(
        `Todo ${todo.id} has no scanner provenance. Re-import the original scope and grouping to update it.`,
      );
      return undefined;
    }
    const branches = readScannerBranches(content, provenance);
    if (!branches || branches.length < 2) return provenance;
    const selected = await vscode.window.showQuickPick(
      branches.map(({ snapshot }) => ({
        label: snapshot.branch ?? "Default branch (implicit)",
        description: snapshot.revision,
        provenance: { ...provenance, branch: snapshot.branch, revision: snapshot.revision },
      })),
      { placeHolder: `Select the branch to refresh for ${todo.id}` },
    );
    return selected?.provenance;
  } catch (error) {
    vscode.window.showErrorMessage(
      `Cannot refresh ${todo.id}: ${error instanceof Error ? error.message : "invalid provenance"}. Re-import the original scope and grouping instead.`,
    );
    return undefined;
  }
}

async function refreshCodeQLTodo(
  services: CommandServices,
  todo: Todo,
  provenance: ScanningProvenance,
  workspace: vscode.WorkspaceFolder,
): Promise<void> {
  await vscode.window.withProgress(
    { location: vscode.ProgressLocation.Notification, title: `Refreshing ${todo.id}…` },
    async () => {
      if (workspace.uri.scheme !== "file") {
        vscode.window.showWarningMessage(
          "Open a filesystem workspace before refreshing scanner todos.",
        );
        return;
      }
      const scan = await fetchCodeQL(workspace.uri.fsPath, undefined, provenance.branch);
      if (scan.scope !== provenance.scope || scan.branch !== provenance.branch) {
        throw new Error(
          `Workspace scanner target ${scan.scope} (${scan.branch || "default branch"}) does not match todo ${todo.id} (${provenance.scope}, ${provenance.branch || "default branch"}).`,
        );
      }
      await importAndReportScanningFindings(services, todo, scan, provenance, "codeql", "CodeQL");
    },
  );
}

async function importAndReportScanningFindings(
  services: CommandServices,
  todo: Todo,
  scan: {
    scope: string;
    branch?: string;
    revision?: string;
    analysisBranch?: string;
    analyzedAt?: string;
    ignored?: number;
    message?: string;
    incomplete?: boolean;
    scanEvidence?: ScanEvidence;
    findings: Awaited<ReturnType<typeof fetchSonarQube>>["findings"];
  },
  provenance: ScanningProvenance,
  source: ScanningSource,
  displayLabel: string,
): Promise<void> {
  const result = await importScanningFindings(
    services.config,
    services.repository,
    source,
    scan.scope,
    scan.findings,
    provenance.grouping,
    {
      target: provenance.target,
      branch: provenance.branch,
      revision: scan.revision,
      analyzedAt: scan.analyzedAt,
      analysisBranch: scan.analysisBranch,
      ...(scan.scanEvidence ? { scan: scan.scanEvidence } : {}),
      ...(scan.incomplete ? { incomplete: true } : {}),
    },
  );
  showScanningImportResult(displayLabel, todo.id, result, {
    ignored: scan.ignored,
    message: scan.message,
  });
}

async function refreshFossaTodo(
  context: vscode.ExtensionContext,
  services: CommandServices,
  todo: Todo,
  provenance: ScanningProvenance,
): Promise<void> {
  const project = provenance.scope.split("#").slice(1).join("#");
  if (!project) {
    vscode.window.showErrorMessage(`FOSSA provenance for ${todo.id} has no project locator.`);
    return;
  }
  const secretKey = `agendo.fossa:${project}`;
  const token = await context.secrets.get(secretKey) ?? await vscode.window.showInputBox({
    title: "FOSSA authentication",
    prompt: "FOSSA API token (stored securely in VS Code)",
    password: true,
    ignoreFocusOut: true,
  });
  if (!token?.trim()) return;
  await context.secrets.store(secretKey, token.trim());
  await vscode.window.withProgress(
    { location: vscode.ProgressLocation.Notification, title: `Refreshing ${todo.id}…` },
    async () => {
      const metadata = await fetchFossaProjectMetadata(
        "https://app.fossa.com",
        project,
        token.trim(),
        undefined,
        provenance.branch,
      );
      if (!metadata.lastAnalyzedRevision) {
        throw new Error(`FOSSA has no analyzed revision for ${provenance.branch ?? metadata.defaultBranch}.`);
      }
      let scanEvidence: ScanEvidence | undefined;
      try {
        scanEvidence = await fetchFossaScanEvidence("https://app.fossa.com", {
          locator: project,
          revision: metadata.lastAnalyzedRevision,
          token: token.trim(),
        });
      } catch {
        // Fail closed: no verified scan evidence.
      }
      const scan = await fetchFossaFindings("https://app.fossa.com", {
        locator: project,
        revision: metadata.lastAnalyzedRevision,
        token: token.trim(),
        ...(scanEvidence ? { scanId: scanEvidence.scanId } : {}),
      });
      if (scan.scope !== provenance.scope) {
        throw new Error(`FOSSA project ${scan.scope} does not match todo ${todo.id} (${provenance.scope}).`);
      }
      await importAndReportScanningFindings(
        services,
        todo,
        {
          ...scan,
          branch: provenance.branch,
          analysisBranch: provenance.branch,
          ...(scanEvidence ? { scanEvidence } : {}),
        },
        provenance,
        "fossa",
        "FOSSA",
      );
    },
  );
}

async function refreshSonarTodo(
  context: vscode.ExtensionContext,
  services: CommandServices,
  todo: Todo,
  provenance: ScanningProvenance,
  workspace: vscode.WorkspaceFolder,
): Promise<void> {
  // URL-free provenance stores only the project key and an opaque server
  // fingerprint. The runtime URL comes from folder-scoped SonarQube settings.
  // Legacy raw-URL scopes still pin their own server so older todos keep
  // refreshing against the server they were imported from.
  const isCanonical = provenance.scope.startsWith(SONAR_SCOPE_PREFIX);
  const hashIndex = provenance.scope.indexOf("#");
  let project = "";
  if (isCanonical) {
    project = sonarProjectFromScope(provenance.scope) ?? "";
  } else if (hashIndex >= 0) {
    project = provenance.scope.slice(hashIndex + 1);
  }
  let server: string | undefined;
  if (isCanonical) {
    const configured = get<string>(Settings.SonarQubeUrl, workspace)?.trim() ?? "";
    try {
      server = validateSonarUrl(configured).toString();
    } catch {
      // Not configured or invalid: resolveSonarServerAndProject will prompt.
    }
  } else {
    server = hashIndex >= 0 ? provenance.scope.slice(0, hashIndex) : provenance.scope;
  }
  const sonar = await promptSonarQubeSettings(context, workspace.uri, {
    project,
    ...(server ? { server } : {}),
  });
  if (!sonar) {
    return;
  }
  await vscode.window.withProgress(
    { location: vscode.ProgressLocation.Notification, title: `Refreshing ${todo.id}…` },
    async () => {
      const scan = await loadScanningFindings(
        services.repository, workspace, { label: "SonarQube", source: "sonarqube" },
        sonar, undefined, provenance.branch, { target: provenance.target, grouping: provenance.grouping },
      );
      if (!scan) return;
      if (
        canonicalSonarScope(scan.scope) !== canonicalSonarScope(provenance.scope) ||
        scan.branch !== provenance.branch
      ) {
        throw new Error(
          `SonarQube target ${scan.scope} (${scan.branch || "default branch"}) does not match todo ${todo.id} (${provenance.scope}, ${provenance.branch || "default branch"}).`,
        );
      }
      await importAndReportScanningFindings(
        services,
        todo,
        scan,
        provenance,
        "sonarqube",
        "SonarQube",
      );
    },
  );
}

function showScanningImportResult(
  source: string,
  todoId: string,
  result: {
    created: number;
    updated: number;
    refreshed: number;
    autoCompleted: number;
    autoBacklogged: number;
    reopened: number;
    changes: FindingChanges;
    reviewRequired: string[];
  },
  scanInfo: { ignored?: number; message?: string } = {},
): void {
  const backloggedSummary = result.autoBacklogged ? `${result.autoBacklogged} auto-backlogged, ` : "";
  const parts = [
    `${source} refresh for ${todoId}:`,
    `${result.created} created, ${result.updated} updated, ${result.refreshed} existing checked, ${backloggedSummary}${result.autoCompleted} completed, ${result.reopened} reopened`,
    `findings: ${result.changes.added} added, ${result.changes.changed} changed, ${result.changes.unchanged} unchanged, ${result.changes.notReturned} no longer returned, ${result.changes.uncompared} uncompared`,
  ];
  if (result.reviewRequired.length) {
    parts.push(
      `Requires review: ${result.reviewRequired.join(", ")}.`,
    );
  }
  if (scanInfo.ignored) {
    parts.push(`${scanInfo.ignored} ignored in FOSSA remain included for review, not marked fixed.`);
  }
  if (scanInfo.message) parts.push(scanInfo.message);
  parts.push("Import retrieves current scanner results; it does not trigger a new scan.");
  vscode.window.showInformationMessage(parts.join("\n"));
}

function resolveRefreshableTodo(arg: unknown, todos: readonly Todo[]): Todo | undefined {
  const node = resolveTodo(arg);
  if (node) {
    return node;
  }
  const matches = resolveBoardTodo(arg, todos);
  if (matches) {
    return matches;
  }
  vscode.window.showErrorMessage("Could not resolve the todo to refresh.");
  return undefined;
}

/**
 * Spinner-state commands shown in place of the real toolbar buttons while an
 * operation runs. They are no-ops; the real button is hidden via a when clause
 * driven by the operation's context key.
 */
function registerLoadingCommands(register: Register): void {
  register(Command.CodeScanningRefreshLoading, () => undefined);
  register(Command.CodeScanningOpenBoardLoading, () => undefined);
  register(Command.CodeScanningShowDigestLoading, () => undefined);
  register(Command.ShowDigestLoading, () => undefined);
  register(Command.RefreshLoading, () => undefined);
  register(Command.OpenBoardLoading, () => undefined);
  register(Command.CreateTodoLoading, () => undefined);
  register(Command.ImportFromClipboardLoading, () => undefined);
}

function registerBoardCommands(
  register: Register,
  services: CommandServices,
  busy: BusyIndicator,
  scope: TodoViewScope = "todos",
): void {
  const prefix = scope === "code-scanning" ? "agendo.codeScanning" : "agendo";
  register(
    scope === "code-scanning" ? Command.CodeScanningOpenBoard : Command.OpenBoard,
    async () => {
      await busy.run(
        "Opening board…",
        async () => {
          const { path: root, rootMode } = resolveActiveRoot(
            services.rootRegistry,
            services.config,
          );
          if (!root) {
            return;
          }
          await services.canvasViewer.open(root, { kind: "board", scope }, rootMode);
        },
        `${prefix}.openingBoard`,
      );
    },
  );
}

export async function updateFilterContexts(
  filter: FilterService,
  prefix = "agendo",
): Promise<void> {
  await Promise.all([
    vscode.commands.executeCommand("setContext", `${prefix}.filterActive`, filter.isActive),
    vscode.commands.executeCommand(
      "setContext",
      `${prefix}.searchActive`,
      Boolean(filter.current.text),
    ),
  ]);
}

function registerFilterCommands(
  register: Register,
  services: CommandServices,
  busy: BusyIndicator,
  scope: TodoViewScope = "todos",
): void {
  const { repository, treeProvider } = services;
  // Multi-root tree children own root-scoped filters. Commands must update the
  // filter consumed by the currently visible child, not the legacy default.
  const getFilter = () => treeProvider.getActiveFilter?.() ?? services.filter;
  const commands =
    scope === "code-scanning"
      ? {
          Refresh: Command.CodeScanningRefresh,
          ShowDigest: Command.CodeScanningShowDigest,
          ClearFilters: Command.CodeScanningClearFilters,
          Filter: Command.CodeScanningFilter,
          Search: Command.CodeScanningSearch,
          ClearSearch: Command.CodeScanningClearSearch,
        }
      : Command;
  const prefix = scope === "code-scanning" ? "agendo.codeScanning" : "agendo";
  let digestLoading = false;

  register(commands.Refresh, async () => {
    await busy.run("Refreshing todos…", async () => {
      await repository.refresh();
      const registry = services.rootRegistry;
      if (registry) {
        const activeRootId = registry.getActiveRootId();
        const contexts = registry.getContexts();
        const activeContext = contexts.find((ctx) => ctx.descriptor.id === activeRootId);
        const activeRootUri = services.config.getRootUri?.();
        await Promise.all(
          contexts.map(async (ctx) => {
            if (
              ctx === activeContext &&
              activeRootUri?.toString() === ctx.config.getRootUri()?.toString()
            ) {
              // The shared repository was already scanned above. Mirror that
              // snapshot into the active root's tree repository instead of
              // scanning the same directory twice.
              ctx.repository.copySnapshotFrom(repository);
            } else {
              await ctx.repository.refresh();
            }
          }),
        );
      }
      treeProvider.refresh();
    }, `${prefix}.refreshing`);
  });
  register(commands.ShowDigest, async () => {
    if (digestLoading) {
      vscode.window.showInformationMessage("Task digest is already loading.");
      return;
    }
    digestLoading = true;
    try {
      await busy.run(
        "Loading task digest…",
        async () => {
          await repository.refresh();
          const { path: root, rootMode } = resolveActiveRoot(
            services.rootRegistry,
            services.config,
          );
          if (!root) {
            return;
          }
          await services.canvasViewer.open(root, { kind: "digest", scope }, rootMode);
        },
        `${prefix}.digestLoading`,
      );
    } catch (error) {
      vscode.window.showErrorMessage(`Failed to show task digest: ${error}`);
    } finally {
      digestLoading = false;
    }
  });
  register(commands.ClearFilters, async () => {
    const filter = getFilter();
    await filter.clear();
    await updateFilterContexts(filter, prefix);
    treeProvider.refresh();
    services.boardViewProvider.refresh();
  });
  register(commands.Filter, async () => {
    const filter = getFilter();
    await runFilterPicker(filter, treeProvider, repository, scope);
    services.boardViewProvider.refresh();
  });
  register(commands.Search, async () => {
    const filter = getFilter();
    const text = await vscode.window.showInputBox({
      prompt: "Search todos (id, title, tag, key, dependency)",
      value: filter.current.text ?? "",
      placeHolder: "Type text to filter...",
    });
    if (text === undefined) {
      return;
    }
    await filter.set({ ...filter.current, text: text.trim() || undefined });
    await updateFilterContexts(filter, prefix);
    treeProvider.refresh();
    services.boardViewProvider.refresh();
  });
  register(commands.ClearSearch, async () => {
    const filter = getFilter();
    await filter.set({ ...filter.current, text: undefined });
    await updateFilterContexts(filter, prefix);
    treeProvider.refresh();
    services.boardViewProvider.refresh();
  });
}

/** Resolve a command argument to the owning root's config/repository and the
 * selected todo, falling back to the active root when no todo is selected.
 * Returns undefined for stale selections (the todo is not in any known
 * root), which callers treat as a safe no-op.
 *
 * Internal TreeNode (keyboard / command-palette path): the active provider's
 * repository owns the nodes it renders, so a selected todo that is a member of
 * the active repository is resolved through the active context. Otherwise the
 * todo is resolved by exact URI through the root registry.
 *
 * VS Code TreeItem (view / item / context right-click path): resolve by exact
 * resource URI across registry roots first, then fall back to the active
 * repository only when the URI is an actual member of it. Never resolve by a
 * bare todo ID, so duplicate IDs across roots never mutate the wrong root. */
function resolveRootServices(
  registry: TodoRootRegistry,
  services: CommandServices,
  arg: unknown,
): { config: ConfigService; repository: TodoRepository; todo: Todo | undefined } | undefined {
  // Internal TreeNode (keyboard/command-palette path).
  const fromNode = resolveFromTreeNode(registry, services, arg);
  if (fromNode) {
    return fromNode;
  }

  // VS Code TreeItem (view/item/context right-click path).
  const fromItem = resolveFromTreeItem(registry, services, arg);
  if (fromItem) {
    return fromItem;
  }

  // No todo selected: default to the active context; callers ignore `todo`.
  return { config: services.config, repository: services.repository, todo: undefined };
}

/** Resolve a command argument through the internal TreeNode path.
 * The active provider's repository owns the nodes it renders, so a selected
 * todo that is a member of the active repository is resolved through the
 * active context. Otherwise the todo is resolved by exact URI through the
 * root registry. Returns undefined for stale selections. */
function resolveFromTreeNode(
  registry: TodoRootRegistry,
  services: CommandServices,
  arg: unknown,
): { config: ConfigService; repository: TodoRepository; todo: Todo } | undefined {
  if (!arg || typeof arg !== "object" || !(arg as { kind?: unknown }).kind) {
    return undefined;
  }
  const node = arg as TreeNode;
  if (node.kind !== "todo" && node.kind !== "dependency") {
    return undefined;
  }
  const selectedTodo = node.todo;
  const activeMember = services.repository.getTodos().some(
    (t) => t.uri.toString() === selectedTodo.uri.toString(),
  );
  if (activeMember) {
    return { config: services.config, repository: services.repository, todo: selectedTodo };
  }
  const owned = registry.resolveRootForTodo(selectedTodo);
  if (!owned) {
    // Stale selection: the todo is not in any known root. Safe no-op.
    return undefined;
  }
  return { config: owned.config, repository: owned.repository, todo: selectedTodo };
}

/** Resolve a command argument through the VS Code TreeItem path.
 * Resolve by exact resource URI across registry roots first, then fall back
 * to the active repository only when the URI is an actual member of it.
 * Never resolve by bare todo ID. */
function resolveFromTreeItem(
  registry: TodoRootRegistry,
  services: CommandServices,
  arg: unknown,
): { config: ConfigService; repository: TodoRepository; todo: Todo } | undefined {
  const item =
    arg && typeof arg === "object" && "resourceUri" in arg
      ? arg as { resourceUri?: unknown }
      : undefined;
  const resourceUri = item?.resourceUri as vscode.Uri | undefined;
  if (!resourceUri) {
    return undefined;
  }
  // Resolve by exact resource URI across registry roots first.
  for (const descriptor of registry.getRoots()) {
    const context = registry.getContext(descriptor.id);
    if (!context) continue;
    const matches = context.repository.getTodos().filter(
      (t) => t.uri.toString() === resourceUri.toString(),
    );
    if (matches.length === 1) {
      return { config: context.config, repository: context.repository, todo: matches[0] };
    }
  }
  // Fall back to the active repository only when the URI is an actual member.
  const activeMember = services.repository.getTodos().find(
    (t) => t.uri.toString() === resourceUri.toString(),
  );
  if (activeMember) {
    return { config: services.config, repository: services.repository, todo: activeMember };
  }
  return undefined;
}

/**
 * Resolve the active root to a filesystem path and root mode.
 * Workspace roots use their associated folder path; manual roots use their
 * registered directory. Falls back to the ConfigService workspace folder for
 * backward compatibility when no root is registered.
 */
function resolveActiveRoot(
  registry: TodoRootRegistry | undefined,
  config: ConfigService,
): { path: string | undefined; rootMode: "workspace" | "manual" } {
  const root = registry?.getActiveRoot();
  if (root) {
    if (root.source === "workspace" && root.folder) {
      return { path: root.folder.uri.fsPath, rootMode: "workspace" };
    }
    if (root.source === "manual") {
      return { path: root.uri.fsPath, rootMode: "manual" };
    }
  }
  const folder = config.getWorkspaceFolder();
  return folder
    ? { path: folder.uri.fsPath, rootMode: "workspace" }
    : { path: undefined, rootMode: "workspace" };
}

function registerTodoCommands(
  register: Register,
  services: CommandServices,
  registry: TodoRootRegistry,
  busy: BusyIndicator,
): void {

  register(Command.OpenPreview, async (arg: unknown) => {
    const resolved = resolveRootServices(registry, services, arg);
    if (!resolved) {
      return;
    }
    const { config, todo } = resolved;
    if (!todo) {
      return;
    }
    await config.openTodo(todo.uri);
  });

  register(Command.OpenCanvas, async (arg: unknown) => {
    const resolved = resolveRootServices(registry, services, arg);
    if (!resolved) {
      return;
    }
    const { config, todo } = resolved;
    if (!todo) {
      return;
    }
    await config.openInCanvas(todo.uri);
  });

  for (const targetStatus of TODO_STATUSES) {
    register(`agendo.setStatus.${targetStatus}`, async (arg: unknown) => {
      const resolved = resolveRootServices(registry, services, arg);
      if (!resolved) {
        return;
      }
      const { config, repository, todo } = resolved;
      if (!todo) {
        return;
      }
      const oldFileName = todo.fileName;
      const statusService = new StatusService(config, repository);
      const linksService = new LinkService(config);
      try {
        await busy.run(
          "Updating todo…",
          async () => {
            const result = await statusService.setStatus(todo, targetStatus as TodoStatus);
            await repository.refresh();
            if (result) {
              await linksService.warnOnBrokenReferences(oldFileName, result);
            }
          },
          undefined,
          todo.id,
        );
      } catch (error) {
        vscode.window.showErrorMessage(`Failed to set status: ${error}`);
      }
    });
  }

  register(Command.SetPriority, async (arg: unknown) => {
    const resolved = resolveRootServices(registry, services, arg);
    if (!resolved) {
      return;
    }
    const { config, repository, todo } = resolved;
    if (!todo) {
      return;
    }
    const picked = await vscode.window.showQuickPick(
      TODO_PRIORITIES.map((priority) => ({ label: priority })),
      { placeHolder: "Select a priority" },
    );
    if (!picked) {
      return;
    }
    const oldFileName = todo.fileName;
    const statusService = new StatusService(config, repository);
    const linksService = new LinkService(config);
    try {
      await busy.run(
        "Updating todo…",
        async () => {
          const result = await statusService.setPriority(todo, picked.label as TodoPriority);
          await repository.refresh();
          if (result) {
            await linksService.warnOnBrokenReferences(oldFileName, result);
          }
        },
        undefined,
        todo.id,
      );
    } catch (error) {
      vscode.window.showErrorMessage(`Failed to set priority: ${error}`);
    }
  });

  register(Command.SetGroup, async (arg: unknown) => {
    const resolved = resolveRootServices(registry, services, arg);
    if (!resolved) {
      return;
    }
    const { config, repository, todo } = resolved;
    if (!todo) {
      return;
    }
    const value = await vscode.window.showInputBox({
      prompt: "Group name (leave blank to clear)",
      value: todo.group ?? "",
      placeHolder: "e.g. authentication",
    });
    if (value === undefined) {
      return;
    }
    const statusService = new StatusService(config, repository);
    try {
      await busy.run(
        "Updating todo…",
        async () => {
          await statusService.setGroup(todo, value.trim() || undefined);
          await repository.refresh();
        },
        undefined,
        todo.id,
      );
    } catch (error) {
      vscode.window.showErrorMessage(`Failed to set group: ${error}`);
    }
  });

  register(Command.DeleteTodo, async (arg: unknown) => {
    const resolved = resolveRootServices(registry, services, arg);
    if (!resolved) {
      return;
    }
    const { config, repository, todo } = resolved;
    if (!todo) {
      return;
    }
    const answer = await vscode.window.showWarningMessage(
      `Delete todo ${todo.id} ("${todo.title}")? This cannot be undone.`,
      "Delete",
      "Cancel",
    );
    if (answer !== "Delete") {
      return;
    }
    const statusService = new StatusService(config, repository);
    try {
      await busy.run(
        "Deleting todo…",
        async () => {
          await statusService.deleteTodo(todo);
          await repository.refresh();
        },
        undefined,
        todo.id,
      );
    } catch (error) {
      vscode.window.showErrorMessage(`Failed to delete todo: ${error}`);
    }
  });

  register(Command.SetDependency, async (arg: unknown) => {
    const resolved = resolveRootServices(registry, services, arg);
    if (!resolved) {
      return;
    }
    const { config, repository, todo } = resolved;
    if (!todo) {
      return;
    }
    const allTodos = repository.getTodos();
    const availableTodos = allTodos.filter(
      (candidate) =>
        candidate.id !== todo.id &&
        (!TERMINAL_STATUSES.includes(candidate.status) || todo.dependencies.includes(candidate.id)),
    );
    const knownIds = new Set(allTodos.map((candidate) => candidate.id));
    const missingDependencies = todo.dependencies.filter((id) => !knownIds.has(id));
    const picked = await vscode.window.showQuickPick(
      [
        ...availableTodos.map((candidate) => ({
          label: `${candidate.id} · ${candidate.title}`,
          description: `[${candidate.status}]`,
          picked: todo.dependencies.includes(candidate.id),
        })),
        ...missingDependencies.map((id) => ({
          label: `${id} · Missing dependency`,
          description: "[missing]",
          picked: true,
        })),
      ],
      {
        placeHolder: "Select a dependency (leave blank to clear)",
        canPickMany: true,
      },
    );
    if (picked === undefined) {
      return;
    }
    const newDependencies = picked.map((item) => item.label.split(" · ")[0]).filter(Boolean);
    const oldFileName = todo.fileName;
    const statusService = new StatusService(config, repository);
    const linksService = new LinkService(config);
    try {
      await busy.run(
        "Updating todo…",
        async () => {
          const result = await statusService.setDependencies(todo, newDependencies);
          await repository.refresh();
          if (result) {
            await linksService.warnOnBrokenReferences(oldFileName, result);
          }
        },
        undefined,
        todo.id,
      );
    } catch (error) {
      vscode.window.showErrorMessage(`Failed to set dependency: ${error}`);
    }
  });

  register(Command.CreateTodo, async () => {
    await createTodo(services.config, services.repository, busy);
  });

  register(Command.ImportFromClipboard, async () => {
    await importFromClipboard(services.config, services.repository);
  });
}

/** Choose Root quick-pick item. Root selections carry the stable registry
 * id; the typed-path action is discriminated by the `enterPath` flag, so it
 * never collides with a root label. */
type ChooseRootItem = vscode.QuickPickItem & { rootId?: string; enterPath?: boolean };

/**
 * Restores the pre-multi-root "specify a specific root" flow inside Choose
 * Root: prompts for a workspace-relative path (scoped to the active folder
 * via `agendo.root`, matching the historical contract) or an absolute path
 * (registered and activated as a manual root). Blank input resets the active
 * folder's root to the historical default. Cancellation is a no-op.
 */
async function enterRootPath(
  registry: TodoRootRegistry,
  config: ConfigService,
  repository: TodoRepository,
): Promise<void> {
  const activeFolder = config.getWorkspaceFolder();
  const value = await vscode.window.showInputBox({
    prompt: "Workspace-relative path to the todos root folder, or an absolute path",
    value: activeFolder ? config.root : "",
    placeHolder: "docs/todos",
  });
  if (value === undefined) {
    return;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    if (!activeFolder) {
      vscode.window.showErrorMessage(
        "No active workspace folder; select a registered root or add a manual root.",
      );
      return;
    }
    await set(Settings.Root, "docs/todos", activeFolder);
    refreshActiveRoot(registry, config, activeFolder);
    await config.writeConfigFile();
    await config.applyGitignore();
    await repository.rebindRoot();
    return;
  }
  if (path.isAbsolute(trimmed)) {
    if (!activateAbsoluteRoot(registry, trimmed)) {
      return;
    }
    await config.writeConfigFile();
    await config.applyGitignore();
    await repository.rebindRoot();
    return;
  }
  if (!activeFolder) {
    vscode.window.showErrorMessage(
      "No active workspace folder for a relative path. Enter an absolute path or select a registered root.",
    );
    return;
  }
  await set(Settings.Root, trimmed, activeFolder);
  refreshActiveRoot(registry, config, activeFolder);
  await config.writeConfigFile();
  await config.applyGitignore();
  await repository.rebindRoot();
}

/** Re-point the registry's persisted active root at the descriptor matching
 * the folder's current root URI after its `agendo.root` value changed. The
 * descriptor id is the canonical root path, so a stale id would otherwise
 * linger until the next fallback. */
function refreshActiveRoot(
  registry: TodoRootRegistry,
  config: ConfigService,
  folder: vscode.WorkspaceFolder,
): void {
  const rootUri = config.getRootUri(folder);
  if (!rootUri) {
    return;
  }
  const target = path.resolve(rootUri.fsPath);
  const descriptor = registry.getRoots().find((root) => path.resolve(root.uri.fsPath) === target);
  if (descriptor) {
    registry.setActiveRoot(descriptor.id);
  }
}

/** Activate an absolute path as a todo root: an existing registered root is
 * simply activated; anything else is registered as a manual root (the
 * registry rejects non-directories) and then activated. Returns false when
 * the path could not be activated, so callers can skip the rebind. */
function activateAbsoluteRoot(registry: TodoRootRegistry, input: string): boolean {
  const uri = vscode.Uri.file(input);
  const target = path.resolve(input);
  const existing = registry
    .getRoots()
    .find((root) => path.resolve(root.uri.fsPath) === target);
  if (existing) {
    registry.setActiveRoot(existing.id);
    return true;
  }
  try {
    registry.addManualRoot(uri);
  } catch (error) {
    vscode.window.showErrorMessage(
      `Cannot use "${input}" as a todo root: ${error instanceof Error ? error.message : String(error)}`,
    );
    return false;
  }
  const added = registry.getRoots().find(
    (root) => root.source === "manual" && path.resolve(root.uri.fsPath) === target,
  );
  if (!added) {
    return false;
  }
  registry.setActiveRoot(added.id);
  return true;
}

function registerConfigCommands(
  register: Register,
  services: CommandServices,
  registry: TodoRootRegistry,
): void {
  const { config, repository } = services;

  register(Command.OpenSettings, async (scope?: unknown) => {
    const { path: root, rootMode } = resolveActiveRoot(registry, config);
    // Without a root the viewer opens a settings-only canvas; project-scoped
    // actions are allowlisted out inside the viewer wrapper.
    await services.canvasViewer.openSettings(
      root,
      scope === "todos" || scope === "code-scanning" ? { kind: "board", scope } : undefined,
      rootMode,
    );
  });

  register(Command.ChooseRoot, async () => {
    const roots = registry.getRoots();
    const activeId = registry.getActiveRootId();
    const items: ChooseRootItem[] = [];
    for (const root of roots) {
      const isActive = root.id === activeId;
      items.push({
        label: root.label,
        description: `${root.source} · ${root.uri.fsPath}${isActive ? " (active)" : ""}${root.available ? "" : " (unavailable)"}`,
        picked: isActive,
        rootId: root.id,
      });
    }
    // Additive action: type a specific path instead of picking a registered root.
    // Always offered, including when no roots are registered yet, so the first
    // absolute or manual root can be added through this flow.
    items.push({
      label: "$(pencil) Enter path…",
      description: "Workspace-relative or absolute todos root path",
      enterPath: true,
    });
    const picked = await vscode.window.showQuickPick(items, {
      placeHolder: "Select a todo root",
    });
    if (!picked) {
      return;
    }
    if (picked.enterPath) {
      await enterRootPath(registry, config, repository);
      return;
    }
    // Discriminate by the stable registry id carried on the item, never by label.
    const root = picked.rootId ? registry.getRoot(picked.rootId) : undefined;
    if (!root) {
      return;
    }
    registry.setActiveRoot(root.id);
    await config.writeConfigFile();
    await config.applyGitignore();
    await repository.rebindRoot();
  });
  register(Command.ChooseWorkspaceFolder, async () => {
    const folders = config.workspaceFolders;
    const manualRoot = config.getManualRoot();
    const items: vscode.QuickPickItem[] = [];
    const dataMap = new Map<string, { folder?: vscode.WorkspaceFolder; uri?: vscode.Uri }>();
    for (const folder of folders) {
      const rootUri = config.getRootUri(folder);
      const rootPath = rootUri?.fsPath || folder.uri.fsPath;
      items.push({ label: folder.name, description: rootPath });
      dataMap.set(folder.name, { folder });
    }
    if (manualRoot) {
      const label = `Manual: ${path.basename(manualRoot.fsPath)}`;
      items.push({ label, description: manualRoot.fsPath });
      dataMap.set(label, { uri: manualRoot });
    }
    if (items.length === 0) {
      vscode.window.showInformationMessage("No workspace folders available.");
      return;
    }
    const picked = await vscode.window.showQuickPick(items, {
      placeHolder: "Select a root folder for todos",
    });
    if (!picked) {
      return;
    }
    const data = dataMap.get(picked.label);
    if (data?.uri) {
      config.setManualRoot(data.uri);
    } else if (data?.folder) {
      config.setWorkspaceFolder(data.folder);
    }
    await config.writeConfigFile();
    await config.applyGitignore();
    await repository.rebindRoot();
    const rootUri = config.getRootUri();
    vscode.window.showInformationMessage(
      `Active root: ${rootUri?.fsPath || "none"}`,
    );
  });
  register(Command.ToggleGitignore, async () => {
    await set(Settings.GitignoreTodos, !config.gitignored);
    await config.writeConfigFile();
    await config.applyGitignore();
    await repository.refresh();
  });
  register(Command.SetViewMode, async () => {
    const currentMode = config.viewMode;
    const picked = await vscode.window.showQuickPick(
      VIEW_MODES.map((mode) => ({
        label: viewModeLabel(mode),
        description: mode === currentMode ? "current" : undefined,
        picked: mode === currentMode,
        mode,
      })),
      { placeHolder: "Choose how todos open" },
    );
    if (picked?.mode) {
      await set(Settings.ViewMode, picked.mode as ViewMode);
      vscode.window.showInformationMessage(
        `Agendo: Todos now open in ${viewModeLabel(picked.mode as ViewMode)}.`,
      );
    }
  });
  register(Command.ToggleSortDate, async () => {
    const current = get<boolean>(Settings.SortByDate);
    await set(Settings.SortByDate, !current);
    vscode.window.showInformationMessage(
      !current
        ? "Agendo: Todos now sorted by last modified date (most recent first)."
        : "Agendo: Todos now sorted by issue ID.",
    );
  });
  register(Command.SetGroupBy, async () => {
    const modes: Array<{ label: string; mode: string }> = [
      { label: "Status", mode: "status" },
      { label: "Priority", mode: "priority" },
      { label: "Group", mode: "group" },
      { label: "None (flat)", mode: "none" },
    ];
    const current = get<string>(Settings.GroupBy);
    const picked = await vscode.window.showQuickPick(
      modes.map((m) => ({
        label: m.label,
        description: m.mode === current ? "Current" : undefined,
      })),
      { placeHolder: "Choose grouping mode" },
    );
    if (!picked) return;
    const mode = modes.find((m) => m.label === picked.label)?.mode ?? "status";
    await set(Settings.GroupBy, mode);
    services.treeProvider.refresh();
    vscode.window.showInformationMessage(
      `Agendo: Todos now grouped by ${picked.label.toLowerCase()}.`,
    );
  });
  register(Command.SetDefaultRoot, async () => {
    const value = await vscode.window.showInputBox({
      prompt: "Global default for todos root folder",
      value: config.root,
      placeHolder: "docs/todos",
    });
    if (value === undefined) {
      return;
    }
    await setDefault(Settings.Root, value.trim() || "docs/todos");
  });
  register(Command.SetDefaultPriority, async () => {
    const value = await vscode.window.showQuickPick(["p1", "p2", "p3"], {
      prompt: "Global default priority",
      placeHolder: "p3",
      canPickMany: false,
    });
    if (value !== undefined) {
      await setDefault(Settings.DefaultPriority, value);
    }
  });
  register(Command.SetDefaultPreview, async () => {
    const currentMode = config.viewMode;
    const picked = await vscode.window.showQuickPick(
      VIEW_MODES.map((mode) => ({
        label: viewModeLabel(mode),
        description: mode === currentMode ? "current" : undefined,
        picked: mode === currentMode,
        mode,
      })),
      { prompt: "Global default for how todos open", placeHolder: viewModeLabel(currentMode) },
    );
    if (picked?.mode) {
      await setDefault(Settings.ViewMode, picked.mode as ViewMode);
    }
  });
}

/** Register manual-root management commands (add/remove/select). */
function registerManualRootCommands(
  register: Register,
  services: CommandServices,
  registry: TodoRootRegistry,
): void {
  const { config, repository } = services;

  register(Command.AddManualRoot, async () => {
    const selected = await vscode.window.showOpenDialog({
      canSelectFiles: false,
      canSelectFolders: true,
      canSelectMany: false,
      defaultUri: vscode.Uri.file(
        vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? "/",
      ),
    });
    if (!selected?.[0]) {
      return;
    }
    const uri = selected[0];
    try {
      await vscode.workspace.fs.stat(uri);
    } catch {
      vscode.window.showErrorMessage("Selected path is not a directory.");
      return;
    }
    const label = await vscode.window.showInputBox({
      prompt: "Root label",
      value: path.basename(uri.fsPath),
    });
    if (label === undefined) {
      return;
    }
    registry.addManualRoot(uri, label);
    // Activate the newly added root so it becomes the active root.
    const added = registry
      .getRoots()
      .find((r) => r.source === "manual" && r.uri.toString() === uri.toString());
    if (added) {
      registry.setActiveRoot(added.id);
    }
    await config.writeConfigFile();
    await config.applyGitignore();
    await repository.rebindRoot();
    vscode.window.showInformationMessage(`Manual root added: ${label}`);
  });

  register(Command.RemoveManualRoot, async () => {
    const roots = registry.getRoots();
    const manualRoots = roots.filter((r) => r.source === "manual");
    if (manualRoots.length === 0) {
      vscode.window.showInformationMessage("No manual roots registered.");
      return;
    }
    const activeId = registry.getActiveRootId();
    const items: vscode.QuickPickItem[] = [];
    const dataMap = new Map<string, TodoRootDescriptor>();
    for (const root of manualRoots) {
      const label = `${root.label} (${root.uri.fsPath})`;
      dataMap.set(label, root);
      items.push({
        label,
        description: root.uri.fsPath,
        picked: root.id === activeId,
      });
    }
    const picked = await vscode.window.showQuickPick(items, {
      placeHolder: "Remove a manual root",
    });
    if (!picked) {
      return;
    }
    const context = dataMap.get(picked.label);
    if (!context) {
      return;
    }
    const wasActive = context.id === registry.getActiveRootId();
    registry.removeManualRoot(context.id);
    if (wasActive) {
      const fallback = registry.getActiveRootId();
      if (fallback) {
        // Let the registry choose a safe fallback and synchronize ConfigService.
        registry.setActiveRoot(fallback);
        await config.writeConfigFile();
        await config.applyGitignore();
      } else {
        // No roots remain: clear manual/active root without touching files.
        config.clearManualRoot();
      }
    }
    await repository.rebindRoot();
    vscode.window.showInformationMessage("Manual root removed.");
  });
}

/** Prompt the user for a time range and optional filters for the accomplishments report. */
async function promptAccomplishmentsFilter(): Promise<AccomplishmentsFilter> {
  const filter: AccomplishmentsFilter = {};

  const sinceInput = await vscode.window.showInputBox({
    prompt: "Start date (inclusive, ISO YYYY-MM-DD; leave blank for none)",
    placeHolder: "e.g. 2026-10-01",
  });
  if (sinceInput === undefined) {
    return {};
  }
  if (sinceInput.trim()) {
    filter.since = sinceInput.trim();
  }

  const untilInput = await vscode.window.showInputBox({
    prompt: "End date (inclusive, ISO YYYY-MM-DD; leave blank for none)",
    placeHolder: "e.g. 2026-10-31",
  });
  if (untilInput === undefined) {
    return {};
  }
  if (untilInput.trim()) {
    filter.until = untilInput.trim();
  }

  const groupInput = await vscode.window.showInputBox({
    prompt: "Group filter (leave blank for none)",
    placeHolder: "e.g. scanner-workflow",
  });
  if (groupInput === undefined) {
    return {};
  }
  if (groupInput.trim()) {
    filter.group = groupInput.trim();
  }

  const tagsInput = await vscode.window.showInputBox({
    prompt: "Tags filter (comma-separated; todos must have all listed tags)",
    placeHolder: "e.g. bug, critical",
  });
  if (tagsInput === undefined) {
    return {};
  }
  if (tagsInput.trim()) {
    filter.tags = tagsInput
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);
  }

  const sourcePick = await vscode.window.showQuickPick(
    [
      { label: "CodeQL", description: "source", value: "codeql" as const },
      { label: "SonarQube", description: "source", value: "sonarqube" as const },
      { label: "None (all sources)", value: undefined as unknown as string },
    ],
    { placeHolder: "Filter by scanner source" },
  );
  if (sourcePick?.value !== undefined) {
    filter.source = sourcePick.value as ScanningSource;
  }

  return filter;
}

/** Explicit install/update target shared by the skill and canvas managers. */
interface ExplicitComponentSpec {
  name: string;
  manager: Pick<SkillManager, "getStatus" | "install" | "updateFromSource">;
  installCommand: Command;
  updateCommand: Command;
  installingKey: string;
  updatingKey: string;
  /** Present for the user-level canvas, whose files may be executable by Copilot. */
  installPath?: () => string;
}

/**
 * Single code path behind the explicit install/update commands. The bundled
 * action replaces the installed copy with extension-bundled bytes and never
 * checks the remote source. The source action re-checks the configured source,
 * then compares every fetched byte with the local bundle before writing.
 * Both refresh the status panel after a successful mutation and report the
 * outcome with identical wording.
 */
async function runExplicitComponent(
  spec: ExplicitComponentSpec,
  action: "bundled" | "source",
  busy: BusyIndicator,
): Promise<void> {
  const fromSource = action === "source";
  try {
    if (!await confirmBundledComponentInstall(spec, fromSource)) return;
    const previous = await spec.manager.getStatus(fromSource);
    if (fromSource && previous.sourceError) throw new Error(previous.sourceError);
    await installOrUpdateComponent(spec, fromSource, busy);
    const next = await spec.manager.getStatus();
    showComponentInstallResult(spec, fromSource, previous, next);
  } catch (error) {
    vscode.window.showErrorMessage(
      `Failed to ${fromSource ? "update" : "install"} ${spec.name}: ${error}`,
    );
  }
}

async function confirmBundledComponentInstall(
  spec: ExplicitComponentSpec,
  fromSource: boolean,
): Promise<boolean> {
  if (fromSource || !spec.installPath) return true;
  const destination = spec.installPath();
  const confirmed = await vscode.window.showWarningMessage(
    `Install the bundled Agendo ${spec.name} canvas to:\n${destination}\n\nCopilot may execute files in this folder. This install replaces matching files already there. It does not install the canvas inside VS Code; the internal viewer works without it.`,
    { modal: true },
    "Install canvas",
  );
  return confirmed === "Install canvas";
}

async function installOrUpdateComponent(
  spec: ExplicitComponentSpec,
  fromSource: boolean,
  busy: BusyIndicator,
): Promise<void> {
  await busy.run(
    `${fromSource ? "Updating" : "Installing"} ${spec.name}…`,
    async () => {
      if (fromSource) await spec.manager.updateFromSource();
      else await spec.manager.install();
    },
    fromSource ? spec.updatingKey : spec.installingKey,
  );
}

function showComponentInstallResult(
  spec: ExplicitComponentSpec,
  fromSource: boolean,
  previous: SkillStatus,
  next: SkillStatus,
): void {
  const replaced = previous.installedVersion &&
    (fromSource ? next.installedVersion : true);
  const available = fromSource
    ? next.installedVersion
    : (next.bundledVersion ?? previous.bundledVersion);
  const detail = fromSource
    ? `verified source v${available ?? "?"}`
    : `bundled v${available ?? "?"} (included in this extension)`;
  const message = replaced
    ? `Agendo ${spec.name} replaced: installed v${previous.installedVersion} → ${detail}.`
    : `Agendo ${spec.name} installed: ${detail}.`;
  vscode.window.showInformationMessage(message);
}

type ManagedComponent = "skill" | "canvas";
type ComponentMenuAction = "bundle" | "check" | "source";

async function checkComponentSource(
  component: ManagedComponent,
  manager: Pick<SkillManager, "getStatus">,
): Promise<void> {
  const status = await manager.getStatus(true);
  if (status.sourceError || !status.sourceVersion) {
    await vscode.window.showWarningMessage(
      `${component} source version unavailable; no files were changed.`,
    );
    return;
  }
  await vscode.window.showInformationMessage(
    `${component} configured source reports v${status.sourceVersion}; no files were changed.`,
  );
}

async function showComponentManager(
  component: ManagedComponent,
  manager: Pick<SkillManager, "getStatus">,
): Promise<void> {
  const status: SkillStatus = await manager.getStatus();
  const installed = status.installed
    ? `v${status.installedVersion ?? "unknown"}`
    : "not installed";
  const sourceLabel = status.sourceVersion ? `v${status.sourceVersion}` : "not checked";
  const sourceDetail =
    status.sourceError ||
    (status.sourceVersion
      ? versionRelationship(status.installedVersion, status.sourceVersion)
      : "Choose this item to check the configured source; no files are written");
  const picked: (vscode.QuickPickItem & { action: ComponentMenuAction }) | undefined =
    await vscode.window.showQuickPick(
      [
        {
          label: `Install bundled version v${status.bundledVersion ?? "unknown"}`,
          detail: `${versionRelationship(status.installedVersion, status.bundledVersion)}; includes extension defaults`,
          action: "bundle",
        },
        { label: "Check configured source", detail: sourceDetail, action: "check" },
        {
          label: `Install from configured source (${sourceLabel})`,
          detail: "Every fetched file must exactly match the extension bundle before writing",
          action: "source",
        },
      ],
      {
        title: `Agendo ${component}: installed ${installed} | bundled v${status.bundledVersion ?? "?"} | source ${sourceLabel}`,
        placeHolder: "Choose an action",
      },
    );
  if (!picked) return;
  if (picked.action === "check") {
    await checkComponentSource(component, manager);
    return;
  }
  const commands = {
    skill: { bundle: Command.EnableSkill, source: Command.UpdateSkill },
    canvas: { bundle: Command.InstallCanvas, source: Command.UpdateCanvas },
  } as const;
  await vscode.commands.executeCommand(commands[component][picked.action]);
}

function registerSkillCommands(
  register: Register,
  services: CommandServices,
  busy: BusyIndicator,
): void {
  const { skill, canvas } = services;
  let checking = false;
  register(Command.RefreshComponents, async () => {
    if (checking) return;
    checking = true;
    try {
      await busy.run(
        "Checking skill and canvas versions",
        async () => {
          const results = await Promise.allSettled([skill.getStatus(true), canvas.getStatus(true)]);
          let updates = 0;
          let uncertain = false;
          const details = results.map((result, index) => {
            const name = index === 0 ? "Skill" : "Canvas";
            if (result.status === "rejected") {
              uncertain = true;
              return `${name}: version check unavailable`;
            }
            const status = result.value;
            if (!status.installed) return `${name}: not installed`;
            // Malformed metadata is never proof of an available update.
            const available = [status.bundledVersion, status.sourceVersion].some(
              (version) =>
                isValidComponentVersion(version) &&
                isValidComponentVersion(status.installedVersion) &&
                compareVersions(version, status.installedVersion) > 0,
            );
            if (available) updates++;
            if (
              status.sourceError ||
              !isValidComponentVersion(status.installedVersion) ||
              !isValidComponentVersion(status.bundledVersion)
            )
              uncertain = true;
            const sourceDetail = status.sourceVersion
              ? `v${status.sourceVersion} (${versionRelationship(status.installedVersion, status.sourceVersion)})`
              : "unavailable";
            return `${name}: installed v${status.installedVersion ?? "unknown"}; bundled v${status.bundledVersion ?? "unknown"} (${versionRelationship(status.installedVersion, status.bundledVersion)}); source ${sourceDetail}`;
          });
          const updateMessage = updates
            ? `${updates} component(s) have newer versions available.`
            : "No newer versions found among checked versions.";
          const uncertainMessage = uncertain ? "Some versions could not be checked. " : "";
          const summary = `${updateMessage} ${uncertainMessage}${details.join(". ")}. No files were installed.`;
          if (uncertain) await vscode.window.showWarningMessage(summary);
          else await vscode.window.showInformationMessage(summary);
        },
        "agendo.componentsChecking",
      );
    } finally {
      checking = false;
    }
  });

  for (const component of ["skill", "canvas"] as const) {
    const manager = component === "skill" ? skill : canvas;
    const command = component === "skill" ? Command.ManageSkill : Command.ManageCanvas;
    register(command, () => showComponentManager(component, manager));
  }

  const specs: ExplicitComponentSpec[] = [
    {
      name: "skill",
      manager: skill,
      installCommand: Command.EnableSkill,
      updateCommand: Command.UpdateSkill,
      installingKey: "agendo.skillInstalling",
      updatingKey: "agendo.skillUpdating",
    },
    {
      name: "canvas",
      manager: canvas,
      installCommand: Command.InstallCanvas,
      updateCommand: Command.UpdateCanvas,
      installingKey: "agendo.canvasInstalling",
      updatingKey: "agendo.canvasUpdating",
      installPath: () => canvas.getInstallPath(),
    },
  ];
  for (const spec of specs) {
    register(spec.installCommand, () =>
      runExplicitComponent(spec, "bundled", busy),
    );
    register(spec.updateCommand, () =>
      runExplicitComponent(spec, "source", busy),
    );
  }
  register(Command.ToggleSkillUpdateCheck, async () => {
    const config = vscode.workspace.getConfiguration(Settings.Identifier);
    const enabled = config.get<boolean>(Settings.SkillUpdateCheck, true);
    const newEnabled = !enabled;
    await config.update(Settings.SkillUpdateCheck, newEnabled, vscode.ConfigurationTarget.Global);
    vscode.window.showInformationMessage(
      newEnabled
        ? "Agendo skill and canvas update notifications enabled for newer bundled versions."
        : "Agendo skill and canvas update notifications disabled.",
    );
  });
}

/** Derive the canonical collapse key from a command argument, unwrapping
 * multi-root child wrappers so the key belongs to the owning root's scope. */
function collapseKeyFor(arg: unknown): string | undefined {
  if (!arg || typeof arg !== "object") {
    return undefined;
  }
  const wrapper = arg as { node?: unknown };
  if ("node" in wrapper && wrapper.node) {
    return getTreeNodeKey(wrapper.node as TreeNode);
  }
  return getTreeNodeKey(arg as TreeNode | { id?: string } | undefined);
}

/** Route a context-menu Collapse/Expand action to the provider that actually
 * owns the node. Each tree provider writes through its own per-root, per-scope
 * {@link TreeStateService}, so the rendered view reflects the change. Providers
 * that cannot route a node are a no-op rather than a write to a legacy memento
 * key that no TreeView provider reads. */
function runTreeToggle(
  services: CommandServices,
  arg: unknown,
  action: "collapse" | "expand",
): void {
  const key = collapseKeyFor(arg);
  if (!key || !arg || typeof arg !== "object") {
    return;
  }
  const node = arg as { scope?: unknown; viewScope?: unknown };
  const isScanning =
    node.scope === "code-scanning" ||
    node.viewScope === "code-scanning" ||
    key.startsWith("source:");
  const target = isScanning ? (services.scanning ?? services) : services;
  // Invoke on the provider so `this` stays bound to it; a detached reference
  // would lose the provider's own state.
  if (action === "collapse") {
    target.treeProvider.collapse?.(arg);
    return;
  }
  target.treeProvider.expand?.(arg);
}

function registerTreeCommands(register: Register, services: CommandServices): void {
  register(Command.CollapseNode, async (arg: unknown) => {
    runTreeToggle(services, arg, "collapse");
  });
  register(Command.ExpandNode, async (arg: unknown) => {
    runTreeToggle(services, arg, "expand");
  });
}

/** Board cards pass the `data-vscode-context` object of the right-clicked card. */
function resolveBoardTodo(arg: unknown, todos: readonly Todo[]): Todo | undefined {
  const todoId = (arg as { todoId?: unknown } | undefined)?.todoId;
  const matches = typeof todoId === "string" ? todos.filter((todo) => todo.id === todoId) : [];
  if (matches.length > 1 && typeof todoId === "string") {
    vscode.window.showWarningMessage(
      `Duplicate todo ID ${todoId}: reconcile the conflicting files before opening by ID.`,
    );
    return undefined;
  }
  return matches[0];
}

export function resolveTodo(arg: unknown): Todo | undefined {
  if (arg && typeof arg === "object" && "kind" in arg) {
    const node = arg as TreeNode;
    if (node.kind === "todo" || node.kind === "dependency") {
      return node.todo;
    }
  }
  return undefined;
}

async function runFilterPicker(
  filter: FilterService,
  treeProvider: RefreshableTreeProvider,
  repository: TodoRepository,
  scope: TodoViewScope = "todos",
): Promise<void> {
  type Item = vscode.QuickPickItem & {
    itemType?: "status" | "priority" | "blocked" | "group" | "source";
    value?: string;
    description?: string;
    picked?: boolean;
    kind?: vscode.QuickPickItemKind;
  };

  const current = filter.current;
  const items: Item[] = [
    ...(scope === "code-scanning"
      ? SCANNING_SOURCES.map<Item>((source) => ({
          label: SCANNING_SOURCE_LABEL[source],
          description: "source",
          itemType: "source",
          value: source,
          picked: current.sources?.includes(source) ?? false,
        }))
      : []),
    ...TODO_STATUSES.map<Item>((status) => ({
      label: status,
      description: "status",
      itemType: "status",
      value: status,
      picked: current.statuses?.includes(status) ?? false,
    })),
    ...TODO_PRIORITIES.map<Item>((priority) => ({
      label: priority,
      description: "priority",
      itemType: "priority",
      value: priority,
      picked: current.priorities?.includes(priority) ?? false,
    })),
    {
      label: "Blocked only",
      description: "dependency",
      itemType: "blocked",
      value: "blocked",
      picked: current.blocked === true,
    },
    {
      label: "Unblocked only",
      description: "dependency",
      itemType: "blocked",
      value: "unblocked",
      picked: current.blocked === false,
    },
    { label: "── Groups ──", kind: vscode.QuickPickItemKind.Separator },
    ...repository.getGroups(scope).map<Item>((group) => ({
      label: group,
      description: "group",
      itemType: "group",
      value: group,
      picked: current.group === group,
    })),
    {
      label: "(Clear group filter)",
      description: "group",
      itemType: "group",
      value: "__clear__",
      picked: !current.group,
    },
  ];

  const selected = await vscode.window.showQuickPick<Item>(items, {
    placeHolder: "Select statuses and priorities to show (none = all)",
    canPickMany: true,
  });
  if (selected === undefined) {
    return;
  }

  const statuses = selected
    .filter((item) => item.itemType === "status")
    .map((item) => item.value as TodoStatus);
  const priorities = selected
    .filter((item) => item.itemType === "priority")
    .map((item) => item.value as TodoPriority);
  const blockedPick = selected.find(
    (item) => item.itemType === "blocked" && ["blocked", "unblocked"].includes(item.value ?? ""),
  );
  let blocked: boolean | undefined;
  if (blockedPick?.value === "blocked") {
    blocked = true;
  } else if (blockedPick?.value === "unblocked") {
    blocked = false;
  }
  const group = selected.find(
    (item) => item.itemType === "group" && item.value !== "__clear__",
  )?.value;

  await filter.set({
    ...current,
    statuses: statuses.length ? statuses : undefined,
    priorities: priorities.length ? priorities : undefined,
    blocked,
    group,
    sources:
      scope === "code-scanning"
        ? selected
            .filter((item) => item.itemType === "source")
            .map((item) => item.value as ScanningSource)
        : undefined,
  });
  await updateFilterContexts(filter, scope === "code-scanning" ? "agendo.codeScanning" : "agendo");
  treeProvider.refresh();
}

/**
 * Parse a GitHub or GitLab issue/PR URL to extract useful metadata.
 *
 * Returns an object with parsed fields, or undefined if the URL doesn't match
 * known patterns.
 */
export function parseIssueUrl(url: string): { title: string; externalKey?: string } | undefined {
  // GitHub: github.com/owner/repo/issues/123
  const githubRegex = /github\.com\/([^/]+)\/([^/]+)\/issues\/(\d+)/i;
  const githubMatch = githubRegex.exec(url);
  if (githubMatch) {
    const [, owner, repo, num] = githubMatch;
    return {
      title: `${owner}/${repo}#${num}`,
      externalKey: `${owner}/${repo}#${num}`,
    };
  }

  // GitLab: gitlab.com/owner/repo/-/issues/123
  const gitlabRegex = /gitlab\.com\/([^/]+)\/([^/]+)\/-\/issues\/(\d+)/i;
  const gitlabMatch = gitlabRegex.exec(url);
  if (gitlabMatch) {
    const [, owner, repo, num] = gitlabMatch;
    return {
      title: `${owner}/${repo}#${num}`,
      externalKey: `${owner}/${repo}#${num}`,
    };
  }

  return undefined;
}

/**
 * Command to create a todo from a GitHub/GitLab issue URL in the clipboard.
 */
export async function importFromClipboard(
  config: ConfigService,
  repository: TodoRepository,
): Promise<void> {
  const clipboardText = await vscode.env.clipboard.readText();
  if (!clipboardText) {
    vscode.window.showErrorMessage("No text in clipboard to import.");
    return;
  }

  // Try to find a GitHub/GitLab URL in the clipboard
  const urlRegex = /https?:\/\/(github|gitlab)\.com\/[^\s]+\/issues\/\d+/i;
  const urlMatch = urlRegex.exec(clipboardText);
  if (!urlMatch) {
    vscode.window.showErrorMessage("No GitHub/GitLab issue URL found in clipboard.");
    return;
  }

  const url = urlMatch[0];
  const parsed = parseIssueUrl(url);
  if (!parsed) {
    vscode.window.showErrorMessage("Could not parse issue URL.");
    return;
  }

  // Get user input for title and tags
  const title =
    (await vscode.window.showInputBox({
      prompt: "Enter todo title (or use URL as title)",
      value: parsed.title,
      placeHolder: "Todo title",
    })) ?? parsed.title;

  const tagsInput =
    (await vscode.window.showInputBox({
      prompt: "Enter tags (comma-separated, optional)",
      placeHolder: "e.g., bug, urgent",
    })) ?? "";
  const tags = tagsInput
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

  // Get the next available ID
  const todos = repository.getTodos();
  const maxId = todos.reduce((max, t) => {
    const value = Number.parseInt(t.id, 10);
    return Number.isNaN(value) ? max : Math.max(value, max);
  }, 0);
  const newId = String(maxId + 1).padStart(3, "0");

  // Build the todo content
  const now = new Date().toISOString();
  const content = `---
status: pending
priority: p2
issue_id: "${newId}"
tags: [${tags.join(", ")}]
dependencies: []
key: ${parsed.externalKey ?? url}
---

# ${title}

## Problem Statement

Imported from ${url}.

**Why it matters:** TODO

## Proposed Solutions

TODO

## Acceptance Criteria

- [ ] TODO

## Resume Context

**Current state:** Awaiting triage.

**Next step:** Review and triage the imported todo.

## Work Log

### ${now} — Created from ${url}
`;

  // Write the todo file
  const rootUri = config.getRootUri();
  if (!rootUri) {
    vscode.window.showErrorMessage("No todos root configured.");
    return;
  }

  const fileName = buildFileName(newId, "pending", "p2", title);
  const fileUri = vscode.Uri.joinPath(rootUri, fileName);

  try {
    await vscode.workspace.fs.createDirectory(rootUri);
    await vscode.workspace.fs.writeFile(fileUri, Buffer.from(content, "utf8"));
    await config.writeConfigFile?.({ force: true });
    await config.applyGitignore?.({ force: true });
    try {
      await repository.refresh();
    } catch (err) {
      await vscode.window.showWarningMessage(
        `Todo ${newId} was created, but refreshing the todo list failed: ${err}`,
      );
      return;
    }
    await vscode.window.showInformationMessage(
      `Created todo ${newId} from ${parsed.externalKey ?? url}.`,
    );
  } catch (err) {
    vscode.window.showErrorMessage(`Failed to create todo: ${err}`);
  }
}

export async function createTodo(
  config: ConfigService,
  repository: TodoRepository,
  busy: BusyIndicator,
): Promise<void> {
  const rootUri = config.getRootUri();
  if (!rootUri) {
    vscode.window.showErrorMessage("Open a workspace folder to create todos.");
    return;
  }

  const description = await vscode.window.showInputBox({
    prompt: "Short kebab-case description (e.g. add-login-page)",
    validateInput: (value) =>
      /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value.trim())
        ? null
        : "Use lowercase letters, numbers and single hyphens.",
  });
  if (!description) {
    return;
  }

  const priorityPick = await vscode.window.showQuickPick(
    TODO_PRIORITIES.map((priority) => ({ label: priority })),
    { placeHolder: "Select a priority" },
  );
  const priority = (priorityPick?.label as TodoPriority) ?? config.defaultPriority;
  const keyInput = await vscode.window.showInputBox({
    prompt: "Optional external tracking key",
    placeHolder: "e.g. JIRA-123, GH-456, or #789 (leave blank for none)",
  });
  if (keyInput === undefined) {
    return;
  }

  const nextId = String(repository.getMaxId() + 1).padStart(3, "0");
  const fileName = buildFileName(nextId, "pending", priority, description.trim());
  const target = vscode.Uri.joinPath(rootUri, fileName);
  const title = description
    .trim()
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
  const content = renderTemplate(nextId, priority, title, keyInput.trim() || undefined);

  await busy.run(
    "Creating todo…",
    async () => {
      await vscode.workspace.fs.createDirectory(rootUri);
      await vscode.workspace.fs.writeFile(target, Buffer.from(content, "utf8"));
      await config.writeConfigFile?.({ force: true });
      await config.applyGitignore?.({ force: true });
      await repository.refresh();
    },
    "agendo.creatingTodo",
  );
  await vscode.commands.executeCommand("vscode.open", target);
}

export function renderTemplate(
  id: string,
  priority: TodoPriority,
  title: string,
  key?: string,
): string {
  return [
    "---",
    "status: pending",
    `priority: ${priority}`,
    `issue_id: "${id}"`,
    ...(key ? [`key: ${JSON.stringify(key)}`] : []),
    "tags: []",
    "dependencies: []",
    "---",
    "",
    `# ${title}`,
    "",
    "## Problem Statement",
    "",
    "",
    "## Acceptance Criteria",
    "",
    "- [ ] ",
    "",
    "## Resume Context",
    "",
    "**Current state:** Newly created and awaiting triage.",
    "",
    "**Next step:** Review the problem statement and define acceptance criteria.",
    "",
    "## Work Log",
    "",
    "",
  ].join("\n");
}
