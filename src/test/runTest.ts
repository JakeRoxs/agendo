import * as fs from "node:fs/promises";
import * as net from "node:net";
import * as os from "node:os";
import * as path from "node:path";
import { runTests } from "@vscode/test-electron";

const FIXTURE_TODO = `---
status: pending
priority: p2
issue_id: "001"
tags: [ui]
dependencies: []
---

# Real UI Fixture

Fixture todo used by the native TreeView pointer-click smoke test.
`;

/** Bind-probe for a free 127.0.0.1 port so concurrent runs cannot collide. */
async function findFreePort(attempts = 25): Promise<number> {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const port = await new Promise<number | undefined>((resolve) => {
      const server = net.createServer();
      server.once("error", () => resolve(undefined));
      server.listen(0, "127.0.0.1", () => {
        const address = server.address();
        const bound = typeof address === "object" && address ? address.port : undefined;
        server.close(() => resolve(bound));
      });
    });
    if (port !== undefined) {
      return port;
    }
  }
  throw new Error("No free localhost port found for the UI E2E CDP endpoint.");
}

/**
 * Generates a runner module that loads only the compiled UI test file, so the
 * fixture-workspace phase does not re-run the whole suite (several existing
 * tests assume no workspace folder is open).
 */
async function writeUiOnlyRunner(projectRoot: string): Promise<{ dir: string; file: string }> {
  const testsRoot = path.resolve(projectRoot, "out", "test");
  const runner = `const path = require("node:path");
const Mocha = require(${JSON.stringify(path.join(projectRoot, "node_modules", "mocha"))});

const mocha = new Mocha({ ui: "tdd", color: true, timeout: 180000 });
mocha.addFile(path.join(${JSON.stringify(testsRoot)}, "treeUiClick.test.js"));

module.exports.run = function run() {
  return new Promise((resolve, reject) => {
    const runner = mocha.run((failures) => {
      if (failures > 0) {
        reject(new Error(failures + " UI tests failed."));
      } else {
        resolve();
      }
    });
  });
};
`;
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "agendo-ui-runner-"));
  const file = path.join(dir, "runner.cjs");
  await fs.writeFile(file, runner, "utf8");
  return { dir, file };
}

async function main() {
  const testHome = await fs.mkdtemp(path.join(os.tmpdir(), "agendo-test-home-"));
  const uiE2EEnabled = process.env.AGENDO_UI_E2E === "1";
  const projectRoot = path.resolve(__dirname, "../..");
  let fixtureRoot: string | undefined;
  let uiRunnerPath: string | undefined;
  let uiRunnerDir: string | undefined;
  try {
    const extensionDevelopmentPath = projectRoot;
    const extensionTestsPath = path.resolve(__dirname, "./suite/index");

    // Extension hosts set this for their own Node child processes, but the
    // downloaded VS Code executable must start in Electron mode.
    delete process.env.ELECTRON_RUN_AS_NODE;

    const baseLaunchArgs = [
      `--user-data-dir=${path.join(testHome, "user-data")}`,
      `--extensions-dir=${path.join(testHome, "extensions")}`,
    ];
    const baseTestsEnv: Record<string, string> = {
      HOME: testHome,
      USERPROFILE: testHome,
      COPILOT_HOME: path.join(testHome, ".copilot"),
    };

    // Forward the focused-test selection to the extension host so the
    // Windows CI job can run a subset of the suite (see selectTestFiles).
    const testInclude = process.env.AGENDO_TEST_INCLUDE;
    if (testInclude) {
      baseTestsEnv.AGENDO_TEST_INCLUDE = testInclude;
    }

    // Phase A: full suite in an empty (no-folder) window. The UI test stays
    // skipped because AGENDO_UI_E2E/AGENDO_UI_CDP_PORT are not injected.
    await runTests({
      extensionDevelopmentPath,
      extensionTestsPath,
      launchArgs: baseLaunchArgs,
      // Startup activation can write bundled components; isolate both install locations.
      extensionTestsEnv: baseTestsEnv,
    });

    if (!uiE2EEnabled) {
      return;
    }

    // Phase B: isolated fixture workspace with a dynamic remote-debugging port.
    // @vscode/test-electron v3 already passes --disable-workspace-trust.
    fixtureRoot = await fs.mkdtemp(path.join(os.tmpdir(), "agendo-ui-fixture-"));
    const todoDir = path.join(fixtureRoot, "docs", "todos");
    await fs.mkdir(todoDir, { recursive: true });
    await fs.writeFile(path.join(todoDir, "001-pending-p2-example.md"), FIXTURE_TODO, "utf8");
    const cdpPort = await findFreePort();
    const uiRunner = await writeUiOnlyRunner(projectRoot);
    uiRunnerDir = uiRunner.dir;
    uiRunnerPath = uiRunner.file;

    await runTests({
      extensionDevelopmentPath,
      extensionTestsPath: uiRunnerPath,
      launchArgs: [
        fixtureRoot,
        `--remote-debugging-port=${cdpPort}`,
        `--user-data-dir=${path.join(testHome, "user-data-ui")}`,
        `--extensions-dir=${path.join(testHome, "extensions-ui")}`,
      ],
      extensionTestsEnv: {
        ...baseTestsEnv,
        AGENDO_UI_E2E: "1",
        AGENDO_UI_FIXTURE_ROOT: fixtureRoot,
        AGENDO_UI_CDP_PORT: String(cdpPort),
      },
    });
  } catch (err) {
    console.error("Failed to run tests:", err);
    process.exitCode = 1;
  } finally {
    await fs.rm(testHome, { recursive: true, force: true });
    if (fixtureRoot) {
      await fs.rm(fixtureRoot, { recursive: true, force: true });
    }
    if (uiRunnerDir) {
      await fs.rm(uiRunnerDir, { recursive: true, force: true });
    }
  }
}

main();
