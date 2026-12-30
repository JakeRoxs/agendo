import * as assert from "node:assert";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { pathToFileURL } from "node:url";
import { runInNewContext } from "node:vm";
import * as vscode from "vscode";
import { registerCommands } from "../commandRegistration";
import { Command } from "../commands";
import {
  buildSonarIssueUrl,
  fetchCodeQL,
  fetchCodeQLBranches,
  fetchSonarQube,
  fetchSonarQubeBranches,
  fetchSonarQubeCli,
  fetchSonarQubeCliBranches,
  getTrackedSonarDuplications,
  importScanningFindings,
  ScanningImportCancelledError,
  type ScanningFinding,
  scanningPriority,
  sonarIssueReference,
  sonarQubeCliServer,
  sonarQubeDefaults,
  sonarQubeEnvironmentToken,
  updateScanningEvidence,
  validSonarProjectKey,
  validateSonarUrl,
} from "../todos/codeScanningService";
import { ConfigService } from "../todos/configService";
import { readText } from "../todos/fileSystem";
import {
  readScanningProvenance,
  scanningIdentity,
  serializeScanningSnapshot,
  writeScanningProvenance,
} from "../todos/scanningSnapshot";
import { readScannerBranches } from "../todos/scanningBranches";
import { LinkService } from "../todos/linkService";
import { StatusService } from "../todos/statusService";
import { buildFileName, isTodoFileName, parseTodo } from "../todos/todoModel";
import { TodoRepository } from "../todos/todoRepository";

class ScanningConfig extends ConfigService {
  constructor(private readonly uri: vscode.Uri) {
    super();
  }
  override getRootUri() {
    return this.uri;
  }
  override get completedFolder() {
    return "done";
  }
  override get cancelledFolder() {
    return "dropped";
  }
  override get backloggedFolder() {
    return "later";
  }
  override async writeConfigFile() {}
  override async applyGitignore() {}
}

const finding: ScanningFinding = {
  id: "42",
  rule: "js/example",
  severity: "warning",
  message: "Review this finding",
  path: "src/example.ts",
  line: 10,
  url: "https://github.com/owner/repo/security/code-scanning/42",
};

/** FOSSA findings carry package coordinates in `path` and never a line. */
const fossaFinding: ScanningFinding = {
  id: "vulnerability:101",
  rule: "npm:unpinned-dependency",
  severity: "high",
  message: "lodash is not pinned to an exact version.",
  path: "npm:lodash@4.17.21",
  url: "https://app.fossa.com/issues/vulnerability/101",
};

const FOSSA_SCOPE = "https://app.fossa.com/#git+github.com/owner/repo";

function assertImportCounts(
  actual: { created: number; updated: number },
  expected: { created: number; updated: number },
): void {
  assert.deepStrictEqual({ created: actual.created, updated: actual.updated }, expected);
}

