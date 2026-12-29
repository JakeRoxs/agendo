import * as assert from "node:assert";
import * as path from "node:path";

import { selectTestFiles } from "./index";

const FILES = [
  "mcpProblems.test.js",
  "mcpImportRouting.test.js",
  "todoModel.test.js",
  "boardScopes.test.js",
];

suite("selectTestFiles", () => {
  test("returns all files when no selection is set", () => {
    assert.deepStrictEqual(selectTestFiles(FILES, undefined), FILES);
  });

  test("returns all files when the selection is empty", () => {
    assert.deepStrictEqual(selectTestFiles(FILES, ""), FILES);
  });

  test("filters to a single exact base name", () => {
    assert.deepStrictEqual(
      selectTestFiles(FILES, "mcpProblems.test.js"),
      ["mcpProblems.test.js"],
    );
  });

  test("supports comma-separated selections", () => {
    assert.deepStrictEqual(
      selectTestFiles(FILES, "mcpProblems.test.js, todoModel.test.js"),
      ["mcpProblems.test.js", "todoModel.test.js"],
    );
  });

  test("normalizes leading ./ and surrounding whitespace", () => {
    assert.deepStrictEqual(
      selectTestFiles(FILES, " ./mcpProblems.test.js ,todoModel.test.js "),
      ["mcpProblems.test.js", "todoModel.test.js"],
    );
  });

  test("unknown selection yields no files so the caller fails loudly", () => {
    assert.deepStrictEqual(
      selectTestFiles(FILES, "nope.test.js"),
      [],
    );
  });

  test("selection is matched against the base name, not the full path", () => {
    const nested = FILES.map((f) => path.join("nested", f));
    assert.deepStrictEqual(
      selectTestFiles(nested, "mcpProblems.test.js"),
      [path.join("nested", "mcpProblems.test.js")],
    );
  });
});