import * as vscode from "vscode";
import { Command } from "../commands";
import { Settings } from "../configuration";
import type { BoardViewProvider } from "./boardViewProvider";
import { validateSonarUrl } from "./codeScanningService";
import { compareVersions, isValidComponentVersion } from "./componentVersions";
import {
  type ConfigService,
  DEFAULT_TODOS_CONFIG,
  type ViewMode,
} from "./configService";
import { validateCatalogValue } from "./settingsValueValidator";
import { TODO_STATUSES, type TodoStatus } from "./todoModel";
import { normalizeSectionOrder } from "./sectionOrder";
import type { TodoRepository } from "./todoRepository";

interface RefreshableTreeProvider {
  refresh(): void;
}

/** Lifecycle statuses used to validate board visibility actions. */
const TODO_STATUS_SET = new Set<TodoStatus>(TODO_STATUSES);

/** A todo status is a known lifecycle token. */
function isTodoStatus(value: unknown): value is TodoStatus {
  return typeof value === "string" && TODO_STATUS_SET.has(value as TodoStatus);
}

/** A configured update source is an HTTPS base URL without embedded credentials. */
function isValidSourceUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.search && !url.hash;
  } catch {
    return false;
  }
}

/** Normalized component status for the settings canvas; versions are
 * validity-gated so malformed metadata reads as unknown, never as an update. */
export interface ComponentSettingsStatus {
  known: boolean;
  installed: boolean;
  installedVersion?: string;
  bundledVersion?: string;
  sourceUrl?: string;
  sourceVersion?: string;
  sourceError?: string;
  bundledUpdateAvailable: boolean;
  sourceUpdateAvailable: boolean;
}

/** Derive the canvas-facing component status from a manager snapshot. */
function normalizeComponentStatus(status: unknown): ComponentSettingsStatus {
  if (!status || typeof status !== "object") {
    return {
      known: false,
      installed: false,
      bundledUpdateAvailable: false,
      sourceUpdateAvailable: false,
    };
  }
  const raw = status as {
    installed?: unknown;
    installedVersion?: unknown;
    bundledVersion?: unknown;
    sourceUrl?: unknown;
    sourceVersion?: unknown;
    sourceError?: unknown;
  };
  const installed = raw.installed === true;
  const installedVersion = isValidComponentVersion(raw.installedVersion)
    ? raw.installedVersion
    : undefined;
  const bundledVersion = isValidComponentVersion(raw.bundledVersion)
    ? raw.bundledVersion
    : undefined;
  const sourceVersion = isValidComponentVersion(raw.sourceVersion) ? raw.sourceVersion : undefined;
  const bundledUpdateAvailable =
    installed &&
    installedVersion !== undefined &&
    bundledVersion !== undefined &&
    compareVersions(bundledVersion, installedVersion) > 0;
  const sourceUpdateAvailable =
    installed &&
    installedVersion !== undefined &&
    sourceVersion !== undefined &&
    compareVersions(sourceVersion, installedVersion) > 0;
  const result: ComponentSettingsStatus = {
    known: true,
    installed,
    bundledUpdateAvailable,
    sourceUpdateAvailable,
  };
  if (installedVersion !== undefined) result.installedVersion = installedVersion;
  if (bundledVersion !== undefined) result.bundledVersion = bundledVersion;
  if (typeof raw.sourceUrl === "string") result.sourceUrl = raw.sourceUrl;
  if (sourceVersion !== undefined) result.sourceVersion = sourceVersion;
  if (typeof raw.sourceError === "string") result.sourceError = raw.sourceError;
  return result;
}

/**
 * Validated settings actions for the consolidated settings canvas.
 *
 * Workspace-scoped actions write through the injected setter. Project-data
 * actions also refresh the config projection and gitignore; display, connection,
 * and update preferences are not projected to the agent config. User-default
 * actions write through the global setter so they are unaffected by workspace
 * overrides. Board column visibility
 * is persisted per scope in the board view provider's memento. Navigation and
 * component actions execute their underlying VS Code commands.
 */
