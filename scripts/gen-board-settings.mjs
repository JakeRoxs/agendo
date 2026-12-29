/**
 * Generates the 38 board preference contributions for package.json from the
 * compiled settings catalog. Run after `npm run compile`.
 *
 * Usage: node scripts/gen-board-settings.mjs
 * Prints JSON to stdout; paste into package.json contributes.configuration.properties.
 */
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { BOARD_PREFERENCES, BOARD_ENUM_TUPLES } = require("../out/todos/settingsCatalog.js");

function manifestType(entry) {
  switch (entry.type) {
    case "boolean": return "boolean";
    case "string": return "string";
    case "string[]": return "array";
    case "object": return "object";
    default: throw new Error(`Unknown type: ${entry.type}`);
  }
}

function manifestDefault(entry) {
  return entry.defaultValue;
}

function scopeKey(key, scope) {
  if (scope === "todos") return key;
  return `agendo.codeScanning.board.${key.replace("agendo.board.", "")}`;
}

const out = {};
for (const entry of BOARD_PREFERENCES) {
  for (const scope of entry.boardScopes) {
    const key = scopeKey(entry.key, scope);
    const prop = {
      type: manifestType(entry),
      default: manifestDefault(entry),
      description: entry.description,
    };
    if (entry.type === "string[]") {
      prop.items = { type: "string" };
    }
    if (entry.enumValues && entry.type === "string") {
      prop.enum = [...entry.enumValues];
    }
    out[key] = prop;
  }
}

console.log(JSON.stringify(out, null, 2));