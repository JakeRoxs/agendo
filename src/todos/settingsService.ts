import * as vscode from "vscode";
import { Command } from "../commands";
import { Settings } from "../configuration";
import {
  BOARD_CARD_FIELDS,
  normalizeBoardStatusOrder,
  type BoardMessage,
  type BoardViewProvider,
} from "./boardViewProvider";
import { validateSonarUrl } from "./codeScanningService";
import { compareVersions, isValidComponentVersion } from "./componentVersions";
import {
  type ConfigService,
  DEFAULT_TODOS_CONFIG,
  type ViewMode,
} from "./configService";
import {
  BOARD_DEFAULTS,
  BOARD_ENUM_TUPLES,
} from "./settingsCatalog";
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

/** Effective board presentation preferences for one board scope. */
export interface BoardPreferenceSnapshot {
  scope: "todos" | "code-scanning";
  hiddenStatuses: TodoStatus[];
  statusOrder: TodoStatus[];
  cardFieldOrder: string[];
  hiddenCardFields: string[];
  cardDensity: string;
  sort: string;
  descriptionPreview: string;
  hideEmptyColumns: boolean;
  showMetadataLabels: boolean;
  dateFormat: string;
  tagLimit: string;
  titleWrapping: string;
  missingValueBehavior: string;
  cardAccent: string;
  columnWidth: string;
  terminalCardLimit: string;
  grouping: string;
  columnSorts: Record<string, string>;
  wipLimits: Record<string, number>;
}

/**
 * Canvas action name, board message, the field used to confirm the write, and
 * an optional custom comparison when the stored value differs from the
 * submitted one (e.g. the provider normalizes before persisting). The provider
 * remains the only validator and persistence owner.
 */
interface BoardPreferenceSpec {
  readonly action: string;
  /** Validates the canvas payload and returns the value to persist. */
  readonly readValue: (payload: Record<string, unknown>) => any;
  /** Builds the board message for the provider's validated action surface. */
  readonly message: (value: any, payload: Record<string, unknown>) => BoardMessage;
  readonly snapshotField?: keyof BoardPreferenceSnapshot;
  /** Defaults to strict equality against the snapshot field. */
  readonly matches?: (stored: unknown, submitted: unknown) => boolean;
}

function requireBoardEnum(
  value: unknown,
  tuple: readonly string[],
  label: string,
): string {
  if (typeof value !== "string" || !tuple.includes(value)) {
    throw new Error(`Invalid ${label}: ${String(value)}`);
  }
  return value;
}

