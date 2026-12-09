import * as assert from "node:assert";
import * as fs from "node:fs";
import { createRequire } from "node:module";
import * as os from "node:os";
import * as path from "node:path";
import * as vscode from "vscode";
import {
  isValidComponentVersion,
  shouldInstallBundled,
} from "../todos/componentVersions";
import { SkillManager } from "../todos/skillManager";

const BUNDLED_VERSION = "1.0.0";
const SKILL_PAYLOAD = ["SKILL.md", "reconcile.md", "subagent-workflow.md"];

suite("Bundled install version policy", () => {
  const base = { hasCopy: true, installMissing: false };
  const withInstalled = (installedVersion?: string) => ({
    ...base,
    bundledVersion: BUNDLED_VERSION,
    installedVersion,
  });

  test("rejects a missing or malformed bundled version", () => {
    assert.strictEqual(
      shouldInstallBundled({ ...withInstalled("0.9.0"), bundledVersion: undefined }),
      false,
    );
    assert.strictEqual(
      shouldInstallBundled({ ...withInstalled("0.9.0"), bundledVersion: "not-a-version" }),
      false,
    );
  });

  test("installs a missing copy only when installMissing is set", () => {
    const missing = { ...withInstalled("0.9.0"), hasCopy: false };
    assert.strictEqual(shouldInstallBundled(missing), false);
    assert.strictEqual(shouldInstallBundled({ ...missing, installMissing: true }), true);
    // A malformed bundle still blocks a fresh install.
    assert.strictEqual(
      shouldInstallBundled({ ...missing, installMissing: true, bundledVersion: "v1" }),
      false,
    );
  });

  test("updates strictly newer bundled versions over valid installed ones", () => {
    assert.strictEqual(shouldInstallBundled(withInstalled("0.9.0")), true);
    assert.strictEqual(shouldInstallBundled(withInstalled("1.0.0-rc.1")), true);
  });

  test("reinstalls equal versions only with an explicit repairEqual opt-in", () => {
    assert.strictEqual(shouldInstallBundled(withInstalled(BUNDLED_VERSION)), false);
    assert.strictEqual(
      shouldInstallBundled({ ...withInstalled(BUNDLED_VERSION), repairEqual: true }),
      true,
    );
  });

  test("never downgrades and preserves missing or invalid installed metadata", () => {
    assert.strictEqual(shouldInstallBundled(withInstalled("2.0.0")), false);
    for (const installedVersion of [undefined, "not-a-version", ""]) {
      assert.strictEqual(
        shouldInstallBundled({ ...withInstalled(), installedVersion }),
        false,
        `expected preserve for installed=${String(installedVersion)}`,
      );
    }
  });

  test("isValidComponentVersion accepts semver-like strings and rejects everything else", () => {
    assert.strictEqual(isValidComponentVersion("1.2.3"), true);
    assert.strictEqual(isValidComponentVersion("1.2.3-rc.1"), true);
    assert.strictEqual(isValidComponentVersion("1.2.3-rc.1+build.2"), true);
    assert.strictEqual(isValidComponentVersion("0.0.0"), true);
    assert.strictEqual(isValidComponentVersion("1.2"), false);
    assert.strictEqual(isValidComponentVersion("v1.2.3"), false);
    assert.strictEqual(isValidComponentVersion(""), false);
    assert.strictEqual(isValidComponentVersion(undefined), false);
    assert.strictEqual(isValidComponentVersion(null), false);
    assert.strictEqual(isValidComponentVersion(42), false);
    assert.strictEqual(isValidComponentVersion("1.2.3-rc.!"), false);
  });
});

