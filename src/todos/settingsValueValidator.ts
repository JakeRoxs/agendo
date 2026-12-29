/**
 * Catalog-driven validation for simple declared setting types.
 *
 * `SettingsService` delegates boolean type checks and enum membership checks
 * for contributed VS Code settings to this module, which reads the shared
 * settings catalog instead of maintaining a duplicate validator table.
 * Domain-specific validation (relative paths, folder names, SonarQube URLs,
 * HTTPS source URLs, section-order normalization, board scope/status, and
 * command actions) stays in the service.
 */

import { Settings } from "../configuration";
import { SETTINGS_CATALOG, type CatalogEntry } from "./settingsCatalog";

export type CatalogValidationFailure =
  | { ok: false; reason: "unknown-setting" }
  | { ok: false; reason: "type-mismatch"; declared: CatalogEntry["type"] }
  | { ok: false; reason: "enum-value"; allowed: readonly string[] }
  | { ok: true };

/**
 * Full dotted catalog key for a `Settings` enum member. Members may already
 * contain dots (e.g. `canvas.showAskAgent`), so the identifier and member are
 * joined explicitly: `agendo.canvas.showAskAgent`.
 */
export function catalogKeyFor(member: Settings): string {
  return `${Settings.Identifier}.${member}`;
}

/** The catalog entry for a full dotted key, if one exists. */
export function findCatalogEntry(key: string): CatalogEntry | undefined {
  return SETTINGS_CATALOG.find((entry) => entry.kind === "vscode" && entry.key === key);
}

/**
 * Validate a canvas payload value against the catalog's declared type and
 * enum domain. `unknown-setting` means the catalog has no entry for the
 * member; callers fall back to their own domain validation in that case.
 */
export function validateCatalogValue(member: Settings, value: unknown): CatalogValidationFailure {
  const entry = findCatalogEntry(catalogKeyFor(member));
  if (!entry) {
    return { ok: false, reason: "unknown-setting" };
  }
  if (entry.type === "boolean") {
    return typeof value === "boolean"
      ? { ok: true }
      : { ok: false, reason: "type-mismatch", declared: entry.type };
  }
  if (entry.type === "string") {
    if (typeof value !== "string") {
      return { ok: false, reason: "type-mismatch", declared: entry.type };
    }
    if (entry.enumValues && !entry.enumValues.includes(value)) {
      return { ok: false, reason: "enum-value", allowed: entry.enumValues };
    }
    return { ok: true };
  }
  // object and string[] types are validated by domain logic (e.g. section
  // order normalization), not by the catalog.
  return { ok: true };
}
