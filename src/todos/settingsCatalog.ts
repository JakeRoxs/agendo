/**
 * Typed settings catalog for the Agendo extension.
 *
 * Inventory and metadata source for settings consumed or produced by the
 * extension: VS Code contributed settings (mirroring `contributes.configuration`
 * in package.json), board preferences persisted in workspace-state memento,
 * and secrets stored in VS Code SecretStorage. Runtime consumers use catalog
 * types, enum domains, keys, defaults, and per-entry availability requirements
 * where applicable.
 *
 * The catalog does not generate the manifest or drive UI yet. Parity tests
 * assert that catalog metadata, manifest contributions, and the hand-mirrored
 * canvas tables remain aligned.
 */

export type CatalogKind = "vscode" | "board" | "secret";

export type CatalogScope = "window" | "application" | "resource" | "board" | "secret-storage";

export type CatalogType = "boolean" | "string" | "object" | "string[]";

export type CatalogSource = "package.json" | "board memento" | "secret storage";

export type BoardScope = "todos" | "code-scanning";

/**
 * Host or root capability a setting depends on in order to be read or written.
 * A setting is available only when every requirement it lists is satisfied by
 * the current context. Surfaces render unavailable settings as read-only
 * instead of implying a successful save.
 */
export type SettingRequirement =
  | "extension-host"
  | "workspace-root"
  | "board-context"
  | "secret-storage";

/** Human-readable reasons used when a setting cannot be edited. */
export const SETTING_REQUIREMENT_LABELS: Readonly<Record<SettingRequirement, string>> = {
  "extension-host": "the Agendo VS Code extension host",
  "workspace-root": "an open Agendo todos root",
  "board-context": "a board view provider",
  "secret-storage": "VS Code SecretStorage",
};

/** The environment a surface renders settings against. */
export interface CanvasHostContext {
  readonly extensionHost: boolean;
  readonly workspaceRoot: boolean;
  readonly boardContext: boolean;
  readonly secretStorage: boolean;
}

/** The surface that actually edits a setting when the settings canvas does not. */
export type SettingEditSurface = "settings-canvas" | "board-ui" | "vscode-settings" | "none";

export interface CatalogEntry {
  readonly key: string;
  readonly kind: CatalogKind;
  readonly type: CatalogType;
  readonly defaultValue: unknown;
  readonly scope: CatalogScope;
  readonly source: CatalogSource;
  readonly enumValues?: readonly string[];
  /** Board scopes that persist this preference independently (board entries only). */
  readonly boardScopes?: readonly BoardScope[];
  /** Host/root capabilities this setting requires; empty when available everywhere. */
  readonly requirements: readonly SettingRequirement[];
  /** Surface that edits the setting, when it is not the settings canvas. */
  readonly editSurface?: SettingEditSurface;
  readonly description: string;
}

/** Requirements implied by a VS Code setting's effective scope. */
function vscodeRequirements(scope: CatalogScope): readonly SettingRequirement[] {
  return scope === "application" ? ["extension-host"] : ["extension-host", "workspace-root"];
}

/** Requirements for a board preference mirrored into VS Code settings. */
const BOARD_REQUIREMENTS: readonly SettingRequirement[] = [
  "extension-host",
  "workspace-root",
  "board-context",
];

/** Requirements for a credential stored in SecretStorage. */
const SECRET_REQUIREMENTS: readonly SettingRequirement[] = ["extension-host", "secret-storage"];

/** Whether a surface may edit a setting in the given context. */
export function isSettingAvailable(entry: CatalogEntry, context: CanvasHostContext): boolean {
  return missingSettingRequirements(entry, context).length === 0;
}

/** Requirement token to the `CanvasHostContext` flag that satisfies it. */
const REQUIREMENT_FLAGS: Readonly<Record<SettingRequirement, keyof CanvasHostContext>> = {
  "extension-host": "extensionHost",
  "workspace-root": "workspaceRoot",
  "board-context": "boardContext",
  "secret-storage": "secretStorage",
};

/** Requirements a setting still needs in the given context. */
export function missingSettingRequirements(
  entry: CatalogEntry,
  context: CanvasHostContext,
): SettingRequirement[] {
  return entry.requirements.filter((requirement) => !context[REQUIREMENT_FLAGS[requirement]]);
}

