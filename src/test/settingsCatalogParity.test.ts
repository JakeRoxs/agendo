import * as assert from "node:assert";
import * as fs from "node:fs";
import * as path from "node:path";
import {
  BOARD_DEFAULTS,
  BOARD_ENUM_TUPLES,
  BOARD_PREFERENCE_KEYS,
  BOARD_PREFERENCES,
  SETTINGS_CATALOG,
  SETTING_REQUIREMENT_LABELS,
  VSCODE_SETTINGS,
  isSettingAvailable,
  missingSettingRequirements,
  type BoardScope,
  type CanvasHostContext,
  type CatalogEntry,
  type SettingRequirement,
} from "../todos/settingsCatalog";
import {
  BOARD_CARD_ACCENTS,
  BOARD_CARD_DENSITIES,
  BOARD_DATE_FORMATS,
  BOARD_DESCRIPTION_PREVIEWS,
  BOARD_GROUPINGS,
  BOARD_MISSING_VALUE_BEHAVIORS,
  BOARD_SORTS,
  BOARD_TAG_LIMITS,
  BOARD_TERMINAL_CARD_LIMITS,
  BOARD_TITLE_WRAPPINGS,
} from "../todos/boardViewProvider";

interface ManifestProperty {
  type?: string;
  default?: unknown;
  scope?: string;
  enum?: unknown;
  items?: { type?: string };
}

interface Manifest {
  contributes?: { configuration?: { properties?: Record<string, ManifestProperty> } };
}

function readManifest(): Record<string, ManifestProperty> {
  const manifestPath = path.resolve(__dirname, "../../package.json");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as Manifest;
  return manifest.contributes?.configuration?.properties ?? {};
}

/** Map a catalog board key to its scope-specific contributed settings key. */
function scopeKeyFor(key: string, scope: BoardScope): string {
  if (scope === "todos") return key;
  return `agendo.codeScanning.board.${key.replace("agendo.board.", "")}`;
}

/** Map catalog type to the manifest JSON-schema type. */
function manifestTypeFor(entry: CatalogEntry): string {
  switch (entry.type) {
    case "string[]":
      return "array";
    default:
      return entry.type;
  }
}

/** Map catalog scope to the effective manifest scope. */
function manifestScopeFor(scope: string): string {
  return scope === "board" ? "window" : scope;
}

/**
 * Derive the expected board preference metadata from the catalog's typed
 * constants. This replaces the previous hardcoded `BOARD_SPECS` mirror;
 * the test now verifies that each catalog entry's metadata agrees with the
 * single source of truth rather than a duplicated list.
 */
function expectedBoardMetadata(key: string): {
  type: string;
  defaultValue: unknown;
  enumValues?: readonly string[];
} {
  const shortName = key.replace("agendo.board.", "");
  const defaults = BOARD_DEFAULTS as Record<string, unknown>;
  const enums = BOARD_ENUM_TUPLES as Record<string, readonly string[]>;
  return {
    type:
      typeof defaults[shortName] === "boolean"
        ? "boolean"
        : typeof defaults[shortName] === "object" &&
            defaults[shortName] !== null &&
            !Array.isArray(defaults[shortName])
          ? "object"
          : Array.isArray(defaults[shortName])
            ? "string[]"
            : "string",
    defaultValue: defaults[shortName],
    enumValues: enums[shortName],
  };
}