suite("native code scanning", () => {
  let root: vscode.Uri;
  let config: ScanningConfig;
  let repository: TodoRepository;

  setup(async () => {
    root = vscode.Uri.file(await fs.mkdtemp(path.join(os.tmpdir(), "agendo-scanning-")));
    config = new ScanningConfig(root);
    repository = new TodoRepository(config);
  });
  teardown(async () => {
    repository.dispose();
    await fs.rm(root.fsPath, { recursive: true, force: true });
  });

  test("SonarQube defaults read the root project key without importing file credentials", async () => {
    await fs.writeFile(
      path.join(root.fsPath, "sonar-project.properties"),
      "# sonar.projectKey=ignored\nsonar.projectKey = example-project\nsonar.token=file-token\n",
    );
    assert.deepStrictEqual(await sonarQubeDefaults(root, {}), {
      server: "",
      project: "example-project",
      token: "",
    });
  });

  test("SonarQube project key trims surrounding whitespace from the properties file", async () => {
    await fs.writeFile(
      path.join(root.fsPath, "sonar-project.properties"),
      "  sonar.projectKey =   example-project   \n",
    );
    assert.deepStrictEqual(await sonarQubeDefaults(root, {}), {
      server: "",
      project: "example-project",
      token: "",
    });
  });

  test("SonarQube properties parsing respects line boundaries and literal keys", async () => {
    for (const [properties, project] of [
      ["\r\n# Comment\r\n\tsonar.projectKey\t:\t example-project \r\n", "example-project"],
      ["# Comment\rsonar.projectKey = cr-project\r", "cr-project"],
      ["sonar.projectKeySuffix=wrong\nsonar.projectKey=wanted", "wanted"],
      ["sonar.projectKey=\nother.property=not-a-project", ""],
    ]) {
      await fs.writeFile(path.join(root.fsPath, "sonar-project.properties"), properties);
      assert.strictEqual((await sonarQubeDefaults(root, {})).project, project);
    }
  });

  test("SonarQube properties parsing handles long malformed assignments", async () => {
    await fs.writeFile(
      path.join(root.fsPath, "sonar-project.properties"),
      `sonar.projectKey${" ".repeat(20_000)}not an assignment\nsonar.projectKey=valid-project`,
    );
    assert.strictEqual((await sonarQubeDefaults(root, {})).project, "valid-project");
  });

  test("SonarQube environment defaults support MCP and scanner variable names", async () => {
    assert.deepStrictEqual(
      await sonarQubeDefaults(root, {
        SONARQUBE_URL: " https://sonar.example.com ",
        SONARQUBE_TOKEN: " mcp-token ",
        SONAR_HOST_URL: "https://other.example.com",
        SONAR_TOKEN: "scanner-token",
        SONAR_PROJECT_KEY: "project",
      }),
      { server: "https://sonar.example.com", project: "project", token: "mcp-token" },
    );
    assert.deepStrictEqual(
      await sonarQubeDefaults(root, {
        SONAR_HOST_URL: "https://sonar.example.com",
        SONAR_TOKEN: "scanner-token",
      }),
      { server: "https://sonar.example.com", project: "", token: "scanner-token" },
    );
  });

  test("SonarQube environment project key overrides the properties file", async () => {
    await fs.writeFile(
      path.join(root.fsPath, "sonar-project.properties"),
      "sonar.projectKey:file-project\n",
    );
    assert.strictEqual(
      (await sonarQubeDefaults(root, { SONAR_PROJECT_KEY: "env-project" })).project,
      "env-project",
    );
  });

  test("SonarQube environment defaults never mix credential families or reuse unpaired tokens", async () => {
    for (const env of [
      { SONARQUBE_URL: "https://sonar.example.com", SONAR_TOKEN: "other-token" },
      { SONAR_HOST_URL: "https://sonar.example.com", SONARQUBE_TOKEN: "other-token" },
      {
        SONARQUBE_URL: "https://sonar.example.com",
        SONAR_HOST_URL: "https://other.example.com",
        SONAR_TOKEN: "other-token",
      },
    ]) {
      const defaults = await sonarQubeDefaults(root, env);
      assert.strictEqual(defaults.server, "https://sonar.example.com");
      assert.strictEqual(defaults.token, "");
      assert.strictEqual(sonarQubeEnvironmentToken(defaults.server, defaults), "");
    }
    for (const env of [
      { SONARQUBE_TOKEN: "unpaired-token" },
      { SONAR_TOKEN: "unpaired-token" },
      { SONARQUBE_URL: " ", SONARQUBE_TOKEN: "unpaired-token" },
    ]) {
      assert.deepStrictEqual(await sonarQubeDefaults(root, env), {
        server: "",
        project: "",
        token: "",
      });
    }
    assert.deepStrictEqual(
      await sonarQubeDefaults(root, {
        SONARQUBE_URL: " ",
        SONARQUBE_TOKEN: "ignored-token",
        SONAR_HOST_URL: " https://scanner.example.com ",
        SONAR_TOKEN: " scanner-token ",
      }),
      { server: "https://scanner.example.com", project: "", token: "scanner-token" },
    );
  });

  test("SonarQube environment tokens are not reused for a different server", () => {
    const defaults = { server: "https://sonar.example.com", token: "token" };
    assert.strictEqual(sonarQubeEnvironmentToken(`${defaults.server}/`, defaults), "token");
    assert.strictEqual(sonarQubeEnvironmentToken("https://other.example.com", defaults), "");
    assert.strictEqual(
      sonarQubeEnvironmentToken(defaults.server, { ...defaults, server: "bad" }),
      "",
    );
    assert.strictEqual(sonarQubeEnvironmentToken(defaults.server, { ...defaults, server: "" }), "");
  });

  test("scanner evidence leads with explicit locations and messages before rule documentation", () => {
    const content =
      "<!-- agendo:scan-evidence:start -->\nOld evidence\n<!-- agendo:scan-evidence:end -->\nPersonal notes\n";
    const updated = updateScanningEvidence(content, [
      {
        ...finding,
        ruleTitle: "Example rule",
        ruleDescription: "#### Why is this an issue?\n\nLong explanation.",
      },
      { ...finding, id: "43", path: "", line: undefined },
    ]);
    assert.match(updated, /### Affected Locations/);
    assert.match(updated, /#### File: src\/example.ts \| Line: 10/);
    assert.match(updated, /#### File: Project-level finding \| Line: not reported/);
    assert.match(updated, /\*\*Problem:\*\* Review this finding/);
    assert.match(updated, /\*\*Severity:\*\* warning/);
    assert.match(updated, /\[View finding 42\]\(<https:\/\/github.com/);
    assert.ok(updated.indexOf("File: src/example.ts") < updated.indexOf("### Rule:"));
    assert.ok(updated.indexOf("File: Project-level finding") < updated.indexOf("### Rule:"));
    assert.ok(updated.endsWith("Personal notes\n"));
  });

  test("scanner evidence renders refresh metadata from each scanner source's snapshot", () => {
    const base = {
      version: 1 as const,
      retrievedAt: "2026-12-14T02:15:57.324Z",
      scope: "owner/repo",
      grouping: "file" as const,
      target: "src/example.ts",
      findings: [],
      rules: [],
    };
    const render = (snapshot: object) =>
      updateScanningEvidence(
        "<!-- agendo:scan-evidence:start -->\n<!-- agendo:scan-evidence:end -->",
        [finding],
        snapshot as never,
      );
    // No analyzedAt and no revision: neither metadata line is emitted.
    const bare = render({ ...base, source: "codeql" });
    assert.doesNotMatch(bare, /Latest analysis reported/);
    assert.doesNotMatch(bare, /\*\*Revision:\*\*/);
    // CodeQL with an analysis timestamp reports it under the CodeQL label.
    const codeql = render({ ...base, source: "codeql", analyzedAt: "2026-01-01T00:00:00.000Z" });
    assert.match(codeql, /\*\*Latest analysis reported by CodeQL:\*\* 2026-01-01T00:00:00\.000Z/);
    // SonarQube without an analysis timestamp still reports the source label.
    const sonar = render({ ...base, source: "sonarqube" });
    assert.match(sonar, /\*\*Latest analysis reported by SonarQube:\*\* Unknown/);
    // A revision is rendered on its own line when provided.
    const revision = render({
      ...base,
      source: "fossa",
      revision: "abc123",
      analyzedAt: "2026-01-01T00:00:00.000Z",
    });
    assert.match(revision, /\*\*Revision:\*\* abc123/);
    assert.match(revision, /\*\*Latest analysis reported by FOSSA:\*\* 2026-01-01T00:00:00\.000Z/);
  });

  test("canvas keeps scanner headings above body text with code labels and safe source links", async () => {
    const load = new Function("url", "return import(url)") as (url: string) => Promise<any>;
    const { renderMarkdown } = await load(
      pathToFileURL(
        path.resolve(__dirname, "../../resources/canvas/agendo-work-session/markdown.mjs"),
      ).href,
    );
    const html = renderMarkdown(
      "### Affected Locations\n\n#### File: src/example.ts | Line: 10\n\n**Problem:** Compare values.\n\n### Rule: Example\n\n#### Why is this an issue?\n\n##### Exceptions\n\n[`Reference`](https://example.com/rule)\n\n[Unsafe](javascript:alert(1))",
    );
    assert.match(html, /<h3>Affected Locations<\/h3>/);
    assert.match(html, /<h4>File: src\/example.ts \| Line: 10<\/h4>/);
    assert.match(html, /<h4>Why is this an issue\?<\/h4>/);
    assert.match(html, /<h5>Exceptions<\/h5>/);
    assert.match(html, /<a href="https:\/\/example.com\/rule"[^>]*><code>Reference<\/code><\/a>/);
    assert.doesNotMatch(html, /href="javascript:/);
    const css = await fs.readFile(
      path.resolve(__dirname, "../../resources/canvas/agendo-work-session/assets/page.css"),
      "utf8",
    );
    assert.match(css, /h2\s*\{[^}]*font-size:\s*1\.3em/);
    assert.match(css, /h3\s*\{[^}]*font-size:\s*1\.15em/);
    assert.match(css, /h4\s*\{[^}]*font-size:\s*1\.05em/);
    assert.match(css, /h5\s*,\s*h6\s*\{[^}]*font-size:\s*1em/);
  });

  test("SonarQube evidence renders a URL-free reference resolved at click time", () => {
    const base = {
      version: 1 as const,
      retrievedAt: "2026-12-14T02:15:57.324Z",
      scope: "owner/repo",
      grouping: "file" as const,
      target: "src/example.ts",
      findings: [],
      rules: [],
    };
    const updated = updateScanningEvidence(
      "<!-- agendo:scan-evidence:start -->\n<!-- agendo:scan-evidence:end -->",
      [{ ...finding, url: undefined }],
      { ...base, source: "sonarqube", scope: "sonarqube:project-key", branch: "dev" } as never,
    );
    assert.match(
      updated,
      /\[View finding 42\]\(sonarqube-issue:\/\/open\?key=42&project=project-key&branch=dev\)/,
    );
    assert.ok(!updated.includes("https://"), "no absolute scanner URL may be rendered");
  });

  test("buildSonarIssueUrl resolves the finding URL from the configured server", () => {
    const url = new URL(
      buildSonarIssueUrl("https://sonar.example.com", { key: "42", project: "project-key" }),
    );
    assert.strictEqual(`${url.origin}${url.pathname}`, "https://sonar.example.com/project/issues");
    assert.strictEqual(url.searchParams.get("id"), "project-key");
    assert.strictEqual(url.searchParams.get("issues"), "42");
    assert.strictEqual(url.searchParams.get("branch"), null);

    const withBranch = new URL(
      buildSonarIssueUrl("https://sonar.example.com/", {
        key: "AYE123",
        project: "org:proj & test",
        branch: "dev",
      }),
    );
    assert.strictEqual(withBranch.searchParams.get("issues"), "AYE123");
    assert.strictEqual(withBranch.searchParams.get("id"), "org:proj & test");
    assert.strictEqual(withBranch.searchParams.get("branch"), "dev");
    // A project key with a space must not produce a raw space in the query.
    assert.ok(!withBranch.search.includes(" "));
  });

  test("validSonarProjectKey accepts colon-bearing keys and rejects injection", () => {
    // SonarQube project keys legitimately contain colons (`org:proj`), which
    // the previous `^[A-Za-z0-9_.-]+$` regex rejected.
    assert.ok(validSonarProjectKey("org:proj"));
    assert.ok(validSonarProjectKey("project-key"));
    assert.ok(validSonarProjectKey("org:proj:sub"));
    assert.ok(validSonarProjectKey("a.b_c-D"));
    // Bounded length and no control characters or whitespace.
    assert.ok(validSonarProjectKey("x".repeat(100)));
    assert.ok(!validSonarProjectKey("x".repeat(101)));
    assert.ok(!validSonarProjectKey(""));
    assert.ok(!validSonarProjectKey("org:proj\n"));
    assert.ok(!validSonarProjectKey("org proj"));
    assert.ok(!validSonarProjectKey("org:proj&issues=1"));
    assert.ok(!validSonarProjectKey("org:proj/path"));
    assert.ok(!validSonarProjectKey("org:proj%00"));
  });

  test("sonarIssueReference carries the finding key in the query, not the path", () => {
    const ref = sonarIssueReference("AYE123", "org:proj", "dev");
    assert.strictEqual(ref, "sonarqube-issue://open?key=AYE123&project=org%3Aproj&branch=dev");
    const url = new URL(ref);
    assert.strictEqual(url.searchParams.get("key"), "AYE123");
    assert.strictEqual(url.searchParams.get("project"), "org:proj");
    assert.strictEqual(url.searchParams.get("branch"), "dev");
    assert.strictEqual(sonarIssueReference("42", "p"), "sonarqube-issue://open?key=42&project=p");
  });

  test("SonarQube import persists a URL-free scope and scrubs finding URLs", async () => {
    await importScanningFindings(
      config,
      repository,
      "sonarqube",
      "https://sonar.example.com/#project-key",
      [
        {
          ...finding,
          url: "https://sonar.example.com/project/issues?id=project-key&issues=42",
        },
      ],
      "rule",
      { branch: "dev" },
    );
    const todo = repository.getTodos()[0];
    // Canonical scope format is owned by canonicalSonarScope and may carry a
    // server fingerprint segment; assert the URL-free invariants instead of the
    // exact literal so this test does not break when that format evolves.
    const scope = String(todo.frontmatter.scan_scope ?? "");
    assert.ok(
      scope.startsWith("sonarqube:"),
      `expected a canonical sonarqube scope, got ${scope}`,
    );
    assert.ok(!scope.includes("#"), "the canonical scope must not retain the legacy raw-URL separator");
    assert.ok(
      !scope.includes("sonar.example.com"),
      "the configured server hostname must not appear in the canonical scope",
    );
    const content = await readText(todo.uri);
    assert.ok(
      !content.includes("sonar.example.com"),
      "the configured SonarQube server hostname must not appear in the todo",
    );
    assert.match(content, /sonarqube-issue:\/\/open\?key=42&project=project-key&branch=dev/);
  });

  test("consolidated SonarQube file import merges branches without dropping evidence", async () => {
    const scope = "https://sonar.example.com/#project-key";
    const mainFindings: ScanningFinding[] = [
      { ...finding, rule: "sonarqube:duplicated_lines", resolved: false },
    ];
    const devFindings: ScanningFinding[] = [
      { ...finding, rule: "sonarqube:duplicated_lines", resolved: true },
      { ...finding, id: "43", path: "src/untracked.ts", resolved: true },
    ];

    // First import: main branch
    const result1 = await importScanningFindings(
      config, repository, "sonarqube", scope, mainFindings, "file", { branch: "main" },
    );
    assert.strictEqual(result1.created, 1, "first import creates the todo");

    // Second import: dev branch
    const result2 = await importScanningFindings(
      config, repository, "sonarqube", scope, devFindings, "file", { branch: "dev" },
    );
    assert.strictEqual(result2.updated, 1, "second import updates the existing todo");
    assert.strictEqual(result2.created, 0, "no new todo is created");

    // Verify the todo has both lanes
    assert.strictEqual(repository.getTodos().length, 1);
    const todo = repository.getTodos()[0];
    assert.strictEqual(todo.status, "pending", "an open duplication on main blocks completion");
    const content = await readText(todo.uri);
    const provenance = readScanningProvenance(content);
    assert.ok(provenance, "provenance is readable");
    const records = readScannerBranches(content, provenance);
    assert.ok(records, "sidecar block is present");
    assert.strictEqual(records.length, 2, "two lanes are retained");
    assert.deepStrictEqual(
      records.map((r) => r.snapshot.branch),
      ["dev", "main"],
      "lanes are stored in canonical lane-key order, independent of import sequence",
    );
    // Main lane evidence unchanged after the dev import
    const mainLane = records.find((r) => r.snapshot.branch === "main");
    assert.ok(mainLane, "main lane is present");
    assert.strictEqual(
      mainLane.snapshot.findings[0].resolved,
      false,
      "main lane evidence is not altered by the dev import",
    );
    // Dev lane has the cleared finding
    const devLane = records.find((r) => r.snapshot.branch === "dev");
    assert.ok(devLane, "dev lane is present");
    assert.strictEqual(
      devLane.snapshot.findings[0].resolved,
      true,
      "dev lane reflects the cleared duplication",
    );
  });

  test("consolidated SonarQube import preserves URL-free provenance across branches", async () => {
    const scope = "https://sonar.example.com/#project-key";
    const findings: ScanningFinding[] = [
      { ...finding, url: "https://sonar.example.com/project/issues?id=project-key&issues=42" },
    ];
    await importScanningFindings(
      config, repository, "sonarqube", scope, findings, "file", { branch: "main" },
    );
    await importScanningFindings(
      config, repository, "sonarqube", scope, findings, "file", { branch: "dev" },
    );
    const todo = repository.getTodos()[0];
    const content = await readText(todo.uri);
    // No server hostname may appear anywhere in the todo
    assert.doesNotMatch(
      content,
      /(^|[^a-z0-9.-])sonar[.]example[.]com($|[^a-z0-9.-])/im,
      "the configured server hostname must not appear in the consolidated todo",
    );
    for (const branch of ["main", "dev"]) {
      assert.ok(content.includes(`sonarqube-issue://open?key=42&project=project-key&branch=${branch}`));
    }
    const provenance = readScanningProvenance(content);
    assert.ok(provenance);
    const records = readScannerBranches(content, provenance);
    assert.ok(records);
    for (const lane of records) {
      assert.ok(
        lane.snapshot.scope.startsWith("sonarqube:"),
        "scope must remain canonical URL-free",
      );
      assert.doesNotMatch(
        lane.snapshot.scope,
        /(^|[^a-z0-9.-])sonar[.]example[.]com($|[^a-z0-9.-])/im,
        "no server hostname in any lane's canonical scope",
      );
    }
  });

  test("consolidated SonarQube identical refresh triggers no file write", async () => {
    const scope = "https://sonar.example.com/#project-key";
    await importScanningFindings(
      config, repository, "sonarqube", scope, [finding], "file", { branch: "main" },
    );
    const uri = repository.getTodos()[0].uri;
    const before = await readText(uri);
    let writing = 0;
    const result = await importScanningFindings(
      config, repository, "sonarqube", scope, [finding], "file",
      { branch: "main", onWriting: () => writing++ },
    );
    assert.strictEqual(result.refreshed, 1);
    assert.strictEqual(result.updated, 0);
    assert.strictEqual(writing, 0, "consolidated identical refresh must not trigger onWriting");
    assert.strictEqual(await readText(uri), before);
  });

  test("getTrackedSonarDuplications returns branch-aware duplications for consolidated todos", async () => {
    const scope = "https://sonar.example.com/#project-key";
    const findings: ScanningFinding[] = [
      { ...finding, rule: "sonarqube:duplicated_lines", resolved: false },
    ];
    // Import main branch
    await importScanningFindings(
      config, repository, "sonarqube", scope, findings, "file", { branch: "main" },
    );
    // Import dev branch with a cleared duplication
    await importScanningFindings(
      config, repository, "sonarqube", scope,
      [{ ...finding, rule: "sonarqube:duplicated_lines", resolved: true }],
      "file",
      { branch: "dev" },
    );

    // Query for the dev branch (the primary lane after the last import)
    const devDupes = await getTrackedSonarDuplications(
      repository, "https://sonar.example.com", "project-key", "file", "dev",
    );
    assert.strictEqual(devDupes.length, 1, "dev branch returns its tracked duplication");
    assert.strictEqual(devDupes[0].resolved, true, "dev duplication is cleared");

    // Query main after dev became the primary lane.
    const mainDupes = await getTrackedSonarDuplications(
      repository, "https://sonar.example.com", "project-key", "file", "main",
    );
    assert.strictEqual(mainDupes.length, 1, "main branch returns its tracked duplication");
    assert.strictEqual(mainDupes[0].resolved, false, "main duplication is not cleared");
  });

  test("upgrades a legacy SonarQube snapshot without leaking its server URL into a sibling lane", async () => {
    const scope = "https://sonar.example.com/#project-key";
    const duplication = { ...finding, rule: "sonarqube:duplicated_lines", resolved: false };
    await importScanningFindings(
      config, repository, "sonarqube", scope, [duplication], "file", { branch: "main" },
    );
    const todo = repository.getTodos()[0];
    const before = await readText(todo.uri);
    const provenance = readScanningProvenance(before);
    assert.ok(provenance);
    const snapshot = readScannerBranches(before, provenance)?.[0].snapshot;
    assert.ok(snapshot);
    const legacy = {
      ...snapshot,
      scope,
      findings: snapshot.findings.map((item) => ({ ...item, url: "https://sonar.example.com/project/issues" })),
    };
    await fs.writeFile(todo.uri.fsPath, writeScanningProvenance(
      before.replace(/<!-- agendo:scan-branches\n[\s\S]*?\n-->/, "")
        .replace(/<!-- agendo:scan-snapshot\n[\s\S]*?\n-->/, serializeScanningSnapshot(legacy)),
      legacy,
      false,
    ).replace(/^scan_identity: .*$/m, `scan_identity: ${scanningIdentity(legacy)}`));
    const tracked = await getTrackedSonarDuplications(
      repository, "https://sonar.example.com", "project-key", "file", "main",
    );
    assert.strictEqual(tracked.length, 1);

    await importScanningFindings(
      config, repository, "sonarqube", scope, [finding], "file", { branch: "dev" },
    );
    const [upgraded] = repository.getTodos();
    assert.strictEqual(upgraded.id, todo.id);
    const content = await readText(upgraded.uri);
    assert.doesNotMatch(content, /(^|[^a-z0-9.-])sonar[.]example[.]com($|[^a-z0-9.-])/im);
    const nextProvenance = readScanningProvenance(content);
    assert.ok(nextProvenance);
    const lanes = readScannerBranches(content, nextProvenance);
    assert.deepStrictEqual(
      lanes?.map(({ snapshot: lane }) => [lane.branch, lane.scope]),
      [["dev", nextProvenance.scope], ["main", nextProvenance.scope]],
    );
  });

  test("getTrackedSonarDuplications returns empty for a branch with no consolidated todo", async () => {
    const scope = "https://sonar.example.com/#project-key";
    await importScanningFindings(
      config, repository, "sonarqube", scope,
      [{ ...finding, rule: "sonarqube:duplicated_lines", resolved: false }],
      "file",
      { branch: "main" },
    );
    const dupes = await getTrackedSonarDuplications(
      repository, "https://sonar.example.com", "project-key", "file", "nonexistent",
    );
    assert.strictEqual(dupes.length, 0, "no tracked duplications for an unknown branch");
  });

  test("canvas markdown recognizes the sonarqube-issue link scheme", async () => {
    const load = new Function("url", "return import(url)") as (url: string) => Promise<any>;
    const { renderMarkdown } = await load(
      pathToFileURL(
        path.resolve(__dirname, "../../resources/canvas/agendo-work-session/markdown.mjs"),
      ).href,
    );
    const html = renderMarkdown(
      "[View finding 42](sonarqube-issue://open?key=42&project=project-key)",
    );
    assert.match(
      html,
      /<a href="sonarqube-issue:\/\/open\?key=42&amp;project=project-key" target="_blank" rel="noopener noreferrer">View finding 42<\/a>/,
    );
  });

  test("scanner canvas groups findings by file with independent context sections and contents links", async () => {
    const load = new Function("url", "return import(url)") as (url: string) => Promise<any>;
    const { renderCanvas } = await load(
      pathToFileURL(path.resolve(__dirname, "../../resources/canvas/agendo-work-session/page.mjs"))
        .href,
    );
    const description = [
      "#### Why is this an issue?",
      "",
      "Understand the problem.",
      "",
      "#### How to fix it",
      "",
      "```",
      "#### File: fake.ts | Line: 999",
      "example();",
      "```",
      "",
      "#### References",
      "",
      "[Documentation](https://example.com/rule)",
    ].join("\n");
    const evidence = updateScanningEvidence(
      "<!-- agendo:scan-evidence:start -->\n<!-- agendo:scan-evidence:end -->",
      [
        {
          ...finding,
          id: "42",
          line: 20,
          ruleTitle: "Example <rule>",
          ruleDescription: description,
        },
        { ...finding, id: "43", line: 3 },
        { ...finding, id: "44", path: "src/other.ts", line: undefined },
      ],
    )
      .replace(/^<!-- agendo:scan-evidence:start -->\s*## Scanner Evidence\s*/, "")
      .replace(/\s*<!-- agendo:scan-evidence:end -->$/, "");
    const todo = {
      id: "sq-001",
      title: "Example",
      status: "pending",
      priority: "p2",
      criteria: [],
      triage: [],
      workLog: [],
      scannerEvidence: evidence,
    };
    const html = renderCanvas(todo, null, null);
    assert.match(html, /Example &lt;rule&gt;/);
    assert.match(html, /3 findings across 2 files/);
    assert.match(html, /aria-label="Scanner contents"/);
    assert.match(html, /class="toc-label">Affected Files/);
    assert.match(html, /class="toc-label">Rule Context/);
    assert.strictEqual((html.match(/<details[^>]+id="scanner-file-/g) || []).length, 2);
    assert.match(
      html,
      /id="scanner-file-src%2Fexample.ts" data-section="scanner-file-src%2Fexample.ts" open/,
    );
    const fileStart = html.indexOf('id="scanner-file-src%2Fexample.ts"');
    assert.ok(
      html.indexOf("<h4>Line 3</h4>", fileStart) < html.indexOf("<h4>Line 20</h4>", fileStart),
    );
    assert.match(html, /Line not reported/);
    assert.strictEqual((html.match(/<details[^>]+id="scanner-context-/g) || []).length, 3);
    assert.doesNotMatch(html, /id="scanner-context-\d+"[^>]* open/);
    assert.match(html, /<h3 id="scanner-context-0-heading">Why is this an issue\?/);
    assert.match(html, /<h3 id="scanner-context-1-heading">How to fix it/);
    assert.match(html, /<h3 id="scanner-context-2-heading">References/);
    assert.doesNotMatch(html, /scanner-file-fake/);
    for (const match of html.matchAll(/data-section-link="([^"]+)"/g)) {
      assert.ok(html.includes(`id="${match[1]}"`), `Missing target ${match[1]}`);
    }
    for (const match of html.matchAll(/href="#([^"]+)" data-section-link="([^"]+)"/g)) {
      assert.strictEqual(decodeURIComponent(match[1]), match[2]);
    }
    assert.doesNotMatch(
      renderCanvas({ ...todo, status: "in-progress" }, null, null),
      /id="scanner-file-[^"]+"[^>]* open/,
    );
  });

  test("file-based scanner canvas keeps multiple rule explanations separate and linked", async () => {
    const load = new Function("url", "return import(url)") as (url: string) => Promise<any>;
    const { renderCanvas } = await load(
      pathToFileURL(path.resolve(__dirname, "../../resources/canvas/agendo-work-session/page.mjs"))
        .href,
    );
    const evidence = updateScanningEvidence(
      "<!-- agendo:scan-evidence:start -->\n<!-- agendo:scan-evidence:end -->",
      [
        {
          ...finding,
          ruleTitle: "First rule",
          ruleDescription:
            "#### Why is this an issue?\n\nFirst cause.\n\n#### References\n\nFirst references.",
        },
        {
          ...finding,
          id: "43",
          rule: "ts:second",
          ruleTitle: "Second rule",
          ruleDescription:
            "#### How to fix it\n\nSecond solution.\n\n#### References\n\nSecond references.",
        },
      ],
    )
      .replace(/^<!-- agendo:scan-evidence:start -->\s*## Scanner Evidence\s*/, "")
      .replace(/\s*<!-- agendo:scan-evidence:end -->$/, "");
    const todo = {
      id: "sq-001",
      title: "src/example.ts",
      status: "pending",
      priority: "p1",
      criteria: [],
      triage: [],
      workLog: [],
      scannerEvidence: evidence,
    };
    const html = renderCanvas(todo, null, null);
    assert.match(html, /2 findings across 1 file · 2 rule types/);
    assert.strictEqual((html.match(/<details[^>]+id="scanner-file-/g) || []).length, 1);
    assert.strictEqual((html.match(/<details[^>]+id="scanner-rule-/g) || []).length, 2);
    assert.doesNotMatch(html, /id="scanner-rule-\d+"[^>]* open/);
    assert.match(html, /js\/example · First rule/);
    assert.match(html, /ts:second · Second rule/);
    assert.match(html, /<strong>Rule:<\/strong> js\/example/);
    assert.match(html, /<strong>Rule:<\/strong> ts:second/);
    assert.match(html, /<h4 id="scanner-context-0-0-heading">Why is this an issue\?/);
    assert.match(html, /<h4 id="scanner-context-1-0-heading">How to fix it/);
    assert.ok(html.indexOf("First cause.") < html.indexOf('id="scanner-rule-1"'));
    assert.ok(html.indexOf("Second solution.") > html.indexOf('id="scanner-rule-1"'));
    assert.match(html, /First references/);
    assert.match(html, /Second references/);
    assert.doesNotMatch(html, /Rule Overview/);
    for (const match of html.matchAll(/data-section-link="([^"]+)"/g)) {
      assert.ok(html.includes(`id="${match[1]}"`), `Missing multi-rule target ${match[1]}`);
    }
  });

  test("scanner contents links expand ancestors, focus targets, and retain scoped collapse state", async () => {
    const script = await fs.readFile(
      path.resolve(__dirname, "../../resources/canvas/agendo-work-session/assets/page.js"),
      "utf8",
    );
    let onClick: (event: { preventDefault: () => void }) => void = () => {};
    let onToggle = () => {};
    let focused = false;
    let scrolled = false;
    let prevented = false;
    const storage = new Map<string, string>();
    const parent = { open: false, parentElement: { closest: () => null } };
    const target = {
      open: false,
      dataset: { section: "scanner-context-0" },
      parentElement: { closest: () => parent },
      addEventListener: (_event: string, callback: () => void) => {
        onToggle = callback;
      },
      querySelector: () => ({
        focus: () => {
          focused = true;
        },
      }),
      scrollIntoView: () => {
        scrolled = true;
      },
    };
    const link = {
      dataset: { sectionLink: "scanner-context-0" },
      addEventListener: (_event: string, callback: typeof onClick) => {
        onClick = callback;
      },
    };
    runInNewContext(script, {
      document: {
        body: { dataset: { todoId: "sq-001", status: "pending", percent: "0" } },
        addEventListener: () => {},
        getElementById: (id: string) =>
          id === "status-message"
            ? { textContent: "" }
            : id === "scanner-context-0"
              ? target
              : null,
        querySelector: () => null,
        querySelectorAll: (selector: string) =>
          selector === "details.collapsible"
            ? [target]
            : selector === "[data-section-link]"
              ? [link]
              : [],
      },
      sessionStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
      },
      setInterval: () => {},
    });
    onClick({
      preventDefault: () => {
        prevented = true;
      },
    });
    assert.ok(target.open, "the target section should expand");
    assert.ok(parent.open, "the target's parent section should expand");
    assert.ok(focused, "the target heading should receive focus");
    assert.ok(scrolled, "the target section should scroll into view");
    assert.ok(prevented, "the section link should prevent default navigation");
    onToggle();
    assert.strictEqual(storage.get("agendo-section-sq-001-pending-scanner-context-0"), "1");
    assert.strictEqual(
      storage.get("agendo-section-sq-001-in-progress-scanner-context-0"),
      undefined,
    );
  });

  test("external canvas links route through the host when embedded", async () => {
    const script = await fs.readFile(
      path.resolve(__dirname, "../../resources/canvas/agendo-work-session/assets/page.js"),
      "utf8",
    );
    const clickHandlers: ((event: { target: unknown; preventDefault: () => void }) => void)[] = [];
    let openedUrl: unknown;
    let prevented = false;
    const parent = {
      postMessage: (message: unknown, targetOrigin: string) => {
        openedUrl = message;
        assert.strictEqual(targetOrigin, "https://webview.example");
      },
    };
    class LinkTarget {
      closest(selector: string) {
        return selector === 'a[target="_blank"]'
          ? { href: "https://github.com/JakeRoxs/agendo/security/code-scanning/3" }
          : null;
      }
    }
    runInNewContext(script, {
      Element: LinkTarget,
      URL,
      document: {
        addEventListener: (event: string, callback: (event: { target: unknown; preventDefault: () => void }) => void) => {
          if (event === "click") clickHandlers.push(callback);
        },
        referrer: "https://webview.example/workbench.html",
        body: { dataset: { todoId: "cql-001", status: "pending", percent: "0" } },
        getElementById: (id: string) => (id === "status-message" ? { textContent: "" } : null),
        querySelector: () => null,
        querySelectorAll: () => [],
      },
      location: { href: "http://localhost:1234/" },
      window: { parent },
      sessionStorage: { getItem: () => null, setItem: () => {} },
      setInterval: () => {},
      // The omnibox debounces search input; the sandbox must provide the timer it cancels.
      setTimeout: () => {},
      clearTimeout: () => {},
    });
    const event = {
      target: new LinkTarget(),
      preventDefault: () => {
        prevented = true;
      },
    };
    for (const onClick of clickHandlers) onClick(event);
    assert.ok(prevented);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(openedUrl)), {
      type: "agendo:openExternal",
      url: "https://github.com/JakeRoxs/agendo/security/code-scanning/3",
    });
  });

  test("scanner IDs round trip independently of regular IDs", () => {
    for (const id of ["001", "cql-001", "sq-001", "cql-1000"]) {
      const name = buildFileName(id, "pending", "p2", "example");
      assert.ok(isTodoFileName(name));
      assert.strictEqual(parseTodo(vscode.Uri.joinPath(root, name), "# Example", "")?.id, id);
    }
    assert.ok(!isTodoFileName("other-001-pending-p2-example.md"));
    assert.ok(!isTodoFileName("cql-01-pending-p2-example.md"));
  });

  test("import command catches refresh failures and holds its lock until refresh finishes", async () => {
    const originalRegister = vscode.commands.registerCommand;
    const originalWarning = vscode.window.showWarningMessage;
    const originalError = vscode.window.showErrorMessage;
    const callbacks = new Map<string, () => Promise<void>>();
    const errors: string[] = [];
    let refreshCount = 0;
    let rejectRefresh: (reason: Error) => void = () => {};
    const refresh = new Promise<void>((_resolve, reject) => {
      rejectRefresh = reject;
    });
    const subscriptions: vscode.Disposable[] = [];
    Object.defineProperty(vscode.commands, "registerCommand", {
      configurable: true,
      value: (id: string, callback: () => Promise<void>) => {
        callbacks.set(id, callback);
        return new vscode.Disposable(() => {});
      },
    });
    Object.defineProperty(vscode.window, "showWarningMessage", {
      configurable: true,
      value: async () => undefined,
    });
    Object.defineProperty(vscode.window, "showErrorMessage", {
      configurable: true,
      value: async (message: string) => {
        errors.push(message);
      },
    });
    try {
      registerCommands(
        { subscriptions } as never,
        {
          config: { getWorkspaceFolder: () => undefined },
          repository: {
            refresh: () => {
              refreshCount++;
              return refresh;
            },
          },
        } as never,
      );
      const command = callbacks.get(Command.ImportCodeScanning);
      assert.ok(command);
      const first = command();
      await Promise.resolve();
      await command();
      assert.strictEqual(refreshCount, 1);
      rejectRefresh(new Error("Refresh failed"));
      await first;
      assert.ok(errors[0].includes("Refresh failed"));
      await command();
      assert.strictEqual(refreshCount, 2);
      assert.strictEqual(errors.length, 2);
    } finally {
      Object.defineProperty(vscode.commands, "registerCommand", {
        configurable: true,
        value: originalRegister,
      });
      Object.defineProperty(vscode.window, "showWarningMessage", {
        configurable: true,
        value: originalWarning,
      });
      Object.defineProperty(vscode.window, "showErrorMessage", {
        configurable: true,
        value: originalError,
      });
      for (const subscription of subscriptions) {
        subscription.dispose();
      }
    }
  });

  test("native imports use separate source folders, sequences, and highest group severity", async () => {
    await vscode.workspace.fs.writeFile(
      vscode.Uri.joinPath(root, "050-pending-p3-regular.md"),
      Buffer.from("# Regular"),
    );
    const result = await importScanningFindings(
      config,
      repository,
      "codeql",
      "owner/repo",
      [finding, { ...finding, id: "43", severity: "critical" }],
      "rule",
    );
    assertImportCounts(result, { created: 1, updated: 0 });
    assert.ok(
      repository
        .getTodos()
        .some(
          (todo) =>
            todo.fileName === "cql-001-pending-p1-js-example.md" &&
            todo.folder === "code-scanning/codeql",
        ),
    );
    await importScanningFindings(config, repository, "sonarqube", "server#project", [finding]);
    assert.strictEqual(repository.getMaxId(), 50);
    assert.strictEqual(repository.getMaxId("codeql"), 1);
    assert.strictEqual(repository.getMaxId("sonarqube"), 1);
    await importScanningFindings(
      config,
      repository,
      "codeql",
      "owner/repo",
      [{ ...finding, rule: "js/second" }],
      "rule",
    );
    assert.strictEqual(repository.getMaxId("codeql"), 2);
  });

  test("forget credential deletes only the confirmed normalized provider key", async () => {
    const originalRegister = vscode.commands.registerCommand;
    const originalQuickPick = vscode.window.showQuickPick;
    const originalInputBox = vscode.window.showInputBox;
    const originalWarning = vscode.window.showWarningMessage;
    const originalInfo = vscode.window.showInformationMessage;
    const callbacks = new Map<string, (...args: unknown[]) => unknown>();
    const deleted: string[] = [];
    const subscriptions: vscode.Disposable[] = [];
    let selectedProvider = "fossa";
    let confirmation: string | undefined = "Forget credential";
    let storedValue: string | undefined = "sentinel-secret";
    let deleteFailure = false;
    const messages: string[] = [];
    Object.defineProperty(vscode.commands, "registerCommand", {
      configurable: true,
      value: (id: string, callback: (...args: unknown[]) => unknown) => {
        callbacks.set(id, callback);
        return new vscode.Disposable(() => {});
      },
    });
    Object.defineProperty(vscode.window, "showQuickPick", {
      configurable: true,
      value: async () => ({ label: selectedProvider, value: selectedProvider }),
    });
    Object.defineProperty(vscode.window, "showInputBox", {
      configurable: true,
      value: async () => selectedProvider === "fossa" ? "  org/project  " : " https://sonar.example ",
    });
    Object.defineProperty(vscode.window, "showWarningMessage", {
      configurable: true,
      value: async () => confirmation,
    });
    Object.defineProperty(vscode.window, "showInformationMessage", {
      configurable: true,
      value: async (message: string) => { messages.push(message); return undefined; },
    });
    const originalError = vscode.window.showErrorMessage;
    Object.defineProperty(vscode.window, "showErrorMessage", {
      configurable: true,
      value: async (message: string) => { messages.push(message); return undefined; },
    });
    try {
      registerCommands(
        {
          subscriptions,
          secrets: {
            get: async () => storedValue,
            delete: async (key: string) => {
              if (deleteFailure) throw new Error("sentinel-secret");
              deleted.push(key);
            },
          },
        } as never,
        { config: { getWorkspaceFolder: () => undefined } } as never,
      );
      await callbacks.get(Command.ForgetScanningCredential)?.();
      selectedProvider = "sonarqube";
      await callbacks.get(Command.ForgetScanningCredential)?.();
      confirmation = undefined;
      await callbacks.get(Command.ForgetScanningCredential)?.();
      confirmation = "Forget credential";
      storedValue = undefined;
      await callbacks.get(Command.ForgetScanningCredential)?.();
      deleteFailure = true;
      await callbacks.get(Command.ForgetScanningCredential)?.();
      assert.deepStrictEqual(deleted, [
        "agendo.fossa:org/project",
        "agendo.sonarqube:https://sonar.example/",
        "agendo.sonarqube:https://sonar.example/",
      ]);
      assert.ok(messages.some((message) => message.includes("No saved Agendo credential")));
      assert.ok(messages.some((message) => message.includes("could not update VS Code SecretStorage")));
      assert.ok(messages.every((message) => !message.includes("sentinel-secret")));
    } finally {
      Object.defineProperty(vscode.commands, "registerCommand", { configurable: true, value: originalRegister });
      Object.defineProperty(vscode.window, "showQuickPick", { configurable: true, value: originalQuickPick });
      Object.defineProperty(vscode.window, "showInputBox", { configurable: true, value: originalInputBox });
      Object.defineProperty(vscode.window, "showWarningMessage", { configurable: true, value: originalWarning });
      Object.defineProperty(vscode.window, "showInformationMessage", { configurable: true, value: originalInfo });
      Object.defineProperty(vscode.window, "showErrorMessage", { configurable: true, value: originalError });
      for (const subscription of subscriptions) subscription.dispose();
    }
  });

  test("scanner import progress advances by known file groups for both sources and reports empty totals", async () => {
    for (const source of ["codeql", "sonarqube"] as const) {
      const updates: Array<{ completed: number; total: number; label: string }> = [];
      await importScanningFindings(
        config,
        repository,
        source,
        source === "codeql" ? "owner/repo" : "server#project",
        [
          { ...finding, id: `${source}-1`, path: "src/a.ts" },
          { ...finding, id: `${source}-2`, path: "src/b.ts" },
        ],
        "file",
        { onProgress: (update) => updates.push(update) },
      );
      assert.deepStrictEqual(
        updates.map(({ completed, total }) => [completed, total]),
        [[0, 2], [1, 2], [2, 2]],
      );
      assert.ok(updates[1].label.length > 0);
    }

    const emptyUpdates: Array<{ completed: number; total: number }> = [];
    await importScanningFindings(config, repository, "codeql", "empty-progress/repo", [], "file", {
      onProgress: ({ completed, total }) => emptyUpdates.push({ completed, total }),
    });
    assert.deepStrictEqual(emptyUpdates, [{ completed: 0, total: 0 }]);
  });

  test("scanner import cancellation after staging prevents every write", async () => {
    let cancellationRequested = false;
    await assert.rejects(
      importScanningFindings(config, repository, "codeql", "owner/repo", [finding], "file", {
        onProgress: ({ completed }) => {
          if (completed === 1) cancellationRequested = true;
        },
        isCancellationRequested: () => cancellationRequested,
      }),
      ScanningImportCancelledError,
    );
    assert.deepStrictEqual(await fs.readdir(root.fsPath), []);
    assert.strictEqual(repository.getTodos().length, 0);

    const result = await importScanningFindings(config, repository, "codeql", "owner/repo", [finding]);
    assertImportCounts(result, { created: 1, updated: 0 });
    assert.strictEqual(repository.getTodos().length, 1);
  });

  test("imports default to file grouping and keep file, rule, and individual identities separate", async () => {
    const findings = [
      {
        ...finding,
        ruleTitle: "First rule",
        ruleDescription: "#### Why is this an issue?\n\nFirst explanation.",
      },
      {
        ...finding,
        id: "43",
        rule: "ts:second",
        severity: "critical",
        ruleTitle: "Second rule",
        ruleDescription: "#### How to fix it\n\nSecond explanation.",
      },
      {
        ...finding,
        id: "44",
        path: "src/other.ts",
        ruleTitle: "First rule",
        ruleDescription: "#### Why is this an issue?\n\nFirst explanation.",
      },
    ];
    assertImportCounts(
      await importScanningFindings(config, repository, "sonarqube", "server#project", findings),
      { created: 2, updated: 0 },
    );
    const fileTodo = repository
      .getTodos()
      .find((todo) => todo.frontmatter.scan_target === "src/example.ts");
    assert.ok(fileTodo);
    assert.strictEqual(fileTodo.frontmatter.scan_grouping, "file");
    assert.strictEqual(fileTodo.group, undefined);
    assert.strictEqual(fileTodo.priority, "p1");
    assert.strictEqual(fileTodo.title, "src/example.ts");
    const content = await readText(fileTodo.uri);
    assert.strictEqual((content.match(/^### Rule:/gm) || []).length, 2);
    assert.match(content, /First explanation/);
    assert.match(content, /Second explanation/);
    assert.match(content, /\*\*Rule:\*\* js\/example/);
    assert.match(content, /\*\*Rule:\*\* ts:second/);
    await new StatusService(config, repository).setGroup(fileTodo, "SonarQube");
    await repository.refresh();
    await importScanningFindings(config, repository, "sonarqube", "server#project", findings);
    assert.strictEqual(
      repository.getTodos().find((todo) => todo.frontmatter.scan_target === "src/example.ts")
        ?.group,
      undefined,
    );
    assertImportCounts(
      await importScanningFindings(
        config,
        repository,
        "sonarqube",
        "server#project",
        [...findings].reverse(),
      ),
      { created: 0, updated: 0 },
    );
    assertImportCounts(
      await importScanningFindings(
        config,
        repository,
        "sonarqube",
        "server#project",
        findings,
        "rule",
      ),
      { created: 2, updated: 0 },
    );
    assertImportCounts(
      await importScanningFindings(
        config,
        repository,
        "sonarqube",
        "server#project",
        findings,
        "finding",
      ),
      { created: 3, updated: 0 },
    );
    assert.ok(
      repository
        .getTodos()
        .filter((todo) => todo.frontmatter.scan_grouping === "finding")
        .every((todo) => todo.group === "src/example.ts" || todo.group === "src/other.ts"),
    );
    assert.ok(
      repository
        .getTodos()
        .filter((todo) => todo.frontmatter.scan_grouping === "rule")
        .every((todo) => todo.group === undefined),
    );
    assert.strictEqual(repository.getTodos().length, 7);
    assert.strictEqual(
      new Set(repository.getTodos().map((todo) => todo.frontmatter.scan_identity)).size,
      7,
    );
    for (const grouping of ["file", "rule", "finding"] as const) {
      assertImportCounts(
        await importScanningFindings(
          config,
          repository,
          "sonarqube",
          "server#project",
          findings,
          grouping,
        ),
        { created: 0, updated: 0 },
      );
    }
    assert.strictEqual(repository.getMaxId("sonarqube"), 7);
  });

  test("individual imports follow stable finding IDs across location changes", async () => {
    await importScanningFindings(
      config,
      repository,
      "codeql",
      "owner/repo",
      [finding, { ...finding, id: "43" }],
      "finding",
    );
    assert.strictEqual(repository.getTodos().length, 2);
    const original = repository.getTodos().find((todo) => todo.frontmatter.scan_target === "42");
    assert.ok(original);
    assert.strictEqual(original.group, "src/example.ts");
    const status = new StatusService(config, repository);
    await status.setGroup(original, "CodeQL");
    await repository.refresh();
    const result = await importScanningFindings(
      config,
      repository,
      "codeql",
      "owner/repo",
      [{ ...finding, path: "src/moved.ts", line: 99 }],
      "finding",
    );
    assertImportCounts(result, { created: 0, updated: 2 });
    const updated = repository.getTodos().find((todo) => todo.id === original.id);
    assert.ok(updated);
    assert.strictEqual(updated.uri.toString(), original.uri.toString());
    assert.strictEqual(updated.group, "src/moved.ts");
    assert.match(await readText(updated.uri), /File: src\/moved.ts \| Line: 99/);

    await status.setGroup(updated, "Custom group");
    await repository.refresh();
    await importScanningFindings(
      config,
      repository,
      "codeql",
      "owner/repo",
      [{ ...finding, path: "src/renamed.ts" }],
      "finding",
    );
    const customized = repository.getTodos().find((todo) => todo.id === original.id);
    assert.ok(customized);
    assert.strictEqual(customized.group, "Custom group");
  });

  test("file grouping handles project-level issues and rejects unknown grouping before writes", async () => {
    await assert.rejects(
      importScanningFindings(
        config,
        repository,
        "codeql",
        "owner/repo",
        [finding],
        "invalid" as never,
      ),
      /supported scanner import grouping/,
    );
    assert.deepStrictEqual(await fs.readdir(root.fsPath), []);
    await importScanningFindings(config, repository, "sonarqube", "server#project", [
      { ...finding, path: "", line: undefined },
      { ...finding, id: "43", rule: "ts:other", path: "", line: undefined },
      { ...finding, id: "44", path: "Project-level findings" },
    ]);
    assert.strictEqual(repository.getTodos().length, 2);
    const projectTodo = repository.getTodos().find((todo) => todo.frontmatter.scan_target === "");
    assert.ok(projectTodo);
    assert.strictEqual(projectTodo.title, "Project-level findings");
    assert.match(await readText(projectTodo.uri), /Line: not reported/);
  });

  test("scanner selection is per invocation, forwards groupings, and cancellation does not fetch or persist", async () => {
    const service =
      require("../todos/codeScanningService") as typeof import("../todos/codeScanningService");
    const configuration = require("../configuration") as typeof import("../configuration");
    const restore: Array<() => void> = [];
    const mock = (target: object, key: string, value: unknown) => {
      const descriptor = Object.getOwnPropertyDescriptor(target, key);
      Object.defineProperty(target, key, { configurable: true, value });
      restore.push(() => {
        if (descriptor) Object.defineProperty(target, key, descriptor);
      });
    };
    const callbacks = new Map<string, () => Promise<void>>();
    const subscriptions: vscode.Disposable[] = [];
    const chosen: string[] = [];
    const chosenBranches: Array<string | undefined> = [];
    const errors: string[] = [];
    const settingWrites: Array<{ key: unknown; value: unknown }> = [];
    const remembered = new Map<string, unknown>();
    let index: number | undefined = 0;
    let branchIndex = 0;
    let staleBranch = false;
    let workspaceRoot = root;
    let cancelSourcePicker = false;
    let reuseLast = false;
    let fetches = 0;
    try {
      mock(vscode.workspace, "isTrusted", true);
      mock(vscode.commands, "registerCommand", (id: string, callback: () => Promise<void>) => {
        callbacks.set(id, callback);
        return new vscode.Disposable(() => {});
      });
      mock(configuration, "set", async (key: unknown, value: unknown) => {
        settingWrites.push({ key, value });
      });
      mock(
        vscode.window,
        "showQuickPick",
        async (items: Array<{ source?: string; grouping?: string; branch?: string; reuse?: boolean }>) => {
          if (items[0].reuse !== undefined) return reuseLast ? items[0] : items[1];
          if (items[0].source) return cancelSourcePicker ? undefined : items[0];
          if ("branch" in items[0]) return items[branchIndex];
          assert.deepStrictEqual(
            items.map((item) => item.grouping),
            ["file", "rule", "finding"],
          );
          return index === undefined ? undefined : items[index];
        },
      );
      mock(vscode.window, "showInformationMessage", async () => undefined);
      mock(vscode.window, "showErrorMessage", async (message: string) => {
        errors.push(message);
      });
      mock(
        vscode.window,
        "withProgress",
        async (
          _options: unknown,
          work: (
            progress: { report: (value: unknown) => void },
            token: { isCancellationRequested: boolean },
          ) => Promise<void>,
        ) => work({ report: () => undefined }, { isCancellationRequested: false }),
      );
      mock(service, "fetchCodeQLBranches", async () => ({
        defaultBranch: "main",
        branches: staleBranch ? ["main", "release"] : ["main", "dev"],
      }));
      mock(service, "fetchCodeQL", async (_cwd: string, _run: unknown, branch?: string) => {
        fetches++;
        return { scope: "owner/repo", ...(branch ? { branch } : {}), findings: [finding] };
      });
      mock(
        service,
        "importScanningFindings",
        async (
          _config: unknown,
          _repository: unknown,
          _source: unknown,
          _scope: unknown,
          _findings: unknown,
          grouping: string,
          options: { branch?: string },
        ) => {
          chosen.push(grouping);
          chosenBranches.push(options.branch);
          return {
            created: 1,
            updated: 0,
            refreshed: 0,
            changes: { added: 1, changed: 0, unchanged: 0, notReturned: 0, uncompared: 0 },
            reviewRequired: [],
          };
        },
      );
      registerCommands(
        {
          subscriptions,
          workspaceState: {
            get: (key: string) => remembered.get(key),
            update: async (key: string, value: unknown) => { remembered.set(key, value); },
          },
        } as never,
        {
          config: { getWorkspaceFolder: () => ({ uri: workspaceRoot }) },
          repository: { refresh: async () => {} },
        } as never,
      );
      const command = callbacks.get(Command.ImportCodeScanning);
      assert.ok(command);
      for (index of [0, 1, 2]) {
        branchIndex = index === 2 ? 1 : 0;
        await command();
      }
      reuseLast = true;
      await command();
      assert.deepStrictEqual(chosen, ["file", "rule", "finding", "finding"]);
      assert.deepStrictEqual(chosenBranches, [undefined, undefined, "dev", "dev"]);
      assert.strictEqual(fetches, 4);
      staleBranch = true;
      branchIndex = 0;
      await command();
      assert.strictEqual(chosenBranches[chosenBranches.length - 1], undefined, "a stale saved branch prompts for a current branch");
      assert.strictEqual(fetches, 5);
      assert.strictEqual(remembered.size, 1);
      const secondRoot = vscode.Uri.file(`${root.fsPath}-other`);
      await fs.mkdir(secondRoot.fsPath);
      workspaceRoot = secondRoot;
      await command();
      assert.strictEqual(fetches, 6);
      assert.strictEqual(remembered.size, 2, "saved choices are isolated by canonical root");
      await fs.rm(secondRoot.fsPath, { recursive: true, force: true });
      workspaceRoot = root;
      reuseLast = false;
      index = undefined;
      await command();
      assert.strictEqual(fetches, 6);
      assert.deepStrictEqual(errors, []);

      for (const key of remembered.keys()) remembered.set(key, { source: "invalid", grouping: "oops" });
      cancelSourcePicker = true;
      await command();
      assert.strictEqual(fetches, 6);
      assert.deepStrictEqual(settingWrites, []);
    } finally {
      for (const undo of restore.reverse()) undo();
      for (const subscription of subscriptions) subscription.dispose();
    }
  });

  test("SonarQube direct-token settings are reused without persisting the secret", async () => {
    const service =
      require("../todos/codeScanningService") as typeof import("../todos/codeScanningService");
    const configuration = require("../configuration") as typeof import("../configuration");
    const restore: Array<() => void> = [];
    const mock = (target: object, key: string, value: unknown) => {
      const descriptor = Object.getOwnPropertyDescriptor(target, key);
      Object.defineProperty(target, key, { configurable: true, value });
      restore.push(() => {
        if (descriptor) Object.defineProperty(target, key, descriptor);
      });
    };
    const callbacks = new Map<string, () => Promise<void>>();
    const subscriptions: vscode.Disposable[] = [];
    const remembered = new Map<string, unknown>();
    const token = "sentinel-sonarqube-token";
    const secrets = new Map<string, string>([["agendo.sonarqube:https://sonar.example/", token]]);
    const inputs: Array<{ prompt?: string; password?: boolean }> = [];
    const errors: string[] = [];
    let reuse = false;
    let branchFetches = 0;
    let scans = 0;
    try {
      mock(vscode.workspace, "isTrusted", true);
      mock(vscode.commands, "registerCommand", (id: string, callback: () => Promise<void>) => {
        callbacks.set(id, callback);
        return new vscode.Disposable(() => {});
      });
      mock(configuration, "set", async () => {});
      mock(configuration, "get", () => "");
      mock(vscode.window, "showQuickPick", async (items: Array<Record<string, unknown>>) => {
        if (items[0].reuse !== undefined) return reuse ? items[0] : items[1];
        if (items[0].source) return items.find((item) => item.source === "sonarqube");
        if (items[0].cli !== undefined) return items.find((item) => item.cli === false);
        if ("branch" in items[0]) return items.find((item) => item.branch === undefined);
        return items.find((item) => item.grouping === "rule");
      });
      mock(vscode.window, "showInputBox", async (options: { prompt?: string; password?: boolean }) => {
        inputs.push(options);
        if (options.password) return "";
        return options.prompt === "SonarQube server URL" ? "https://sonar.example" : "project-key";
      });
      mock(vscode.window, "showInformationMessage", async () => undefined);
      mock(vscode.window, "showErrorMessage", async (message: string) => { errors.push(message); });
      mock(vscode.window, "withProgress", async (_options: unknown, work: (progress: { report: () => void }, token: { isCancellationRequested: boolean }) => Promise<void>) =>
        work({ report: () => {} }, { isCancellationRequested: false }));
      mock(service, "sonarQubeDefaults", async () => ({ server: "", project: "" }));
      mock(service, "fetchSonarQubeBranches", async () => {
        branchFetches++;
        return { defaultBranch: "main", branches: ["main", "develop"] };
      });
      mock(service, "fetchSonarQube", async () => {
        scans++;
        return { scope: "https://sonar.example#project-key", findings: [finding] };
      });
      mock(service, "importScanningFindings", async () => ({
        created: 1, updated: 0, refreshed: 0,
        changes: { added: 1, changed: 0, unchanged: 0, notReturned: 0, uncompared: 0 },
        reviewRequired: [],
      }));
      registerCommands(
        {
          subscriptions,
          workspaceState: {
            get: (key: string) => remembered.get(key),
            update: async (key: string, value: unknown) => { remembered.set(key, value); },
          },
          secrets: {
            get: async (key: string) => secrets.get(key),
            store: async (key: string, value: string) => { secrets.set(key, value); },
          },
        } as never,
        {
          config: { getWorkspaceFolder: () => ({ uri: root }) },
          repository: { refresh: async () => {}, getTodos: () => [] },
        } as never,
      );
      const command = callbacks.get(Command.ImportCodeScanning);
      assert.ok(command);
      await command();
      assert.deepStrictEqual(errors, []);
      const savedValues = [...remembered.values()];
      assert.strictEqual(savedValues.length, 1);
      const saved = savedValues[0] as { source: string; grouping: string; branch?: string; sonar: { server: string; project: string; cli: boolean } };
      assert.deepStrictEqual(saved, {
        source: "sonarqube", grouping: "rule", branch: undefined,
        sonar: { server: "https://sonar.example/", project: "project-key", cli: false },
      });
      assert.ok(!JSON.stringify(savedValues).includes(token));
      assert.ok(!JSON.stringify(savedValues).includes("password"));

      reuse = true;
      await command();
      assert.strictEqual(branchFetches, 2);
      assert.strictEqual(scans, 2);
      assert.strictEqual(inputs.filter((input) => input.password).length, 2, "direct-token reuse prompts securely for the token");
      assert.strictEqual(secrets.get("agendo.sonarqube:https://sonar.example/"), token);
      assert.deepStrictEqual([...remembered.values()][0], saved);
    } finally {
      for (const undo of restore.reverse()) undo();
      for (const subscription of subscriptions) subscription.dispose();
    }
  });

  test("reimport preserves edits, priority, and identity after moving a todo", async () => {
    await importScanningFindings(config, repository, "codeql", "owner/repo", [finding]);
    const status = new StatusService(config, repository);
    const completed = await status.setStatus(repository.getTodos()[0], "completed");
    assert.ok(completed?.path.includes("/code-scanning/codeql/done/"));
    await repository.refresh();
    const prioritized = await status.setPriority(repository.getTodos()[0], "p3");
    assert.ok(prioritized);
    await vscode.workspace.fs.writeFile(
      prioritized,
      Buffer.from(`${await readText(prioritized)}\nMy investigation notes\n`),
    );
    const result = await importScanningFindings(config, repository, "codeql", "owner/repo", [
      { ...finding, message: "Updated evidence" },
    ]);
    assertImportCounts(result, { created: 0, updated: 1 });
    const todo = repository.getTodos()[0];
    assert.strictEqual(todo.status, "in-progress");
    assert.strictEqual(todo.priority, "p3");
    assert.strictEqual(todo.folder, "code-scanning/codeql");
    const content = await readText(todo.uri);
    assert.ok(content.includes("My investigation notes"));
    assert.ok(content.includes("Updated evidence"));
    assertImportCounts(
      await importScanningFindings(config, repository, "codeql", "owner/repo", [
        { ...finding, message: "Updated evidence" },
      ]),
      { created: 0, updated: 0 },
    );
    await importScanningFindings(config, repository, "codeql", "owner/repo", []);
    assert.strictEqual(repository.getTodos().length, 1);
    // The empty import clears the finding by absence and auto-completes the
    // todo, so re-resolve the current file before reopening it.
    await repository.refresh();
    const current = repository.getTodos()[0];
    const reopened = await status.setStatus(current, "pending");
    assert.ok(
      reopened?.path.endsWith("/code-scanning/codeql/cql-001-pending-p3-src-example-ts.md"),
    );
  });

  test("per-todo outcomes expose sanitized reconciliation state for new imports", async () => {
    const result = await importScanningFindings(config, repository, "codeql", "owner/repo", [
      finding,
    ]);
    assert.strictEqual(result.todoCount, 1);
    assert.strictEqual(result.outcomes.length, 1);
    const outcome = result.outcomes[0];
    assert.strictEqual(outcome.todoId, "cql-001");
    assert.deepStrictEqual(outcome.findingCounts, {
      resolved: 0,
      ignored: 0,
      open: 0,
      unknown: 1,
      clearedByAbsence: 0,
    });
    assert.strictEqual(outcome.lifecycle.action, "created");
    assert.strictEqual(outcome.lifecycle.after, "pending");
    assert.strictEqual(outcome.lifecycle.before, undefined);
    assert.strictEqual(outcome.completionEligible, false);
    assert.ok(Number.isFinite(Date.parse(outcome.retrievedAt)));
    assert.strictEqual(outcome.analyzedAt, undefined);
    assert.strictEqual(outcome.revision, undefined);
    // The wire contract must never carry raw scanner details.
    const serialized = JSON.stringify(result.outcomes);
    assert.ok(finding.url);
    assert.ok(!serialized.includes(finding.message));
    assert.ok(!serialized.includes(finding.url));
    assert.ok(!serialized.includes("owner/repo"));
    assert.ok(!serialized.includes(finding.rule));
  });

  test("outcomes cover every group in a multi-group import", async () => {
    const result = await importScanningFindings(
      config,
      repository,
      "codeql",
      "owner/repo",
      [
        { ...finding, id: "42" },
        { ...finding, id: "43", rule: "js/second" },
      ],
      "rule",
    );
    assert.strictEqual(result.todoCount, 2);
    assert.strictEqual(result.outcomes.length, 2);
    assert.deepStrictEqual(
      result.outcomes.map((outcome) => outcome.todoId).sort(),
      ["cql-001", "cql-002"],
    );
  });

  test("refresh outcomes distinguish no-op refreshes from material updates", async () => {
    await importScanningFindings(config, repository, "codeql", "owner/repo", [finding]);
    const noop = await importScanningFindings(config, repository, "codeql", "owner/repo", [
      finding,
    ]);
    assert.strictEqual(noop.outcomes[0].lifecycle.action, "refreshed");
    assert.strictEqual(noop.outcomes[0].lifecycle.before, "pending");
    assert.strictEqual(noop.outcomes[0].lifecycle.after, "pending");
    const changed = await importScanningFindings(config, repository, "codeql", "owner/repo", [
      { ...finding, message: "Updated evidence" },
    ]);
    assert.strictEqual(changed.outcomes[0].lifecycle.action, "updated");
    assert.deepStrictEqual(changed.outcomes[0].findingCounts, {
      resolved: 0,
      ignored: 0,
      open: 0,
      unknown: 1,
      clearedByAbsence: 0,
    });
  });

  test("outcomes carry scanner metadata only when the import provides it", async () => {
    const result = await importScanningFindings(config, repository, "codeql", "owner/repo", [
      finding,
    ], "file", {
      revision: "abc123",
      analyzedAt: "2026-01-01T00:00:00.000Z",
    });
    const outcome = result.outcomes[0];
    assert.strictEqual(outcome.revision, "abc123");
    assert.strictEqual(outcome.analyzedAt, "2026-01-01T00:00:00.000Z");
  });

  test("findings without a scanner-reported state are classified as unknown", async () => {
    const result = await importScanningFindings(config, repository, "codeql", "owner/repo", [
      { ...finding, resolved: undefined },
    ]);
    assert.deepStrictEqual(result.outcomes[0].findingCounts, {
      resolved: 0,
      ignored: 0,
      open: 0,
      unknown: 1,
      clearedByAbsence: 0,
    });
  });

  test("findings no longer returned by the scanner are cleared by absence", async () => {
    await importScanningFindings(config, repository, "codeql", "owner/repo", [finding]);
    const result = await importScanningFindings(config, repository, "codeql", "owner/repo", []);
    assert.deepStrictEqual(result.outcomes[0].findingCounts, {
      resolved: 0,
      ignored: 0,
      open: 0,
      unknown: 0,
      clearedByAbsence: 1,
    });
    // Clearance by absence satisfies the scan gate; the generated local-test
    // criterion no longer blocks completion.
    assert.strictEqual(result.outcomes[0].lifecycle.action, "auto_completed");
  });

  test("resolved scanner findings alone auto-complete the todo", async () => {
    const resolvedFinding = { ...finding, resolved: true };
    await importScanningFindings(config, repository, "codeql", "owner/repo", [finding]);
    const completed = await importScanningFindings(
      config,
      repository,
      "codeql",
      "owner/repo",
      [resolvedFinding],
    );
    const outcome = completed.outcomes[0];
    assert.strictEqual(outcome.completionEligible, true);
    assert.strictEqual(outcome.findingCounts.resolved, 1);
    assert.strictEqual(outcome.lifecycle.action, "auto_completed");
    assert.strictEqual(outcome.lifecycle.before, "pending");
    assert.strictEqual(outcome.lifecycle.after, "completed");
    assert.strictEqual(completed.autoCompleted, 1);

    const reopened = await importScanningFindings(
      config,
      repository,
      "codeql",
      "owner/repo",
      [finding],
    );
    assert.strictEqual(reopened.outcomes[0].lifecycle.action, "reopened");
    assert.strictEqual(reopened.outcomes[0].lifecycle.before, "completed");
    assert.strictEqual(reopened.outcomes[0].lifecycle.after, "in-progress");
    assert.strictEqual(reopened.outcomes[0].completionEligible, false);
  });

  test("resolved findings auto-complete even when the generated local-test gate is unchecked", async () => {
    const resolvedFinding = { ...finding, resolved: true };
    await importScanningFindings(config, repository, "codeql", "owner/repo", [finding]);
    const completed = await importScanningFindings(
      config,
      repository,
      "codeql",
      "owner/repo",
      [resolvedFinding],
    );
    assert.strictEqual(completed.outcomes[0].completionEligible, true);
    assert.strictEqual(completed.outcomes[0].lifecycle.action, "auto_completed");

    // Scanner clearance satisfies the generated test gate for completion, but
    // the importer never attests to it: the gate stays rendered unchecked.
    // The completed todo moved folders, so re-resolve it.
    await repository.refresh();
    const content = await readText(repository.getTodos()[0].uri);
    assert.match(
      content,
      /- \[x\] Scan findings are resolved and cleared by the latest scanner results/,
    );
    assert.match(content, /- \[ \] Verify changes with local tests/);
    assert.match(
      content,
      /\*\*Next step:\*\* All findings and recorded acceptance criteria are satisfied\./,
    );
  });

  test("unknown findings keep the scan gate pending even when the test gate is checked", async () => {
    const resolvedFinding = { ...finding, resolved: true };
    const unknownFinding = { ...finding, id: "43", resolved: undefined };
    await importScanningFindings(config, repository, "codeql", "owner/repo", [
      resolvedFinding,
      unknownFinding,
    ]);
    const todo = repository.getTodos()[0];
    const content = await readText(todo.uri);
    const checked = content
      .replace(
        "- [ ] Scan findings are resolved and cleared by the latest scanner results",
        "- [x] Scan findings are resolved and cleared by the latest scanner results",
      )
      .replace(
        "- [ ] Verify changes with local tests",
        "- [x] Verify changes with local tests",
      );
    assert.notStrictEqual(checked, content);
    await vscode.workspace.fs.writeFile(todo.uri, Buffer.from(checked));
    await repository.refresh();

    const result = await importScanningFindings(
      config,
      repository,
      "codeql",
      "owner/repo",
      [resolvedFinding, unknownFinding],
    );
    assert.strictEqual(result.outcomes[0].completionEligible, false);
    assert.strictEqual(result.outcomes[0].findingCounts.unknown, 1);
    assert.strictEqual(result.outcomes[0].lifecycle.action, "updated");
  });

  test("restores a missing generated gate and auto-completes the todo", async () => {
    const resolvedFinding = { ...finding, resolved: true };
    await importScanningFindings(config, repository, "codeql", "owner/repo", [finding]);
    const todo = repository.getTodos()[0];
    const content = await readText(todo.uri);
    const missingTestGate = content.replace("- [ ] Verify changes with local tests\n", "");
    assert.notStrictEqual(missingTestGate, content);
    await vscode.workspace.fs.writeFile(todo.uri, Buffer.from(missingTestGate));
    await repository.refresh();

    const result = await importScanningFindings(
      config,
      repository,
      "codeql",
      "owner/repo",
      [resolvedFinding],
    );
    assert.strictEqual(result.outcomes[0].completionEligible, true);
    assert.strictEqual(result.outcomes[0].lifecycle.after, "completed");
    const restored = await readText(repository.getTodos()[0].uri);
    assert.match(restored, /- \[ \] Verify changes with local tests/);
  });

  test("unchecked user criteria remain blocking and are named in the next step", async () => {
    const resolvedFinding = { ...finding, resolved: true };
    await importScanningFindings(config, repository, "codeql", "owner/repo", [finding]);
    await importScanningFindings(config, repository, "codeql", "owner/repo", [resolvedFinding]);
    const todo = repository.getTodos()[0];
    const content = await readText(todo.uri);
    const withCustomGate = content.replace(
      "- [ ] Verify changes with local tests",
      "- [x] Verify changes with local tests\n- [ ] Update dependent documentation",
    );
    await vscode.workspace.fs.writeFile(todo.uri, Buffer.from(withCustomGate));
    await repository.refresh();

    const result = await importScanningFindings(
      config,
      repository,
      "codeql",
      "owner/repo",
      [resolvedFinding],
    );
    assert.strictEqual(result.outcomes[0].completionEligible, false);
    const updated = await readText(repository.getTodos()[0].uri);
    assert.match(
      updated,
      /\*\*Next step:\*\* Complete the remaining acceptance criteria\./,
    );
    assert.match(updated, /- \[ \] Update dependent documentation/);
  });

  test("completed no-op refresh ignores a newer scanner analysis timestamp", async () => {
    const resolvedFinding = { ...finding, resolved: true };
    await importScanningFindings(config, repository, "codeql", "owner/repo", [finding], "finding", {
      analyzedAt: "2026-12-01T00:00:00.000Z",
    });
    await importScanningFindings(
      config,
      repository,
      "codeql",
      "owner/repo",
      [resolvedFinding],
      "finding",
      { analyzedAt: "2026-12-02T00:00:00.000Z" },
    );
    const todo = repository.getTodos()[0];
    const content = await readText(todo.uri);
    await vscode.workspace.fs.writeFile(
      todo.uri,
      Buffer.from(
        content.replace(
          "- [ ] Verify changes with local tests",
          "- [x] Verify changes with local tests",
        ),
      ),
    );
    await repository.refresh();

    const completed = await importScanningFindings(
      config,
      repository,
      "codeql",
      "owner/repo",
      [resolvedFinding],
      "finding",
      { analyzedAt: "2026-12-03T00:00:00.000Z" },
    );
    // The previous import already auto-completed the todo; this newer-timestamp
    // refresh is a stable no-op, not a second completion.
    assert.strictEqual(completed.outcomes[0].lifecycle.action, "refreshed");
    await repository.refresh();
    const completedTodo = repository.getTodos().find((candidate) => candidate.status === "completed");
    assert.ok(completedTodo);
    const current = await readText(completedTodo.uri);
    const legacy = current
      .replace(
        "- [x] Scan findings are resolved and cleared by the latest scanner results",
        "- [x] Review each finding and address or document its disposition",
      )
      .replace(
        "- [x] Verify changes with local tests",
        "- [x] Verify changes with tests and a new scan",
      );
    await vscode.workspace.fs.writeFile(completedTodo.uri, Buffer.from(legacy));
    await repository.refresh();
    const before = await readText(completedTodo.uri);
    const refreshedAt = /scan_refreshed_at: "([^"]+)"/.exec(before)?.[1];
    assert.ok(refreshedAt);
    const refreshed = await importScanningFindings(
      config,
      repository,
      "codeql",
      "owner/repo",
      [resolvedFinding],
      "finding",
      { analyzedAt: "2026-12-04T00:00:00.000Z" },
    );
    assert.strictEqual(refreshed.outcomes[0].lifecycle.action, "refreshed");
    assert.strictEqual(await readText(completedTodo.uri), before);
    assert.match(before, /- \[x\] Review each finding and address or document its disposition/);
    assert.strictEqual(/scan_refreshed_at: "([^"]+)"/.exec(before)?.[1], refreshedAt);
  });

  test("legacy gate migration does not refresh scanner metadata when findings are unchanged", async () => {
    const options = { analyzedAt: "2026-12-01T00:00:00.000Z" };
    await importScanningFindings(config, repository, "codeql", "owner/repo", [finding], "finding", options);
    const todo = repository.getTodos()[0];
    const initial = await readText(todo.uri);
    const oldRetrievedAt = /scan_refreshed_at: "([^"]+)"/.exec(initial)?.[1];
    assert.ok(oldRetrievedAt);
    const legacy = initial
      .replace(
        "- [ ] Scan findings are resolved and cleared by the latest scanner results",
        "- [ ] Review each finding and address or document its disposition",
      )
      .replace(
        "- [ ] Verify changes with local tests",
        "- [ ] Verify changes with tests and a new scan",
      );
    await vscode.workspace.fs.writeFile(todo.uri, Buffer.from(legacy));
    await repository.refresh();

    const refreshed = await importScanningFindings(
      config,
      repository,
      "codeql",
      "owner/repo",
      [finding],
      "finding",
      { analyzedAt: "2026-12-02T00:00:00.000Z" },
    );
    assert.strictEqual(refreshed.outcomes[0].lifecycle.action, "updated");

    const migrated = await readText(repository.getTodos()[0].uri);
    assert.strictEqual(/scan_refreshed_at: "([^"]+)"/.exec(migrated)?.[1], oldRetrievedAt);
    assert.match(migrated, new RegExp(`\\*\\*Retrieved:\\*\\* ${oldRetrievedAt}`));
    assert.match(migrated, /- \[ \] Scan findings are resolved and cleared by the latest scanner results/);
    assert.match(migrated, /- \[ \] Verify changes with local tests/);
    assert.strictEqual(
      (migrated.match(/ - Scanner import/g) ?? []).length,
      (initial.match(/ - Scanner import/g) ?? []).length,
    );
  });

  test("cancelled scanner todos are reported without transition", async () => {
    await importScanningFindings(config, repository, "codeql", "owner/repo", [finding]);
    const status = new StatusService(config, repository);
    await status.setStatus(repository.getTodos()[0], "cancelled");
    await repository.refresh();
    const result = await importScanningFindings(config, repository, "codeql", "owner/repo", [
      finding,
    ]);
    const outcome = result.outcomes[0];
    assert.strictEqual(outcome.lifecycle.action, "cancelled_unchanged");
    assert.strictEqual(outcome.lifecycle.before, "cancelled");
    assert.strictEqual(outcome.lifecycle.after, "cancelled");
    assert.strictEqual(outcome.completionEligible, false);
  });

  test("all scanner lifecycle folders are discovered, linked, and retain the source on transition", async () => {
    await importScanningFindings(config, repository, "sonarqube", "server#project", [finding]);
    const status = new StatusService(config, repository);
    for (const [state, folder] of [
      ["backlogged", "later"],
      ["cancelled", "dropped"],
      ["ready", ""],
    ] as const) {
      const uri = await status.setStatus(repository.getTodos()[0], state);
      assert.ok(uri);
      await repository.refresh();
      assert.strictEqual(
        repository.getTodos()[0].folder,
        ["code-scanning/sonarqube", folder].filter(Boolean).join("/"),
      );
    }
    const todo = repository.getTodos()[0];
    await vscode.workspace.fs.writeFile(
      todo.uri,
      Buffer.from(`${await readText(todo.uri)}\nSee missing.md\n`),
    );
    assert.strictEqual(
      (
        await new LinkService(config).findReferencesToName(
          "missing.md",
          vscode.Uri.joinPath(root, "absent.md"),
        )
      ).length,
      1,
    );
    const dependencyUri = await status.setDependencies(todo, ["001", "cql-001"]);
    assert.ok(dependencyUri);
    await repository.refresh();
    assert.deepStrictEqual(repository.getTodos()[0].dependencies, ["001", "cql-001"]);
    assert.deepStrictEqual(repository.getDependencyGraph().blockedBy.get("sq-001"), [
      "001",
      "cql-001",
    ]);
  });

  test("identity includes source repository or project, not just rule name", async () => {
    await importScanningFindings(config, repository, "codeql", "owner/one", [finding]);
    await importScanningFindings(config, repository, "codeql", "owner/two", [finding]);
    assert.strictEqual(repository.getTodos().length, 2);
  });

  test("consolidated CodeQL file imports merge branches into one todo", async () => {
    await importScanningFindings(config, repository, "codeql", "owner/repo", [finding], "file", {
      branch: "main",
    });
    await importScanningFindings(config, repository, "codeql", "owner/repo", [
      { ...finding, ignored: true },
    ], "file", { branch: "dev" });
    const todos = repository.getTodos();
    assert.strictEqual(todos.length, 1, "consolidated import merges branches into one todo");
    const content = await readText(todos[0].uri);
    // v1 projection reflects the latest imported lane only
    assert.match(content, /scan_branch: "dev"/);
    // Additive branch block carries every lane
    assert.match(content, /"branch":"main"/);
    assert.match(content, /"branch":"dev"/);
    // User-facing branch evidence: the visible checklist row must carry each
    // lane's disposition. The sidecar HTML comment is not rendered.
    assert.ok(content.includes("main: open"), "main lane disposition is visible");
    assert.ok(content.includes("dev: ignored"), "dev lane disposition is visible");
    assert.strictEqual(
      content.match(/- \[[ xX]\] \[42\]/g)?.length,
      1,
      "exactly one checklist row per stable finding id",
    );
    // Refreshing either lane updates the same consolidated todo
    const result = await importScanningFindings(config, repository, "codeql", "owner/repo", [
      finding,
    ], "file", { branch: "main" });
    assert.strictEqual(result.refreshed, 1);
    assert.strictEqual(repository.getTodos().length, 1);
  });

  test("consolidated FOSSA package imports normalize target across versions", async () => {
    const v21 = { ...fossaFinding, path: "npm:lodash@4.17.21" };
    const v22 = { ...fossaFinding, path: "npm:lodash@4.17.22" };
    await importScanningFindings(config, repository, "fossa", FOSSA_SCOPE, [v21], "package", {
      revision: "abc123def456",
    });
    await importScanningFindings(config, repository, "fossa", FOSSA_SCOPE, [v22], "package", {
      revision: "def456abc123",
    });
    const todos = repository.getTodos();
    assert.strictEqual(todos.length, 1, "one todo per normalized package across versions");
    assert.strictEqual(todos[0].frontmatter.scan_target, "npm:lodash");
    const content = await readText(todos[0].uri);
    // FOSSA imports do not persist a scanner branch
    assert.ok(!/scan_branch:/.test(content), "FOSSA imports do not persist a scanner branch");
    // Latest revision's findings are the v1 projection
    assert.match(content, /npm:lodash@4\.17\.22/);
  });

  test("FOSSA named main/dev lanes keep distinct revisions and version-specific observations", async () => {
    // The same stable advisory ID observed at different package versions on
    // each named branch. Consolidation must retain both named lanes, not fold
    // them into the default lane or drop one version's observation.
    const mainFinding = { ...fossaFinding, path: "npm:lodash@4.17.21" };
    const devFinding = { ...fossaFinding, path: "npm:lodash@4.17.22" };
    await importScanningFindings(config, repository, "fossa", FOSSA_SCOPE, [mainFinding], "package", {
      branch: "main",
      revision: "rev-main",
    });
    await importScanningFindings(config, repository, "fossa", FOSSA_SCOPE, [devFinding], "package", {
      branch: "dev",
      revision: "rev-dev",
    });

    const todos = repository.getTodos();
    assert.strictEqual(todos.length, 1, "named lanes consolidate into one todo");
    const content = await readText(todos[0].uri);
    const provenance = readScanningProvenance(content);
    assert.ok(provenance, "provenance must remain readable");
    assert.strictEqual(provenance.scope, FOSSA_SCOPE, "exact scope preserved");
    const records = readScannerBranches(content, provenance);
    assert.ok(records, "branch block survives consolidation");
    assert.strictEqual(records.length, 2, "both named lanes survive");

    const byBranch = new Map(records.map((r) => [r.snapshot.branch, r]));
    const mainLane = byBranch.get("main");
    const devLane = byBranch.get("dev");
    assert.ok(mainLane, "main named lane present");
    assert.ok(devLane, "dev named lane present");
    assert.strictEqual(mainLane.snapshot.revision, "rev-main");
    assert.strictEqual(devLane.snapshot.revision, "rev-dev");
    assert.strictEqual(
      mainLane.snapshot.findings[0].id,
      devLane.snapshot.findings[0].id,
      "same stable advisory ID across lanes",
    );
    assert.strictEqual(mainLane.snapshot.findings[0].path, "npm:lodash@4.17.21");
    assert.strictEqual(devLane.snapshot.findings[0].path, "npm:lodash@4.17.22");
    assert.strictEqual(mainLane.snapshot.scope, FOSSA_SCOPE);
    assert.strictEqual(devLane.snapshot.scope, FOSSA_SCOPE);

    // Refresh the main lane only; the dev lane's stored snapshot must be
    // byte-equivalent and its exact scope must remain.
    const devBefore = JSON.stringify(devLane.snapshot);
    await importScanningFindings(config, repository, "fossa", FOSSA_SCOPE, [], "package", {
      branch: "main",
      revision: "rev-main",
    });
    await repository.refresh();
    const after = repository.getTodos();
    assert.strictEqual(after.length, 1);
    const afterContent = await readText(after[0].uri);
    const afterProvenance = readScanningProvenance(afterContent);
    assert.ok(afterProvenance);
    assert.strictEqual(afterProvenance.scope, FOSSA_SCOPE, "exact scope preserved after refresh");
    const afterRecords = readScannerBranches(afterContent, afterProvenance);
    assert.ok(afterRecords);
    assert.strictEqual(afterRecords.length, 2, "both named lanes survive the refresh");
    const afterDev = afterRecords.find((r) => r.snapshot.branch === "dev");
    assert.ok(afterDev, "dev lane still tracked after main-only refresh");
    assert.strictEqual(
      JSON.stringify(afterDev.snapshot),
      devBefore,
      "sibling lane snapshot must be byte-equivalent after a targeted refresh",
    );
    assert.strictEqual(afterDev.snapshot.revision, "rev-dev");
    assert.strictEqual(afterDev.snapshot.scope, FOSSA_SCOPE);
  });

  test("repeat identical FOSSA scan produces no writes and byte-stable content", async () => {
    // The scanner reports the same pinned scan for an unchanged revision. A
    // repeat import must be a pure no-op: no file write and byte-identical
    // content. Retrieval timestamps and lifecycle labels must not churn.
    const scan = { ...FOSSA_SCAN, scanId: "333", scannedAt: "2026-12-14T09:00:00.000Z" };
    const options = { revision: "abc123def456", scan };
    const finding = { ...TWO_FINDINGS[0] };
    const first = await importScanningFindings(
      config, repository, "fossa", FOSSA_SCOPE, [finding], "package", options,
    );
    assert.strictEqual(first.outcomes[0].lifecycle.action, "created");
    const todo = repository.getTodos()[0];
    const before = await readText(todo.uri);

    const second = await importScanningFindings(
      config, repository, "fossa", FOSSA_SCOPE, [finding], "package", options,
    );
    assert.strictEqual(
      second.outcomes[0].lifecycle.action,
      "refreshed",
      "an unchanged pinned scan must not report a material update",
    );
    assert.strictEqual(second.created, 0);
    assert.strictEqual(second.updated, 0);
    assert.strictEqual(second.refreshed, 1);
    await repository.refresh();
    const after = await readText(repository.getTodos()[0].uri);
    assert.strictEqual(after, before, "repeat import of an identical scan must be byte-stable");
  });

  test("legacy clearedIds:[] snapshot does not churn on an unchanged scan", async () => {
    // Older imports persisted an empty `clearedIds` array. The current
    // reconciler omits the key entirely when no finding was cleared, so a
    // naive deep-equal would report a change forever. Change detection must
    // compare cleared IDs semantically, not by key presence.
    await importScanningFindings(
      config, repository, "fossa", FOSSA_SCOPE, [TWO_FINDINGS[0]], "package",
      { revision: "abc123def456", scan: FOSSA_SCAN },
    );
    const todo = repository.getTodos()[0];
    let content = await readText(todo.uri);
    assert.ok(!/"clearedIds"/.test(content), "current reconciler omits empty clearedIds");
    // Simulate a legacy persisted snapshot in both the v1 evidence block and
    // every consolidated lane record.
    content = content.replace(/"rules":\[\]/g, '"rules":[],"clearedIds":[]');
    await vscode.workspace.fs.writeFile(todo.uri, Buffer.from(content, "utf8"));
    await repository.refresh();

    const result = await importScanningFindings(
      config, repository, "fossa", FOSSA_SCOPE, [TWO_FINDINGS[0]], "package",
      { revision: "abc123def456", scan: FOSSA_SCAN },
    );
    assert.strictEqual(
      result.outcomes[0].lifecycle.action,
      "refreshed",
      "a semantically empty clearedIds set must not look like a change",
    );
    assert.strictEqual(result.updated, 0);
    assert.strictEqual(result.refreshed, 1);
    await repository.refresh();
    const normalized = await readText(repository.getTodos()[0].uri);
    // The legacy empty set is normalized away on the first refresh; a second
    // identical refresh must then be byte-stable.
    const third = await importScanningFindings(
      config, repository, "fossa", FOSSA_SCOPE, [TWO_FINDINGS[0]], "package",
      { revision: "abc123def456", scan: FOSSA_SCAN },
    );
    assert.strictEqual(third.outcomes[0].lifecycle.action, "refreshed");
    assert.strictEqual(third.updated, 0);
    assert.strictEqual(third.refreshed, 1);
    await repository.refresh();
    assert.strictEqual(await readText(repository.getTodos()[0].uri), normalized);
  });

  test("consolidated empty refresh isolates lanes", async () => {
    await importScanningFindings(config, repository, "codeql", "owner/repo", [finding], "file", {
      branch: "main",
    });
    await importScanningFindings(config, repository, "codeql", "owner/repo", [finding], "file", {
      branch: "dev",
    });
    // Empty refresh on the main lane only
    await importScanningFindings(config, repository, "codeql", "owner/repo", [], "file", {
      branch: "main",
    });
    const todos = repository.getTodos();
    assert.strictEqual(todos.length, 1);
    const content = await readText(todos[0].uri);
    // Both lanes survive; the dev lane is untouched by the empty main refresh
    assert.match(content, /"branch":"main"/);
    assert.match(content, /"branch":"dev"/);
  });

  test("consolidated aggregate lifecycle blocks completion with mixed dispositions", async () => {
    // Lane A: every finding explicitly ignored. Lane B: open finding.
    await importScanningFindings(config, repository, "codeql", "owner/repo", [
      { ...finding, ignored: true },
    ], "file", { branch: "main" });
    await importScanningFindings(config, repository, "codeql", "owner/repo", [finding], "file", {
      branch: "dev",
    });
    let todos = repository.getTodos();
    assert.strictEqual(todos.length, 1);
    // Open finding on dev blocks auto-backlog even though main is all-ignored
    assert.strictEqual(todos[0].status, "pending");
    // Refresh dev so every finding across lanes is explicitly ignored
    await importScanningFindings(config, repository, "codeql", "owner/repo", [
      { ...finding, ignored: true },
    ], "file", { branch: "dev" });
    await repository.refresh();
    todos = repository.getTodos();
    assert.strictEqual(todos[0].status, "backlogged");
  });

  test("incomplete sibling lane blocks auto-completion when the refreshed lane clears", async () => {
    const resolvedFinding = { ...finding, resolved: true };
    await importScanningFindings(config, repository, "codeql", "owner/repo", [finding], "file", {
      branch: "main",
    });
    await importScanningFindings(config, repository, "codeql", "owner/repo", [finding], "file", {
      branch: "dev",
      incomplete: true,
    });
    let todos = repository.getTodos();
    assert.strictEqual(todos.length, 1);
    assert.strictEqual(todos[0].status, "pending");
    // Refresh the main lane to a resolved state. The dev lane is still an
    // incomplete (HTTP 202) scan; its unknown disposition must keep the todo
    // from auto-completing even though the refreshed lane cleared.
    await importScanningFindings(
      config, repository, "codeql", "owner/repo", [resolvedFinding], "file", { branch: "main" },
    );
    await repository.refresh();
    todos = repository.getTodos();
    assert.strictEqual(todos[0].status, "pending");
  });

  test("explicit ignored sibling keeps a backlogged todo backlogged when a sibling lane resolves", async () => {
    const resolvedFinding = { ...finding, resolved: true };
    await importScanningFindings(config, repository, "codeql", "owner/repo", [
      { ...finding, ignored: true },
    ], "file", { branch: "main" });
    let todos = repository.getTodos();
    assert.strictEqual(todos[0].status, "backlogged");
    // Refresh the dev lane to resolved. The main lane stays explicitly
    // ignored; raw ignored presence must survive the resolved sibling and
    // keep the backlog intact rather than auto-completing.
    await importScanningFindings(
      config, repository, "codeql", "owner/repo", [resolvedFinding], "file", { branch: "dev" },
    );
    await repository.refresh();
    todos = repository.getTodos();
    assert.strictEqual(todos[0].status, "backlogged");
  });

  test("consolidated open counts agree with the checklist across sibling lanes", async () => {
    // Two distinct open findings on two branches. Neither lane observes the
    // other's finding, so a lane-only count reports zero open while the
    // consolidated checklist renders two unchecked rows. The work log, the
    // rendered summary, and the reported outcome must all say two.
    await importScanningFindings(config, repository, "codeql", "owner/repo", [finding], "file", {
      branch: "main",
    });
    const merged = await importScanningFindings(config, repository, "codeql", "owner/repo", [
      { ...finding, id: "43", rule: "js/other", message: "Second open finding", line: 20 },
    ], "file", { branch: "dev" });
    assert.deepStrictEqual(merged.outcomes[0].findingCounts, {
      resolved: 0,
      ignored: 0,
      open: 2,
      unknown: 0,
      clearedByAbsence: 0,
    }, "cross-lane open findings must not collapse to a boolean");
    assert.strictEqual(merged.outcomes[0].completionEligible, false);
    await repository.refresh();
    const content = await readText(repository.getTodos()[0].uri);
    assert.match(content, /Scanner findings: 0 resolved, 2 open, 0 unknown\./);
    assert.match(
      content,
      /- \[ \] Scan findings are resolved and cleared by the latest scanner results/,
      "the generated scan gate must remain pending while any sibling lane has an open finding",
    );
    const unchecked = content.split(/\r?\n/).filter((line) => /^- \[ \] \[/.test(line));
    assert.strictEqual(unchecked.length, 2, "both open findings stay unchecked");

    // An identical repeat must be a pure no-op that still reports the same
    // cross-lane counts.
    const repeat = await importScanningFindings(config, repository, "codeql", "owner/repo", [
      finding,
    ], "file", { branch: "main" });
    assert.deepStrictEqual(repeat.outcomes[0].findingCounts, {
      resolved: 0,
      ignored: 0,
      open: 2,
      unknown: 0,
      clearedByAbsence: 0,
    });
    assert.strictEqual(repeat.outcomes[0].lifecycle.action, "refreshed");
  });

  test("alternating branch refreshes of identical findings never rewrite", async () => {
    // The same finding is reported on every import; only the selected branch
    // changes. Lane order must not depend on which branch was refreshed, so an
    // unchanged import stays a pure no-op instead of churning the file.
    let writes = 0;
    const base = { onWriting: () => { writes++; } };
    await importScanningFindings(config, repository, "codeql", "owner/repo",
      [finding], "file", { branch: "main", ...base });
    // Adding the second lane is a real change; everything after that must not be.
    await importScanningFindings(config, repository, "codeql", "owner/repo",
      [finding], "file", { branch: "dev", ...base });
    assert.strictEqual(writes, 2, "only lane additions may write");
    await repository.refresh();
    const before = await readText(repository.getTodos()[0].uri);

    for (const branch of ["dev", "main", "dev", "dev", "main", "dev"]) {
      const result = await importScanningFindings(config, repository, "codeql", "owner/repo",
        [finding], "file", { branch, ...base });
      assert.strictEqual(
        result.updated,
        0,
        `an identical ${branch} refresh must not report an update`,
      );
      assert.strictEqual(result.outcomes[0].lifecycle.action, "refreshed");
      assert.strictEqual(result.outcomes[0].findingCounts.open, 1);
    }
    assert.strictEqual(writes, 2, "repeated refreshes must not write");
    await repository.refresh();
    assert.strictEqual(
      await readText(repository.getTodos()[0].uri),
      before,
      "alternating branch refreshes must be byte-stable",
    );
  });

  test("consolidated import upgrades a legacy v1 todo with a branch block", async () => {
    // Create a todo, then strip the branch block to simulate a pre-consolidation
    // legacy v1 todo. The next consolidated import must seed one record from the
    // validated v1 evidence and re-emit the branch block.
    await importScanningFindings(config, repository, "codeql", "owner/repo", [finding], "file", {
      branch: "main",
    });
    const todo = repository.getTodos()[0];
    let content = await readText(todo.uri);
    content = content.replace(/<!-- agendo:scan-branches\n[\s\S]*?\n-->/g, "");
    await vscode.workspace.fs.writeFile(todo.uri, Buffer.from(content, "utf8"));
    await repository.refresh();
    const result = await importScanningFindings(config, repository, "codeql", "owner/repo", [
      finding,
    ], "file", { branch: "main" });
    assert.strictEqual(result.refreshed, 1);
    await repository.refresh();
    const updatedContent = await readText(repository.getTodos()[0].uri);
    assert.match(updatedContent, /agendo:scan-branches/, "branch block re-emitted");
    assert.match(updatedContent, /scan_branch: "main"/, "v1 projection preserved");
  });

  test("targeted empty refresh only processes the selected target", async () => {
    await importScanningFindings(config, repository, "codeql", "owner/repo", [finding], "file", {
      branch: "main",
    });
    await importScanningFindings(config, repository, "codeql", "owner/repo", [
      { ...finding, id: "43", path: "src/b.ts" },
    ], "file", { branch: "main" });
    const todos = repository.getTodos();
    assert.strictEqual(todos.length, 2);
    const untouched = todos.find((todo) => todo.frontmatter.scan_target === "src/b.ts");
    assert.ok(untouched);
    const before = await readText(untouched.uri);

    // Empty refresh naming one target must leave every sibling todo alone.
    await importScanningFindings(config, repository, "codeql", "owner/repo", [], "file", {
      branch: "main",
      target: "src/example.ts",
    });
    const after = repository.getTodos();
    assert.strictEqual(after.length, 2, "a targeted empty refresh must not create or drop todos");
    const sibling = after.find((todo) => todo.frontmatter.scan_target === "src/b.ts");
    assert.ok(sibling);
    assert.strictEqual(
      await readText(sibling.uri),
      before,
      "the non-targeted todo was rewritten by a targeted empty refresh",
    );
  });

  test("FOSSA targeted empty refresh leaves the sibling package lane untouched", async () => {
    await importScanningFindings(config, repository, "fossa", FOSSA_SCOPE, [fossaFinding], "package", {
      revision: "rev-a",
    });
    await importScanningFindings(config, repository, "fossa", FOSSA_SCOPE, [
      { ...fossaFinding, id: "vulnerability:102", path: "npm:hono@4.13.21" },
    ], "package", { revision: "rev-b" });
    const todos = repository.getTodos();
    assert.strictEqual(todos.length, 2);
    const hono = todos.find((todo) => todo.frontmatter.scan_target === "npm:hono");
    assert.ok(hono);
    const before = await readText(hono.uri);

    // Divergent revisions: the empty refresh at rev-a targets the lodash lane
    // only; the hono lane must keep its rev-b provenance and content.
    await importScanningFindings(config, repository, "fossa", FOSSA_SCOPE, [], "package", {
      revision: "rev-a",
      target: "npm:lodash",
    });
    const after = repository.getTodos();
    assert.strictEqual(after.length, 2, "a targeted empty refresh must not create or drop todos");
    const honoAfter = after.find((todo) => todo.frontmatter.scan_target === "npm:hono");
    assert.ok(honoAfter);
    assert.strictEqual(
      honoAfter.frontmatter.scan_revision,
      "rev-b",
      "sibling lane revision was overwritten by a targeted refresh at another revision",
    );
    assert.strictEqual(await readText(honoAfter.uri), before, "sibling lane content was rewritten");
  });

  test("custom heading and human notes survive a branch-change re-import", async () => {
    await importScanningFindings(config, repository, "codeql", "owner/repo", [finding], "file", {
      branch: "main",
    });
    const todo = repository.getTodos()[0];
    const content = await readText(todo.uri);
    const customized = content
      .replace(/^# .+$/m, "# Custom triage heading")
      .replace(
        /<!-- agendo:scan-evidence:end -->/,
        "<!-- agendo:scan-evidence:end -->\n\n## Notes\n\nKeep this note.\n",
      );
    await vscode.workspace.fs.writeFile(todo.uri, Buffer.from(customized, "utf8"));
    await repository.refresh();

    // Re-import on the dev lane with a materially changed finding.
    await importScanningFindings(config, repository, "codeql", "owner/repo", [
      { ...finding, message: "Updated evidence on dev" },
    ], "file", { branch: "dev" });
    await repository.refresh();
    const updated = repository.getTodos();
    assert.strictEqual(updated.length, 1, "a branch change must not duplicate the todo");
    const text = await readText(updated[0].uri);
    assert.match(text, /^# Custom triage heading$/m, "custom heading was overwritten");
    assert.match(text, /Keep this note\./, "human notes were overwritten");
    assert.match(text, /scan_branch: "dev"/);
    assert.match(text, /"branch":"main"/);
    assert.match(text, /"branch":"dev"/);
  });

  test("missing evidence markers are protected instead of overwriting user content", () => {
    assert.throws(() => updateScanningEvidence("# My notes", [finding]), /markers are missing/);
  });

  test("dirty editors are not overwritten by reimports", async () => {
    await importScanningFindings(config, repository, "codeql", "owner/repo", [finding]);
    const todo = repository.getTodos()[0];
    const document = await vscode.workspace.openTextDocument(todo.uri);
    const edit = new vscode.WorkspaceEdit();
    edit.insert(todo.uri, new vscode.Position(0, 0), "Unsaved note\n");
    await vscode.workspace.applyEdit(edit);
    try {
      assert.ok(document.isDirty);
      // A materially changed finding must still hit the dirty-editor guard,
      // even though byte-identical no-op refreshes now skip preflight writes.
      await assert.rejects(
        importScanningFindings(config, repository, "codeql", "owner/repo", [
          { ...finding, message: "Updated evidence" },
        ]),
        /Save todo changes/,
      );
      assert.ok(document.getText().startsWith("Unsaved note"));
    } finally {
      await document.save();
    }
  });

  test("invalid findings fail before creating any todos", async () => {
    await assert.rejects(
      importScanningFindings(config, repository, "codeql", "owner/repo", [
        finding,
        { ...finding, rule: "" },
      ]),
      /invalid finding/,
    );
    assert.strictEqual(repository.getTodos().length, 0);
    assert.deepStrictEqual(await fs.readdir(root.fsPath), []);
  });

  test("CodeQL adapter slurps all pages and uses stable rule IDs and security severity", async () => {
    const calls: string[][] = [];
    const scan = await fetchCodeQL(root.fsPath, async (args, options) => {
      calls.push(args);
      assert.strictEqual(options.cwd, root.fsPath);
      if (args[0] === "repo") {
        return { stdout: "owner/repo\n" };
      }
      const alert = {
        number: 1,
        rule: { id: "js/rule", severity: "warning", security_severity_level: "high" },
        most_recent_instance: {
          location: { path: "src/example.ts", start_line: 2 },
          message: { text: "Issue" },
        },
      };
      return { stdout: JSON.stringify([[alert], [{ ...alert, number: 2 }]]) };
    });
    assert.strictEqual(scan.scope, "owner/repo");
    assert.strictEqual(scan.findings.length, 2);
    assert.strictEqual(scan.findings[0].rule, "js/rule");
    assert.strictEqual(scan.findings[0].severity, "high");
    assert.ok(calls[1].includes("--slurp"));
    assert.ok(calls[1][1].includes("tool_name=CodeQL"));
  });

  test("CodeQL adapter filters alerts by the selected branch", async () => {
    let alertsRequest = "";
    const scan = await fetchCodeQL(
      root.fsPath,
      async (args) => {
        if (args[0] === "api") alertsRequest = args[1];
        return {
          stdout:
            args[0] === "repo"
              ? "owner/repo\n"
              : JSON.stringify([
                  [
                    {
                      number: 7,
                      rule: { id: "js/rule" },
                      most_recent_instance: {
                        location: { path: "src/example.ts" },
                        message: { text: "Issue" },
                      },
                    },
                  ],
                ]),
        };
      },
      "feature/branch-selector",
    );
    const findingUrl = scan.findings[0].url;
    assert.ok(findingUrl);
    assert.strictEqual(scan.branch, "feature/branch-selector");
    assert.strictEqual(scan.findings.length, 1);
    assert.strictEqual(
      new URL(`https://api.github.com/${alertsRequest}`).searchParams.get("ref"),
      "refs/heads/feature/branch-selector",
    );
    assert.strictEqual(
      new URL(findingUrl).searchParams.get("ref"),
      "refs/heads/feature/branch-selector",
    );
  });

  test("CodeQL adapter fetches and resolves every inactive alert state", async () => {
    const requestedStates: string[] = [];
    const states = ["open", "closed", "dismissed", "fixed"] as const;
    const scan = await fetchCodeQL(root.fsPath, async (args) => {
      if (args[0] === "repo") {
        return { stdout: "owner/repo\n" };
      }
      const request = new URL(`https://api.github.com/${args[1]}`);
      const state = request.searchParams.get("state") ?? "";
      requestedStates.push(state);
      return {
        stdout: JSON.stringify([
          [
            {
              number: states.indexOf(state as (typeof states)[number]) + 1,
              state,
              rule: { id: "js/rule" },
              most_recent_instance: {
                location: { path: "src/example.ts" },
                message: { text: `Issue is ${state}` },
              },
            },
          ],
        ]),
      };
    });

    assert.deepStrictEqual(requestedStates.sort(), [...states].sort());
    assert.deepStrictEqual(
      scan.findings.map(({ resolved }) => resolved),
      [false, true, undefined, true],
    );
    // A dismissed alert is an explicit ignore disposition, not a fix.
    assert.deepStrictEqual(
      scan.findings.map(({ ignored }) => ignored),
      [undefined, undefined, true, undefined],
    );
  });

  test("CodeQL branch discovery returns the repository default branch", async () => {
    const calls: string[][] = [];
    const branches = await fetchCodeQLBranches(root.fsPath, async (args) => {
      calls.push(args);
      return {
        stdout:
          args[0] === "repo"
            ? JSON.stringify({
                nameWithOwner: "owner/repo",
                defaultBranchRef: { name: "main" },
              })
            : JSON.stringify([[{ name: "main" }, { name: "dev" }]]),
      };
    });
    assert.deepStrictEqual(branches, { defaultBranch: "main", branches: ["main", "dev"] });
    assert.ok(calls[1][1].includes("branches?per_page=100"));
    assert.ok(calls[1].includes("--paginate"));
  });

  test("CodeQL adapter rejects unexpected pagination payloads", async () => {
    await assert.rejects(
      fetchCodeQL(root.fsPath, async (args) => ({
        stdout: args[0] === "repo" ? "owner/repo" : "{}",
      })),
      /Unexpected GitHub/,
    );
  });

  test("severity mappings and SonarQube URL validation", () => {
    assert.strictEqual(scanningPriority("BLOCKER"), "p1");
    assert.strictEqual(scanningPriority("MINOR"), "p3");
    assert.strictEqual(scanningPriority("MAJOR"), "p2");
    assert.strictEqual(
      validateSonarUrl("https://sonar.example/context").toString(),
      "https://sonar.example/context/",
    );
    assert.doesNotThrow(() => validateSonarUrl("http://localhost:9000"));
    for (const url of [
      "http://sonar.example",
      "https://user:secret@sonar.example",
      "file:///tmp/sonar",
      "https://sonar.example?token=secret",
    ]) {
      assert.throws(() => validateSonarUrl(url));
    }
  });

  test("SonarQube pagination encodes project keys and preserves component paths", async () => {
    const original = globalThis.fetch;
    const requests: URL[] = [];
    const progress: Array<[number, string]> = [];
    globalThis.fetch = (async (url, options) => {
      requests.push(new URL(String(url)));
      assert.strictEqual(options?.redirect, "error");
      if (requests[requests.length - 1].pathname.endsWith("/api/project_branches/list")) {
        return new Response(JSON.stringify({
          branches: [{
            name: "feature/branch-selector",
            isMain: false,
            analysisDate: "2026-10-05T10:00:00-0700",
          }],
        }));
      }
      if (requests[requests.length - 1].pathname.endsWith("/api/measures/component")) {
        return new Response(
          JSON.stringify({
            component: {
              measures: [
                { metric: "duplicated_lines", value: "0" },
                { metric: "duplicated_lines_density", value: "0" },
              ],
            },
          }),
        );
      }
      if (requests[requests.length - 1].pathname.endsWith("/api/rules/show")) {
        return new Response(
          JSON.stringify({
            rule: {
              key: "ts:S1",
              name: "Use a comparison function",
              descriptionSections: [
                {
                  key: "root_cause",
                  content: "<p>Why this matters.</p><pre>items.sort((a, b) =&gt; a - b);</pre>",
                },
              ],
            },
          }),
        );
      }
      const key = String(requests.length);
      return new Response(
        JSON.stringify({
          issues: [
            {
              key,
              rule: "ts:S1",
              severity: "MAJOR",
              message: "Issue",
              component: "org:project:src/example.ts",
            },
          ],
          paging: { total: 2 },
        }),
        { status: 200 },
      );
    }) as typeof fetch;
    try {
      const result = await fetchSonarQube(
        "https://sonar.example/context",
        "org:project",
        "test-token",
        undefined,
        { branch: "feature/branch-selector", reportProgress: (message) => progress.push([requests.length, message]) },
      );
      assert.deepStrictEqual(progress, [
        [0, "Fetching issues…"],
        [1, "Fetching issues: 1/2"],
        [2, "Fetching issues: 2/2"],
        [2, "Fetching rule details: 0/1"],
        [3, "Fetching rule details: 1/1"],
        [3, "Checking duplication: 0/1 files"],
        [4, "Checking duplication: 1/1 files"],
        [4, "Reading analysis metadata…"],
      ]);
      assert.strictEqual(result.branch, "feature/branch-selector");
      assert.strictEqual(result.findings.length, 2);
      assert.strictEqual(result.findings[0].path, "src/example.ts");
      assert.strictEqual(requests[0].pathname, "/context/api/issues/search");
      assert.strictEqual(requests[1].searchParams.get("p"), "2");
      assert.strictEqual(requests[0].searchParams.get("branch"), "feature/branch-selector");
      assert.strictEqual(requests[0].searchParams.get("componentKeys"), "org:project");
      assert.strictEqual(
        requests.length,
        5,
        "fetch analysis date, issues, rule explanation, and duplication metrics",
      );
      const ruleRequest = requests.find((r) => r.pathname.endsWith("/api/rules/show"));
      assert.strictEqual(ruleRequest?.searchParams.get("key"), "ts:S1");
      assert.strictEqual(result.findings[0].ruleTitle, "Use a comparison function");
      const findingUrl = result.findings[0].url;
      assert.ok(findingUrl);
      assert.strictEqual(
        new URL(findingUrl).searchParams.get("branch"),
        "feature/branch-selector",
      );
      assert.match(result.findings[0].ruleDescription || "", /Why this matters/);
      assert.match(
        result.findings[0].ruleDescription || "",
        /```\nitems.sort\(\(a, b\) => a - b\);\n```/,
      );
      await importScanningFindings(
        config,
        repository,
        "sonarqube",
        result.scope,
        result.findings,
        "file",
        { branch: result.branch, analyzedAt: result.analyzedAt, analysisBranch: result.analysisBranch },
      );
      const content = await readText(repository.getTodos()[0].uri);
      assert.strictEqual(
        repository.getTodos()[0].frontmatter.scan_branch,
        "feature/branch-selector",
      );
      assert.match(content, /\*\*Branch:\*\* feature\/branch-selector/);
      assert.match(content, /scan_analyzed_at: "2026-10-05T17:00:00.000Z"/);
      assert.match(content, /scan_analysis_branch: "feature\/branch-selector"/);
      assert.match(content, /scan_refreshed_at: "/);
      assert.match(content, /### Rule: Use a comparison function/);
      assert.match(content, /Why this matters/);
      const updated = updateScanningEvidence(
        `${content}\nPersonal notes stay here.\n`,
        result.findings,
      );
      assert.match(updated, /Personal notes stay here/);
    } finally {
      globalThis.fetch = original;
    }
  });

  test("SonarQube import skips closed history but reconciles an existing issue by status", async () => {
    const makeIssue = (key: string, status: Record<string, unknown>) => ({
      key,
      rule: "ts:S1",
      severity: "MAJOR",
      message: "Issue",
      component: `project:src/${key}.ts`,
      ...status,
    });
    const active = makeIssue("tracked", { issueStatus: "OPEN", status: "RESOLVED", resolution: "FIXED" });
    const closed = makeIssue("old", { status: "CLOSED" });
    let issues = [active, closed];
    const request = async (url: URL) => {
      if (url.pathname.endsWith("/issues/search")) return { issues, paging: { total: issues.length } };
      if (url.pathname.endsWith("/rules/show")) return { rule: { key: "ts:S1", name: "Rule" } };
      return {};
    };
    const first = await fetchSonarQube("https://sonar.example", "project", "", request);
    assert.deepStrictEqual(first.findings.map((finding) => finding.resolved), [false, true]);
    const imported = await importScanningFindings(config, repository, "sonarqube", first.scope, first.findings);
    assert.strictEqual(imported.created, 1);
    assert.match(await readText(repository.getTodos()[0].uri), /\*\*Latest analysis reported by SonarQube:\*\* Unknown/);

    issues = [makeIssue("tracked", { issueStatus: "FIXED" }), closed];
    const second = await fetchSonarQube("https://sonar.example", "project", "", request);
    const refreshed = await importScanningFindings(config, repository, "sonarqube", second.scope, second.findings);
    assert.strictEqual(refreshed.created, 0);
    // Scanner clearance alone satisfies the generated local-test gate.
    assert.strictEqual(refreshed.autoCompleted, 1);
    assert.strictEqual(refreshed.changes.changed, 1);
    const content = await readText(repository.getTodos()[0].uri);
    assert.match(content, /- \[x\] \[tracked\]/);
    assert.match(content, /- \[ \] Verify changes with local tests/);
  });

  test("SonarQube branch discovery includes the main branch and encoded project key", async () => {
    let request: URL | undefined;
    const branches = await fetchSonarQubeBranches(
      "https://sonar.example/context",
      "org:project & test",
      "test-token",
      async (url) => {
        request = url;
        return {
          branches: [
            { name: "main", isMain: true },
            { name: "feature/branch-selector", isMain: false },
          ],
        };
      },
    );
    assert.strictEqual(request?.pathname, "/context/api/project_branches/list");
    assert.strictEqual(request?.searchParams.get("project"), "org:project & test");
    assert.deepStrictEqual(branches, {
      defaultBranch: "main",
      branches: ["main", "feature/branch-selector"],
    });
  });

  test("SonarQube rule context supports legacy descriptions and rejects invalid rule responses", async () => {
    for (const description of [
      {
        htmlDesc:
          '<h2>Exceptions</h2><p>Explanation</p><script>alert("unsafe")</script><pre>const x = &lt;value&gt;;</pre><p><a href="https://example.com/rule">Reference</a></p>',
      },
      {
        mdDesc:
          "Explanation\n\n```\nconst x = <value>;\n```\n\n[Reference](https://example.com/rule)",
      },
    ]) {
      const scan = await fetchSonarQube("https://sonar.example", "project", "", async (url) =>
        url.pathname.endsWith("/rules/show")
          ? { rule: { key: "ts:example", name: "Rule title", ...description } }
          : {
              issues: [
                {
                  key: "issue",
                  rule: "ts:example",
                  severity: "MAJOR",
                  message: "Issue",
                  component: "project:file.ts",
                },
              ],
              paging: { total: 1 },
            },
      );
      assert.match(scan.findings[0].ruleDescription || "", /Explanation/);
      assert.match(scan.findings[0].ruleDescription || "", /const x = <value>;/);
      assert.match(scan.findings[0].ruleDescription || "", /https:\/\/example.com\/rule/);
      assert.doesNotMatch(scan.findings[0].ruleDescription || "", /alert|<script>/i);
      if ("htmlDesc" in description)
        assert.match(scan.findings[0].ruleDescription || "", /##### Exceptions/);
    }
    await assert.rejects(
      fetchSonarQube("https://sonar.example", "project", "", async (url) =>
        url.pathname.endsWith("/rules/show")
          ? { rule: { key: "wrong", name: "Wrong" } }
          : {
              issues: [
                {
                  key: "issue",
                  rule: "ts:example",
                  severity: "MAJOR",
                  message: "Issue",
                  component: "project:file.ts",
                },
              ],
              paging: { total: 1 },
            },
      ),
      /Unexpected SonarQube rule response/,
    );
  });

  test("SonarQube CLI imports share pagination, encoding, and identity with direct imports", async () => {
    const calls: string[][] = [];
    const progress: string[] = [];
    const run = async (args: string[], cwd: string) => {
      assert.strictEqual(cwd, root.fsPath);
      calls.push(args);
      if (args[0] === "auth") {
        assert.deepStrictEqual(args, ["auth", "status", "--format", "json"]);
        return JSON.stringify({ status: "connected", server: "https://sonar.example/context" });
      }
      assert.deepStrictEqual(args.slice(0, 2), ["api", "get"]);
      const url = new URL(args[2], "https://sonar.example");
      if (url.pathname === "/api/project_branches/list") {
        assert.strictEqual(url.searchParams.get("project"), "org:project & test");
        return JSON.stringify({
          branches: [{ name: "feature/branch-selector", analysisDate: "2026-10-05T10:00:00Z" }],
        });
      }
      if (url.pathname === "/api/measures/component") {
        return JSON.stringify({
          component: {
            measures: [
              { metric: "duplicated_lines", value: "0" },
              { metric: "duplicated_lines_density", value: "0" },
            ],
          },
        });
      }
      if (url.pathname === "/api/rules/show") {
        assert.strictEqual(url.searchParams.get("key"), "ts:example");
        return JSON.stringify({
          rule: { key: "ts:example", name: "Example rule", htmlDesc: "<p>Rule explanation</p>" },
        });
      }
      assert.strictEqual(url.pathname, "/api/issues/search");
      assert.strictEqual(url.searchParams.get("componentKeys"), "org:project & test");
      assert.strictEqual(url.searchParams.get("ps"), "500");
      return JSON.stringify({
        issues: [
          {
            key: `issue-${url.searchParams.get("p")}`,
            rule: "ts:example",
            severity: "MAJOR",
            component: "org:project & test:src/example.ts",
            message: "Example",
          },
        ],
        paging: { total: 2 },
      });
    };
    const result = await fetchSonarQubeCli(
      root.fsPath,
      "https://sonar.example/context/",
      "org:project & test",
      run,
      "feature/branch-selector",
      (message) => progress.push(message),
    );
    assert.strictEqual(progress[0], "Fetching issues…");
    assert.ok(progress.includes("Fetching issues: 1/2"));
    assert.ok(progress.includes("Checking duplication: 1/1 files"));
    const callTypes = calls.map((args) => args[0]);
    assert.strictEqual(callTypes.filter((t) => t === "auth").length, 10);
    assert.strictEqual(callTypes.filter((t) => t === "api").length, 5);
    assert.strictEqual(result.analyzedAt, "2026-10-05T10:00:00.000Z");
    assert.strictEqual(result.scope, "https://sonar.example/context/#org:project & test");
    assert.strictEqual(result.branch, "feature/branch-selector");
    assert.strictEqual(result.findings.length, 2);
    assert.strictEqual(result.findings[0].path, "src/example.ts");
    assert.strictEqual(result.findings[0].ruleDescription, "Rule explanation");
    const findingUrl = result.findings[0].url;
    assert.ok(findingUrl);
    assert.strictEqual(new URL(findingUrl).pathname, "/context/project/issues");
    assert.strictEqual(new URL(calls[4][2], "https://sonar.example").searchParams.get("p"), "2");
    assert.strictEqual(
      new URL(calls[1][2], "https://sonar.example").searchParams.get("branch"),
      "feature/branch-selector",
    );
    assert.strictEqual(
      new URL(findingUrl).searchParams.get("branch"),
      "feature/branch-selector",
    );
  });

  test("SonarQube CLI lists branches through its active connection", async () => {
    const calls: string[][] = [];
    const branches = await fetchSonarQubeCliBranches(
      root.fsPath,
      "https://sonar.example/context",
      "project",
      async (args) => {
        calls.push(args);
        if (args[0] === "auth") {
          return JSON.stringify({ status: "connected", server: "https://sonar.example/context/" });
        }
        return JSON.stringify({
          branches: [
            { name: "main", isMain: true },
            { name: "dev", isMain: false },
          ],
        });
      },
    );
    assert.deepStrictEqual(branches, { defaultBranch: "main", branches: ["main", "dev"] });
    const apiCall = calls.find((args) => args[0] === "api");
    assert.ok(apiCall);
    assert.strictEqual(
      new URL(apiCall[2], "https://sonar.example").pathname,
      "/api/project_branches/list",
    );
  });

  test("SonarQube CLI connection changes during or between pages prevent all todo writes", async () => {
    for (const changeAtCheck of [2, 3, 4]) {
      let checks = 0;
      let pages = 0;
      const run = async (args: string[]) => {
        if (args[0] === "auth") {
          checks++;
          return JSON.stringify({
            status: "connected",
            server: checks >= changeAtCheck ? "https://other.example" : "https://sonar.example",
          });
        }
        pages++;
        return JSON.stringify({
          issues: [
            {
              key: `issue-${pages}`,
              rule: "ts:example",
              severity: "MAJOR",
              component: "project:src/example.ts",
              message: "Example",
            },
          ],
          paging: { total: 2 },
        });
      };
      await assert.rejects(async () => {
        const scan = await fetchSonarQubeCli(root.fsPath, "https://sonar.example", "project", run);
        await importScanningFindings(config, repository, "sonarqube", scan.scope, scan.findings);
      }, /connection changed/);
      assert.strictEqual(checks, changeAtCheck);
      assert.strictEqual(pages, changeAtCheck === 4 ? 2 : 1);
      await repository.refresh();
      assert.deepStrictEqual(repository.getTodos(), []);
      assert.deepStrictEqual(await fs.readdir(root.fsPath), []);
    }
  });

  test("SonarQube CLI refuses disconnected, invalid, or changed connections", async () => {
    await assert.rejects(
      sonarQubeCliServer(root.fsPath, async () => '{"status":"disconnected"}'),
      /not connected/,
    );
    await assert.rejects(
      sonarQubeCliServer(root.fsPath, async () => "not json"),
      SyntaxError,
    );
    await assert.rejects(
      sonarQubeCliServer(root.fsPath, async () =>
        JSON.stringify({ status: "connected", server: "http://remote.example" }),
      ),
      /HTTPS/,
    );
    await assert.rejects(
      fetchSonarQubeCli(root.fsPath, "https://expected.example", "project", async (args) => {
        assert.strictEqual(args[0], "auth");
        return JSON.stringify({ status: "connected", server: "https://different.example" });
      }),
      /connection changed/,
    );
  });

  test("SonarQube CLI errors and malformed or incomplete API results abort imports", async () => {
    for (const payload of ["not json", "{}", '{"issues":[],"paging":{"total":1}}']) {
      await assert.rejects(
        fetchSonarQubeCli(root.fsPath, "https://sonar.example", "project", async (args) =>
          args[0] === "auth"
            ? JSON.stringify({ status: "connected", server: "https://sonar.example" })
            : payload,
        ),
      );
    }
    await assert.rejects(
      fetchSonarQubeCli(root.fsPath, "https://sonar.example", "project", async () => {
        throw new Error("CLI unavailable");
      }),
      /CLI unavailable/,
    );
  });

  test("SonarQube errors and incomplete pagination fail instead of importing partial evidence", async () => {
    const original = globalThis.fetch;
    try {
      globalThis.fetch = (async () =>
        new Response("unauthorized", { status: 401 })) as typeof fetch;
      await assert.rejects(
        fetchSonarQube("https://sonar.example", "project", "test-token"),
        /HTTP 401/,
      );
      globalThis.fetch = (async () =>
        new Response(JSON.stringify({ issues: [], paging: { total: 1 } }))) as typeof fetch;
      await assert.rejects(
        fetchSonarQube("https://sonar.example", "project", "test-token"),
        /incomplete/,
      );
    } finally {
      globalThis.fetch = original;
    }
  });

  test("pending canvas exposes scanner context without confusing examples with editable criteria", async () => {
    const dir = path.join(root.fsPath, "docs", "todos", "code-scanning", "sonarqube");
    await fs.mkdir(dir, { recursive: true });
    const file = path.join(dir, "sq-001-pending-p1-example.md");
    const content = [
      "---",
      "status: pending",
      "---",
      "# Scanner example",
      "",
      "Review this finding.",
      "",
      "<!-- agendo:scan-evidence:start -->",
      "## Scanner Evidence",
      "",
      "### Rule: Example rule",
      "",
      "A useful explanation <script>alert(1)</script>.",
      "",
      "```",
      "## Acceptance Criteria",
      "- [ ] Scanner example only",
      "```",
      "",
      "## Findings",
      "Not user triage.",
      "",
      "[View issue](<https://sonar.example/project/issues?id=project&issues=issue>)",
      "",
      "<!-- agendo:scan-evidence:end -->",
      "",
      "## Acceptance Criteria",
      "",
      "- [ ] User criterion",
      "",
    ].join("\n");
    await fs.writeFile(file, content);
    const load = new Function("url", "return import(url)") as (url: string) => Promise<any>;
    const canvasDir = path.resolve(__dirname, "../../resources/canvas/agendo-work-session");
    const todos = await load(pathToFileURL(path.join(canvasDir, "todos.mjs")).href);
    const page = await load(pathToFileURL(path.join(canvasDir, "page.mjs")).href);
    const todo = todos.loadTodo("sq-001", root.fsPath);
    assert.deepStrictEqual(todo.criteria, [{ met: false, text: "User criterion" }]);
    assert.deepStrictEqual(todo.triage, []);
    assert.doesNotMatch(todo.description, /agendo:scan|useful explanation/);
    assert.match(todo.scannerEvidence, /useful explanation/);
    const pending = page.renderCanvas(todo, null, null);
    assert.doesNotMatch(pending, /Needs triage/);
    assert.doesNotMatch(pending, /No triage notes yet/);
    assert.match(pending, /status-help/);
    assert.match(pending, /Not started/);
    assert.match(pending, /id="scanner" data-section="scanner" open/);
    assert.ok(pending.indexOf('id="scanner"') < pending.indexOf('id="criteria"'));
    assert.doesNotMatch(pending, /id="criteria" data-section="criteria" open/);
    assert.match(pending, /&lt;script&gt;/);
    assert.doesNotMatch(pending, /<script>alert/);
    assert.match(
      pending,
      /href="https:\/\/sonar.example\/project\/issues\?id=project&amp;issues=issue"/,
    );
    assert.doesNotMatch(pending, /agendo:scan-evidence/);
    const active = page.renderCanvas({ ...todo, status: "in-progress" }, null, null);
    assert.doesNotMatch(active, /Needs triage/);
    assert.doesNotMatch(active, /id="scanner" data-section="scanner" open/);
    assert.match(active, /id="criteria" data-section="criteria" open/);
    todos.setCriterionMet("sq-001", 0, true, root.fsPath);
    const updated = await fs.readFile(file, "utf8");
    assert.match(updated, /- \[x\] User criterion/);
    assert.match(updated, /- \[ \] Scanner example only/);
    assert.deepStrictEqual(todos.loadTodo("sq-001", root.fsPath).criteria, [
      { met: true, text: "User criterion" },
    ]);
  });

  test("canvas discovers scanner IDs and keeps custom source lifecycle folders", async () => {
    const workspace = path.join(root.fsPath, "workspace");
    const todoRoot = path.join(workspace, "docs", "todos");
    const sourceDir = path.join(todoRoot, "code-scanning", "codeql");
    await fs.mkdir(sourceDir, { recursive: true });
    await fs.writeFile(
      path.join(todoRoot, ".agendo-config.json"),
      JSON.stringify({ completedFolder: "done" }),
    );
    await fs.writeFile(
      path.join(sourceDir, "cql-001-pending-p2-example.md"),
      "---\nstatus: pending\nissue_id: cql-001\n---\n# Example\n",
    );
    const load = new Function("url", "return import(url)") as (url: string) => Promise<any>;
    const canvas = await load(
      pathToFileURL(path.resolve(__dirname, "../../resources/canvas/agendo-work-session/todos.mjs"))
        .href,
    );
    assert.ok(canvas.listTodoSummaries(workspace).has("cql-001"));
    canvas.setTodoStatus("cql-001", "completed", workspace);
    assert.ok(
      canvas
        .findTodoFile("cql-001", workspace)
        .endsWith("code-scanning/codeql/done/cql-001-completed-p2-example.md"),
    );
    canvas.setTodoStatus("cql-001", "ready", workspace);
    assert.strictEqual(canvas.loadTodo("cql-001", workspace).status, "ready");
  });

  // --- Canvas read-side scanner summaries and legacy provenance ---

  const loadCanvasTodos = async () => {
    const load = new Function("url", "return import(url)") as (url: string) => Promise<any>;
    return load(
      pathToFileURL(path.resolve(__dirname, "../../resources/canvas/agendo-work-session/todos.mjs"))
        .href,
    );
  };

  const writeCanvasTodo = async (workspace: string, id: string, status: string, body: string) => {
    const dir = path.join(workspace, "docs", "todos");
    await fs.mkdir(dir, { recursive: true });
    const file = path.join(dir, `${id}-${status}-p2-test.md`);
    await fs.writeFile(file, `---\nstatus: ${status}\n---\n\n${body}`, "utf8");
    return file;
  };

  const scanSnapshot = (snapshot: Record<string, unknown>) =>
    `<!-- agendo:scan-snapshot\n${JSON.stringify(snapshot)}\n-->`;

  const baseSnapshot = {
    version: 1,
    source: "sonarqube",
    scope: "owner/repo",
    grouping: "finding",
    target: "src/a.ts",
    retrievedAt: "2026-12-14T06:17:56.433Z",
    rules: [],
  };

  test("canvas infers the scanner source from the ID namespace when frontmatter omits it", async () => {
    const canvas = await loadCanvasTodos();
    const workspace = path.join(root.fsPath, "legacy-source");
    await writeCanvasTodo(workspace, "sq-001", "pending", "# Legacy SonarQube todo\n");
    await writeCanvasTodo(workspace, "cql-002", "pending", "# Legacy CodeQL todo\n");
    await writeCanvasTodo(workspace, "003", "pending", "# Regular todo\n");

    const records = canvas.listTodoRecords(workspace);
    assert.strictEqual(records.get("sq-001").scanSource, "sonarqube");
    assert.strictEqual(records.get("cql-002").scanSource, "codeql");
    assert.strictEqual(records.get("003").scanSource, undefined);

    // Source-filtered listings must include the legacy todo, not silently drop it.
    const filtered = canvas.queryTodos(workspace, "workspace", { filters: { source: "sonarqube" } });
    assert.deepStrictEqual(filtered.items.map((record: any) => record.id), ["sq-001"]);

    // A declared but unrecognized source is not silently reinterpreted from the
    // ID prefix; it stays unknown so the todo fails closed. An ID with no
    // scanner namespace is unknown too.
    const unknownDir = path.join(workspace, "docs", "todos");
    await fs.writeFile(
      path.join(unknownDir, "sq-004-pending-p2-test.md"),
      "---\nstatus: pending\nscan_source: bogus-scanner\n---\n\n# Unknown source\n",
      "utf8",
    );
    const afterUnknown = canvas.listTodoRecords(workspace);
    assert.strictEqual(afterUnknown.get("sq-004").scanSource, undefined);
    assert.strictEqual(afterUnknown.get("003").scanSource, undefined);
    const sourceFilter = canvas.queryTodos(workspace, "workspace", { filters: { source: "sonarqube" } });
    assert.deepStrictEqual(sourceFilter.items.map((record: any) => record.id), ["sq-001"]);
  });

  test("canvas scanner summary honors the persisted clearance decision, not absence", async () => {
    const canvas = await loadCanvasTodos();
    const workspace = path.join(root.fsPath, "closed-gate");
    const findings = [
      { id: "sq-001", rule: "ts:S1", resolved: false, returned: true },
      { id: "sq-002", rule: "ts:S2", returned: false },
    ];

    // Closed gate: the importer persisted no clearance, so absence proves
    // nothing and the absent finding stays unknown.
    await writeCanvasTodo(
      workspace,
      "sq-001",
      "pending",
      `# Closed gate\n\n${scanSnapshot({ ...baseSnapshot, clearedIds: [], findings })}`,
    );
    let summary = canvas.listTodoRecords(workspace).get("sq-001").scanner;
    assert.strictEqual(summary.findings.clearedByAbsence, 0);
    assert.strictEqual(summary.findings.unknown, 1);
    assert.strictEqual(summary.findings.open, 1);

    // Open gate: the importer established clearance for the absent finding and
    // persisted it, so the canvas may report it as cleared.
    await writeCanvasTodo(
      workspace,
      "sq-001",
      "pending",
      `# Open gate\n\n${scanSnapshot({ ...baseSnapshot, clearedIds: ["sq-002"], findings })}`,
    );
    summary = canvas.listTodoRecords(workspace).get("sq-001").scanner;
    assert.strictEqual(summary.findings.clearedByAbsence, 1);
    assert.strictEqual(summary.findings.unknown, 0);
  });

  test("canvas scanner summary reports ignored findings separately", async () => {
    const canvas = await loadCanvasTodos();
    const workspace = path.join(root.fsPath, "ignored-summary");
    const findings = [
      { id: "sq-001", rule: "ts:S1", resolved: true, returned: true },
      { id: "sq-002", rule: "ts:S2", ignored: true, returned: true },
      { id: "sq-003", rule: "ts:S3", resolved: false, returned: true },
      { id: "sq-004", rule: "ts:S4", returned: false },
    ];
    await writeCanvasTodo(
      workspace,
      "sq-001",
      "pending",
      `# Ignored\n\n${scanSnapshot({ ...baseSnapshot, clearedIds: [], findings })}`,
    );
    const summary = canvas.listTodoRecords(workspace).get("sq-001").scanner;
    assert.deepStrictEqual(summary.findings, {
      total: 4,
      returned: 3,
      resolved: 1,
      ignored: 1,
      open: 1,
      unknown: 1,
      clearedByAbsence: 0,
    });
  });

  test("canvas resume-context update preserves the importer-owned scan-resume block", async () => {
    const canvas = await loadCanvasTodos();
    const workspace = path.join(root.fsPath, "resume");
    const file = await writeCanvasTodo(
      workspace,
      "001",
      "pending",
      [
        "# Resume",
        "",
        "## Resume Context",
        "",
        "User note that the importer must not delete.",
        "",
        "<!-- agendo:scan-resume:start -->",
        "**Current state:** Scanner results retrieved at 2026-12-14T06:17:56.433Z.",
        "**Next step:** Verify the remaining findings.",
        "<!-- agendo:scan-resume:end -->",
        "",
      ].join("\n"),
    );
    const revision = canvas.getTodoRevision("001", workspace);
    canvas.updateTodo(
      "001",
      { resumeContext: "Replaced by the user-owned context." },
      workspace,
      revision,
    );
    const updated = await fs.readFile(file, "utf8");
    assert.match(updated, /Replaced by the user-owned context\./);
    assert.doesNotMatch(updated, /User note that the importer must not delete\./);
    assert.match(updated, /<!-- agendo:scan-resume:start -->/);
    assert.match(updated, /\*\*Next step:\*\* Verify the remaining findings\./);
  });

  test("canvas shows explicit source badges in the header and dependencies with directional history", async () => {
    const load = new Function("url", "return import(url)") as (url: string) => Promise<any>;
    const { renderCanvas } = await load(
      pathToFileURL(path.resolve(__dirname, "../../resources/canvas/agendo-work-session/page.mjs"))
        .href,
    );
    const back = [
      { index: 2, kind: "todo", id: "001", todoId: "001", title: "Regular", status: "pending" },
      { index: 1, kind: "todo", id: "cql-001", todoId: "cql-001", title: "CodeQL finding", status: "ready" },
      { index: 0, kind: "todo", id: "sq-001", todoId: "sq-001", title: "SonarQube finding", status: "in-progress" },
    ];
    const relations = {
      blocked: true,
      dependencies: [
        ...back.map((item) => ({ ...item, priority: "p2", satisfied: false })),
        { id: "sq-999", missing: true, satisfied: false },
      ],
      dependents: [],
    };
    for (const [id, key, label] of [
      ["001", "todo", "todo"],
      ["cql-001", "codeql", "cql"],
      ["sq-001", "sonarqube", "sq"],
    ]) {
      const html = renderCanvas(
        {
          id,
          title: "<Example>",
          status: "pending",
          priority: "p2",
          criteria: [],
          triage: [],
          workLog: [],
        },
        relations,
        {
          canBack: true,
          canForward: false,
          back,
          forward: [],
        },
        { edit: true },
      );
      const header = /<div class="meta">([\s\S]*?)<\/div>/.exec(html)?.[1] ?? "";
      assert.ok(header.includes(`badge-source source-${key}`));
      assert.ok(header.includes(`aria-label="Source: ${label}"`));
      assert.ok(header.includes("status-pending"));
      assert.ok(html.includes("&lt;Example&gt;"));
      for (const item of back) {
        assert.ok(html.includes(`data-open="${item.id}"`));
      }
      assert.ok(html.includes("#001 Regular"));
      assert.ok(html.includes("#001 CodeQL finding"));
      assert.ok(html.includes("#001 SonarQube finding"));
      assert.ok(html.includes('data-history-menu="back"'));
      assert.ok(html.includes('class="canvas-toolbar"'));
      assert.ok(html.includes('data-edit title="Edit todo file"'));
      assert.ok(html.includes("<span>Edit</span>"));
      assert.ok(html.includes('<svg viewBox="0 0 24 24"'));
      assert.ok(!html.includes("&#9998;"));
    }
    const withoutEdit = renderCanvas(
      {
        id: "001",
        title: "Example",
        status: "pending",
        priority: "p2",
        criteria: [],
        triage: [],
        workLog: [],
      },
      null,
      null,
    );
    assert.ok(!withoutEdit.includes("data-edit"));
    assert.ok(withoutEdit.includes('class="canvas-toolbar"'));
    assert.ok(withoutEdit.includes("data-settings"));
  });

  test("canvas labels omit redundant scanner prefixes while all navigation keeps full IDs", async () => {
    const load = new Function("url", "return import(url)") as (url: string) => Promise<any>;
    const { renderCanvas } = await load(
      pathToFileURL(path.resolve(__dirname, "../../resources/canvas/agendo-work-session/page.mjs"))
        .href,
    );
    const back = [
      { index: 2, kind: "todo", id: "sq-001", todoId: "sq-001", title: "src/bar.ts", status: "pending" },
      { index: 1, kind: "todo", id: "cql-001", todoId: "cql-001", title: "src/baz.ts", status: "ready" },
      { index: 0, kind: "todo", id: "001", todoId: "001", title: "a regular task", status: "ready" },
    ];
    const todo = { id: "sq-002", title: "src/foo.ts", status: "pending", priority: "p1", criteria: [], triage: [], workLog: [] };
    const relations = {
      blocked: true,
      dependencies: [
        { ...back[0], priority: "p1", satisfied: false },
        { ...back[1], priority: "p2", satisfied: false },
        { id: "sq-999", missing: true, satisfied: false },
      ],
      dependents: [],
    };
    const html = renderCanvas(todo, relations, { canBack: true, canForward: false, back, forward: [] });
    assert.match(html, /<title>src\/foo\.ts<\/title>/);
    assert.match(html, /<h1><span class="todo-id">#002<\/span>src\/foo\.ts<\/h1>/);
    assert.match(html, /class="badge badge-source source-sonarqube"/);
    assert.match(html, /class="todo-id">#999<\/span>/);
    assert.match(html, /data-todo-id="sq-002"/);
    assert.match(html, /data-open="sq-001"/);
    assert.match(html, /data-open="cql-001"/);
    assert.match(html, /#001 src\/bar\.ts/);
    assert.match(html, /#001 src\/baz\.ts/);
    assert.match(html, /#001 a regular task/);
    assert.ok(html.includes('data-history-menu="back"'));
    const visibleText = html.replace(/<[^>]*>/g, " ");
    assert.doesNotMatch(visibleText, /(?:sq|cql)-\d+/);
    assert.doesNotMatch(visibleText, /typescript:|js\//);
    const fileHtml = renderCanvas({ ...todo, title: "src/foo\\_bar.ts" }, null, null);
    assert.match(fileHtml, /<h1><span class="todo-id">#002<\/span>src\/foo_bar.ts<\/h1>/);
  });

  test("canvas edit button disables during a request and recovers after failure or success", async () => {
    const script = await fs.readFile(
      path.resolve(__dirname, "../../resources/canvas/agendo-work-session/assets/page.js"),
      "utf8",
    );
    let onEdit: (event: { currentTarget: { disabled: boolean } }) => Promise<void> = async () => {};
    const button = {
      disabled: false,
      addEventListener: (_event: string, callback: typeof onEdit) => {
        onEdit = callback;
      },
    };
    const message = { textContent: "" };
    let fail = true;
    runInNewContext(script, {
      document: {
        body: { dataset: { todoId: "cql-001", status: "pending", percent: "0" } },
        addEventListener: () => {},
        getElementById: (id: string) => (id === "status-message" ? message : null),
        querySelectorAll: () => [],
        querySelector: (selector: string) => (selector === "[data-edit]" ? button : null),
      },
      sessionStorage: { getItem: () => null, setItem: () => {} },
      setInterval: () => {},
      fetch: async () => ({ ok: !fail, text: async () => "Editor unavailable" }),
    });
    const failedRequest = onEdit({ currentTarget: button });
    assert.strictEqual(button.disabled, true);
    await failedRequest;
    assert.strictEqual(button.disabled, false);
    assert.strictEqual(message.textContent, "Could not open editor: Editor unavailable");
    fail = false;
    const successfulRequest = onEdit({ currentTarget: button });
    assert.strictEqual(button.disabled, true);
    await successfulRequest;
    assert.strictEqual(button.disabled, false);
    assert.strictEqual(message.textContent, "");
  });

  test("findings checklist serialization and reconciliation", async () => {
    const { buildFindingsChecklist, updateFindingsChecklist } =
      require("../todos/codeScanningService");
    const finding1: ScanningFinding = {
      id: "cql-100",
      rule: "js/test-rule",
      severity: "high",
      message: "Test finding",
      path: "src/test.ts",
      line: 5,
      url: "https://github.com/owner/repo/security/code-scanning/100",
    };
    const finding2: ScanningFinding = {
      id: "cql-101",
      rule: "js/other-rule",
      severity: "medium",
      message: "Other finding",
      path: "src/other.ts",
      line: 10,
      url: "https://github.com/owner/repo/security/code-scanning/101",
    };

    const checklist = buildFindingsChecklist([finding1, finding2]);
    assert.ok(checklist.includes("### Findings"));
    assert.ok(checklist.includes("[cql-100]"));
    assert.ok(checklist.includes("[cql-101]"));
    assert.ok(checklist.includes("js/test-rule"));
    assert.ok(checklist.includes("src/test.ts:5"));

    const content = [
      "---",
      "status: pending",
      "priority: p1",
      'issue_id: "cql-001"',
      "tags: [code-scanning, codeql]",
      "scan_identity: test",
      "scan_source: codeql",
      'scan_scope: "owner/repo"',
      "scan_grouping: finding",
      'scan_target: "cql-100"',
      "---",
      "",
      "# test",
      "",
      "Review these scanner findings.",
      "",
      "<!-- agendo:scan-evidence:start -->",
      "## Scanner Evidence",
      "<!-- agendo:scan-evidence:end -->",
      "",
      "## Acceptance Criteria",
      "",
      checklist,
      "",
      "- [ ] Verify changes with tests and a new scan",
      "",
      "## Work Log",
      "",
    ].join("\n");

    const snapshot = {
      version: 1,
      source: "codeql" as const,
      scope: "owner/repo",
      grouping: "finding" as const,
      target: "cql-100",
      retrievedAt: new Date().toISOString(),
      findings: [
        { ...finding1, returned: true },
        { ...finding2, returned: false },
      ],
      rules: [],
    };
    const updated = updateFindingsChecklist(content, snapshot);
    assert.ok(updated.includes("[cql-100]"));
    assert.ok(updated.includes("(not returned)"));
    assert.ok(updated.includes("Verify changes with local tests"));

    const checkedContent = updated.replace("- [ ] [cql-100]", "- [x] [cql-100]");
    const refreshed = updateFindingsChecklist(checkedContent, {
      ...snapshot,
      findings: [
        { ...finding1, returned: true, resolved: false },
        { ...finding2, returned: false, resolved: true },
      ],
    }, "open");
    assert.ok(refreshed.includes("- [ ] [cql-100]"));
    assert.ok(refreshed.includes("- [x] [cql-101]"));
    assert.strictEqual(refreshed.match(/\[cql-101\]/g)?.length, 1);
    assert.ok(refreshed.includes("(not returned)"));
  });

  test("mixed existing and new imports allocate one ID per new import and aggregate changes", async () => {
    const seeded = await importScanningFindings(
      config,
      repository,
      "codeql",
      "owner/repo",
      [finding],
      "finding",
    );
    assertImportCounts(seeded, { created: 1, updated: 0 });
    assert.strictEqual(seeded.refreshed, 0);
    assert.strictEqual(repository.getMaxId("codeql"), 1);

    const result = await importScanningFindings(
      config,
      repository,
      "codeql",
      "owner/repo",
      [finding, { ...finding, id: "43", rule: "js/second" }],
      "finding",
    );
    assertImportCounts(result, { created: 1, updated: 0 });
    assert.strictEqual(result.refreshed, 1);
    assert.strictEqual(result.created, 1);
    assert.strictEqual(result.updated, 0);

    assert.strictEqual(repository.getMaxId("codeql"), 2);
    const newTodo = repository.getTodos().find((todo) => todo.id === "cql-002");
    assert.ok(newTodo);
    assert.strictEqual(newTodo.frontmatter.scan_target, "43");
    assert.strictEqual(newTodo.frontmatter.scan_source, "codeql");
    assert.strictEqual(newTodo.frontmatter.scan_scope, "owner/repo");
    assert.strictEqual(newTodo.frontmatter.scan_grouping, "finding");

    assert.deepStrictEqual(result.changes, {
      added: 1,
      changed: 0,
      unchanged: 1,
      notReturned: 0,
      uncompared: 0,
    });

    const content = await readText(newTodo.uri);
    assert.match(content, /scan_refreshed_at:/);
    assert.match(content, /js\/second/);
    const existingTodo = repository.getTodos().find((todo) => todo.id === "cql-001");
    assert.ok(existingTodo);
    assert.match(await readText(existingTodo.uri), /js\/example/);

    const changed = await importScanningFindings(
      config,
      repository,
      "codeql",
      "owner/repo",
      [
        { ...finding, message: "Updated evidence" },
        { ...finding, id: "43", rule: "js/second" },
      ],
      "finding",
    );
    assert.strictEqual(changed.created, 0);
    assert.strictEqual(changed.refreshed, 2);
    assert.strictEqual(changed.updated, 1);
    assert.strictEqual(repository.getMaxId("codeql"), 2);
    assert.deepStrictEqual(changed.changes, {
      added: 0,
      changed: 1,
      unchanged: 1,
      notReturned: 0,
      uncompared: 0,
    });
  });

  test("updateScanningEvidence accepts exactly one START/END marker pair", () => {
    const content =
      "<!-- agendo:scan-evidence:start -->\nOld evidence\n<!-- agendo:scan-evidence:end -->\nPersonal notes\n";
    const updated = updateScanningEvidence(content, [finding]);
    assert.match(updated, /### Affected Locations/);
    assert.match(updated, /#### File: src\/example.ts \| Line: 10/);
    assert.ok(updated.endsWith("Personal notes\n"));
  });

  test("updateScanningEvidence rejects duplicate START markers", () => {
    const content =
      "<!-- agendo:scan-evidence:start -->\n<!-- agendo:scan-evidence:start -->\nOld evidence\n<!-- agendo:scan-evidence:end -->\n";
    assert.throws(() => updateScanningEvidence(content, [finding]), /markers are missing/);
  });

  test("updateScanningEvidence rejects duplicate END markers", () => {
    const content =
      "<!-- agendo:scan-evidence:start -->\nOld evidence\n<!-- agendo:scan-evidence:end -->\n<!-- agendo:scan-evidence:end -->\n";
    assert.throws(() => updateScanningEvidence(content, [finding]), /markers are missing/);
  });

  test("updateScanningEvidence rejects inverted markers (END before START)", () => {
    const content =
      "<!-- agendo:scan-evidence:end -->\nOld evidence\n<!-- agendo:scan-evidence:start -->\n";
    assert.throws(() => updateScanningEvidence(content, [finding]), /markers are missing/);
  });

  test("updateScanningEvidence rejects reimport with duplicate START markers", async () => {
    await importScanningFindings(config, repository, "codeql", "owner/repo", [finding], "finding");
    const todo = repository.getTodos()[0];
    const content = await readText(todo.uri);
    const dirty = content.replace(
      "<!-- agendo:scan-evidence:start -->",
      "<!-- agendo:scan-evidence:start -->\n<!-- agendo:scan-evidence:start -->",
    );
    await vscode.workspace.fs.writeFile(todo.uri, Buffer.from(dirty, "utf8"));
    await assert.rejects(
      importScanningFindings(config, repository, "codeql", "owner/repo", [finding], "finding"),
      /markers are missing/,
    );
  });

  test("auto-completes scanner todo once findings are resolved and verification is checked", async () => {
    await importScanningFindings(config, repository, "codeql", "owner/repo", [finding], "finding");
    assert.strictEqual(repository.getTodos().length, 1);
    const todo = repository.getTodos()[0];
    assert.strictEqual(todo.status, "pending");
    assert.ok(todo.folder === "code-scanning/codeql");
    const verified = (await readText(todo.uri))
      .replace("- [ ] Review each finding", "- [x] Review each finding")
      .replace("- [ ] Verify changes", "- [x] Verify changes");
    await vscode.workspace.fs.writeFile(todo.uri, Buffer.from(verified, "utf8"));

    const result = await importScanningFindings(
      config,
      repository,
      "codeql",
      "owner/repo",
      [{ ...finding, resolved: true }],
      "finding",
    );
    assert.strictEqual(result.autoCompleted, 1);
    assert.strictEqual(result.refreshed, 1);
    assert.strictEqual(result.updated, 1);

    const completed = repository.getTodos().find((t) => t.id === todo.id);
    assert.ok(completed);
    assert.strictEqual(completed.status, "completed");
    assert.ok(completed.folder.includes("done"));
    assert.ok(completed.fileName.includes("-completed-"));

    const content = await readText(completed.uri);
    assert.match(content, /^status: completed$/m);
    assert.match(content, /1 resolved, 0 open, 0 unknown. Status changed to completed/);
    assert.match(content, /- \[x\] \[42\]/);
    assert.match(content, /scan_identity:/);
    assert.match(content, /scan_source: codeql/);
    assert.match(content, /scan_scope: "owner\/repo"/);
    assert.match(content, /scan_grouping: finding/);
    assert.match(content, /scan_target: "42"/);
    assert.match(content, /<!-- agendo:scan-evidence:start -->/);
    assert.match(content, /<!-- agendo:scan-evidence:end -->/);
    assert.match(content, /scan_refreshed_at:/);
    // The pending file should have been moved; no pending version remains.
    assert.ok(!repository.getTodos().some((t) => t.id === todo.id && t.status !== "completed"));
  });

  test("reopens a completed file import and preserves human notes while reconciling findings", async () => {
    const scope = "owner/repo";
    const second = { ...finding, id: "43", resolved: false };
    await importScanningFindings(config, repository, "codeql", scope, [finding, second]);
    const original = repository.getTodos()[0];
    const completed = await new StatusService(config, repository).setStatus(original, "completed");
    assert.ok(completed);
    const content = (await readText(completed))
      .replace("- [ ] [43]", "- [x] [43]")
      .replace("- [ ] Review each finding", "- [x] Review each finding")
      .replace("- [ ] Verify changes", "- [x] Verify changes");
    await vscode.workspace.fs.writeFile(completed, Buffer.from(
      `${content}\n## Notes\n\nKeep this note.\n\n## Work Log\n\n### 2026-01-01 - Human verification\n\nKeep this entry.\n`,
      "utf8",
    ));
    const result = await importScanningFindings(config, repository, "codeql", scope, [
      { ...finding, resolved: true },
      { ...finding, id: "44", resolved: false },
    ]);

    assert.strictEqual(result.created, 0);
    assert.strictEqual(result.reopened, 1);
    assert.deepStrictEqual(result.reviewRequired, [original.id]);
    const reopened = repository.getTodos()[0];
    assert.strictEqual(reopened.id, original.id);
    assert.strictEqual(reopened.status, "in-progress");
    assert.strictEqual(reopened.priority, original.priority);
    assert.strictEqual(reopened.folder, "code-scanning/codeql");
    assert.strictEqual(reopened.frontmatter.scan_identity, original.frontmatter.scan_identity);
    assert.strictEqual(reopened.frontmatter.scan_review_required, true);
    await assert.rejects(fs.stat(completed.fsPath), { code: "ENOENT" });
    const refreshed = await readText(reopened.uri);
    assert.match(refreshed, /^status: in-progress$/m);
    assert.match(refreshed, /- \[x\] \[42\]/);
    assert.match(refreshed, /- \[x\] \[43\].*\(not returned\)/);
    assert.match(refreshed, /- \[ \] \[44\]/);
    assert.match(refreshed, /- \[ \] Verify changes/);
    assert.strictEqual(refreshed.match(/^## Work Log$/gm)?.length, 1);
    assert.match(refreshed, /Keep this note/);
    assert.match(refreshed, /Keep this entry/);
    assert.match(refreshed, /Scanner results retrieved at .*1 resolved, 1 open, 0 unknown, 1 cleared/);
  });

  test("refreshes tracked SonarQube duplications without relying on returned ordinary issues", async () => {
    const server = "https://sonar.example/context/";
    const project = "project";
    const branch = "feature/cleanup";
    const scope = `${server}#${project}`;
    const tracked = {
      ...finding,
      id: "dup-project-src/example.ts",
      rule: "sonarqube:duplicated_lines",
      url: `${server}project/issues?id=project`,
      resolved: false,
    };
    await importScanningFindings(config, repository, "sonarqube", scope, [tracked], "file", { branch });
    const stored = await getTrackedSonarDuplications(repository, server, project, "file", branch);
    assert.strictEqual(stored.length, 1);
    assert.strictEqual(stored[0].id, tracked.id);
    assert.deepStrictEqual(await getTrackedSonarDuplications(repository, server, project, "file", "main"), []);

    let duplicationResponse: unknown;
    const request = async (url: URL) => {
      if (url.pathname.endsWith("/issues/search")) return { issues: [], paging: { total: 0 } };
      if (url.pathname.endsWith("/project_branches/list")) return {};
      assert.strictEqual(url.pathname, "/context/api/duplications/show");
      assert.strictEqual(url.searchParams.get("key"), "project:src/example.ts");
      assert.strictEqual(url.searchParams.get("branch"), branch);
      if (duplicationResponse instanceof Error) throw duplicationResponse;
      return duplicationResponse;
    };
    for (const [response, expected] of [
      [{ duplications: [{ blocks: [{ from: 1, size: 10, _ref: "1" }] }] }, false],
      [new Error("SonarQube request failed"), undefined],
      [{ errors: [{ msg: "Not authorized" }] }, undefined],
      [{}, true],
      [{ files: {} }, true],
      [{ duplications: [] }, true],
    ] as const) {
      duplicationResponse = response;
      const scan = await fetchSonarQube(server, project, "", request, { branch, trackedDuplications: stored });
      assert.strictEqual(scan.findings.length, expected === undefined ? 0 : 1);
      assert.strictEqual(scan.findings[0]?.resolved, expected);
      const result = await importScanningFindings(config, repository, "sonarqube", scope, scan.findings, "file", { branch });
      // A resolved duplication clears the group; open/unknown responses do not.
      // Once completed, further resolved refreshes are no-ops.
      const before = result.outcomes[0].lifecycle.before;
      assert.strictEqual(
        result.autoCompleted,
        expected === true && before !== "completed" ? 1 : 0,
      );
      const todo = repository.getTodos()[0];
      assert.strictEqual(
        todo.frontmatter.scan_review_required,
        expected !== true,
      );
      const content = await readText(todo.uri);
      assert.match(content, expected === true
        ? /- \[x\] \[dup-project-src\/example.ts\]/
        : /- \[ \] \[dup-project-src\/example.ts\]/);
      if (expected === undefined) assert.match(content, /1 unknown/);
    }
  });

  test("keeps scanner todo status when some findings are resolved and some remain open", async () => {
    const findings = [finding, { ...finding, id: "43", rule: "js/second", path: "src/example.ts" }];
    await importScanningFindings(config, repository, "codeql", "owner/repo", findings, "file");
    assert.strictEqual(repository.getTodos().length, 1);
    const todo = repository.getTodos()[0];
    assert.strictEqual(todo.status, "pending");

    // Re-import with only the first finding resolved; the second remains open.
    const result = await importScanningFindings(
      config,
      repository,
      "codeql",
      "owner/repo",
      [
        { ...finding, resolved: true },
        { ...finding, id: "43", rule: "js/second" },
      ],
      "file",
    );
    assert.strictEqual(result.autoCompleted, 0);
    assert.strictEqual(result.refreshed, 1);

    await repository.refresh();
    const unchanged = repository.getTodos().find((t) => t.id === todo.id);
    assert.ok(unchanged);
    assert.strictEqual(unchanged.status, "pending");
    assert.strictEqual(unchanged.folder, "code-scanning/codeql");

    const content = await readText(unchanged.uri);
    assert.match(content, /^status: pending$/m);
    assert.match(content, /scan_identity:/);
    assert.match(content, /<!-- agendo:scan-evidence:start -->/);
    assert.match(content, /<!-- agendo:scan-evidence:end -->/);
  });

  test("does not auto-complete when findings are unchanged (no fixed findings)", async () => {
    await importScanningFindings(config, repository, "codeql", "owner/repo", [finding], "finding");
    assert.strictEqual(repository.getTodos().length, 1);
    const todo = repository.getTodos()[0];
    assert.strictEqual(todo.status, "pending");

    const result = await importScanningFindings(
      config,
      repository,
      "codeql",
      "owner/repo",
      [finding],
      "finding",
    );
    assert.strictEqual(result.autoCompleted, 0);
    assert.strictEqual(result.refreshed, 1);

    await repository.refresh();
    const unchanged = repository.getTodos().find((t) => t.id === todo.id);
    assert.ok(unchanged);
    assert.strictEqual(unchanged.status, "pending");
    assert.strictEqual(unchanged.folder, "code-scanning/codeql");

    const content = await readText(unchanged.uri);
    assert.match(content, /^status: pending$/m);
    assert.match(content, /scan_identity:/);
    assert.match(content, /<!-- agendo:scan-evidence:start -->/);
    assert.match(content, /<!-- agendo:scan-evidence:end -->/);
  });

  test("byte-identical active refresh counts as refreshed but performs no write", async () => {
    await importScanningFindings(config, repository, "codeql", "owner/repo", [finding], "finding");
    const uri = repository.getTodos()[0].uri;
    const before = await readText(uri);
    const { line, ...fields } = finding;
    let writing = 0;
    const result = await importScanningFindings(
      config,
      repository,
      "codeql",
      "owner/repo",
      [{ line, ...fields }],
      "finding",
      { onWriting: () => writing++ },
    );
    assert.strictEqual(result.refreshed, 1);
    assert.strictEqual(result.updated, 0);
    assert.strictEqual(writing, 0, "a no-op refresh must not trigger onWriting");
    assert.strictEqual(await readText(uri), before);
    await repository.refresh();
    const todo = repository.getTodos()[0];
    assert.ok(todo);
    assert.strictEqual(todo.status, "pending");
  });

  test("unchanged scanner results still reconcile a changed finding checkbox", async () => {
    await importScanningFindings(config, repository, "codeql", "owner/repo", [finding]);
    const { uri } = repository.getTodos()[0];
    const unchecked = `- [ ] [${finding.id}]`;
    const checked = `- [x] [${finding.id}]`;
    const original = await readText(uri);
    assert.ok(original.includes(unchecked));
    await fs.writeFile(uri.fsPath, original.replace(unchecked, checked));

    const result = await importScanningFindings(config, repository, "codeql", "owner/repo", [finding]);

    assert.strictEqual(result.updated, 1);
    assert.ok((await readText(uri)).includes(unchecked));
  });

  test("FOSSA package grouping creates package-specific todos and persists the exact revision", async () => {
    const findings = [
      { ...fossaFinding, id: "vulnerability:101" },
      {
        ...fossaFinding,
        id: "vulnerability:102",
        rule: "npm:outdated-dependency",
        message: "hono is outdated.",
        path: "npm:hono@4.13.21",
        url: "https://app.fossa.com/issues/vulnerability/102",
      },
    ];
    const result = await importScanningFindings(
      config,
      repository,
      "fossa",
      FOSSA_SCOPE,
      findings,
      "package",
      { revision: "abc123def456" },
    );
    assertImportCounts(result, { created: 2, updated: 0 });
    assert.strictEqual(repository.getMaxId("fossa"), 2);
    const todos = repository.getTodos();
    assert.ok(todos.every((todo) => todo.folder === "code-scanning/fossa"));
    assert.ok(todos.every((todo) => todo.id.startsWith("fossa-")));
    assert.deepStrictEqual(
      todos.map((todo) => todo.frontmatter.scan_target).sort(),
      ["npm:hono", "npm:lodash"],
    );
    for (const todo of todos) {
      assert.strictEqual(todo.frontmatter.scan_source, "fossa");
      assert.strictEqual(todo.frontmatter.scan_grouping, "package");
      assert.strictEqual(todo.frontmatter.scan_scope, FOSSA_SCOPE);
      assert.strictEqual(todo.frontmatter.scan_revision, "abc123def456");
      const content = await readText(todo.uri);
      assert.match(content, /scan_revision: "abc123def456"/);
      assert.match(content, /scan_source: fossa/);
      assert.match(content, /scan_grouping: package/);
      assert.ok(!/scan_branch:/.test(content), "FOSSA imports do not persist a scanner branch");
    }
    // A repeat import at the same revision is a no-op refresh.
    assertImportCounts(
      await importScanningFindings(
        config,
        repository,
        "fossa",
        FOSSA_SCOPE,
        findings,
        "package",
        { revision: "abc123def456" },
      ),
      { created: 0, updated: 0 },
    );
  });

  test("FOSSA refresh reconciles revision A to revision B in place without duplicating the todo", async () => {
    const findingsA = [{ ...fossaFinding, id: "vulnerability:101" }];
    await importScanningFindings(
      config,
      repository,
      "fossa",
      FOSSA_SCOPE,
      findingsA,
      "package",
      { revision: "rev-a" },
    );
    assert.strictEqual(repository.getTodos().length, 1);
    const original = repository.getTodos()[0];
    assert.strictEqual(original.id, "fossa-001");
    assert.strictEqual(original.frontmatter.scan_revision, "rev-a");
    assert.match(await readText(original.uri), /"revision":"rev-a"/);

    // Scanner identity intentionally excludes revision, so this refresh must
    // reconcile the existing todo instead of creating a second one.
    const result = await importScanningFindings(
      config,
      repository,
      "fossa",
      FOSSA_SCOPE,
      [{ ...fossaFinding, id: "vulnerability:101", message: "Updated at revision B." }],
      "package",
      { revision: "rev-b" },
    );
    assert.strictEqual(result.created, 0, "a second todo was created for the new revision");
    assert.strictEqual(result.refreshed, 1);
    assert.strictEqual(result.changes.changed, 1);
    assert.strictEqual(repository.getTodos().length, 1, "todo count grew after the revision change");
    assert.strictEqual(repository.getMaxId("fossa"), 1);

    const updated = repository.getTodos()[0];
    assert.strictEqual(updated.id, "fossa-001");
    assert.strictEqual(updated.uri.toString(), original.uri.toString(), "todo file moved on refresh");
    assert.strictEqual(
      updated.frontmatter.scan_revision,
      "rev-b",
      "stale revision A provenance was retained after refresh",
    );

    const content = await readText(updated.uri);
    assert.match(content, /scan_revision: "rev-b"/);
    assert.doesNotMatch(content, /scan_revision: "rev-a"/);
    // The embedded snapshot must carry revision B; a mismatch with the
    // frontmatter provenance is rejected on the next read.
    assert.match(content, /"revision":"rev-b"/);
    assert.doesNotMatch(content, /"revision":"rev-a"/);
    assert.match(content, /Updated at revision B\./);
  });

  test("ignored FOSSA findings stay reviewable and are never auto-completed", async () => {
    const ignored: ScanningFinding = {
      ...fossaFinding,
      id: "licensing:7",
      rule: "npm:license-compatibility",
      message: "Ignored in FOSSA: GPL dependency accepted by policy.",
      path: "npm:gpl-pkg@1.0.0",
      url: "https://app.fossa.com/issues/licensing/7",
    };
    await importScanningFindings(config, repository, "fossa", FOSSA_SCOPE, [ignored], "finding", {
      revision: "abc123",
    });
    const todo = repository.getTodos()[0];
    assert.strictEqual(todo.status, "pending");
    assert.strictEqual(todo.frontmatter.scan_review_required, true);
    const initial = await readText(todo.uri);
    assert.match(initial, /Ignored in FOSSA/);
    assert.match(initial, /- \[ \] \[licensing:7\]/);
    assert.match(initial, /Scanner findings: 0 resolved, 0 open, 1 unknown/);

    // The user checks the review and verification criteria by hand; an ignored
    // finding is still "unknown", so the todo must not auto-complete.
    const verified = initial
      .replace("- [ ] Review each finding", "- [x] Review each finding")
      .replace("- [ ] Verify changes", "- [x] Verify changes");
    await vscode.workspace.fs.writeFile(todo.uri, Buffer.from(verified, "utf8"));

    const result = await importScanningFindings(
      config,
      repository,
      "fossa",
      FOSSA_SCOPE,
      [ignored],
      "finding",
      { revision: "abc123" },
    );
    assert.strictEqual(result.autoCompleted, 0);
    await repository.refresh();
    const unchanged = repository.getTodos().find((t) => t.id === todo.id);
    assert.ok(unchanged);
    assert.strictEqual(unchanged.status, "pending");
    assert.strictEqual(unchanged.frontmatter.scan_review_required, true);
    const content = await readText(unchanged.uri);
    assert.match(content, /^status: pending$/m);
    assert.match(content, /Ignored in FOSSA/);
    assert.match(content, /- \[ \] \[licensing:7\]/);
    assert.match(content, /1 unknown/);
  });

  test("FOSSA imports reject missing or malformed revisions before writing", async () => {
    for (const revision of [undefined, "", "   ", "abc\r\ndef"]) {
      await assert.rejects(
        importScanningFindings(config, repository, "fossa", FOSSA_SCOPE, [fossaFinding], "package", {
          revision,
        }),
        /exact, valid scanner revision is required for FOSSA imports/,
      );
    }
    assert.strictEqual(repository.getTodos().length, 0);
    assert.deepStrictEqual(await fs.readdir(root.fsPath), []);

    // Package grouping is FOSSA-only.
    await assert.rejects(
      importScanningFindings(config, repository, "codeql", "owner/repo", [finding], "package"),
      /Package grouping is only supported for FOSSA findings/,
    );
    assert.deepStrictEqual(await fs.readdir(root.fsPath), []);
  });

  test("scanner import validation reports the first failed check", async () => {
    // Grouping is checked before the workspace root, even when no root is open.
    const emptyConfig = new ScanningConfig(undefined as unknown as vscode.Uri);
    await assert.rejects(
      importScanningFindings(emptyConfig, repository, "codeql", "owner/repo", [finding], "bogus" as never),
      /Choose a supported scanner import grouping/,
    );
    // Without a root, the workspace error comes before source/scope checks.
    await assert.rejects(
      importScanningFindings(emptyConfig, repository, "bad-source" as never, "", []),
      /Open a workspace before importing code-scanning todos/,
    );
    // A valid root surfaces the source/scope error.
    await assert.rejects(
      importScanningFindings(config, repository, "bad-source" as never, "owner/repo", []),
      /Invalid scanner source or scope/,
    );
    // Branch and revision errors are independent of source validity.
    await assert.rejects(
      importScanningFindings(config, repository, "codeql", "owner/repo", [finding], "file", { branch: "" }),
      /Invalid scanner branch/,
    );
    await assert.rejects(
      importScanningFindings(config, repository, "codeql", "owner/repo", [finding], "file", { revision: "x\r\ny" }),
      /Invalid scanner revision/,
    );
    assert.strictEqual(repository.getTodos().length, 0);
  });

  // --- Scan clearance gate integration tests ---

  const FOSSA_SCAN: {
    scanId: string;
    scanType: string;
    scannedAt: string;
    revision: string;
  } = {
    scanId: "137456517",
    scanType: "project",
    scannedAt: "2026-12-14T06:17:56.433Z",
    revision: "abc123def456",
  };

  const TWO_FINDINGS = [
    { ...fossaFinding, id: "vulnerability:101" },
    {
      ...fossaFinding,
      id: "vulnerability:102",
      rule: "npm:outdated-dependency",
      message: "hono is outdated.",
      path: "npm:hono@4.13.21",
      url: "https://app.fossa.com/issues/vulnerability/102",
    },
  ];

  test("FOSSA absence-based clearance requires a verified full-project scan", async () => {
    // First import: both findings present with valid scan evidence.
    await importScanningFindings(config, repository, "fossa", FOSSA_SCOPE, TWO_FINDINGS, "finding", {
      revision: "abc123def456",
      scan: FOSSA_SCAN,
    });
    assert.strictEqual(repository.getTodos().length, 2);

    // Second import: finding 102 is missing; a strictly newer scan (different
    // id, later scan time) establishes freshness, so absence clears it.
    const newerScan = {
      ...FOSSA_SCAN,
      scanId: "137456518",
      scannedAt: "2026-12-14T07:17:56.433Z",
    };
    const second = await importScanningFindings(
      config, repository, "fossa", FOSSA_SCOPE, [TWO_FINDINGS[0]], "finding",
      { revision: "abc123def456", scan: newerScan },
    );
    const totalCleared = second.outcomes.reduce((sum, o) => sum + o.findingCounts.clearedByAbsence, 0);
    assert.strictEqual(totalCleared, 1, "expected exactly one finding cleared by absence");
    assert.strictEqual(second.outcomes.find(o => o.findingCounts.clearedByAbsence === 1)?.findingCounts.unknown, 0);
  });

  test("FOSSA stale scan does not clear findings by absence", async () => {
    const staleScan = {
      ...FOSSA_SCAN,
      scanId: "137456516",
      scannedAt: "2026-12-13T06:17:56.433Z",
    };
    // First import with valid scan.
    await importScanningFindings(config, repository, "fossa", FOSSA_SCOPE, TWO_FINDINGS, "finding", {
      revision: "abc123def456",
      scan: FOSSA_SCAN,
    });

    // Second import with stale scan (older scannedAt).
    const second = await importScanningFindings(
      config, repository, "fossa", FOSSA_SCOPE, [TWO_FINDINGS[0]], "finding",
      { revision: "abc123def456", scan: staleScan },
    );
    const totalCleared = second.outcomes.reduce((sum, o) => sum + o.findingCounts.clearedByAbsence, 0);
    assert.strictEqual(totalCleared, 0, "stale scan must not clear by absence");
  });

  test("FOSSA import without scan evidence does not clear by absence", async () => {
    // First import with valid scan.
    await importScanningFindings(config, repository, "fossa", FOSSA_SCOPE, TWO_FINDINGS, "finding", {
      revision: "abc123def456",
      scan: FOSSA_SCAN,
    });

    // Second import with no scan evidence at all.
    const second = await importScanningFindings(
      config, repository, "fossa", FOSSA_SCOPE, [TWO_FINDINGS[0]], "finding",
      { revision: "abc123def456" },
    );
    const totalCleared = second.outcomes.reduce((sum, o) => sum + o.findingCounts.clearedByAbsence, 0);
    assert.strictEqual(totalCleared, 0, "no scan evidence must not clear by absence");
  });

  test("FOSSA repeat import of the same scan preserves established clearance state", async () => {
    // First import: both findings present under a verified scan (gate open).
    await importScanningFindings(config, repository, "fossa", FOSSA_SCOPE, TWO_FINDINGS, "finding", {
      revision: "abc123def456",
      scan: FOSSA_SCAN,
    });

    // Second import: finding 102 missing, newer scan (open gate) clears it.
    const newerScan = {
      ...FOSSA_SCAN,
      scanId: "137456518",
      scannedAt: "2026-12-14T07:17:56.433Z",
    };
    const second = await importScanningFindings(
      config, repository, "fossa", FOSSA_SCOPE, [TWO_FINDINGS[0]], "finding",
      { revision: "abc123def456", scan: newerScan },
    );
    const clearedSecond = second.outcomes.reduce((sum, o) => sum + o.findingCounts.clearedByAbsence, 0);
    assert.strictEqual(clearedSecond, 1, "newer scan clears the missing finding");

    // Third import: same pinned scan (preserved gate). The clearance
    // established by the newer scan is kept; nothing is newly cleared.
    const third = await importScanningFindings(
      config, repository, "fossa", FOSSA_SCOPE, [TWO_FINDINGS[0]], "finding",
      { revision: "abc123def456", scan: newerScan },
    );
    const clearedThird = third.outcomes.reduce((sum, o) => sum + o.findingCounts.clearedByAbsence, 0);
    assert.strictEqual(clearedThird, 1, "established clearance is preserved on same-scan repeat");
  });

  test("FOSSA legacy todo without snapshot does not clear by absence", async () => {
    // First import creates the todo with a snapshot.
    await importScanningFindings(config, repository, "fossa", FOSSA_SCOPE, TWO_FINDINGS, "finding", {
      revision: "abc123def456",
      scan: FOSSA_SCAN,
    });

    // Simulate a legacy todo: strip the snapshot block (older imports had none).
    const todo = repository.getTodos()[0];
    const content = await readText(todo.uri);
    const stripped = content.replace(/<!-- agendo:scan-snapshot\n[\s\S]*?\n-->/, "");
    await vscode.workspace.fs.writeFile(todo.uri, Buffer.from(stripped, "utf8"));
    await repository.refresh();

    // Second import: finding 102 missing, valid scan evidence. The todo exists
    // but has no prior snapshot, so the gate must stay closed.
    const second = await importScanningFindings(
      config, repository, "fossa", FOSSA_SCOPE, [TWO_FINDINGS[0]], "finding",
      { revision: "abc123def456", scan: FOSSA_SCAN },
    );
    const totalCleared = second.outcomes.reduce((sum, o) => sum + o.findingCounts.clearedByAbsence, 0);
    assert.strictEqual(totalCleared, 0, "legacy todo without snapshot must not clear by absence");
  });

  test("FOSSA incomplete scan (202) forces gate closed even with valid scan evidence", async () => {
    // First import: both findings present with valid scan (gate open).
    await importScanningFindings(config, repository, "fossa", FOSSA_SCOPE, TWO_FINDINGS, "finding", {
      revision: "abc123def456",
      scan: FOSSA_SCAN,
    });

    // Second import: finding 102 missing, newer scan, but incomplete (202 from
    // one category). The gate must force closed regardless of scan validity.
    const newerScan = { ...FOSSA_SCAN, scanId: "137456518", scannedAt: "2026-12-14T07:17:56.433Z" };
    const second = await importScanningFindings(
      config, repository, "fossa", FOSSA_SCOPE, [TWO_FINDINGS[0]], "finding",
      { revision: "abc123def456", scan: newerScan, incomplete: true },
    );
    const totalCleared = second.outcomes.reduce((sum, o) => sum + o.findingCounts.clearedByAbsence, 0);
    assert.strictEqual(totalCleared, 0, "incomplete scan must not clear by absence");
  });

  test("incomplete FOSSA scan does not auto-backlog returned ignored findings", async () => {
    const ignored: ScanningFinding = {
      ...finding,
      id: "fossa-ignored",
      ignored: true,
    };
    const result = await importScanningFindings(
      config,
      repository,
      "fossa",
      FOSSA_SCOPE,
      [ignored],
      "finding",
      { revision: "abc123def456", incomplete: true },
    );
    assert.strictEqual(result.outcomes[0].lifecycle.after, "pending");
    assert.strictEqual(result.autoBacklogged, 0);
  });

  test("incomplete single-lane FOSSA import cannot auto-complete", async () => {
    // The scanner returned only resolved findings, but the scan was incomplete
    // (HTTP 202 from one category). A partial result cannot prove clearance, so
    // the todo must stay pending and the incompleteness must survive in the
    // stored lane record.
    const resolvedOnly: ScanningFinding = { ...fossaFinding, resolved: true };
    const first = await importScanningFindings(
      config, repository, "fossa", FOSSA_SCOPE, [resolvedOnly], "package",
      { revision: "abc123def456" },
    );
    assert.strictEqual(first.outcomes[0].lifecycle.after, "pending");
    const second = await importScanningFindings(
      config, repository, "fossa", FOSSA_SCOPE, [resolvedOnly], "package",
      { revision: "abc123def456", incomplete: true },
    );
    assert.strictEqual(
      second.outcomes[0].completionEligible,
      false,
      "an incomplete scan cannot establish completion",
    );
    assert.strictEqual(second.outcomes[0].findingCounts.unknown, 1);
    assert.strictEqual(second.outcomes[0].lifecycle.after, "pending");
    assert.strictEqual(second.autoCompleted, 0);
    await repository.refresh();
    const content = await readText(repository.getTodos()[0].uri);
    assert.match(content, /"incomplete":true/, "the incomplete flag must persist");
  });

  test("FOSSA different-revision scan opens gate as new baseline", async () => {
    // First import at revision A with valid scan.
    await importScanningFindings(config, repository, "fossa", FOSSA_SCOPE, TWO_FINDINGS, "finding", {
      revision: "abc123def456",
      scan: FOSSA_SCAN,
    });

    // Second import at a different revision (simulating a new commit). The
    // prior scan is not comparable across revisions; the current scan
    // establishes a new baseline.
    const newRevision = "def456abc123";
    const newScan = { ...FOSSA_SCAN, revision: newRevision };
    const second = await importScanningFindings(
      config, repository, "fossa", FOSSA_SCOPE, [TWO_FINDINGS[0]], "finding",
      { revision: newRevision, scan: newScan },
    );
    const totalCleared = second.outcomes.reduce((sum, o) => sum + o.findingCounts.clearedByAbsence, 0);
    assert.strictEqual(totalCleared, 1, "different revision establishes new baseline and clears");
  });

  test("FOSSA revision change without valid scan evidence does not clear by absence", async () => {
    // First import at revision A with valid scan evidence.
    await importScanningFindings(config, repository, "fossa", FOSSA_SCOPE, TWO_FINDINGS, "finding", {
      revision: "abc123def456",
      scan: FOSSA_SCAN,
    });

    // Second import at a different revision but with NO scan evidence: the scan
    // lookup failed and both FOSSA callers continue anyway. The revision change
    // alone must not open the absence-clearance gate.
    const newRevision = "def456abc123";
    const second = await importScanningFindings(
      config, repository, "fossa", FOSSA_SCOPE, [TWO_FINDINGS[0]], "finding",
      { revision: newRevision },
    );
    const secondCleared = second.outcomes.reduce((sum, o) => sum + o.findingCounts.clearedByAbsence, 0);
    assert.strictEqual(secondCleared, 0, "revision change without scan evidence must not clear by absence");

    // With valid evidence for the new revision the gate opens and clearance is
    // established normally.
    const third = await importScanningFindings(
      config, repository, "fossa", FOSSA_SCOPE, [TWO_FINDINGS[0]], "finding",
      {
        revision: newRevision,
        scan: { ...FOSSA_SCAN, revision: newRevision, scanId: "137456518", scannedAt: "2026-12-14T07:17:56.433Z" },
      },
    );
    const thirdCleared = third.outcomes.reduce((sum, o) => sum + o.findingCounts.clearedByAbsence, 0);
    assert.strictEqual(thirdCleared, 1, "valid evidence for the new revision opens the gate");
  });

  test("FOSSA baseline scan is persisted even when gate is closed", async () => {
    // First import without scan evidence (gate closed, no scanEvidence).
    await importScanningFindings(config, repository, "fossa", FOSSA_SCOPE, TWO_FINDINGS, "finding", {
      revision: "abc123def456",
    });

    // Second import with valid scan but same revision and no prior scan time.
    // The gate stays closed (unknown prior time), but the scan is persisted
    // as baseline for future comparison.
    const second = await importScanningFindings(
      config, repository, "fossa", FOSSA_SCOPE, [TWO_FINDINGS[0]], "finding",
      { revision: "abc123def456", scan: FOSSA_SCAN },
    );
    const totalCleared = second.outcomes.reduce((sum, o) => sum + o.findingCounts.clearedByAbsence, 0);
    assert.strictEqual(totalCleared, 0, "unknown prior time must not clear by absence");

    // Third import with a newer scan: now the baseline exists and can be
    // compared, so the gate opens.
    const newerScan = { ...FOSSA_SCAN, scanId: "137456518", scannedAt: "2026-12-14T07:17:56.433Z" };
    const third = await importScanningFindings(
      config, repository, "fossa", FOSSA_SCOPE, [TWO_FINDINGS[0]], "finding",
      { revision: "abc123def456", scan: newerScan },
    );
    const clearedThird = third.outcomes.reduce((sum, o) => sum + o.findingCounts.clearedByAbsence, 0);
    assert.strictEqual(clearedThird, 1, "baseline scan enables future comparison");
  });

  test("newer scan establishing absence clearance updates Work Log despite no finding changes", async () => {
    // First import: both findings present under a verified scan (gate open).
    await importScanningFindings(config, repository, "fossa", FOSSA_SCOPE, TWO_FINDINGS, "finding", {
      revision: "abc123def456",
      scan: FOSSA_SCAN,
    });

    // Second import: finding 102 missing, same scan (preserved gate). 102 is
    // not cleared because no prior clearance exists. The finding-level
    // notReturned change already forces a Work Log update here.
    await importScanningFindings(
      config, repository, "fossa", FOSSA_SCOPE, [TWO_FINDINGS[0]], "finding",
      { revision: "abc123def456", scan: FOSSA_SCAN },
    );

    // Third import: finding 102 still missing, but a strictly newer scan now
    // opens the gate and clears 102 by absence. No finding-level counters
    // change (102 was already not returned); only the clearedIds set changes.
    // The Work Log must still update — this is a material lifecycle change,
    // not an evidence-only refresh.
    const newerScan = { ...FOSSA_SCAN, scanId: "137456518", scannedAt: "2026-12-14T07:17:56.433Z" };
    const third = await importScanningFindings(
      config, repository, "fossa", FOSSA_SCOPE, [TWO_FINDINGS[0]], "finding",
      { revision: "abc123def456", scan: newerScan },
    );
    const clearedThird = third.outcomes.reduce((sum, o) => sum + o.findingCounts.clearedByAbsence, 0);
    assert.strictEqual(clearedThird, 1, "newer scan clears the missing finding by absence");

    // Count Work Log entries across all FOSSA todos. Without the clearance
    // guard the third refresh would be suppressed as evidence-only, leaving
    // only the entries from the first two imports.
    const todos = repository.getTodos();
    let entries = 0;
    for (const todo of todos) {
      const content = await readText(todo.uri);
      entries += content.match(/### .* - Scanner import/g)?.length ?? 0;
    }
    assert.strictEqual(
      entries,
      4,
      "clearance-establishing refresh must append a Work Log entry, not be suppressed as evidence-only",
    );
  });

  // --- Explicit ignored disposition and auto-backlog ---

  const ignoredCodeqlFinding: ScanningFinding = { ...finding, id: "99", rule: "js/ignored-rule", ignored: true };

  test("SonarQube FALSE_POSITIVE, ACCEPTED, and WONTFIX map to ignored, not resolved", async () => {
    const makeIssue = (key: string, status: Record<string, unknown>) => ({
      key,
      rule: "ts:S1",
      severity: "MAJOR",
      message: "Issue",
      component: `project:src/${key}.ts`,
      ...status,
    });
    const issues = [
      makeIssue("fp", { issueStatus: "FALSE_POSITIVE" }),
      makeIssue("acc", { issueStatus: "ACCEPTED" }),
      makeIssue("wont", { resolution: "WONTFIX" }),
    ];
    const request = async (url: URL) => {
      if (url.pathname.endsWith("/issues/search")) return { issues, paging: { total: issues.length } };
      if (url.pathname.endsWith("/rules/show")) return { rule: { key: "ts:S1", name: "Rule" } };
      return {};
    };
    const scan = await fetchSonarQube("https://sonar.example", "project", "", request);
    assert.deepStrictEqual(
      scan.findings.map(({ resolved, ignored }) => [resolved, ignored]),
      [
        [undefined, true],
        [undefined, true],
        [undefined, true],
      ],
    );
    // An all-ignored Sonar group backlogs on creation; it never auto-completes.
    const imported = await importScanningFindings(config, repository, "sonarqube", scan.scope, scan.findings);
    assert.strictEqual(imported.created, 3);
    assert.strictEqual(imported.autoCompleted, 0);
    assert.strictEqual(repository.getTodos().length, 3);
    for (const todo of repository.getTodos()) {
      assert.strictEqual(todo.status, "backlogged");
      assert.ok(todo.folder.endsWith("/later"));
      assert.ok(todo.fileName.includes("-backlogged-"));
      const content = await readText(todo.uri);
      assert.match(content, /^status: backlogged$/m);
      assert.match(content, /All outstanding findings have scanner-reported ignored disposition\./);
      assert.match(content, /- \[ \] \[\w+\].*\(ignored\)/);
    }
  });

  test("legacy Sonar payload with a terminal status and an ignored resolution maps to ignored", async () => {
    const makeIssue = (key: string, status: Record<string, unknown>) => ({
      key,
      rule: "ts:S1",
      severity: "MAJOR",
      message: "Issue",
      component: `project:src/${key}.ts`,
      ...status,
    });
    const issues = [
      // Legacy payloads encode an explicit ignore as a terminal status plus a
      // WONTFIX/FALSE_POSITIVE resolution. The resolution is authoritative.
      makeIssue("legacy-wontfix", { status: "RESOLVED", resolution: "WONTFIX" }),
      makeIssue("legacy-false-positive", { status: "CLOSED", resolution: "FALSE_POSITIVE" }),
      makeIssue("legacy-accepted", { status: "RESOLVED", resolution: "ACCEPTED" }),
      makeIssue("legacy-resolved-boolean", { resolved: true, resolution: "WONTFIX" }),
      makeIssue("legacy-open-boolean", { resolved: false, resolution: "FALSE_POSITIVE" }),
      // A genuine fix stays resolved.
      makeIssue("legacy-fixed", { status: "RESOLVED", resolution: "FIXED" }),
      // The modern issueStatus field wins over conflicting legacy fields.
      makeIssue("modern-override", { issueStatus: "OPEN", status: "RESOLVED", resolution: "WONTFIX" }),
    ];
    const request = async (url: URL) => {
      if (url.pathname.endsWith("/issues/search")) return { issues, paging: { total: issues.length } };
      if (url.pathname.endsWith("/rules/show")) return { rule: { key: "ts:S1", name: "Rule" } };
      return {};
    };
    const scan = await fetchSonarQube("https://sonar.example", "project", "", request);
    assert.deepStrictEqual(
      scan.findings.map(({ resolved, ignored }) => [resolved, ignored]),
      [
        [undefined, true],
        [undefined, true],
        [undefined, true],
        [undefined, true],
        [undefined, true],
        [true, undefined],
        [false, undefined],
      ],
    );
  });

  test("modern issueStatus never falls back to legacy fields, and the legacy resolved flag outranks resolved resolutions", async () => {
    const makeIssue = (key: string, status: Record<string, unknown>) => ({
      key,
      rule: "ts:S1",
      severity: "MAJOR",
      message: "Issue",
      component: `project:src/${key}.ts`,
      ...status,
    });
    const issues = [
      // An unrecognized modern status yields no disposition; it does not fall
      // through to the conflicting legacy fields.
      makeIssue("modern-unknown", { issueStatus: "UNKNOWN_STATE", status: "RESOLVED", resolution: "FIXED" }),
      // The explicit legacy `resolved` flag outranks a resolved resolution
      // such as FIXED, in either boolean or string form.
      makeIssue("legacy-flag-true", { resolution: "FIXED", resolved: "true" }),
      makeIssue("legacy-flag-false", { resolution: "FIXED", resolved: "false" }),
      // A legacy status token outside the known sets yields no disposition.
      makeIssue("legacy-status-unknown", { status: "MYSTERY" }),
    ];
    const request = async (url: URL) => {
      if (url.pathname.endsWith("/issues/search")) return { issues, paging: { total: issues.length } };
      if (url.pathname.endsWith("/rules/show")) return { rule: { key: "ts:S1", name: "Rule" } };
      return {};
    };
    const scan = await fetchSonarQube("https://sonar.example", "project", "", request);
    assert.deepStrictEqual(
      scan.findings.map(({ resolved, ignored }) => [resolved, ignored]),
      [
        [undefined, undefined],
        [true, undefined],
        [false, undefined],
        [undefined, undefined],
      ],
    );
  });

  test("all-ignored group auto-backlogs with a durable reason recorded once", async () => {
    const first = await importScanningFindings(config, repository, "codeql", "owner/repo", [ignoredCodeqlFinding]);
    assert.strictEqual(first.created, 1);
    assert.strictEqual(first.autoBacklogged, 0, "creation is not a backlog transition");
    const outcome = first.outcomes[0];
    assert.strictEqual(outcome.lifecycle.after, "backlogged");
    assert.deepStrictEqual(outcome.findingCounts, {
      resolved: 0,
      ignored: 1,
      open: 0,
      unknown: 0,
      clearedByAbsence: 0,
    });
    const todo = repository.getTodos()[0];
    assert.strictEqual(todo.status, "backlogged");
    assert.strictEqual(todo.folder, "code-scanning/codeql/later");
    assert.ok(todo.fileName.includes("-backlogged-"));
    let content = await readText(todo.uri);
    assert.match(content, /^status: backlogged$/m);
    assert.match(content, /All outstanding findings have scanner-reported ignored disposition\./);
    assert.match(content, /- \[ \] \[99\].*\(ignored\)/);

    // Repeat of the same ignored import is a true no-op: no rewrite, no
    // duplicated backlog reason.
    const second = await importScanningFindings(config, repository, "codeql", "owner/repo", [ignoredCodeqlFinding]);
    assert.strictEqual(second.outcomes[0].lifecycle.action, "refreshed");
    assert.strictEqual(second.outcomes[0].lifecycle.before, "backlogged");
    assert.strictEqual(second.outcomes[0].lifecycle.after, "backlogged");
    assert.strictEqual(second.autoBacklogged, 0);
    content = await readText(todo.uri);
    assert.strictEqual(
      content.match(/All outstanding findings have scanner-reported ignored disposition\./g)?.length,
      1,
      "backlog reason must be recorded exactly once",
    );
  });

  test("ignored findings alongside an open or unknown finding keep the todo active", async () => {
    // An open finding blocks the backlog; the todo stays in its source folder.
    const withOpen = await importScanningFindings(config, repository, "codeql", "owner/repo", [
      ignoredCodeqlFinding,
      { ...finding, id: "100", rule: "js/other", resolved: false },
    ]);
    assert.strictEqual(withOpen.autoBacklogged, 0);
    assert.strictEqual(withOpen.outcomes[0].findingCounts.ignored, 1);
    assert.strictEqual(withOpen.outcomes[0].findingCounts.open, 1);
    let todo = repository.getTodos()[0];
    assert.strictEqual(todo.status, "pending");
    assert.ok(todo.folder === "code-scanning/codeql");

    // An unknown finding blocks the backlog too.
    const withUnknown = await importScanningFindings(config, repository, "codeql", "owner/repo", [
      ignoredCodeqlFinding,
      { ...finding, id: "101", rule: "js/unknown", resolved: undefined },
    ]);
    assert.strictEqual(withUnknown.autoBacklogged, 0);
    assert.strictEqual(withUnknown.outcomes[0].findingCounts.unknown, 1);
    todo = repository.getTodos()[0];
    assert.strictEqual(todo.status, "pending");
    assert.ok(todo.folder === "code-scanning/codeql");
  });

  test("backlogged todo reopens to pending when an explicitly open finding appears", async () => {
    await importScanningFindings(config, repository, "codeql", "owner/repo", [ignoredCodeqlFinding]);
    let todo = repository.getTodos()[0];
    assert.strictEqual(todo.status, "backlogged");

    const result = await importScanningFindings(config, repository, "codeql", "owner/repo", [
      { ...finding, resolved: false },
    ]);
    assert.strictEqual(result.outcomes[0].lifecycle.before, "backlogged");
    assert.strictEqual(result.outcomes[0].lifecycle.after, "pending");
    assert.strictEqual(result.outcomes[0].lifecycle.action, "updated");
    await repository.refresh();
    todo = repository.getTodos()[0];
    assert.strictEqual(todo.status, "pending");
    assert.strictEqual(todo.folder, "code-scanning/codeql");
    const content = await readText(todo.uri);
    assert.match(content, /Verify the remaining findings against the scanner/);
  });

  test("backlogged todo stays backlogged when only unknown findings appear", async () => {
    await importScanningFindings(config, repository, "codeql", "owner/repo", [ignoredCodeqlFinding]);
    let todo = repository.getTodos()[0];
    assert.strictEqual(todo.status, "backlogged");

    // An unknown finding (resolved: undefined) does not un-backlog.
    const result = await importScanningFindings(config, repository, "codeql", "owner/repo", [
      { ...finding, id: "98", rule: "js/unknown-rule", resolved: undefined },
    ]);
    assert.strictEqual(result.outcomes[0].lifecycle.before, "backlogged");
    assert.strictEqual(result.outcomes[0].lifecycle.after, "backlogged");
    assert.strictEqual(result.outcomes[0].findingCounts.unknown, 1);
    assert.strictEqual(result.outcomes[0].findingCounts.open, 0);
    await repository.refresh();
    todo = repository.getTodos()[0];
    assert.strictEqual(todo.status, "backlogged");
    assert.strictEqual(todo.folder, "code-scanning/codeql/later");
  });

  test("completed todo is not falsely preserved when a finding changes from resolved to ignored", async () => {
    // Mirror the established auto-complete flow: create pending, attest, then
    // the scanner reports the finding resolved.
    await importScanningFindings(config, repository, "codeql", "owner/repo", [finding], "finding");
    const todo = repository.getTodos()[0];
    const content = (await readText(todo.uri))
      .replace("- [ ] Scan findings are resolved and cleared by the latest scanner results", "- [x] Scan findings are resolved and cleared by the latest scanner results")
      .replace("- [ ] Verify changes with local tests", "- [x] Verify changes with local tests");
    await vscode.workspace.fs.writeFile(todo.uri, Buffer.from(content));
    await repository.refresh();
    const completed = await importScanningFindings(config, repository, "codeql", "owner/repo", [
      { ...finding, resolved: true },
    ], "finding");
    assert.strictEqual(completed.autoCompleted, 1);
    assert.strictEqual(repository.getTodos()[0].status, "completed");

    // The scanner now reports the finding as ignored instead of resolved.
    const result = await importScanningFindings(config, repository, "codeql", "owner/repo", [
      { ...finding, ignored: true },
    ], "finding");
    assert.strictEqual(result.outcomes[0].lifecycle.before, "completed");
    assert.strictEqual(result.outcomes[0].lifecycle.after, "backlogged");
    assert.strictEqual(result.outcomes[0].lifecycle.action, "auto_backlogged");
    await repository.refresh();
    const backlog = repository.getTodos()[0];
    assert.strictEqual(backlog.status, "backlogged");
    assert.strictEqual(backlog.folder, "code-scanning/codeql/later");
    const updated = await readText(backlog.uri);
    assert.match(updated, /^status: backlogged$/m);
    assert.match(updated, /All outstanding findings have scanner-reported ignored disposition\./);
  });

  test("ignored disposition is not inferred from message text alone", async () => {
    const messageOnly = {
      ...fossaFinding,
      id: "licensing:9",
      message: "Ignored in FOSSA: accepted by policy.",
    };
    const result = await importScanningFindings(
      config, repository, "fossa", FOSSA_SCOPE, [messageOnly], "finding",
      { revision: "abc123def456" },
    );
    assert.strictEqual(result.outcomes[0].findingCounts.ignored, 0);
    assert.strictEqual(result.outcomes[0].findingCounts.unknown, 1);
    assert.strictEqual(result.autoBacklogged, 0);
    const todo = repository.getTodos()[0];
    assert.strictEqual(todo.status, "pending");
  });

  test("cancelled scanner todo stays cancelled when every finding is ignored", async () => {
    await importScanningFindings(config, repository, "codeql", "owner/repo", [ignoredCodeqlFinding]);
    const status = new StatusService(config, repository);
    const cancelled = await status.setStatus(repository.getTodos()[0], "cancelled");
    assert.ok(cancelled);
    await repository.refresh();
    const result = await importScanningFindings(config, repository, "codeql", "owner/repo", [ignoredCodeqlFinding]);
    assert.strictEqual(result.outcomes[0].lifecycle.before, "cancelled");
    assert.strictEqual(result.outcomes[0].lifecycle.after, "cancelled");
    assert.strictEqual(result.outcomes[0].lifecycle.action, "cancelled_unchanged");
    assert.strictEqual(result.autoBacklogged, 0);
    await repository.refresh();
    const todo = repository.getTodos()[0];
    assert.strictEqual(todo.status, "cancelled");
    assert.strictEqual(todo.folder, "code-scanning/codeql/dropped");
  });

  test("cleared-by-absence findings are not counted as ignored", async () => {
    await importScanningFindings(config, repository, "fossa", FOSSA_SCOPE, TWO_FINDINGS, "finding", {
      revision: "abc123def456",
      scan: FOSSA_SCAN,
    });
    const newerScan = { ...FOSSA_SCAN, scanId: "137456518", scannedAt: "2026-12-14T07:17:56.433Z" };
    const second = await importScanningFindings(
      config, repository, "fossa", FOSSA_SCOPE, [{ ...TWO_FINDINGS[0], ignored: true }], "finding",
      { revision: "abc123def456", scan: newerScan },
    );
    const ignoredTodo = second.outcomes.find((o) => o.todoId === "fossa-001");
    assert.ok(ignoredTodo);
    assert.strictEqual(ignoredTodo.findingCounts.ignored, 1);
    assert.strictEqual(ignoredTodo.findingCounts.clearedByAbsence, 0);
    // The missing finding is cleared by absence on its own todo, not the
    // ignored one.
    const totalCleared = second.outcomes.reduce((sum, o) => sum + o.findingCounts.clearedByAbsence, 0);
    assert.strictEqual(totalCleared, 1);
    // The group still has no open or unknown findings, so it backlogs.
    assert.strictEqual(second.autoBacklogged, 1);
    const todo = repository.getTodos().find((t) => t.id === "fossa-001");
    assert.ok(todo);
    const content = await readText(todo.uri);
    assert.match(content, /- \[ \] \[vulnerability:101\].*\(ignored\)/);
  });

  test("ignored FOSSA findings persist the explicit disposition without churn", async () => {
    const ignored = { ...fossaFinding, id: "licensing:7", ignored: true };
    const first = await importScanningFindings(
      config, repository, "fossa", FOSSA_SCOPE, [ignored], "finding",
      { revision: "abc123def456" },
    );
    assert.strictEqual(first.outcomes[0].findingCounts.ignored, 1);
    const todo = repository.getTodos()[0];
    assert.strictEqual(todo.status, "backlogged");
    let content = await readText(todo.uri);
    assert.match(content, /"ignored":true/);
    assert.strictEqual(
      content.match(/All outstanding findings have scanner-reported ignored disposition\./g)?.length,
      1,
    );
    const second = await importScanningFindings(
      config, repository, "fossa", FOSSA_SCOPE, [ignored], "finding",
      { revision: "abc123def456" },
    );
    assert.strictEqual(second.outcomes[0].lifecycle.action, "refreshed");
    content = await readText(todo.uri);
    assert.strictEqual(
      content.match(/All outstanding findings have scanner-reported ignored disposition\./g)?.length,
      1,
      "repeat ignored import must not duplicate the reason",
    );
  });

  test("backlog reason is not duplicated when a todo re-backlogs after reactivation", async () => {
    await importScanningFindings(config, repository, "codeql", "owner/repo", [ignoredCodeqlFinding]);
    // Reactivate via an open finding.
    await importScanningFindings(config, repository, "codeql", "owner/repo", [
      { ...finding, resolved: false },
    ]);
    assert.strictEqual(repository.getTodos()[0].status, "pending");
    // Back to all-ignored.
    await importScanningFindings(config, repository, "codeql", "owner/repo", [ignoredCodeqlFinding]);
    assert.strictEqual(repository.getTodos()[0].status, "backlogged");
    const current = repository.getTodos()[0];
    const content = await readText(current.uri);
    assert.strictEqual(
      content.match(/All outstanding findings have scanner-reported ignored disposition\./g)?.length,
      1,
      "reason is recorded once per todo file, not per transition",
    );
  });

  test("FOSSA active findings are counted as open, not unknown", async () => {
    // A FOSSA finding with resolved: false (mapped from status "active") must
    // be counted as open, never unknown.
    const activeFinding = { ...fossaFinding, id: "licensing:8", resolved: false };
    const result = await importScanningFindings(
      config, repository, "fossa", FOSSA_SCOPE, [activeFinding], "finding",
      { revision: "abc123def456" },
    );
    assert.strictEqual(result.outcomes[0].findingCounts.open, 1);
    assert.strictEqual(result.outcomes[0].findingCounts.unknown, 0);
    assert.strictEqual(result.outcomes[0].findingCounts.ignored, 0);
    const todo = repository.getTodos()[0];
    assert.strictEqual(todo.status, "pending");
  });

  test("evidence-only scan change advances scan evidence without Work Log or retrieval churn", async () => {
    const firstScan = { ...FOSSA_SCAN, scanId: "111", scannedAt: "2026-12-14T07:00:00.000Z" };
    const secondScan = { ...FOSSA_SCAN, scanId: "222", scannedAt: "2026-12-14T08:00:00.000Z" };

    // First import establishes the baseline.
    await importScanningFindings(config, repository, "fossa", FOSSA_SCOPE, TWO_FINDINGS, "finding", {
      revision: "abc123def456",
      scan: firstScan,
    });
    const todo = repository.getTodos()[0];
    const initialContent = await readText(todo.uri);
    const initialRefreshedAt = /scan_refreshed_at: "([^"]+)"/.exec(initialContent)?.[1];
    assert.ok(initialRefreshedAt, "initial import must set scan_refreshed_at");
    const initialWorkLogEntries = initialContent.match(/### .* - Scanner import/g)?.length ?? 0;
    assert.strictEqual(initialWorkLogEntries, 1, "first import records one Work Log entry");

    // Second import: identical findings, new scan evidence.
    await importScanningFindings(config, repository, "fossa", FOSSA_SCOPE, TWO_FINDINGS, "finding", {
      revision: "abc123def456",
      scan: secondScan,
    });
    const updatedContent = await readText(todo.uri);
    const updatedRefreshedAt = /scan_refreshed_at: "([^"]+)"/.exec(updatedContent)?.[1];

    // Scan evidence advances (freshness indicator).
    assert.ok(updatedContent.includes("Scan verification:"), "rendered evidence must show scan verification");
    assert.ok(updatedContent.includes("222"), "new scanId must appear in rendered evidence");

    // No retrieval-timestamp-only churn.
    assert.strictEqual(updatedRefreshedAt, initialRefreshedAt, "scan_refreshed_at must not churn on evidence-only change");

    // No extra Work Log entry.
    const updatedWorkLogEntries = updatedContent.match(/### .* - Scanner import/g)?.length ?? 0;
    assert.strictEqual(updatedWorkLogEntries, 1, "evidence-only change must not append a Work Log entry");
  });

  test("cancelled FOSSA todo stays cancelled when every finding is ignored", async () => {
    const ignored = { ...fossaFinding, id: "licensing:9", ignored: true };
    await importScanningFindings(config, repository, "fossa", FOSSA_SCOPE, [ignored], "finding", {
      revision: "abc123def456",
      scan: FOSSA_SCAN,
    });
    const status = new StatusService(config, repository);
    const cancelled = await status.setStatus(repository.getTodos()[0], "cancelled");
    assert.ok(cancelled);
    await repository.refresh();
    const result = await importScanningFindings(
      config,
      repository,
      "fossa",
      FOSSA_SCOPE,
      [ignored],
      "finding",
      { revision: "abc123def456", scan: FOSSA_SCAN },
    );
    assert.strictEqual(result.outcomes[0].lifecycle.before, "cancelled");
    assert.strictEqual(result.outcomes[0].lifecycle.after, "cancelled");
    assert.strictEqual(result.outcomes[0].lifecycle.action, "cancelled_unchanged");
    assert.strictEqual(result.autoBacklogged, 0);
    await repository.refresh();
    const todo = repository.getTodos()[0];
    assert.strictEqual(todo.status, "cancelled");
    assert.strictEqual(todo.folder, "code-scanning/fossa/dropped");
  });

  test("FOSSA todo auto-backlogs when all findings become ignored under a verified scan", async () => {
    // First import: one finding with no disposition; the todo is created pending.
    await importScanningFindings(config, repository, "fossa", FOSSA_SCOPE, [TWO_FINDINGS[0]], "finding", {
      revision: "abc123def456",
      scan: FOSSA_SCAN,
    });
    let todo = repository.getTodos()[0];
    assert.strictEqual(todo.status, "pending");

    // Second import: the same finding is now explicitly ignored; no open or
    // unknown findings remain, so the group auto-backlogs and the reason is
    // recorded once.
    const second = await importScanningFindings(
      config,
      repository,
      "fossa",
      FOSSA_SCOPE,
      [{ ...TWO_FINDINGS[0], ignored: true }],
      "finding",
      { revision: "abc123def456", scan: FOSSA_SCAN },
    );
    assert.strictEqual(second.outcomes[0].lifecycle.before, "pending");
    assert.strictEqual(second.outcomes[0].lifecycle.after, "backlogged");
    assert.strictEqual(second.outcomes[0].lifecycle.action, "auto_backlogged");
    assert.strictEqual(second.autoBacklogged, 1);
    await repository.refresh();
    todo = repository.getTodos()[0];
    assert.strictEqual(todo.status, "backlogged");
    assert.strictEqual(todo.folder, "code-scanning/fossa/later");
    const content = await readText(todo.uri);
    assert.match(content, /All outstanding findings have scanner-reported ignored disposition\./);
  });
});