/** A catalog entry before derived availability metadata is applied. */
type RawEntry = Omit<CatalogEntry, "requirements">;

/**
 * Per-key overrides for derived availability metadata. Most entries derive
 * their requirements from scope and kind; these are the exceptions that need
 * an explicit statement.
 */
const ENTRY_OVERRIDES: Readonly<Record<string, Partial<CatalogEntry>>> = {
  // Section order is edited from the canvas todo page's drag handles, not the
  // settings page, so the settings canvas must not render a duplicate editor.
  "agendo.canvas.sectionOrder": { editSurface: "board-ui" },
};

function derive(entry: RawEntry, requirements: readonly SettingRequirement[]): CatalogEntry {
  return { ...entry, requirements, ...ENTRY_OVERRIDES[entry.key] };
}

/** VS Code contributed settings, mirroring package.json contributes.configuration. */
const VSCODE_RAW: readonly RawEntry[] = [
  {
    key: "agendo.codeScanning.sortByDate",
    kind: "vscode",
    type: "boolean",
    defaultValue: false,
    scope: "window",
    source: "package.json",
    description:
      "Sort code-scanning todos by last modified date independently of the regular Todos view.",
  },
  {
    key: "agendo.codeScanning.sonarqube.url",
    kind: "vscode",
    type: "string",
    defaultValue: "",
    scope: "window",
    source: "package.json",
    description:
      "SonarQube server URL. Tokens are stored separately in VS Code SecretStorage, never in settings.",
  },
  {
    key: "agendo.codeScanning.sonarqube.projectKey",
    kind: "vscode",
    type: "string",
    defaultValue: "",
    scope: "window",
    source: "package.json",
    description: "SonarQube project key used for importing unresolved issues.",
  },
  {
    key: "agendo.root",
    kind: "vscode",
    type: "string",
    defaultValue: "docs/todos",
    scope: "window",
    source: "package.json",
    description: "Workspace-relative path to the root todos folder.",
  },
  {
    key: "agendo.defaultPriority",
    kind: "vscode",
    type: "string",
    defaultValue: "p3",
    scope: "window",
    source: "package.json",
    enumValues: ["p1", "p2", "p3"],
    description: "Default priority applied to newly created todos.",
  },
  {
    key: "agendo.completedFolder",
    kind: "vscode",
    type: "string",
    defaultValue: "completed",
    scope: "window",
    source: "package.json",
    description: "Subfolder name (under the root) for completed todos.",
  },
  {
    key: "agendo.cancelledFolder",
    kind: "vscode",
    type: "string",
    defaultValue: "cancelled",
    scope: "window",
    source: "package.json",
    description: "Subfolder name (under the root) for cancelled todos.",
  },
  {
    key: "agendo.backloggedFolder",
    kind: "vscode",
    type: "string",
    defaultValue: "backlogged",
    scope: "window",
    source: "package.json",
    description: "Subfolder name (under the root) for backlogged todos.",
  },
  {
    key: "agendo.viewMode",
    kind: "vscode",
    type: "string",
    defaultValue: "default",
    scope: "window",
    source: "package.json",
    enumValues: ["default", "editor", "preview", "previewEditor", "canvas"],
    description:
      "How todos open when clicked: VS Code's default, the forced source editor, the markdown preview, VS Code's beta preview editor, or the work-session canvas.",
  },
  {
    key: "agendo.gitignoreTodos",
    kind: "vscode",
    type: "boolean",
    defaultValue: true,
    scope: "window",
    source: "package.json",
    description:
      "When enabled, write a .gitignore into the todos root folder that ignores everything except the .gitignore itself and .agendo-config.json, so the config stays discoverable by search tools and the Agendo skill.",
  },
  {
    key: "agendo.skillUpdateSource",
    kind: "vscode",
    type: "string",
    defaultValue: "https://raw.githubusercontent.com/JakeRoxs/agendo/main/resources/skill",
    scope: "window",
    source: "package.json",
    description:
      "HTTPS base URL for checking and installing the skill from source. Defaults to GitHub/main, which can differ from the version bundled in this extension.",
  },
  {
    key: "agendo.canvasUpdateSource",
    kind: "vscode",
    type: "string",
    defaultValue:
      "https://raw.githubusercontent.com/JakeRoxs/agendo/main/resources/canvas/agendo-work-session",
    scope: "window",
    source: "package.json",
    description:
      "HTTPS base URL for checking and installing the canvas from source. Defaults to GitHub/main, which can differ from the version bundled in this extension.",
  },
  {
    key: "agendo.canvas.showAskAgent",
    kind: "vscode",
    type: "boolean",
    defaultValue: true,
    scope: "application",
    source: "package.json",
    description: "Show the Ask Agent panel in Agendo's VS Code work-session canvas.",
  },
  {
    key: "agendo.canvas.sectionOrder",
    kind: "vscode",
    type: "object",
    defaultValue: {},
    scope: "window",
    source: "package.json",
    description:
      "Per-status section order for the work-session canvas todo page, keyed by todo status. Managed by dragging or moving section handles in the canvas; each status keeps an independent order and the defaults apply until customized. The todo page's section reorder controls are the only edit surface for this setting; the settings page shows it read-only.",
  },
  {
    key: "agendo.showDependencyNodes",
    kind: "vscode",
    type: "boolean",
    defaultValue: false,
    scope: "window",
    source: "package.json",
    description:
      "When enabled, blocked todos appear as collapsible dependency nodes under their blockers in the tree view instead of in their priority group.",
  },
  {
    key: "agendo.skillUpdateCheck",
    kind: "vscode",
    type: "boolean",
    defaultValue: true,
    scope: "window",
    source: "package.json",
    description:
      "Notify once per bundled version when a newer bundled Skill or Canvas version is still available after activation. Automatic local updates and explicit source checks are independent of this setting.",
  },
  {
    key: "agendo.sortByDate",
    kind: "vscode",
    type: "boolean",
    defaultValue: false,
    scope: "window",
    source: "package.json",
    description:
      "When enabled, sort todos within each priority group by last modified date (most recent first) instead of by issue ID.",
  },
  {
    key: "agendo.groupBy",
    kind: "vscode",
    type: "string",
    defaultValue: "status",
    scope: "window",
    source: "package.json",
    enumValues: ["status", "priority", "group", "none"],
    description:
      "How todos are grouped in the tree view: by status (default), priority, group, or flat (none).",
  },
  {
    key: "agendo.criteriaChanges.enabled",
    kind: "vscode",
    type: "boolean",
    defaultValue: false,
    scope: "window",
    source: "package.json",
    description:
      "When enabled, criteria change settings are exposed in a dedicated settings panel instead of the per-todo page view.",
  },
  {
    key: "agendo.sessions.enabled",
    kind: "vscode",
    type: "boolean",
    defaultValue: true,
    scope: "window",
    source: "package.json",
    description:
      "Enable Agendo session capture, recap, and archiving. Disabling sessions keeps existing notes on disk.",
  },
  {
    key: "agendo.mcp.problems.enabled",
    kind: "vscode",
    type: "boolean",
    defaultValue: false,
    scope: "application",
    source: "package.json",
    description:
      "Enable the Agendo local MCP bridge, including live workspace discovery, diagnostics, and scanner refresh. Off by default; enable deliberately in User Settings. Workspace settings cannot enable the bridge.",
  },
  {
    key: "agendo.mcp.resultFormat",
    kind: "vscode",
    type: "string",
    defaultValue: "toon",
    scope: "application",
    source: "package.json",
    enumValues: ["toon", "json"],
    description:
      "Text format for Agendo MCP tool results. Restart the Agendo MCP server after changing this setting. Structured results are unchanged.",
  },
];