suite("settings catalog parity", () => {
  const manifest = readManifest();

  test("every cataloged VS Code setting exists in the manifest with matching metadata", () => {
    assert.ok(VSCODE_SETTINGS.length > 0, "catalog lists at least one VS Code setting");
    for (const entry of VSCODE_SETTINGS) {
      const property = manifest[entry.key];
      assert.ok(property !== undefined, `${entry.key} is contributed in package.json`);
      assert.strictEqual(entry.kind, "vscode", `${entry.key} is marked as a VS Code setting`);
      assert.strictEqual(entry.source, "package.json", `${entry.key} records its source`);
      assert.strictEqual(
        property.type,
        entry.type,
        `${entry.key} type matches the manifest JSON-schema representation`,
      );
      assert.deepStrictEqual(
        property.default,
        entry.defaultValue,
        `${entry.key} default matches the manifest`,
      );
      assert.strictEqual(
        property.scope ?? "window",
        entry.scope,
        `${entry.key} effective scope matches the manifest (default is window)`,
      );
      assert.deepStrictEqual(
        property.enum,
        entry.enumValues === undefined ? undefined : [...entry.enumValues],
        `${entry.key} enum values match the manifest`,
      );
    }
  });

  test("every manifest setting is cataloged in both directions", () => {
    const expectedKeys = [
      ...VSCODE_SETTINGS.map((e) => e.key),
      ...BOARD_PREFERENCES.flatMap((e) =>
        (e.boardScopes ?? []).map((s) => scopeKeyFor(e.key, s)),
      ),
    ];
    const manifestKeys = Object.keys(manifest);
    assert.deepStrictEqual(
      manifestKeys.sort(),
      expectedKeys.sort(),
      "catalog and manifest cover the same settings in both directions",
    );
    assert.strictEqual(
      manifestKeys.length,
      expectedKeys.length,
      "no duplicate or missing settings between catalog and manifest",
    );
  });

  test("retired configured-source settings are gone from catalog and manifest", () => {
    const retired = ["agendo.skillUpdateSource", "agendo.canvasUpdateSource"];
    for (const key of retired) {
      assert.ok(
        !SETTINGS_CATALOG.some((entry) => entry.key === key),
        `${key} must not remain in the catalog`,
      );
      assert.ok(!Object.keys(manifest).includes(key), `${key} must not remain in package.json`);
    }
  });

  test("every board preference is contributed in both scope namespaces", () => {
    for (const entry of BOARD_PREFERENCES) {
      for (const scope of entry.boardScopes ?? []) {
        const key = scopeKeyFor(entry.key, scope);
        const property = manifest[key];
        assert.ok(property !== undefined, `${key} is contributed in package.json`);
        assert.strictEqual(
          property.type,
          manifestTypeFor(entry),
          `${key} type matches the manifest JSON-schema representation`,
        );
        assert.deepStrictEqual(
          property.default,
          entry.defaultValue,
          `${key} default matches the catalog`,
        );
        if (entry.enumValues) {
          assert.deepStrictEqual(
            property.enum,
            [...entry.enumValues],
            `${key} enum values match the catalog`,
          );
        }
        if (entry.type === "string[]") {
          assert.deepStrictEqual(
            property.items,
            { type: "string" },
            `${key} items schema matches the catalog string[] type`,
          );
        }
        assert.strictEqual(
          property.scope ?? "window",
          manifestScopeFor(entry.scope),
          `${key} effective scope matches (board prefs default to window)`,
        );
      }
    }
  });

  test("every board preference is cataloged exactly once with correct metadata", () => {
    const boardEntries = SETTINGS_CATALOG.filter((entry) => entry.kind === "board");
    assert.strictEqual(
      boardEntries.length,
      Object.keys(BOARD_PREFERENCE_KEYS).length,
      "catalog contains exactly the known board preferences",
    );

    const catalogKeys = boardEntries.map((entry) => entry.key);
    assert.strictEqual(
      new Set(catalogKeys).size,
      catalogKeys.length,
      "no board preference is cataloged twice",
    );
    assert.deepStrictEqual(
      [...catalogKeys].sort(),
      Object.values(BOARD_PREFERENCE_KEYS).sort(),
      "board preference keys match the typed key map exactly",
    );

    for (const entry of boardEntries) {
      const expected = expectedBoardMetadata(entry.key);
      assert.strictEqual(entry.scope, "board", `${entry.key} is board-scoped`);
      assert.strictEqual(entry.source, "board memento", `${entry.key} records its storage source`);
      assert.deepStrictEqual(
        entry.boardScopes,
        ["todos", "code-scanning"],
        `${entry.key} records both board scopes`,
      );
      assert.strictEqual(entry.type, expected.type, `${entry.key} type matches catalog constants`);
      assert.deepStrictEqual(
        entry.defaultValue,
        expected.defaultValue,
        `${entry.key} default matches catalog constants`,
      );
      if (expected.enumValues !== undefined) {
        assert.deepStrictEqual(
          entry.enumValues,
          [...expected.enumValues],
          `${entry.key} enum values match catalog constants`,
        );
      }
    }
  });

  test("provider enum tuples are identity-equal to catalog typed tuples", () => {
    assert.strictEqual(BOARD_CARD_DENSITIES, BOARD_ENUM_TUPLES.cardDensity);
    assert.strictEqual(BOARD_SORTS, BOARD_ENUM_TUPLES.sort);
    assert.strictEqual(BOARD_DESCRIPTION_PREVIEWS, BOARD_ENUM_TUPLES.descriptionPreview);
    assert.strictEqual(BOARD_DATE_FORMATS, BOARD_ENUM_TUPLES.dateFormat);
    assert.strictEqual(BOARD_TAG_LIMITS, BOARD_ENUM_TUPLES.tagLimit);
    assert.strictEqual(BOARD_TITLE_WRAPPINGS, BOARD_ENUM_TUPLES.titleWrapping);
    assert.strictEqual(BOARD_MISSING_VALUE_BEHAVIORS, BOARD_ENUM_TUPLES.missingValueBehavior);
    assert.strictEqual(BOARD_CARD_ACCENTS, BOARD_ENUM_TUPLES.cardAccent);
    assert.strictEqual(BOARD_TERMINAL_CARD_LIMITS, BOARD_ENUM_TUPLES.terminalCardLimit);
    assert.strictEqual(BOARD_GROUPINGS, BOARD_ENUM_TUPLES.grouping);
  });

  test("credential key patterns and values are not exposed as normal settings", () => {
    const secretEntries = SETTINGS_CATALOG.filter((entry) => entry.kind === "secret");
    assert.deepStrictEqual(
      secretEntries.map((entry) => entry.key).sort(),
      ["agendo.fossa:<project>", "agendo.sonarqube:<server>"],
      "the catalog records both credential families using key patterns",
    );
    for (const secret of secretEntries) {
      assert.strictEqual(secret.scope, "secret-storage");
      assert.strictEqual(secret.source, "secret storage");
      assert.strictEqual(
        secret.defaultValue,
        undefined,
        `${secret.key} carries no credential value`,
      );
    }

    // No contributed setting pretends to hold credential values; secret entries
    // are descriptive patterns only and never include token data.
    for (const entry of SETTINGS_CATALOG) {
      if (entry.kind === "vscode") {
        assert.ok(
          !/token|secret/i.test(entry.key),
          `${entry.key} does not surface token or secret data as a setting key`,
        );
      }
    }
    for (const key of Object.keys(manifest)) {
      assert.ok(!/token/i.test(key), `${key} does not expose a token setting`);
      assert.ok(!/secret/i.test(key), `${key} does not expose a secret setting`);
    }
  });

  // ─── Host/root availability metadata ───────────────────────────────────────

  const FULL_CONTEXT: CanvasHostContext = {
    extensionHost: true,
    workspaceRoot: true,
    boardContext: true,
    secretStorage: true,
  };

  /** Rootless settings-only canvas: host present, no workspace root or board. */
  const ROOTLESS_CONTEXT: CanvasHostContext = {
    extensionHost: true,
    workspaceRoot: false,
    boardContext: false,
    secretStorage: true,
  };

  test("every catalog entry declares requirements derived from its scope and kind", () => {
    for (const entry of SETTINGS_CATALOG) {
      assert.ok(
        Array.isArray(entry.requirements),
        `${entry.key} declares a requirements array`,
      );
      for (const requirement of entry.requirements) {
        assert.ok(
          [
            "extension-host",
            "workspace-root",
            "board-context",
            "secret-storage",
          ].includes(requirement),
          `${entry.key} requirement "${requirement}" is a known token`,
        );
      }
      // Requirements never repeat.
      assert.strictEqual(
        new Set(entry.requirements).size,
        entry.requirements.length,
        `${entry.key} lists each requirement once`,
      );
    }
  });

  test("contributed VS Code settings require the extension host and their scope root", () => {
    for (const entry of VSCODE_SETTINGS) {
      const expected: SettingRequirement[] =
        entry.scope === "application"
          ? ["extension-host"]
          : ["extension-host", "workspace-root"];
      assert.deepStrictEqual(
        entry.requirements,
        expected,
        `${entry.key} (${entry.scope} scope) derives its requirements from scope`,
      );
    }
  });

  test("board preferences require host, root, and a board view provider", () => {
    for (const entry of BOARD_PREFERENCES) {
      assert.deepStrictEqual(
        entry.requirements,
        ["extension-host", "workspace-root", "board-context"],
        `${entry.key} requires a board context to be edited`,
      );
    }
  });

  test("secret entries require the extension host and SecretStorage only", () => {
    const secrets = SETTINGS_CATALOG.filter((entry) => entry.kind === "secret");
    assert.ok(secrets.length > 0, "the catalog records at least one secret");
    for (const entry of secrets) {
      assert.deepStrictEqual(
        entry.requirements,
        ["extension-host", "secret-storage"],
        `${entry.key} never requires a workspace root or board`,
      );
    }
  });

  test("section order is edited from the canvas board UI, not the settings page", () => {
    const entry = SETTINGS_CATALOG.find(
      (candidate) => candidate.key === "agendo.canvas.sectionOrder",
    );
    assert.ok(entry, "section order is cataloged");
    assert.strictEqual(
      entry.editSurface,
      "board-ui",
      "the todo page's section reorder controls own this setting",
    );
    assert.ok(
      /section reorder controls/i.test(entry.description),
      "the description names the board UI as the edit surface",
    );
  });

  test("availability is computed from requirements against the host context", () => {
    const workspaceSetting = SETTINGS_CATALOG.find(
      (entry) => entry.key === "agendo.root",
    ) as CatalogEntry;
    const applicationSetting = SETTINGS_CATALOG.find(
      (entry) => entry.key === "agendo.canvas.showAskAgent",
    ) as CatalogEntry;
    const boardSetting = BOARD_PREFERENCES[0];
    const secretSetting = SETTINGS_CATALOG.find(
      (entry) => entry.kind === "secret",
    ) as CatalogEntry;

    // Full workspace-aware canvas: everything is editable.
    for (const entry of SETTINGS_CATALOG) {
      assert.ok(
        isSettingAvailable(entry, FULL_CONTEXT),
        `${entry.key} is available with a full host context`,
      );
    }

    // Rootless settings-only canvas: host present, no root or board.
    assert.ok(
      isSettingAvailable(applicationSetting, ROOTLESS_CONTEXT),
      "application-scoped settings stay editable without a workspace root",
    );
    assert.deepStrictEqual(
      missingSettingRequirements(workspaceSetting, ROOTLESS_CONTEXT),
      ["workspace-root"],
      "workspace-scoped settings report the missing root",
    );
    assert.deepStrictEqual(
      missingSettingRequirements(boardSetting, ROOTLESS_CONTEXT),
      ["workspace-root", "board-context"],
      "board preferences report both missing contexts",
    );
    assert.deepStrictEqual(
      missingSettingRequirements(secretSetting, ROOTLESS_CONTEXT),
      [],
      "secrets need no root or board",
    );

    // Hostless canvas: nothing is editable.
    const HOSTLESS: CanvasHostContext = {
      extensionHost: false,
      workspaceRoot: false,
      boardContext: false,
      secretStorage: false,
    };
    for (const entry of SETTINGS_CATALOG) {
      assert.ok(
        !isSettingAvailable(entry, HOSTLESS),
        `${entry.key} is unavailable without the extension host`,
      );
      assert.ok(
        missingSettingRequirements(entry, HOSTLESS).length > 0,
        `${entry.key} reports at least one missing requirement when hostless`,
      );
    }
  });

  test("availability metadata never discloses credential values", () => {
    const knownTokens = new Set([
      "extension-host",
      "workspace-root",
      "board-context",
      "secret-storage",
    ]);
    for (const entry of SETTINGS_CATALOG) {
      for (const requirement of entry.requirements) {
        assert.ok(
          knownTokens.has(requirement),
          `${entry.key} requirement "${requirement}" is a capability token, not a secret`,
        );
      }
    }
  });

  test("the canvas mirror agrees with the catalog for every rendered setting", () => {
    // `resources/canvas/agendo-work-session/settings.mjs` hand-mirrors the
    // catalog because the canvas cannot import TypeScript. Parse its tables and
    // compare against the catalog so drift fails here, not in a user's browser.
    const canvasPath = path.resolve(
      __dirname,
      "../../resources/canvas/agendo-work-session/settings.mjs",
    );
    const source = fs.readFileSync(canvasPath, "utf8");

    // Requirement labels must match word for word; users read them.
    const labelBlock = source.match(/const REQUIREMENT_LABELS = \{([\s\S]*?)\};/)?.[1] ?? "";
    for (const [token, label] of Object.entries(SETTING_REQUIREMENT_LABELS)) {
      assert.ok(
        labelBlock.includes(`'${token}': '${label}'`),
        `the canvas mirrors "${token}" as "${label}"`,
      );
    }
    // One catalog key can back several canvas actions (e.g. `agendo.root` for
    // the workspace setting and the user default), so compare per action.
    const mirror: Array<{ action: string; key: string; scope: string }> = [];
    const pattern =
      /\{\s*action:\s*'([^']+)',\s*key:\s*'([^']+)',\s*scope:\s*'([^']+)'[^}]*\}/g;
    for (const found of source.matchAll(pattern)) {
      mirror.push({ action: found[1], key: found[2], scope: found[3] });
    }
    assert.ok(mirror.length > 0, "the canvas mirror table was parsed");

    const renderedKeys = new Set(
      VSCODE_SETTINGS.map((entry) => entry.key).filter((key) =>
        // The canvas renders a subset of contributed settings; board
        // preferences are mirrored separately by the canvas test.
        [
          "agendo.viewMode",
          "agendo.groupBy",
          "agendo.sortByDate",
          "agendo.codeScanning.sortByDate",
          "agendo.showDependencyNodes",
          "agendo.criteriaChanges.enabled",
          "agendo.sessions.enabled",
          "agendo.mcp.problems.enabled",
          "agendo.skillUpdateCheck",
          "agendo.root",
          "agendo.gitignoreTodos",
          "agendo.backloggedFolder",
          "agendo.cancelledFolder",
          "agendo.completedFolder",
          "agendo.codeScanning.sonarqube.url",
          "agendo.codeScanning.sonarqube.projectKey",
          "agendo.defaultPriority",
          "agendo.canvas.showAskAgent",
          "agendo.mcp.resultFormat",
        ].includes(key),
      ),
    );

    for (const { action, key, scope } of mirror) {
      if (!renderedKeys.has(key)) continue;
      const entry = SETTINGS_CATALOG.find((candidate) => candidate.key === key);
      assert.ok(entry, `${key} is cataloged`);
      // Explicit default-setting actions target User settings even when they
      // edit a setting whose effective catalog scope is workspace.
      assert.ok(
        scope === "window" || scope === "application",
        `${action} mirrors ${key} at a scope the catalog can express`,
      );
      if (action.startsWith("set-default-")) {
        assert.strictEqual(
          scope,
          "application",
          `${action} edits the user default, not the workspace setting`,
        );
      } else {
        assert.strictEqual(
          scope,
          entry.scope,
          `${action} writes ${key} at its declared configuration scope`,
        );
      }
    }
  });
});
