import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { runTests } from "@vscode/test-electron";

async function main() {
  const testHome = await fs.mkdtemp(path.join(os.tmpdir(), "agendo-test-home-"));
  try {
    const extensionDevelopmentPath = path.resolve(__dirname, "../../");
    const extensionTestsPath = path.resolve(__dirname, "./suite/index");

    // Extension hosts set this for their own Node child processes, but the
    // downloaded VS Code executable must start in Electron mode.
    delete process.env.ELECTRON_RUN_AS_NODE;

    await runTests({
      extensionDevelopmentPath,
      extensionTestsPath,
      launchArgs: [
        `--user-data-dir=${path.join(testHome, "user-data")}`,
        `--extensions-dir=${path.join(testHome, "extensions")}`,
      ],
      // Startup activation can write bundled components; isolate both install locations.
      extensionTestsEnv: {
        HOME: testHome,
        USERPROFILE: testHome,
        COPILOT_HOME: path.join(testHome, ".copilot"),
      },
    });
  } catch (err) {
    console.error("Failed to run tests:", err);
    process.exitCode = 1;
  } finally {
    await fs.rm(testHome, { recursive: true, force: true });
  }
}

main();