/**
 * Typed runtime constants for board preferences. These are the single source
 * of truth consumed by `boardViewProvider.ts` and its tests; the catalog
 * entries below reference them so metadata and runtime never drift.
 */
export const BOARD_ENUM_TUPLES = {
  cardDensity: ["compact", "comfortable", "spacious"] as const,
  sort: ["default", "priority", "id", "title", "createdAt", "updatedAt"] as const,
  descriptionPreview: ["hidden", "oneLine", "twoLines"] as const,
  dateFormat: ["relative", "short", "full"] as const,
  tagLimit: ["all", "1", "2", "3", "5"] as const,
  titleWrapping: ["oneLine", "twoLines", "unlimited"] as const,
  missingValueBehavior: ["omit", "placeholder"] as const,
  cardAccent: ["priority", "status", "blocked", "none"] as const,
  columnWidth: ["narrow", "standard", "wide"] as const,
  terminalCardLimit: ["all", "10", "25", "50", "100"] as const,
  grouping: ["none", "priority", "group", "epic"] as const,
} as const;

/** Typed default values for every board preference. */
export const BOARD_DEFAULTS = {
  hiddenStatuses: [] as string[],
  statusOrder: [] as string[],
  cardFieldOrder: [] as string[],
  hiddenCardFields: ["createdAt", "updatedAt"] as string[],
  cardDensity: "comfortable" as const,
  sort: "default" as const,
  descriptionPreview: "hidden" as const,
  hideEmptyColumns: false as const,
  showMetadataLabels: false as const,
  dateFormat: "full" as const,
  tagLimit: "all" as const,
  titleWrapping: "twoLines" as const,
  missingValueBehavior: "omit" as const,
  cardAccent: "priority" as const,
  columnWidth: "standard" as const,
  terminalCardLimit: "all" as const,
  columnSorts: {} as Record<string, unknown>,
  grouping: "none" as const,
  wipLimits: {} as Record<string, unknown>,
} as const;