export class SettingsService {
  private readonly get: <T>(key: Settings) => T;
  private readonly set: (
    key: Settings,
    value: unknown,
    folder?: vscode.WorkspaceFolder,
  ) => PromiseLike<void>;
  private readonly setDefault: (key: Settings, value: unknown) => PromiseLike<void>;
  private readonly executeCommand: (command: string, ...args: unknown[]) => Promise<unknown>;
  private readonly config: ConfigService;
  private readonly boardViewProvider: BoardViewProvider;
  private readonly scanningBoardViewProvider: BoardViewProvider;
  private readonly repository: TodoRepository;
  private readonly treeProvider: RefreshableTreeProvider;
  private readonly scanningTreeProvider: RefreshableTreeProvider;
  private readonly extensionVersion: string;
  private readonly getSkillStatus: () => Promise<unknown>;
  private readonly getCanvasStatus: () => Promise<unknown>;

  constructor(context: {
    get: <T>(key: Settings) => T;
    set: (key: Settings, value: unknown, folder?: vscode.WorkspaceFolder) => PromiseLike<void>;
    setDefault: (key: Settings, value: unknown) => PromiseLike<void>;
    executeCommand: (command: string, ...args: unknown[]) => Promise<unknown>;
    config: ConfigService;
    boardViewProvider: BoardViewProvider;
    scanningBoardViewProvider: BoardViewProvider;
    repository: TodoRepository;
    treeProvider: RefreshableTreeProvider;
    scanningTreeProvider: RefreshableTreeProvider;
    extensionVersion: string;
    getSkillStatus: () => Promise<unknown>;
    getCanvasStatus: () => Promise<unknown>;
  }) {
    this.get = context.get;
    this.set = context.set;
    this.setDefault = context.setDefault;
    this.executeCommand = context.executeCommand;
    this.config = context.config;
    this.boardViewProvider = context.boardViewProvider;
    this.scanningBoardViewProvider = context.scanningBoardViewProvider;
    this.repository = context.repository;
    this.treeProvider = context.treeProvider;
    this.scanningTreeProvider = context.scanningTreeProvider;
    this.extensionVersion = context.extensionVersion;
    this.getSkillStatus = context.getSkillStatus;
    this.getCanvasStatus = context.getCanvasStatus;
  }

  /** Read-only snapshot of the effective settings for the settings canvas. */
  async getSettingsInfo(): Promise<SettingsInfo> {
    const skillStatus = await this.getSkillStatus();
    const canvasStatus = await this.getCanvasStatus();
    return {
      extensionVersion: this.extensionVersion,
      skill: normalizeComponentStatus(skillStatus),
      canvas: normalizeComponentStatus(canvasStatus),
      workspace: {
        root: this.config.root,
        gitignored: this.config.gitignored,
        backloggedFolder: this.config.backloggedFolder,
        cancelledFolder: this.config.cancelledFolder,
        completedFolder: this.config.completedFolder,
        sonarQubeUrl: this.get<string>(Settings.SonarQubeUrl),
        sonarQubeProjectKey: this.get<string>(Settings.SonarQubeProjectKey),
      },
      viewOptions: {
        groupBy: this.get<string>(Settings.GroupBy),
        sortByDate: this.get<boolean>(Settings.SortByDate),
        viewMode: this.config.viewMode,
        showDependencyNodes: this.get<boolean>(Settings.ShowDependencyNodes),
        codeScanningSortByDate: this.get<boolean>(Settings.CodeScanningSortByDate),
        criteriaChangesEnabled: this.get<boolean>(Settings.CriteriaChangesEnabled),
        sessionsEnabled: this.get<boolean>(Settings.SessionsEnabled) !== false,
        mcpProblemsEnabled: this.get<boolean>(Settings.McpProblemsEnabled) !== false,
        skillUpdateCheck: this.get<boolean>(Settings.SkillUpdateCheck),
        skillUpdateSource: this.get<string>(Settings.SkillUpdateSource),
        canvasUpdateSource: this.get<string>(Settings.CanvasUpdateSource),
      },
      defaults: {
        root: this.globalValue(Settings.Root) ?? DEFAULT_TODOS_CONFIG.root,
        priority: this.globalValue<"p1" | "p2" | "p3">(Settings.DefaultPriority) ?? "p3",
        viewMode: this.globalValue<ViewMode>(Settings.ViewMode) ?? "default",
        skillUpdateCheck: this.globalValue<boolean>(Settings.SkillUpdateCheck) ?? true,
        showAskAgent: this.globalValue<boolean>(Settings.ShowAskAgent) ?? true,
        mcpResultFormat:
          this.globalValue<string>(Settings.McpResultFormat) === "json" ? "json" : "toon",
      },
      boards: [
        {
          scope: "todos",
          hiddenStatuses: this.boardViewProvider.getHiddenStatuses(),
        },
        {
          scope: "code-scanning",
          hiddenStatuses: this.scanningBoardViewProvider.getHiddenStatuses(),
        },
      ],
    };
  }

