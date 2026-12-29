import * as assert from "node:assert";
import * as fs from "node:fs";
import * as path from "node:path";
import {
  BOARD_DEFAULTS,
  BOARD_ENUM_TUPLES,
  BOARD_PREFERENCE_KEYS,
  BOARD_PREFERENCES,
  SETTINGS_CATALOG,
  VSCODE_SETTINGS,
  type BoardScope,
  type CatalogEntry,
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
});