import * as assert from "node:assert";
import { Settings } from "../configuration";
import {
  catalogKeyFor,
  findCatalogEntry,
  validateCatalogValue,
} from "../todos/settingsValueValidator";
import { VSCODE_SETTINGS } from "../todos/settingsCatalog";

suite("settings value validator", () => {
  test("catalogKeyFor joins the identifier and member into the full dotted key", () => {
    assert.strictEqual(catalogKeyFor(Settings.Root), "agendo.root");
    assert.strictEqual(catalogKeyFor(Settings.McpResultFormat), "agendo.mcp.resultFormat");
    assert.strictEqual(catalogKeyFor(Settings.ShowAskAgent), "agendo.canvas.showAskAgent");
    assert.strictEqual(catalogKeyFor(Settings.CodeScanningSortByDate), "agendo.codeScanning.sortByDate");
  });

  test("every Settings enum member resolves to a catalog entry", () => {
    for (const member of Object.values(Settings)) {
      if (member === Settings.Identifier) continue;
      const entry = findCatalogEntry(catalogKeyFor(member as Settings));
      assert.ok(entry !== undefined, `${member} maps to a catalog entry`);
      assert.strictEqual(entry.kind, "vscode");
    }
  });

  test("every catalog entry has a declared type and optional enum domain", () => {
    for (const entry of VSCODE_SETTINGS) {
      assert.ok(["boolean", "string", "object", "string[]"].includes(entry.type));
      if (entry.enumValues) {
        assert.ok(entry.enumValues.length > 0);
        assert.ok(entry.enumValues.includes(entry.defaultValue as string));
      }
    }
  });

  test("boolean settings accept booleans and reject non-booleans", () => {
    assert.deepStrictEqual(validateCatalogValue(Settings.SortByDate, true), { ok: true });
    assert.deepStrictEqual(validateCatalogValue(Settings.SortByDate, false), { ok: true });
    const mismatch = validateCatalogValue(Settings.SortByDate, "true");
    assert.strictEqual(mismatch.ok, false);
    if (!mismatch.ok) {
      assert.strictEqual(mismatch.reason, "type-mismatch");
      assert.strictEqual(mismatch.declared, "boolean");
    }
  });

  test("enum settings accept cataloged values and reject the rest", () => {
    assert.deepStrictEqual(validateCatalogValue(Settings.GroupBy, "status"), { ok: true });
    assert.deepStrictEqual(validateCatalogValue(Settings.GroupBy, "none"), { ok: true });
    const rejected = validateCatalogValue(Settings.GroupBy, "epic");
    assert.strictEqual(rejected.ok, false);
    if (!rejected.ok) {
      assert.strictEqual(rejected.reason, "enum-value");
      assert.deepStrictEqual(rejected.allowed, ["status", "priority", "group", "none"]);
    }

    assert.strictEqual(validateCatalogValue(Settings.DefaultPriority, "p2").ok, true);
    const badPriority = validateCatalogValue(Settings.DefaultPriority, "p4");
    assert.strictEqual(badPriority.ok, false);
    if (!badPriority.ok) {
      assert.strictEqual(badPriority.reason, "enum-value");
      assert.deepStrictEqual(badPriority.allowed, ["p1", "p2", "p3"]);
    }
  });

  test("view mode enum matches the shared VIEW_MODES domain", () => {
    for (const mode of ["default", "editor", "preview", "previewEditor", "canvas"]) {
      assert.strictEqual(validateCatalogValue(Settings.ViewMode, mode).ok, true, mode);
    }
    const bad = validateCatalogValue(Settings.ViewMode, "bogus");
    assert.strictEqual(bad.ok, false);
  });

  test("mcp result format enum is toon or json only", () => {
    assert.strictEqual(validateCatalogValue(Settings.McpResultFormat, "toon").ok, true);
    assert.strictEqual(validateCatalogValue(Settings.McpResultFormat, "json").ok, true);
    const bad = validateCatalogValue(Settings.McpResultFormat, "yaml");
    assert.strictEqual(bad.ok, false);
    if (!bad.ok) {
      assert.strictEqual(bad.reason, "enum-value");
      assert.deepStrictEqual(bad.allowed, ["toon", "json"]);
    }
  });

  test("string settings without an enum accept any string", () => {
    assert.strictEqual(validateCatalogValue(Settings.Root, "docs/todos").ok, true);
    assert.strictEqual(validateCatalogValue(Settings.Root, "").ok, true);
    const mismatch = validateCatalogValue(Settings.Root, 42);
    assert.strictEqual(mismatch.ok, false);
    if (!mismatch.ok) {
      assert.strictEqual(mismatch.reason, "type-mismatch");
      assert.strictEqual(mismatch.declared, "string");
    }
  });

  test("uncataloged members report unknown-setting so callers fall back", () => {
    const result = validateCatalogValue("notInCatalog" as Settings, "anything");
    assert.strictEqual(result.ok, false);
    if (!result.ok) {
      assert.strictEqual(result.reason, "unknown-setting");
    }
  });

  test("object and string[] types defer to domain validation", () => {
    assert.strictEqual(validateCatalogValue(Settings.CanvasSectionOrder, {}).ok, true);
    assert.strictEqual(validateCatalogValue(Settings.CanvasSectionOrder, "nope").ok, true);
  });
});