/** Scalar board preference actions shared by both board scopes. */
const BOARD_PREFERENCE_SPECS: Readonly<Record<string, BoardPreferenceSpec>> = {
  "set-board-card-density": {
    action: "set-board-card-density",
    snapshotField: "cardDensity",
    readValue: (payload) => requireBoardEnum(payload.value, BOARD_ENUM_TUPLES.cardDensity, "card density"),
    message: (value) => ({ type: "setCardDensity", density: value }),
  },
  "set-board-sort": {
    action: "set-board-sort",
    snapshotField: "sort",
    readValue: (payload) => requireBoardEnum(payload.value, BOARD_ENUM_TUPLES.sort, "board sort"),
    message: (value) => ({ type: "setBoardSort", sort: value }),
  },
  "set-board-description-preview": {
    action: "set-board-description-preview",
    snapshotField: "descriptionPreview",
    readValue: (payload) =>
      requireBoardEnum(payload.value, BOARD_ENUM_TUPLES.descriptionPreview, "description preview"),
    message: (value) => ({ type: "setDescriptionPreview", descriptionPreview: value }),
  },
  "set-board-hide-empty-columns": {
    action: "set-board-hide-empty-columns",
    snapshotField: "hideEmptyColumns",
    readValue: (payload) => {
      if (typeof payload.value !== "boolean") {
        throw new TypeError("Missing or invalid boolean setting: value");
      }
      return payload.value;
    },
    message: (value) => ({ type: "setHideEmptyColumns", enabled: value }),
  },
  "set-board-metadata-labels": {
    action: "set-board-metadata-labels",
    snapshotField: "showMetadataLabels",
    readValue: (payload) => {
      if (typeof payload.value !== "boolean") {
        throw new TypeError("Missing or invalid boolean setting: value");
      }
      return payload.value;
    },
    message: (value) => ({ type: "setMetadataLabels", enabled: value }),
  },
  "set-board-date-format": {
    action: "set-board-date-format",
    snapshotField: "dateFormat",
    readValue: (payload) => requireBoardEnum(payload.value, BOARD_ENUM_TUPLES.dateFormat, "date format"),
    message: (value) => ({ type: "setDateFormat", dateFormat: value }),
  },
  "set-board-tag-limit": {
    action: "set-board-tag-limit",
    snapshotField: "tagLimit",
    readValue: (payload) => requireBoardEnum(payload.value, BOARD_ENUM_TUPLES.tagLimit, "tag limit"),
    message: (value) => ({ type: "setTagLimit", tagLimit: value }),
  },
  "set-board-title-wrapping": {
    action: "set-board-title-wrapping",
    snapshotField: "titleWrapping",
    readValue: (payload) => requireBoardEnum(payload.value, BOARD_ENUM_TUPLES.titleWrapping, "title wrapping"),
    message: (value) => ({ type: "setTitleWrapping", titleWrapping: value }),
  },
  "set-board-missing-value-behavior": {
    action: "set-board-missing-value-behavior",
    snapshotField: "missingValueBehavior",
    readValue: (payload) =>
      requireBoardEnum(payload.value, BOARD_ENUM_TUPLES.missingValueBehavior, "missing value behavior"),
    message: (value) => ({ type: "setMissingValueBehavior", missingValueBehavior: value }),
  },
  "set-board-card-accent": {
    action: "set-board-card-accent",
    snapshotField: "cardAccent",
    readValue: (payload) => requireBoardEnum(payload.value, BOARD_ENUM_TUPLES.cardAccent, "card accent"),
    message: (value) => ({ type: "setCardAccent", cardAccent: value }),
  },
  "set-board-column-width": {
    action: "set-board-column-width",
    snapshotField: "columnWidth",
    readValue: (payload) => requireBoardEnum(payload.value, BOARD_ENUM_TUPLES.columnWidth, "column width"),
    message: (value) => ({ type: "setColumnWidth", columnWidth: value }),
  },
  "set-board-terminal-card-limit": {
    action: "set-board-terminal-card-limit",
    snapshotField: "terminalCardLimit",
    readValue: (payload) =>
      requireBoardEnum(payload.value, BOARD_ENUM_TUPLES.terminalCardLimit, "terminal card limit"),
    message: (value) => ({ type: "setTerminalCardLimit", terminalCardLimit: value }),
  },
  "set-board-grouping": {
    action: "set-board-grouping",
    snapshotField: "grouping",
    readValue: (payload) => requireBoardEnum(payload.value, BOARD_ENUM_TUPLES.grouping, "board grouping"),
    message: (value) => ({ type: "setGrouping", grouping: value }),
  },
  "set-board-column-sort": {
    action: "set-board-column-sort",
    readValue: (payload) => {
      const status = requireTodoStatusValue(payload.status);
      const sort = payload.columnSort;
      const allowed: readonly string[] = BOARD_ENUM_TUPLES.sort;
      if (sort !== "global" && (typeof sort !== "string" || !allowed.includes(sort))) {
        throw new Error(`Invalid column sort: ${String(sort)}`);
      }
      return { status, sort };
    },
    message: (value) => ({ type: "setColumnSort", status: value.status, columnSort: value.sort }),
  },
  "set-board-wip-limit": {
    action: "set-board-wip-limit",
    readValue: (payload) => {
      const status = requireTodoStatusValue(payload.status);
      const limit = payload.limit;
      if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 0 || limit > 999) {
        throw new Error(`Invalid WIP limit: ${String(limit)}`);
      }
      return { status, limit };
    },
    message: (value) => ({ type: "setWipLimit", status: value.status, limit: value.limit }),
  },
  "set-board-card-field-visibility": {
    action: "set-board-card-field-visibility",
    readValue: (payload) => {
      if (typeof payload.field !== "string" || !BOARD_CARD_FIELDS.includes(payload.field as never)) {
        throw new Error(`Invalid card field: ${String(payload.field)}`);
      }
      if (typeof payload.value !== "boolean") {
        throw new TypeError("Missing or invalid boolean setting: value");
      }
      return { field: payload.field, visible: payload.value };
    },
    message: (value) => ({
      type: "setCardFieldVisibility",
      field: value.field,
      visible: value.visible,
    }),
  },
  "set-board-card-field-order": {
    action: "set-board-card-field-order",
    readValue: (payload) => {
      const fields = payload.fields;
      if (!Array.isArray(fields) || fields.some((field) => typeof field !== "string")) {
        throw new TypeError("Missing or invalid card field order: expected an array of field ids");
      }
      return fields;
    },
    message: (value) => ({ type: "reorderCardFields", fields: value }),
  },
  "set-board-status-order": {
    action: "set-board-status-order",
    snapshotField: "statusOrder",
    readValue: (payload) => {
      const statuses = payload.statuses;
      if (!Array.isArray(statuses) || statuses.some((status) => typeof status !== "string")) {
        throw new TypeError("Missing or invalid status order: expected an array of status ids");
      }
      return statuses;
    },
    message: (value) => ({ type: "reorderStatuses", statuses: value }),
    // The provider normalizes the submitted order (drops unknown ids, appends
    // missing statuses in default order) before persisting, so the stored value
    // will not textually match the submission.
    matches: (stored, submitted) =>
      JSON.stringify(stored) === JSON.stringify(normalizeBoardStatusOrder(submitted as TodoStatus[])),
  },
};

