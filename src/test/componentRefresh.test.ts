import * as assert from "node:assert";
import * as fs from "node:fs";
import * as path from "node:path";

suite("Component refresh removal", () => {
  test("the redundant refresh command is no longer contributed", () => {
    const manifest = JSON.parse(
      fs.readFileSync(path.resolve(__dirname, "../../package.json"), "utf8"),
    );
    const contributed = manifest.contributes.commands.map(
      (entry: { command: string }) => entry.command,
    );
    assert.ok(!contributed.includes("agendo.refreshComponents"));
  });
});