  /** Validate and apply a settings action from the canvas. */
  async handleSettingsAction(payload: unknown): Promise<SettingsActionResult> {
    const action = this.requireString(payload, "action");
    const component = this.requireOptionalString(payload, "component");
    const scope = this.requireOptionalString(payload, "scope");
    switch (action) {
      case "open-extension-settings":
      case "open-board":
      case "open-tree":
      case "check-source":
      case "install":
      case "check-components":
        return this.handleCommandAction(action, component, scope);
      case "install-bundled":
      case "install-source":
        return this.handleExplicitComponentAction(action, component);
      case "set-group-by":
        return this.handleGroupByAction(payload);
      case "toggle-criteria-changes":
      case "set-criteria-changes-enabled":
        return this.handleCriteriaChangesAction(payload);
      case "set-view-mode":
        return this.handleViewModeAction(payload);
      case "set-sort-by-date":
      case "set-code-scanning-sort-by-date":
      case "set-show-dependency-nodes":
      case "set-sessions-enabled":
      case "set-mcp-problems-enabled":
        return this.handleTreeBooleanAction(payload);
      case "set-root":
      case "set-gitignored":
      case "set-backlogged-folder":
      case "set-cancelled-folder":
      case "set-completed-folder":
        return this.handleFolderSetting(action, payload);
      case "set-sonarqube-url":
      case "set-sonarqube-project-key":
        return this.handleSonarQubeSetting(action, payload);
      case "set-default-root":
      case "set-default-priority":
      case "set-default-preview":
      case "set-default-update-check":
      case "set-show-ask-agent":
      case "set-mcp-result-format":
        return this.handleDefaultSetting(action, payload);
      case "set-skill-update-check":
        return this.handleSkillUpdateCheckAction(payload);
      case "set-skill-update-source":
      case "set-canvas-update-source":
        return this.handleUpdateSource(action, payload);
      case "set-board-status-visibility":
        return this.handleBoardStatusVisibility(payload);
      case "set-section-order":
        return this.handleSectionOrder(payload);
      default:
        throw new Error(`Unknown settings action: ${action}`);
    }
  }

  private async handleCommandAction(
    action: string,
    component: string | undefined,
    scope: string | undefined,
  ): Promise<SettingsActionResult> {
    switch (action) {
      case "open-extension-settings":
        await this.executeCommand("workbench.action.openSettings", "@ext:jakemorgeson.agendo");
        return { success: true, reload: false };
      case "open-board":
        if (scope !== undefined && scope !== "todos" && scope !== "code-scanning") {
          throw new Error(`Invalid board scope: ${scope}`);
        }
        if (scope === "code-scanning") {
          await this.executeCommand(Command.CodeScanningOpenBoard);
        } else {
          await this.executeCommand(Command.OpenBoard);
        }
        return { success: true, reload: false };
      case "open-tree":
        await this.executeCommand("workbench.view.extension.agendo");
        return { success: true, reload: false };
      case "check-source":
      case "install": {
        if (component !== "skill" && component !== "canvas") {
          throw new Error(`Invalid component: ${component}`);
        }
        await this.executeCommand(
          component === "skill" ? Command.ManageSkill : Command.ManageCanvas,
        );
        return { success: true };
      }
      case "check-components":
        // Check-only refresh: reports available versions and installs nothing.
        await this.executeCommand(Command.RefreshComponents);
        return { success: true };
      default:
        throw new Error(`Unknown settings action: ${action}`);
    }
  }