/** Canonical memento key strings for all 19 board preferences. */
export const BOARD_PREFERENCE_KEYS = {
  hiddenStatuses: "agendo.board.hiddenStatuses",
  statusOrder: "agendo.board.statusOrder",
  cardFieldOrder: "agendo.board.cardFieldOrder",
  hiddenCardFields: "agendo.board.hiddenCardFields",
  cardDensity: "agendo.board.cardDensity",
  sort: "agendo.board.sort",
  descriptionPreview: "agendo.board.descriptionPreview",
  hideEmptyColumns: "agendo.board.hideEmptyColumns",
  showMetadataLabels: "agendo.board.showMetadataLabels",
  dateFormat: "agendo.board.dateFormat",
  tagLimit: "agendo.board.tagLimit",
  titleWrapping: "agendo.board.titleWrapping",
  missingValueBehavior: "agendo.board.missingValueBehavior",
  cardAccent: "agendo.board.cardAccent",
  columnWidth: "agendo.board.columnWidth",
  terminalCardLimit: "agendo.board.terminalCardLimit",
  columnSorts: "agendo.board.columnSorts",
  grouping: "agendo.board.grouping",
  wipLimits: "agendo.board.wipLimits",
} as const;

/**
 * Board presentation preferences persisted in workspace-state memento
 * (vscode.Memento), not VS Code settings. Each board scope (todos and
 * code-scanning) keeps independent values; the code-scanning board prefixes
 * keys with `agendo.codeScanning.board.`. Defaults and enum domains reference
 * the typed constants above — the single runtime source.
 */