/**
 * Project one provider's public API into the settings info shape. The provider
 * owns persistence and validation; this only reads published values. Most
 * preferences come from `BoardSnapshot`; the status order is read through the
 * provider's dedicated wrapper because the snapshot carries only the visible
 * column order.
 */
function projectBoardPreferences(
  scope: "todos" | "code-scanning",
  provider: BoardViewProvider,
): BoardPreferenceSnapshot {
  const snapshot = provider.getSnapshot();
  const cardFields = Array.isArray(snapshot.cardFields) ? snapshot.cardFields : [];
  const statusOrder = provider.getStatusOrderPreference?.();
  return {
    scope,
    // Snapshot values can be temporarily overridden while focusing a collision;
    // settings must always expose and verify the persisted preference instead.
    hiddenStatuses: provider.getHiddenStatuses?.() ??
      (Array.isArray(snapshot.hiddenStatuses) ? [...snapshot.hiddenStatuses] : []),
    statusOrder: Array.isArray(statusOrder) ? [...statusOrder] : [],
    cardFieldOrder: cardFields.map((field) => field.field),
    hiddenCardFields: cardFields.filter((field) => !field.visible).map((field) => field.field),
    cardDensity: String(snapshot.cardDensity ?? BOARD_DEFAULTS.cardDensity),
    sort: String(snapshot.sort ?? BOARD_DEFAULTS.sort),
    descriptionPreview: String(snapshot.descriptionPreview ?? BOARD_DEFAULTS.descriptionPreview),
    hideEmptyColumns: Boolean(snapshot.hideEmptyColumns),
    showMetadataLabels: Boolean(snapshot.showMetadataLabels),
    dateFormat: String(snapshot.dateFormat ?? BOARD_DEFAULTS.dateFormat),
    tagLimit: String(snapshot.tagLimit ?? BOARD_DEFAULTS.tagLimit),
    titleWrapping: String(snapshot.titleWrapping ?? BOARD_DEFAULTS.titleWrapping),
    missingValueBehavior: String(snapshot.missingValueBehavior ?? BOARD_DEFAULTS.missingValueBehavior),
    cardAccent: String(snapshot.cardAccent ?? BOARD_DEFAULTS.cardAccent),
    columnWidth: String(snapshot.columnWidth ?? BOARD_DEFAULTS.columnWidth),
    terminalCardLimit:
      provider.getTerminalCardLimitPreference?.() ??
      String(snapshot.terminalCardLimit ?? BOARD_DEFAULTS.terminalCardLimit),
    grouping: String(snapshot.grouping ?? BOARD_DEFAULTS.grouping),
    columnSorts: snapshot.columnSorts ? { ...snapshot.columnSorts } : {},
    wipLimits: snapshot.wipLimits ? { ...snapshot.wipLimits } : {},
  };
}