  /** Explicit bundled/source install for one component; no quick pick. */
  private async handleExplicitComponentAction(
    action: string,
    component: string | undefined,
  ): Promise<SettingsActionResult> {
    if (component !== "skill" && component !== "canvas") {
      throw new Error(`Invalid component: ${component}`);
    }
    const skill = component === "skill";
    let command: Command;
    if (action === "install-bundled") {
      command = skill ? Command.EnableSkill : Command.InstallCanvas;
    } else {
      command = skill ? Command.UpdateSkill : Command.UpdateCanvas;
    }
    await this.executeCommand(command);
    return { success: true };
  }

  private async handleGroupByAction(payload: unknown): Promise<SettingsActionResult> {
    const obj = this.requireObject(payload);
    const value = obj.value;
    const mode = value !== undefined ? value : obj.scope;
    if (typeof mode !== "string") {
      throw new TypeError(`Invalid groupBy mode: ${mode}`);
    }
    this.requireCatalogEnum(Settings.GroupBy, mode, `Invalid groupBy mode: ${mode}`);
    await this.set(Settings.GroupBy, mode);
    this.treeProvider.refresh();
    this.scanningTreeProvider.refresh();
    return { success: true };
  }

  private async handleCriteriaChangesAction(payload: unknown): Promise<SettingsActionResult> {
    const obj = this.requireObject(payload);
    if (obj.action === "toggle-criteria-changes") {
      const enabled = this.get<boolean>(Settings.CriteriaChangesEnabled);
      await this.set(Settings.CriteriaChangesEnabled, !enabled);
      this.treeProvider.refresh();
      this.scanningTreeProvider.refresh();
      return { success: true };
    }
    const enabled = this.requireBoolean(payload, "value", Settings.CriteriaChangesEnabled);
    await this.set(Settings.CriteriaChangesEnabled, enabled);
    this.treeProvider.refresh();
    this.scanningTreeProvider.refresh();
    return { success: true };
  }

  private async handleViewModeAction(payload: unknown): Promise<SettingsActionResult> {
    const mode = this.requireString(payload, "value");
    this.requireCatalogEnum(Settings.ViewMode, mode, `Invalid view mode: ${mode}`);
    await this.set(Settings.ViewMode, mode);
    return { success: true };
  }

  private async handleTreeBooleanAction(payload: unknown): Promise<SettingsActionResult> {
    const obj = this.requireObject(payload);
    const action = typeof obj.action === "string" ? obj.action : "";
    const enabled = this.requireBoolean(payload, "value", this.treeBooleanMember(action));
    if (obj.action === "set-sort-by-date") {
      await this.set(Settings.SortByDate, enabled);
      this.treeProvider.refresh();
      this.scanningTreeProvider.refresh();
      return { success: true };
    }
    if (obj.action === "set-show-dependency-nodes") {
      await this.set(Settings.ShowDependencyNodes, enabled);
      this.treeProvider.refresh();
      this.scanningTreeProvider.refresh();
      return { success: true };
    }
    if (obj.action === "set-sessions-enabled") {
      await this.set(Settings.SessionsEnabled, enabled);
      return { success: true };
    }
    if (obj.action === "set-mcp-problems-enabled") {
      await this.set(Settings.McpProblemsEnabled, enabled);
      return { success: true };
    }
    await this.set(Settings.CodeScanningSortByDate, enabled);
    this.scanningTreeProvider.refresh();
    return { success: true };
  }