const BOARD_RAW: readonly RawEntry[] = [
  {
    key: BOARD_PREFERENCE_KEYS.hiddenStatuses,
    kind: "board",
    type: "string[]",
    defaultValue: BOARD_DEFAULTS.hiddenStatuses,
    scope: "board",
    source: "board memento",
    boardScopes: ["todos", "code-scanning"],
    description: "Todo status columns hidden on the work-session board.",
  },
  {
    key: BOARD_PREFERENCE_KEYS.statusOrder,
    kind: "board",
    type: "string[]",
    defaultValue: BOARD_DEFAULTS.statusOrder,
    scope: "board",
    source: "board memento",
    boardScopes: ["todos", "code-scanning"],
    description: "Display order of status columns on the work-session board.",
  },
  {
    key: BOARD_PREFERENCE_KEYS.cardFieldOrder,
    kind: "board",
    type: "string[]",
    defaultValue: BOARD_DEFAULTS.cardFieldOrder,
    scope: "board",
    source: "board memento",
    boardScopes: ["todos", "code-scanning"],
    description: "Display order of card fields on the work-session board.",
  },
  {
    key: BOARD_PREFERENCE_KEYS.hiddenCardFields,
    kind: "board",
    type: "string[]",
    defaultValue: BOARD_DEFAULTS.hiddenCardFields,
    scope: "board",
    source: "board memento",
    boardScopes: ["todos", "code-scanning"],
    description: "Card fields hidden on the work-session board.",
  },
  {
    key: BOARD_PREFERENCE_KEYS.cardDensity,
    kind: "board",
    type: "string",
    defaultValue: BOARD_DEFAULTS.cardDensity,
    scope: "board",
    source: "board memento",
    boardScopes: ["todos", "code-scanning"],
    enumValues: BOARD_ENUM_TUPLES.cardDensity,
    description: "Card density on the work-session board.",
  },
  {
    key: BOARD_PREFERENCE_KEYS.sort,
    kind: "board",
    type: "string",
    defaultValue: BOARD_DEFAULTS.sort,
    scope: "board",
    source: "board memento",
    boardScopes: ["todos", "code-scanning"],
    enumValues: BOARD_ENUM_TUPLES.sort,
    description: "Sort order of cards within a status column on the work-session board.",
  },
  {
    key: BOARD_PREFERENCE_KEYS.descriptionPreview,
    kind: "board",
    type: "string",
    defaultValue: BOARD_DEFAULTS.descriptionPreview,
    scope: "board",
    source: "board memento",
    boardScopes: ["todos", "code-scanning"],
    enumValues: BOARD_ENUM_TUPLES.descriptionPreview,
    description: "How much of a todo's description is shown on its board card.",
  },
  {
    key: BOARD_PREFERENCE_KEYS.hideEmptyColumns,
    kind: "board",
    type: "boolean",
    defaultValue: BOARD_DEFAULTS.hideEmptyColumns,
    scope: "board",
    source: "board memento",
    boardScopes: ["todos", "code-scanning"],
    description: "Hide status columns that contain no todos on the work-session board.",
  },
  {
    key: BOARD_PREFERENCE_KEYS.showMetadataLabels,
    kind: "board",
    type: "boolean",
    defaultValue: BOARD_DEFAULTS.showMetadataLabels,
    scope: "board",
    source: "board memento",
    boardScopes: ["todos", "code-scanning"],
    description: "Show metadata labels on board cards.",
  },
  {
    key: BOARD_PREFERENCE_KEYS.dateFormat,
    kind: "board",
    type: "string",
    defaultValue: BOARD_DEFAULTS.dateFormat,
    scope: "board",
    source: "board memento",
    boardScopes: ["todos", "code-scanning"],
    enumValues: BOARD_ENUM_TUPLES.dateFormat,
    description: "Date format used on board cards.",
  },
  {
    key: BOARD_PREFERENCE_KEYS.tagLimit,
    kind: "board",
    type: "string",
    defaultValue: BOARD_DEFAULTS.tagLimit,
    scope: "board",
    source: "board memento",
    boardScopes: ["todos", "code-scanning"],
    enumValues: BOARD_ENUM_TUPLES.tagLimit,
    description: "Maximum number of tags shown per board card.",
  },
  {
    key: BOARD_PREFERENCE_KEYS.titleWrapping,
    kind: "board",
    type: "string",
    defaultValue: BOARD_DEFAULTS.titleWrapping,
    scope: "board",
    source: "board memento",
    boardScopes: ["todos", "code-scanning"],
    enumValues: BOARD_ENUM_TUPLES.titleWrapping,
    description: "Title wrapping behavior on board cards.",
  },
  {
    key: BOARD_PREFERENCE_KEYS.missingValueBehavior,
    kind: "board",
    type: "string",
    defaultValue: BOARD_DEFAULTS.missingValueBehavior,
    scope: "board",
    source: "board memento",
    boardScopes: ["todos", "code-scanning"],
    enumValues: BOARD_ENUM_TUPLES.missingValueBehavior,
    description: "Whether board cards omit or show a placeholder for missing fields.",
  },
  {
    key: BOARD_PREFERENCE_KEYS.cardAccent,
    kind: "board",
    type: "string",
    defaultValue: BOARD_DEFAULTS.cardAccent,
    scope: "board",
    source: "board memento",
    boardScopes: ["todos", "code-scanning"],
    enumValues: BOARD_ENUM_TUPLES.cardAccent,
    description: "Accent color source used on board cards.",
  },
  {
    key: BOARD_PREFERENCE_KEYS.columnWidth,
    kind: "board",
    type: "string",
    defaultValue: BOARD_DEFAULTS.columnWidth,
    scope: "board",
    source: "board memento",
    boardScopes: ["todos", "code-scanning"],
    enumValues: BOARD_ENUM_TUPLES.columnWidth,
    description: "Column width on the work-session board.",
  },
  {
    key: BOARD_PREFERENCE_KEYS.terminalCardLimit,
    kind: "board",
    type: "string",
    defaultValue: BOARD_DEFAULTS.terminalCardLimit,
    scope: "board",
    source: "board memento",
    boardScopes: ["todos", "code-scanning"],
    enumValues: BOARD_ENUM_TUPLES.terminalCardLimit,
    description: "Maximum number of cards shown in terminal status columns.",
  },
  {
    key: BOARD_PREFERENCE_KEYS.columnSorts,
    kind: "board",
    type: "object",
    defaultValue: BOARD_DEFAULTS.columnSorts,
    scope: "board",
    source: "board memento",
    boardScopes: ["todos", "code-scanning"],
    description: "Per-status sort overrides for the work-session board, keyed by todo status.",
  },
  {
    key: BOARD_PREFERENCE_KEYS.grouping,
    kind: "board",
    type: "string",
    defaultValue: BOARD_DEFAULTS.grouping,
    scope: "board",
    source: "board memento",
    boardScopes: ["todos", "code-scanning"],
    enumValues: BOARD_ENUM_TUPLES.grouping,
    description: "How cards are grouped on the work-session board.",
  },
  {
    key: BOARD_PREFERENCE_KEYS.wipLimits,
    kind: "board",
    type: "object",
    defaultValue: BOARD_DEFAULTS.wipLimits,
    scope: "board",
    source: "board memento",
    boardScopes: ["todos", "code-scanning"],
    description: "Per-status WIP limits for the work-session board, keyed by todo status.",
  },
];