suite("SkillManager ensureBundledInstalled", () => {
  let fixtureDir: string;
  let bundledDir: string;
  let previousHome: string | undefined;
  let previousUserProfile: string | undefined;

  function installDir(): string {
    return path.join(fixtureDir, ".agents", "skills", "agendo");
  }
  function manager(): SkillManager {
    return new SkillManager(vscode.Uri.file(path.join(fixtureDir, "extension")));
  }
  function writeBundledMeta(version: unknown): void {
    fs.writeFileSync(
      path.join(bundledDir, ".skill-meta.json"),
      JSON.stringify({ name: "agendo", version }),
    );
  }
  function writeInstalled(overrides: { version?: unknown; withMeta?: boolean } = {}): void {
    const dir = installDir();
    fs.mkdirSync(dir, { recursive: true });
    for (const file of SKILL_PAYLOAD) {
      fs.writeFileSync(path.join(dir, file), "installed payload");
    }
    if (overrides.withMeta !== false) {
      fs.writeFileSync(
        path.join(dir, ".skill-meta.json"),
        JSON.stringify({ version: overrides.version }),
      );
    }
  }
  function readInstalledMeta(): { version?: unknown } {
    try {
      return JSON.parse(fs.readFileSync(path.join(installDir(), ".skill-meta.json"), "utf8"));
    } catch {
      return {};
    }
  }

  setup(() => {
    fixtureDir = fs.mkdtempSync(path.join(os.tmpdir(), "agendo-skill-update-"));
    previousHome = process.env.HOME;
    process.env.HOME = fixtureDir;
    previousUserProfile = process.env.USERPROFILE;
    if (process.platform === "win32") process.env.USERPROFILE = fixtureDir;
    bundledDir = path.join(fixtureDir, "extension", "resources", "skill");
    fs.mkdirSync(path.join(bundledDir, "assets"), { recursive: true });
    for (const file of SKILL_PAYLOAD) {
      fs.writeFileSync(path.join(bundledDir, file), `bundled ${file}`);
    }
    fs.writeFileSync(
      path.join(bundledDir, "assets", "todo-template.md"),
      "# bundled template",
    );
    writeBundledMeta(BUNDLED_VERSION);
  });

  teardown(() => {
    if (previousHome === undefined) {
      delete process.env.HOME;
    } else {
      process.env.HOME = previousHome;
    }
    if (previousUserProfile === undefined) delete process.env.USERPROFILE;
    else process.env.USERPROFILE = previousUserProfile;
    fs.rmSync(fixtureDir, { recursive: true, force: true });
  });

  test("never writes on a first-time install (opt-in stays with the user)", async () => {
    assert.strictEqual(await manager().ensureBundledInstalled(), false);
    assert.strictEqual(fs.existsSync(installDir()), false);
  });

  test("updates an older installed copy and records the bundled version", async () => {
    writeInstalled({ version: "0.9.0" });
    assert.strictEqual(await manager().ensureBundledInstalled(), true);
    assert.strictEqual(readInstalledMeta().version, BUNDLED_VERSION);
    assert.strictEqual(
      fs.readFileSync(path.join(installDir(), "SKILL.md"), "utf8"),
      "bundled SKILL.md",
    );
  });

  test("leaves an equal installed copy untouched by default", async () => {
    writeInstalled({ version: BUNDLED_VERSION });
    fs.writeFileSync(path.join(installDir(), "SKILL.md"), "user edited");
    assert.strictEqual(await manager().ensureBundledInstalled(), false);
    assert.strictEqual(
      fs.readFileSync(path.join(installDir(), "SKILL.md"), "utf8"),
      "user edited",
    );
  });

  test("preserves a newer installed copy", async () => {
    writeInstalled({ version: "2.0.0" });
    assert.strictEqual(await manager().ensureBundledInstalled(), false);
    assert.strictEqual(readInstalledMeta().version, "2.0.0");
  });

  for (const version of ["not-a-version", undefined]) {
    test(`preserves an installed copy with unknown metadata (version=${String(version)})`, async () => {
      writeInstalled({ version, withMeta: version !== undefined });
      const before = fs.existsSync(path.join(installDir(), ".skill-meta.json"))
        ? fs.readFileSync(path.join(installDir(), ".skill-meta.json"), "utf8")
        : undefined;
      assert.strictEqual(await manager().ensureBundledInstalled(), false);
      const after = fs.existsSync(path.join(installDir(), ".skill-meta.json"))
        ? fs.readFileSync(path.join(installDir(), ".skill-meta.json"), "utf8")
        : undefined;
      assert.strictEqual(after, before);
      // The payload of an unknown copy is never replaced automatically.
      assert.strictEqual(
        fs.readFileSync(path.join(installDir(), "SKILL.md"), "utf8"),
        "installed payload",
      );
    });
  }

  test("refuses a malformed bundled version", async () => {
    writeInstalled({ version: "0.9.0" });
    writeBundledMeta("not-a-version");
    assert.strictEqual(await manager().ensureBundledInstalled(), false);
    assert.strictEqual(readInstalledMeta().version, "0.9.0");
  });

  test("a failed update is not recorded as the new version", async () => {
    writeInstalled({ version: "0.9.0" });
    // Corrupt the bundled payload so the copy fails mid-write.
    fs.rmSync(path.join(bundledDir, "reconcile.md"));
    await assert.rejects(manager().ensureBundledInstalled());
    // Metadata is written last, so the old version survives the failure.
    assert.strictEqual(readInstalledMeta().version, "0.9.0");
  });

  test("automatic update performs no remote requests", async () => {
    writeInstalled({ version: "0.9.0" });
    // Patch the real module object; skillManager's namespace binding reads live
    // from it, so any remote attempt would be counted.
    const nodeHttps = createRequire(__filename)("node:https") as {
      get: (...args: unknown[]) => unknown;
    };
    const originalGet = nodeHttps.get;
    let remoteCalls = 0;
    nodeHttps.get = () => {
      remoteCalls++;
      throw new Error("Automatic updates must not contact a remote source");
    };
    try {
      assert.strictEqual(await manager().ensureBundledInstalled(), true);
    } finally {
      nodeHttps.get = originalGet;
    }
    assert.strictEqual(remoteCalls, 0);
    assert.strictEqual(readInstalledMeta().version, BUNDLED_VERSION);
  });
});