  /** The catalog setting each tree boolean action writes. */
  private treeBooleanMember(action: string): Settings {
    switch (action) {
      case "set-sort-by-date":
        return Settings.SortByDate;
      case "set-show-dependency-nodes":
        return Settings.ShowDependencyNodes;
      case "set-sessions-enabled":
        return Settings.SessionsEnabled;
      case "set-mcp-problems-enabled":
        return Settings.McpProblemsEnabled;
      default:
        return Settings.CodeScanningSortByDate;
    }
  }

  private async handleSkillUpdateCheckAction(payload: unknown): Promise<SettingsActionResult> {
    const enabled = this.requireBoolean(payload, "value", Settings.SkillUpdateCheck);
    await this.set(Settings.SkillUpdateCheck, enabled);
    return { success: true };
  }

  private async handleFolderSetting(
    action: string,
    payload: unknown,
  ): Promise<SettingsActionResult> {
    let key: Settings;
    let value: unknown;
    let folder: vscode.WorkspaceFolder | undefined;
    if (action === "set-root") {
      value = this.requireRelativePath(payload, "value");
      key = Settings.Root;
      folder = this.config.getWorkspaceFolder();
    } else if (action === "set-gitignored") {
      value = this.requireBoolean(payload, "value", Settings.GitignoreTodos);
      key = Settings.GitignoreTodos;
    } else if (action === "set-backlogged-folder") {
      value = this.requireFolderName(payload, "value");
      key = Settings.BackloggedFolder;
    } else if (action === "set-cancelled-folder") {
      value = this.requireFolderName(payload, "value");
      key = Settings.CancelledFolder;
    } else if (action === "set-completed-folder") {
      value = this.requireFolderName(payload, "value");
      key = Settings.CompletedFolder;
    } else {
      throw new Error(`Unknown folder setting: ${action}`);
    }
    await this.set(key, value, folder);
    await this.refreshConfigProjection();
    await this.repository.refresh();
    return { success: true };
  }

  private async handleSonarQubeSetting(
    action: string,
    payload: unknown,
  ): Promise<SettingsActionResult> {
    const value = this.requireString(payload, "value");
    if (action === "set-sonarqube-url") {
      const trimmed = value.trim();
      if (trimmed) {
        validateSonarUrl(trimmed);
      }
      await this.set(Settings.SonarQubeUrl, trimmed);
      return { success: true };
    }
    await this.set(Settings.SonarQubeProjectKey, value.trim());
    return { success: true };
  }

  private async handleDefaultSetting(
    action: string,
    payload: unknown,
  ): Promise<SettingsActionResult> {
    if (action === "set-default-root") {
      const value = this.requireRelativePath(payload, "value");
      await this.setDefault(Settings.Root, value);
      return { success: true };
    }
    if (action === "set-default-priority") {
      const value = this.requireString(payload, "value");
      this.requireCatalogEnum(
        Settings.DefaultPriority,
        value,
        `Invalid default priority: ${value}`,
      );
      await this.setDefault(Settings.DefaultPriority, value);
      return { success: true };
    }
    if (action === "set-default-update-check") {
      const enabled = this.requireBoolean(payload, "value", Settings.SkillUpdateCheck);
      await this.setDefault(Settings.SkillUpdateCheck, enabled);
      return { success: true };
    }
    if (action === "set-show-ask-agent") {
      const enabled = this.requireBoolean(payload, "value", Settings.ShowAskAgent);
      await this.setDefault(Settings.ShowAskAgent, enabled);
      return { success: true };
    }
    if (action === "set-mcp-result-format") {
      const format = this.requireString(payload, "value");
      this.requireCatalogEnum(
        Settings.McpResultFormat,
        format,
        "MCP result format must be TOON or JSON",
      );
      await this.setDefault(Settings.McpResultFormat, format);
      return { success: true };
    }
    const mode = this.requireString(payload, "value");
    this.requireCatalogEnum(Settings.ViewMode, mode, `Invalid default preview mode: ${mode}`);
    await this.setDefault(Settings.ViewMode, mode);
    return { success: true };
  }