/**
 * Secrets stored in VS Code SecretStorage, never in contributed settings or
 * memento. Keys below are patterns only; the catalog never stores credential
 * values.
 */
const SECRET_RAW: readonly RawEntry[] = [
  {
    key: "agendo.sonarqube:<server>",
    kind: "secret",
    type: "string",
    defaultValue: undefined,
    scope: "secret-storage",
    source: "secret storage",
    description:
      "SonarQube user token for the configured server, stored in VS Code SecretStorage under a per-server key. Never surfaced as a contributed setting.",
  },
  {
    key: "agendo.fossa:<project>",
    kind: "secret",
    type: "string",
    defaultValue: undefined,
    scope: "secret-storage",
    source: "secret storage",
    description:
      "FOSSA API token stored in VS Code SecretStorage under a per-project key. Never surfaced as a contributed setting.",
  },
];

/**
 * VS Code contributed settings with derived availability metadata. Application
 * scope needs only the extension host; workspace scope additionally needs an
 * open todos root.
 */
export const VSCODE_SETTINGS: readonly CatalogEntry[] = VSCODE_RAW.map((entry) =>
  derive(entry, vscodeRequirements(entry.scope)),
);

/** Board preferences mirrored into VS Code settings, one key per board scope. */
export const BOARD_PREFERENCES: readonly CatalogEntry[] = BOARD_RAW.map((entry) =>
  derive(entry, BOARD_REQUIREMENTS),
);

/** Credential key patterns; values live in SecretStorage, never here. */
export const SECRET_ENTRIES: readonly CatalogEntry[] = SECRET_RAW.map((entry) =>
  derive(entry, SECRET_REQUIREMENTS),
);

export const SETTINGS_CATALOG: readonly CatalogEntry[] = [
  ...VSCODE_SETTINGS,
  ...BOARD_PREFERENCES,
  ...SECRET_ENTRIES,
];