/** Canvas action names this service routes to a board provider. */
const BOARD_PREFERENCE_ACTIONS = new Set(Object.keys(BOARD_PREFERENCE_SPECS));

function requireTodoStatusValue(value: unknown): TodoStatus {
  if (typeof value !== "string" || !TODO_STATUS_SET.has(value as TodoStatus)) {
    throw new Error(`Invalid status: ${String(value)}`);
  }
  return value as TodoStatus;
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
 * Host and root capabilities the settings canvas can rely on when it renders
 * and edits settings. The canvas mirrors this shape (`hostContext` in
 * `resources/canvas/agendo-work-session/settings.mjs`) and the catalog's
 * `CanvasHostContext`, so the three surfaces must agree on the field names.
 *
 * A setting is only editable where every requirement it lists is satisfied;
 * otherwise the canvas renders it read-only with the missing capability named.
 */
export interface HostCapabilities {
  /** The Agendo VS Code extension host is running and serving this canvas. */
  readonly extensionHost: boolean;
  /** An Agendo todos root is configured and open for this canvas. */
  readonly workspaceRoot: boolean;
  /** A board view provider is wired for the requested board scope. */
  readonly boardContext: boolean;
  /** VS Code SecretStorage is reachable for credential-backed settings. */
  readonly secretStorage: boolean;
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

  /**
   * Host and root capabilities for the canvas-facing settings contract.
   *
   * The extension host always runs this service, so `extensionHost` and
   * `secretStorage` are known facts rather than guesses. Root and board
   * presence come from the active root's resolved URI: `ConfigService.root`
   * always falls back to the packaged default, so reading the root *string*
   * would report a root that is not actually open. When the URI cannot be
   * resolved the service fails closed instead of asserting support.
   */
  private hostCapabilities(): HostCapabilities {
    const rootUri = this.config.getRootUri?.();
    const workspaceRoot = rootUri !== undefined;
    return {
      extensionHost: true,
      workspaceRoot,
      boardContext:
        workspaceRoot &&
        Boolean(this.boardViewProvider?.handleCanvasMessage) &&
        Boolean(this.scanningBoardViewProvider?.handleCanvasMessage),
      secretStorage: true,
    };
  }

  /** Read-only snapshot of the effective settings for the settings canvas. */
  async getSettingsInfo(): Promise<SettingsInfo> {
    const skillStatus = await this.getSkillStatus();
    const canvasStatus = await this.getCanvasStatus();
    return {
      extensionVersion: this.extensionVersion,
      host: this.hostCapabilities(),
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
        projectBoardPreferences("todos", this.boardViewProvider),
        projectBoardPreferences("code-scanning", this.scanningBoardViewProvider),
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
        if (BOARD_PREFERENCE_ACTIONS.has(action)) {
          return this.handleBoardPreference(payload, BOARD_PREFERENCE_SPECS[action]);
        }
        throw new Error(`Unknown settings action: ${action}`);
    }
  }

  /**
   * Route a board presentation preference to the provider that owns the
   * requested scope. The provider validates and persists; this service only
   * forwards the action and re-reads the resulting public snapshot so the
   * canvas can confirm the write took effect.
   */
  private async handleBoardPreference(
    payload: unknown,
    spec: BoardPreferenceSpec,
  ): Promise<SettingsActionResult> {
    const obj = this.requireObject(payload);
    const scope = this.requireBoardScope(payload, "scope");
    const value = spec.readValue(obj);
    const provider =
      scope === "code-scanning" ? this.scanningBoardViewProvider : this.boardViewProvider;
    await provider.handleCanvasMessage(spec.message(value, obj));
    provider.refresh();
    const snapshot = projectBoardPreferences(scope, provider);
    if (spec.snapshotField) {
      const stored = snapshot[spec.snapshotField];
      const applied = spec.matches ? spec.matches(stored, value) : stored === value;
      if (!applied) {
        throw new Error(
          `${spec.action} was not applied to the ${scope} board; the provider rejected the value.`,
        );
      }
    }
    return { success: true };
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
  /** Host/root capabilities this snapshot was produced in. */
  host: HostCapabilities;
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
  boards: BoardPreferenceSnapshot[];
}

export type SettingsActionResult = { success: true; reload?: boolean };