  private async handleUpdateSource(
    action: string,
    payload: unknown,
  ): Promise<SettingsActionResult> {
    const value = this.requireString(payload, "value");
    const trimmed = value.trim();
    const isSkillSource = action === "set-skill-update-source";
    if (trimmed && !isValidSourceUrl(trimmed)) {
      if (isSkillSource) {
        throw new Error(
          "Use an HTTPS skill update source URL without credentials, query, or fragment.",
        );
      }
      throw new Error(
        "Use an HTTPS canvas update source URL without credentials, query, or fragment.",
      );
    }
    let setting: Settings;
    if (isSkillSource) {
      setting = Settings.SkillUpdateSource;
    } else {
      setting = Settings.CanvasUpdateSource;
    }
    await this.set(setting, trimmed);
    return { success: true };
  }

  private async handleBoardStatusVisibility(payload: unknown): Promise<SettingsActionResult> {
    const visible = this.requireBoolean(payload, "value");
    const boardScope = this.requireBoardScope(payload, "scope");
    const status = this.requireTodoStatus(payload, "status");
    const provider =
      boardScope === "code-scanning" ? this.scanningBoardViewProvider : this.boardViewProvider;
    await provider.setStatusVisibility(status, visible);
    provider.refresh();
    return { success: true };
  }

  /**
   * Persist one status's section order. The saved order is normalized against
   * the shared section universe (unknown ids dropped, missing sections appended
   * in default order) and merged into the workspace-scoped setting per status,
   * so other statuses keep independent orders and the canvas needs no reload.
   */
  private async handleSectionOrder(payload: unknown): Promise<SettingsActionResult> {
    const status = this.requireTodoStatus(payload, "status");
    const order = this.requireObject(payload).order;
    if (!Array.isArray(order) || order.some((id) => typeof id !== "string")) {
      throw new TypeError("Missing or invalid section order: expected an array of section ids");
    }
    const saved = this.getSectionOrders();
    saved[status] = normalizeSectionOrder(status, order);
    await this.set(Settings.CanvasSectionOrder, saved);
    return { success: true, reload: false };
  }

  /** Saved per-status section orders for the canvas; malformed entries are skipped. */
  getSectionOrders(): Record<string, string[]> {
    const raw = this.get<unknown>(Settings.CanvasSectionOrder);
    const result: Record<string, string[]> = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return result;
    for (const [status, order] of Object.entries(raw as Record<string, unknown>)) {
      if (!isTodoStatus(status)) continue;
      if (!Array.isArray(order) || order.some((id) => typeof id !== "string")) continue;
      result[status] = [...order];
    }
    return result;
  }

  private requireString(payload: unknown, key: string): string {
    const obj = this.requireObject(payload);
    const value = obj[key];
    if (typeof value !== "string") {
      throw new TypeError(`Missing or invalid string setting: ${key}`);
    }
    return value;
  }

  private requireOptionalString(payload: unknown, key: string): string | undefined {
    const obj = this.requireObject(payload);
    const value = obj[key];
    if (value === undefined) {
      return undefined;
    }
    if (typeof value !== "string") {
      throw new TypeError(`Missing or invalid string setting: ${key}`);
    }
    return value;
  }

  private requireBoolean(payload: unknown, key: string, member?: Settings): boolean {
    const obj = this.requireObject(payload);
    const value = obj[key];
    if (member !== undefined) {
      // The catalog's declared type is authoritative when the setting is
      // cataloged; otherwise fall back to the generic check below.
      const result = validateCatalogValue(member, value);
      if (result.ok) {
        return value as boolean;
      }
    }
    if (typeof value !== "boolean") {
      throw new TypeError(`Missing or invalid boolean setting: ${key}`);
    }
    return value;
  }

