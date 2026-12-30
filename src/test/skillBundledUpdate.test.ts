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
/** Nested reference added after the first release; the installer must not drop it. */
const NESTED_REFERENCE = "references/nested-guide.md";
const DEEP_REFERENCE = "references/deep/deeper.md";
/** Real bundled skill directory in the repository, used for link-resolution checks. */
const REPO_SKILL_DIR = path.resolve(__dirname, "..", "..", "resources", "skill");
const REPO_ROOT = path.resolve(__dirname, "..", "..");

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
  function writeInstalled(
    overrides: { version?: unknown; withMeta?: boolean; payload?: string[] } = {},
  ): void {
    const dir = installDir();
    fs.mkdirSync(dir, { recursive: true });
    for (const file of overrides.payload ?? SKILL_PAYLOAD) {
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
    fs.mkdirSync(path.join(bundledDir, "references", "deep"), { recursive: true });
    for (const file of [...SKILL_PAYLOAD, NESTED_REFERENCE, DEEP_REFERENCE]) {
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

  test("packages nested reference files discovered in the bundle", async () => {
    // An older install predates the nested references entirely.
    writeInstalled({ version: "0.9.0" });
    assert.strictEqual(await manager().ensureBundledInstalled(), true);
    for (const relative of [NESTED_REFERENCE, DEEP_REFERENCE]) {
      assert.strictEqual(
        fs.readFileSync(path.join(installDir(), relative), "utf8"),
        `bundled ${relative}`,
        `${relative} was not packaged on upgrade`,
      );
    }
  });

  test("prunes only previously managed files absent from the new payload", async () => {
    writeInstalled({ version: "0.9.0" });
    fs.mkdirSync(path.join(installDir(), "references"), { recursive: true });
    fs.writeFileSync(path.join(installDir(), "references", "old-guide.md"), "stale managed file");
    fs.writeFileSync(path.join(installDir(), "private-note.md"), "not managed by the skill");
    fs.writeFileSync(
      path.join(installDir(), ".skill-payload.json"),
      JSON.stringify([...SKILL_PAYLOAD, "references/old-guide.md"]),
    );

    assert.strictEqual(await manager().ensureBundledInstalled(), true);
    assert.strictEqual(fs.existsSync(path.join(installDir(), "references", "old-guide.md")), false);
    assert.strictEqual(fs.readFileSync(path.join(installDir(), "private-note.md"), "utf8"), "not managed by the skill");
  });

  test("uses the legacy payload list when no payload manifest exists", async () => {
    writeInstalled({ version: "0.9.0" });
    fs.rmSync(path.join(bundledDir, "subagent-workflow.md"));

    assert.strictEqual(await manager().ensureBundledInstalled(), true);
    assert.strictEqual(fs.existsSync(path.join(installDir(), "subagent-workflow.md")), false);
  });

  if (process.platform !== "win32") {
    test("discovers symlinked file payloads", async () => {
      writeInstalled({ version: "0.9.0" });
      const target = path.join(bundledDir, "references", "linked-guide.md");
      fs.writeFileSync(target, "symlink target contents");
      fs.symlinkSync(target, path.join(bundledDir, "references", "symlinked-guide.md"));

      assert.strictEqual(await manager().ensureBundledInstalled(), true);
      assert.strictEqual(
        fs.readFileSync(path.join(installDir(), "references", "symlinked-guide.md"), "utf8"),
        "symlink target contents",
      );
    });
  }

  test("copies expected assets alongside the payload", async () => {
    writeInstalled({ version: "0.9.0" });
    assert.strictEqual(await manager().ensureBundledInstalled(), true);
    assert.strictEqual(
      fs.readFileSync(path.join(installDir(), "assets", "todo-template.md"), "utf8"),
      "# bundled template",
    );
  });

  test("refuses a bundle missing its entry point", async () => {
    writeInstalled({ version: "0.9.0" });
    fs.rmSync(path.join(bundledDir, "SKILL.md"));
    await assert.rejects(manager().ensureBundledInstalled());
    // No payload was written, so the prior version still describes the copy.
    assert.strictEqual(readInstalledMeta().version, "0.9.0");
  });

  test("a failed copy is not recorded as the new version", async () => {
    writeInstalled({ version: "0.9.0" });
    // A file where the installer expects to create a directory.
    fs.mkdirSync(installDir(), { recursive: true });
    fs.writeFileSync(path.join(installDir(), "references"), "blocked");
    await assert.rejects(manager().ensureBundledInstalled());
    assert.strictEqual(readInstalledMeta().version, "0.9.0");
  });

  test("self-heals a corrupt payload manifest instead of blocking forever", async () => {
    writeInstalled({ version: "0.9.0" });
    // A damaged manifest must not throw; the update proceeds and rewrites it.
    fs.writeFileSync(path.join(installDir(), ".skill-payload.json"), "{ not json at all");
    assert.strictEqual(await manager().ensureBundledInstalled(), true);
    assert.strictEqual(readInstalledMeta().version, BUNDLED_VERSION);
    const manifest = JSON.parse(
      fs.readFileSync(path.join(installDir(), ".skill-payload.json"), "utf8"),
    );
    assert.ok(Array.isArray(manifest), "manifest must be rewritten as an array");
    assert.ok(manifest.includes("SKILL.md"));
  });

  test("treats a wrong-shape payload manifest as untrusted, not fatal", async () => {
    writeInstalled({ version: "0.9.0" });
    fs.writeFileSync(
      path.join(installDir(), ".skill-payload.json"),
      JSON.stringify({ files: ["SKILL.md"] }),
    );
    assert.strictEqual(await manager().ensureBundledInstalled(), true);
    assert.strictEqual(readInstalledMeta().version, BUNDLED_VERSION);
  });

  test("getStatus does not advertise an update when the bundle lacks its entry point", async () => {
    writeInstalled({ version: "0.9.0" });
    writeBundledMeta("2.0.0"); // Valid and newer, but the bundle is corrupt.
    fs.rmSync(path.join(bundledDir, "SKILL.md"));
    const status = await manager().getStatus();
    assert.strictEqual(status.updateAvailable, false);
  });

  test("getStatus still advertises an update when the bundle is complete", async () => {
    writeInstalled({ version: "0.9.0" });
    writeBundledMeta("2.0.0");
    const status = await manager().getStatus();
    assert.strictEqual(status.updateAvailable, true);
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

/**
 * Verifies the shipped skill actually resolves its own relative links. The
 * installer copies whatever the bundle contains, so a document referencing a
 * file that is not in the bundle would install cleanly and still be broken.
 */
/** Relative file links in skill prose, with anchors stripped. */
function markdownFiles(root: string): string[] {
  const files: string[] = [];
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    const fullPath = path.join(root, entry.name);
    if (entry.isDirectory()) files.push(...markdownFiles(fullPath));
    else if (entry.isFile() && entry.name.endsWith(".md")) files.push(fullPath);
  }
  return files;
}

function relativeLinks(body: string): string[] {
  return [...body.matchAll(/\]\(([^)]+)\)/g)]
    .map((match) => match[1].trim().split(/\s+/, 1)[0].replace(/^<|>$/g, "").split("#")[0])
    .filter(
      (link) =>
        link.length > 0 &&
        !/^(?:[a-z][a-z\d+.-]*:|\/|#)/i.test(link),
    );
}

function assertMarkdownLinksResolve(root: string): void {
  for (const file of markdownFiles(root)) {
    const body = fs.readFileSync(file, "utf8");
    for (const link of relativeLinks(body)) {
      assert.ok(
        fs.existsSync(path.resolve(path.dirname(file), link)),
        `${path.relative(root, file)} references missing ${link}`,
      );
    }
  }
}

suite("Installed skill relative references", () => {
  let fixtureDir: string;
  let previousHome: string | undefined;
  let previousUserProfile: string | undefined;

  function installDir(): string {
    return path.join(fixtureDir, ".agents", "skills", "agendo");
  }
  function manager(): SkillManager {
    return new SkillManager(vscode.Uri.file(path.join(fixtureDir, "extension")));
  }

  setup(() => {
    fixtureDir = fs.mkdtempSync(path.join(os.tmpdir(), "agendo-skill-links-"));
    previousHome = process.env.HOME;
    process.env.HOME = fixtureDir;
    previousUserProfile = process.env.USERPROFILE;
    if (process.platform === "win32") process.env.USERPROFILE = fixtureDir;
    // Ship the real bundled skill so the check reflects what users receive.
    fs.cpSync(REPO_SKILL_DIR, path.join(fixtureDir, "extension", "resources", "skill"), {
      recursive: true,
    });
  });

  teardown(() => {
    if (previousHome === undefined) delete process.env.HOME;
    else process.env.HOME = previousHome;
    if (previousUserProfile === undefined) delete process.env.USERPROFILE;
    else process.env.USERPROFILE = previousUserProfile;
    fs.rmSync(fixtureDir, { recursive: true, force: true });
  });

  test("every relative link in the bundled skill resolves after install", async () => {
    // Seed an older copy so the version policy permits an update.
    const seed = installDir();
    fs.mkdirSync(seed, { recursive: true });
    fs.writeFileSync(path.join(seed, ".skill-meta.json"), JSON.stringify({ version: "0.9.0" }));
    const bundled = path.join(fixtureDir, "extension", "resources", "skill");
    assertMarkdownLinksResolve(bundled);
    assert.strictEqual(await manager().ensureBundledInstalled(), true);
    assertMarkdownLinksResolve(installDir());
  });

  test("an upgrade from an older bundle still resolves every reference", async () => {
    // Simulate a pre-nested-reference install: only the original top-level docs.
    const dir = installDir();
    fs.mkdirSync(dir, { recursive: true });
    for (const file of ["SKILL.md", "reconcile.md", "subagent-workflow.md"]) {
      fs.writeFileSync(path.join(dir, file), "stale");
    }
    fs.writeFileSync(path.join(dir, ".skill-meta.json"), JSON.stringify({ version: "0.9.0" }));
    assert.strictEqual(await manager().ensureBundledInstalled(), true);
    assertMarkdownLinksResolve(installDir());
  });

  test("the link check fails when a referenced file is missing", () => {
    const broken = path.join(fixtureDir, "broken-skill");
    fs.mkdirSync(broken, { recursive: true });
    fs.writeFileSync(path.join(broken, "SKILL.md"), "[missing](./references/removed.md)");
    assert.throws(() => assertMarkdownLinksResolve(broken), /references missing/);
  });
});

suite("Agendo skill source contracts", () => {
  test("documents the registered MCP operations and canonical lifecycle", () => {
    const guide = fs.readFileSync(path.join(REPO_SKILL_DIR, "SKILL.md"), "utf8");
    const scannerGuide = fs.readFileSync(
      path.join(REPO_SKILL_DIR, "references", "scanner-workflows.md"),
      "utf8",
    );
    const diagnosticsGuide = fs.readFileSync(
      path.join(REPO_SKILL_DIR, "references", "diagnostics.md"),
      "utf8",
    );
    const server = fs.readFileSync(path.join(REPO_ROOT, "resources", "mcp", "server.mjs"), "utf8");
    const lifecycle = fs.readFileSync(
      path.join(REPO_ROOT, "resources", "canvas", "agendo-work-session", "statusLifecycle.js"),
      "utf8",
    );
    const registered = new Set([
      ...[...server.matchAll(/registerRootTool\(server,\s*['"]([^'"]+)['"]/g)].map(
        (match) => match[1],
      ),
      ...[...server.matchAll(/server\.registerTool\(\s*['"]([^'"]+)['"]/g)].map(
        (match) => match[1],
      ),
    ]);

    for (const tool of [
      "get_todo_context",
      "list_todos",
      "get_work_queue",
      "update_todos",
      "create_todo",
      "import_scanning",
      "capture_session",
      "get_session",
      "list_sessions",
      "archive_sessions",
    ]) {
      assert.ok(registered.has(tool), `${tool} must remain registered`);
      assert.ok(guide.includes(`\`${tool}\``), `${tool} must be routed by the skill`);
    }

    const statuses = /const STATUSES = \[([^\]]+)\]/.exec(lifecycle)?.[1];
    assert.ok(statuses, "lifecycle source must define canonical statuses");
    for (const [, status] of statuses.matchAll(/'([^']+)'/g)) {
      assert.ok(guide.includes(`\`${status}\``), `${status} must be documented`);
    }
    for (const [source, prefix] of [
      ["codeql", "cql-"],
      ["sonarqube", "sq-"],
      ["fossa", "fossa-"],
    ]) {
      assert.ok(scannerGuide.includes(source), `${source} scanner workflow must be documented`);
      assert.ok(scannerGuide.includes(`\`${prefix}\``), `${prefix} IDs must be documented`);
    }
    assert.ok(diagnosticsGuide.includes("get_problems"), "IDE diagnostic tool must be documented");
  });
});

suite("Skill source update version guard", () => {
  let fixtureDir: string;
  let previousHome: string | undefined;
  let previousUserProfile: string | undefined;
  let restoreConfiguration: (() => void) | undefined;

  /** The version the repository's bundled skill currently declares. */
  function bundledVersion(): string {
    return JSON.parse(
      fs.readFileSync(path.join(REPO_SKILL_DIR, ".skill-meta.json"), "utf8"),
    ).version;
  }

  function installDir(): string {
    return path.join(fixtureDir, ".agents", "skills", "agendo");
  }

  setup(() => {
    fixtureDir = fs.mkdtempSync(path.join(os.tmpdir(), "agendo-skill-source-"));
    previousHome = process.env.HOME;
    process.env.HOME = fixtureDir;
    previousUserProfile = process.env.USERPROFILE;
    if (process.platform === "win32") process.env.USERPROFILE = fixtureDir;
    fs.mkdirSync(installDir(), { recursive: true });
    fs.writeFileSync(path.join(installDir(), "SKILL.md"), "old installed skill");
    fs.writeFileSync(
      path.join(installDir(), ".skill-meta.json"),
      JSON.stringify({ version: "1.0.0" }),
    );
    const original = vscode.workspace.getConfiguration;
    Object.defineProperty(vscode.workspace, "getConfiguration", {
      value: () =>
        ({
          get: (key: string) => (key === "skillUpdateSource" ? "https://example.test/skill" : undefined),
        }) as unknown as vscode.WorkspaceConfiguration,
      configurable: true,
    });
    restoreConfiguration = () => {
      Object.defineProperty(vscode.workspace, "getConfiguration", {
        value: original,
        configurable: true,
      });
    };
  });

  teardown(() => {
    restoreConfiguration?.();
    if (previousHome === undefined) delete process.env.HOME;
    else process.env.HOME = previousHome;
    if (previousUserProfile === undefined) delete process.env.USERPROFILE;
    else process.env.USERPROFILE = previousUserProfile;
    fs.rmSync(fixtureDir, { recursive: true, force: true });
  });

  test("refuses a remote payload from a different bundle version before writing", async () => {
    const requests: string[] = [];
    const manager = new SkillManager(
      vscode.Uri.file(REPO_ROOT),
      async (url) => {
        requests.push(url);
        return JSON.stringify({ version: "1.10.0" });
      },
    );
    await assert.rejects(manager.updateFromSource(), /does not match bundled version/);
    assert.deepStrictEqual(requests, ["https://example.test/skill/.skill-meta.json"]);
    assert.strictEqual(fs.readFileSync(path.join(installDir(), "SKILL.md"), "utf8"), "old installed skill");
    assert.strictEqual(
      JSON.parse(fs.readFileSync(path.join(installDir(), ".skill-meta.json"), "utf8")).version,
      "1.0.0",
    );
  });

  test("fetches nested files when the remote version matches the bundle", async () => {
    const requested: string[] = [];
    const manager = new SkillManager(
      vscode.Uri.file(REPO_ROOT),
      async (url) => {
        requested.push(url);
        const relative = url.slice("https://example.test/skill/".length);
        return fs.readFileSync(path.join(REPO_SKILL_DIR, relative), "utf8");
      },
    );
    await manager.updateFromSource();
    assert.ok(requested.includes("https://example.test/skill/.skill-meta.json"));
    assert.ok(requested.includes("https://example.test/skill/references/standalone-workflows.md"));
    assert.ok(requested.includes("https://example.test/skill/assets/todo-template.md"));
    assert.strictEqual(
      fs.readFileSync(path.join(installDir(), "references", "standalone-workflows.md"), "utf8"),
      fs.readFileSync(path.join(REPO_SKILL_DIR, "references", "standalone-workflows.md"), "utf8"),
    );
    assert.strictEqual(
      JSON.parse(fs.readFileSync(path.join(installDir(), ".skill-meta.json"), "utf8")).version,
      bundledVersion(),
    );
  });

  test("rejects a malformed source version even when it equals the bundled one", async () => {
    // Raw string equality would accept two identical malformed versions.
    const manager = new SkillManager(
      vscode.Uri.file(REPO_ROOT),
      async () => JSON.stringify({ version: "not-a-version" }),
    );
    await assert.rejects(manager.updateFromSource(), /does not match bundled version/);
    assert.strictEqual(
      JSON.parse(fs.readFileSync(path.join(installDir(), ".skill-meta.json"), "utf8")).version,
      "1.0.0",
    );
  });

  test("rejects same-version source metadata with altered bytes before writing", async () => {
    const bundledText = fs.readFileSync(path.join(REPO_SKILL_DIR, ".skill-meta.json"), "utf8");
    const manager = new SkillManager(
      vscode.Uri.file(REPO_ROOT),
      async (url) =>
        url.endsWith("/.skill-meta.json")
          ? JSON.stringify({ version: bundledVersion() })
          : fs.readFileSync(path.join(REPO_SKILL_DIR, url.slice("https://example.test/skill/".length)), "utf8"),
    );
    await assert.rejects(manager.updateFromSource(), /source metadata differs from the bundled file/);
    assert.strictEqual(
      fs.readFileSync(path.join(installDir(), ".skill-meta.json"), "utf8"),
      '{"version":"1.0.0"}',
    );
    assert.notStrictEqual(bundledText, '{"version":"1.0.0"}');
  });

  test("rejects same-version altered skill payload bytes before modifying the install", async () => {
    const bundledMetadata = fs.readFileSync(path.join(REPO_SKILL_DIR, ".skill-meta.json"), "utf8");
    fs.writeFileSync(path.join(installDir(), "SKILL.md"), "preserve installed skill");
    const manager = new SkillManager(
      vscode.Uri.file(REPO_ROOT),
      async (url) => {
        const relative = url.slice("https://example.test/skill/".length);
        if (relative === ".skill-meta.json") return bundledMetadata;
        if (relative === "SKILL.md") return "same-version altered skill";
        return fs.readFileSync(path.join(REPO_SKILL_DIR, relative), "utf8");
      },
    );
    await assert.rejects(manager.updateFromSource(), /payload differs from bundled file SKILL\.md/);
    assert.strictEqual(fs.readFileSync(path.join(installDir(), "SKILL.md"), "utf8"), "preserve installed skill");
    assert.strictEqual(
      JSON.parse(fs.readFileSync(path.join(installDir(), ".skill-meta.json"), "utf8")).version,
      "1.0.0",
    );
  });

  test("prunes stale managed files and rewrites the manifest on source update", async () => {
    const stale = "references/removed.md";
    fs.writeFileSync(
      path.join(installDir(), ".skill-payload.json"),
      JSON.stringify(["SKILL.md", stale]),
    );
    fs.mkdirSync(path.join(installDir(), "references"), { recursive: true });
    fs.writeFileSync(path.join(installDir(), "references", "removed.md"), "stale");
    const manager = new SkillManager(
      vscode.Uri.file(REPO_ROOT),
      async (url) =>
        fs.readFileSync(path.join(REPO_SKILL_DIR, url.slice("https://example.test/skill/".length)), "utf8"),
    );
    await manager.updateFromSource();
    assert.strictEqual(fs.existsSync(path.join(installDir(), stale)), false);
    assert.deepStrictEqual(
      JSON.parse(fs.readFileSync(path.join(installDir(), ".skill-payload.json"), "utf8")).sort(),
      fs
        .readdirSync(REPO_SKILL_DIR, { withFileTypes: true, recursive: true })
        .filter((entry) => entry.isFile() && !entry.name.startsWith("."))
        .map((entry) => path.relative(REPO_SKILL_DIR, entry.parentPath + path.sep + entry.name))
        .map((relative) => relative.split(path.sep).join("/"))
        .sort(),
    );
  });

  test("writes nothing when a source fetch fails mid-payload", async () => {
    const manager = new SkillManager(
      vscode.Uri.file(REPO_ROOT),
      async (url) => {
        const relative = url.slice("https://example.test/skill/".length);
        if (relative === "references/sessions-and-canvas.md") {
          throw new Error("fetch failed");
        }
        return fs.readFileSync(path.join(REPO_SKILL_DIR, relative), "utf8");
      },
    );
    await assert.rejects(manager.updateFromSource(), /fetch failed/);
    // All fetches are collected before any write, so a rejection leaves the
    // previous install completely untouched.
    assert.strictEqual(
      fs.readFileSync(path.join(installDir(), "SKILL.md"), "utf8"),
      "old installed skill",
    );
    assert.strictEqual(
      JSON.parse(fs.readFileSync(path.join(installDir(), ".skill-meta.json"), "utf8")).version,
      "1.0.0",
    );
    assert.strictEqual(fs.existsSync(path.join(installDir(), "references")), false);
  });
});