  private requireObject(payload: unknown): Record<string, unknown> {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      throw new Error("Expected a settings action object");
    }
    return payload as Record<string, unknown>;
  }

  private requireRelativePath(payload: unknown, key: string): string {
    const value = this.requireString(payload, key);
    const trimmed = value.trim();
    if (!trimmed) {
      throw new Error(`Invalid relative path: ${value}`);
    }
    // Reject null/control characters.
    if (Array.from(trimmed).some((ch) => (ch.codePointAt(0) ?? 0) < 0x20)) {
      throw new Error(`Invalid relative path: ${value}`);
    }
    const normalized = trimmed.replace(/\\/g, "/");
    // Reject Windows drive paths (C:\...) and absolute paths.
    if (/^[A-Za-z]:/.test(normalized)) {
      throw new Error(`Invalid relative path: ${value}`);
    }
    if (normalized.startsWith("/")) {
      throw new Error(`Invalid relative path: ${value}`);
    }
    // Reject . and .. path segments (allow nested relative folders like a/b).
    for (const segment of normalized.split("/")) {
      if (segment === "." || segment === "..") {
        throw new Error(`Invalid relative path: ${value}`);
      }
    }
    return normalized;
  }

  private requireBoardScope(payload: unknown, key: string): "todos" | "code-scanning" {
    const value = this.requireString(payload, key);
    if (value !== "todos" && value !== "code-scanning") {
      throw new Error(`Invalid board scope: ${value}`);
    }
    return value;
  }

  /**
   * Validates a canvas payload value against the settings catalog's declared
   * enum domain. Cataloged settings are rejected when the value is not in the
   * catalog's `enumValues`; uncataloged members fall through to domain-specific
   * validation in the caller.
   */
  private requireCatalogEnum(member: Settings, value: string, message: string): void {
    const result = validateCatalogValue(member, value);
    if (!result.ok && result.reason === "enum-value") {
      throw new Error(message);
    }
  }

  private requireFolderName(payload: unknown, key: string): string {
    const value = this.requireRelativePath(payload, key);
    // The shared canvas loader reads lifecycle folders as a single subfolder name.
    if (!/^[\w.-]+$/.test(value)) {
      throw new Error(
        "Use a single folder name containing letters, numbers, underscores, dots, or hyphens.",
      );
    }
    return value;
  }

  private requireTodoStatus(payload: unknown, key: string): TodoStatus {
    const value = this.requireString(payload, key);
    if (!isTodoStatus(value)) {
      throw new Error(`Invalid status: ${value}`);
    }
    return value;
  }

  private globalValue<T>(key: Settings): T | undefined {
    const config = vscode.workspace.getConfiguration(Settings.Identifier);
    const inspect = config.inspect<T>(key);
    return inspect?.globalValue;
  }

  private async refreshConfigProjection(): Promise<void> {
    await this.config.writeConfigFile();
    await this.config.applyGitignore();
  }
}

export interface SettingsInfo {
  extensionVersion: string;
  skill: ComponentSettingsStatus;
  canvas: ComponentSettingsStatus;
  workspace: {
    root: string;
    gitignored: boolean;
    backloggedFolder: string;
    cancelledFolder: string;
    completedFolder: string;
    sonarQubeUrl: string;
    sonarQubeProjectKey: string;
  };
  viewOptions: {
    groupBy: string;
    sortByDate: boolean;
    viewMode: ViewMode;
    showDependencyNodes: boolean;
    codeScanningSortByDate: boolean;
    criteriaChangesEnabled: boolean;
    sessionsEnabled: boolean;
    mcpProblemsEnabled: boolean;
    skillUpdateCheck: boolean;
    skillUpdateSource: string;
    canvasUpdateSource: string;
  };
  defaults: {
    root: string;
    priority: string;
    viewMode: string;
    skillUpdateCheck: boolean;
    showAskAgent: boolean;
    mcpResultFormat: "toon" | "json";
  };
  boards: Array<{
    scope: "todos" | "code-scanning";
    hiddenStatuses: TodoStatus[];
  }>;
}

export type SettingsActionResult = { success: true; reload?: boolean };
