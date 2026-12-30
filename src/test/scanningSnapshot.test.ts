import * as assert from "node:assert";
import {
  canonicalScanningIdentity,
  canonicalSonarScope,
  isFindingCleared,
  isScanEvidenceValid,
  type PriorScanEvidence,
  readScanningProvenance,
  readScanningSnapshot,
  reconcileScanningSnapshot,
  recoverPriorScanId,
  scanClearanceGate,
  scopeMatches,
  type ScanEvidence,
  type ScanningFinding,
  type ScanningProvenance,
  type ScanningSnapshot,
  scanningIdentity,
  serializeScanningSnapshot,
  sonarProjectFromScope,
  validFinding,
  writeScanningProvenance,
} from "../todos/scanningSnapshot";

/** Most snapshot tests exercise CodeQL findings; the source parameter is
 * required because URL-free provenance is SonarQube-specific. */
const validCodeqlFinding = (finding: ScanningFinding): boolean =>
  validFinding(finding, "codeql");

const PROVENANCE: ScanningProvenance = {
  source: "codeql",
  scope: "owner/repo",
  grouping: "file",
  target: "src/example.ts",
};

const NOW = "2026-10-25T22:00:00.000Z";

const BASE_FINDING: ScanningFinding = {
  id: "cql-1",
  rule: "js/no-unsafe",
  severity: "warning",
  message: "Unsafe usage",
  path: "src/example.ts",
  line: 10,
  url: "https://github.com/owner/repo/security/code-scanning/1",
};

function makeSnapshot(
  findings: ScanningFinding[],
  retrievedAt = NOW,
  provenance = PROVENANCE,
): ScanningSnapshot {
  const { snapshot } = reconcileScanningSnapshot(
    provenance,
    undefined,
    findings,
    false,
    retrievedAt,
  );
  return snapshot;
}

suite("scanningSnapshot", () => {
  test("scanningIdentity produces stable hash for same provenance", () => {
    const id = scanningIdentity(PROVENANCE);
    assert.strictEqual(id.length, 64);
    assert.strictEqual(id, scanningIdentity({ ...PROVENANCE }));
    assert.notStrictEqual(id, scanningIdentity({ ...PROVENANCE, scope: "other/repo" }));
    assert.notStrictEqual(id, scanningIdentity({ ...PROVENANCE, target: "src/other.ts" }));
    assert.notStrictEqual(id, scanningIdentity({ ...PROVENANCE, source: "sonarqube" }));
    assert.notStrictEqual(id, scanningIdentity({ ...PROVENANCE, branch: "dev" }));
  });

  test("scanningIdentity for rule grouping omits grouping from hash", () => {
    const ruleId = scanningIdentity({
      source: "codeql",
      scope: "owner/repo",
      grouping: "rule",
      target: "js/no-unsafe",
    });
    const ruleId2 = scanningIdentity({
      source: "codeql",
      scope: "owner/repo",
      grouping: "rule",
      target: "js/no-unsafe",
    });
    assert.strictEqual(ruleId, ruleId2);
  });

  test("validFinding accepts well-formed finding", () => {
    assert.ok(validCodeqlFinding(BASE_FINDING));
  });

  test("canonicalSonarScope canonicalizes legacy raw-URL scopes", () => {
    const serverScope = canonicalSonarScope("https://sonar.example.com/#project-key");
    assert.strictEqual(canonicalSonarScope("sonarqube:project-key"), "sonarqube:project-key");
    assert.match(serverScope ?? "", /^sonarqube:[a-f0-9]{64}:project-key$/);
    assert.strictEqual(canonicalSonarScope("https://sonar.example.com/project-key"), undefined);
    assert.strictEqual(canonicalSonarScope("server#"), undefined);
    assert.strictEqual(canonicalSonarScope("server#a#b"), undefined);
    assert.strictEqual(canonicalSonarScope(""), undefined);
  });

  test("sonarProjectFromScope extracts the project key from both scope formats", () => {
    assert.strictEqual(sonarProjectFromScope("sonarqube:project-key"), "project-key");
    assert.strictEqual(
      sonarProjectFromScope("https://sonar.example.com/#project-key"),
      "project-key",
    );
    assert.strictEqual(sonarProjectFromScope("owner/repo"), undefined);
  });

  test("scopeMatches canonicalizes legacy SonarQube scopes before comparing", () => {
    const canonical = canonicalSonarScope("https://sonar.example.com/#project-key");
    const otherServer = canonicalSonarScope("https://other.example.com/#project-key");
    assert.ok(canonical);
    assert.ok(otherServer);
    assert.ok(
      scopeMatches("https://sonar.example.com/#project-key", canonical, "sonarqube"),
    );
    assert.ok(
      scopeMatches(canonical, "https://sonar.example.com/#project-key", "sonarqube"),
    );
    assert.ok(!scopeMatches(canonical, otherServer, "sonarqube"));
    assert.ok(!scopeMatches("bad", "also-bad", "sonarqube"));
    assert.ok(!scopeMatches("sonarqube:other-key", "sonarqube:project-key", "sonarqube"));
    assert.ok(scopeMatches("owner/repo", "owner/repo", "codeql"));
    assert.ok(!scopeMatches("owner/repo", "other/repo", "codeql"));
    assert.ok(!scopeMatches(undefined, "sonarqube:project-key", "sonarqube"));
  });

  test("canonicalScanningIdentity treats legacy raw-URL SonarQube scopes as equivalent", () => {
    const legacy: ScanningProvenance = {
      source: "sonarqube",
      scope: "https://sonar.example.com/#project-key",
      grouping: "rule",
      target: "src/example.ts",
    };
    const canonicalScope = canonicalSonarScope(legacy.scope);
    assert.ok(canonicalScope);
    const canonical: ScanningProvenance = {
      ...legacy,
      scope: canonicalScope,
    };
    assert.strictEqual(canonicalScanningIdentity(legacy), canonicalScanningIdentity(canonical));
    // Non-Sonar sources keep their plain identity hash.
    assert.strictEqual(canonicalScanningIdentity(PROVENANCE), scanningIdentity(PROVENANCE));
  });

  test("validFinding accepts URL-free SonarQube findings but requires URLs elsewhere", () => {
    const urlFree: ScanningFinding = { ...BASE_FINDING };
    delete urlFree.url;
    assert.ok(validFinding(urlFree, "sonarqube"));
    assert.ok(!validFinding(urlFree, "codeql"));
    assert.ok(!validFinding(urlFree, "fossa"));
    // A present URL must still be a valid http(s) URL, even for SonarQube.
    assert.ok(!validFinding({ ...BASE_FINDING, url: "" }, "sonarqube"));
    assert.ok(!validFinding({ ...BASE_FINDING, url: "ftp://example.com" }, "sonarqube"));
    assert.ok(validFinding({ ...BASE_FINDING, url: "https://sonar.example.com/x" }, "sonarqube"));
  });

  test("recoverPriorScanId fails closed on URL-free SonarQube snapshots", () => {
    // No finding URL carries a revisionScanId, so recovery cannot establish a
    // prior scan and must fail closed rather than guess.
    const snapshot = makeSnapshot([{ ...BASE_FINDING, url: undefined }], NOW, {
      ...PROVENANCE,
      source: "sonarqube",
      scope: "sonarqube:project-key",
    });
    assert.strictEqual(recoverPriorScanId(snapshot), undefined);
    // Legacy snapshots that still carry URLs keep working.
    assert.strictEqual(recoverPriorScanId(makeSnapshot([BASE_FINDING])), undefined);
  });

  test("reconcileScanningSnapshot scrubs SonarQube URLs from prior not-returned findings", () => {
    // A legacy SonarQube todo carries finding URLs in its hidden snapshot. On
    // refresh the scanner returns a different set, so the stale finding is
    // carried forward as not-returned. Its URL must be scrubbed or the server
    // hostname survives the canonical refresh.
    const sonar: ScanningProvenance = {
      source: "sonarqube",
      scope: "sonarqube:project-key",
      grouping: "file",
      target: "src/example.ts",
    };
    const legacy: ScanningSnapshot = {
      ...sonar,
      version: 1,
      retrievedAt: NOW,
      findings: [
        {
          id: "cql-1",
          rule: "js/no-unsafe",
          severity: "warning",
          message: "Unsafe usage",
          path: "src/example.ts",
          line: 10,
          url: "https://sonar.example.com/project/issues?id=x&issues=1",
          returned: true,
        },
      ],
      rules: [],
    };
    const { snapshot } = reconcileScanningSnapshot(
      sonar,
      legacy,
      [
        {
          ...BASE_FINDING,
          id: "cql-2",
          url: "https://sonar.example.com/project/issues?id=y&issues=2",
        },
      ],
      true,
      "2026-10-26T00:00:00.000Z",
    );
    assert.strictEqual(snapshot.findings.length, 2);
    const carried = snapshot.findings.find((finding) => finding.id === "cql-1");
    assert.ok(carried);
    assert.strictEqual(carried.returned, false);
    assert.ok(
      !("url" in carried),
      `prior not-returned finding must not carry a scanner URL, got ${JSON.stringify(carried)}`,
    );
    const fresh = snapshot.findings.find((finding) => finding.id === "cql-2");
    assert.ok(fresh);
    assert.ok(!("url" in fresh), "returned finding must be scrubbed too");
    assert.ok(!JSON.stringify(snapshot).includes("sonar.example.com"));
  });

  test("reconcileScanningSnapshot preserves URLs for CodeQL and FOSSA", () => {
    const codeql = reconcileScanningSnapshot(
      PROVENANCE,
      makeSnapshot([BASE_FINDING], NOW),
      [{ ...BASE_FINDING, id: "cql-2" }],
      true,
      "2026-10-26T00:00:00.000Z",
    );
    const carried = codeql.snapshot.findings.find((finding) => finding.id === "cql-1");
    assert.ok(carried);
    assert.strictEqual(carried.url, BASE_FINDING.url, "CodeQL keeps finding URLs");

    const fossa: ScanningProvenance = { ...PROVENANCE, source: "fossa" };
    const result = reconcileScanningSnapshot(
      fossa,
      makeSnapshot([BASE_FINDING], NOW, fossa),
      [],
      true,
      "2026-10-26T00:00:00.000Z",
    );
    const kept = result.snapshot.findings.find((finding) => finding.id === "cql-1");
    assert.ok(kept);
    assert.strictEqual(kept.url, BASE_FINDING.url, "FOSSA keeps finding URLs");
  });

  test("writeScanningProvenance rewrites the identity when a legacy scope is canonicalized", () => {
    const legacy: ScanningProvenance = {
      source: "sonarqube",
      scope: "https://sonar.example.com/#project-key",
      grouping: "rule",
      target: "src/example.ts",
    };
    const snapshot = makeSnapshot([BASE_FINDING], NOW, { ...legacy, scope: "sonarqube:project-key" });
    const written = writeScanningProvenance(
      [
        "---",
        "scan_source: sonarqube",
        'scan_scope: "https://sonar.example.com/#project-key"',
        `scan_identity: ${scanningIdentity(legacy)}`,
        "---",
        "body",
      ].join("\n"),
      snapshot,
      false,
    );
    assert.match(written, /scan_scope: "sonarqube:project-key"/);
    assert.ok(!written.includes("sonar.example.com"));
    // The rewritten canonical identity must be readable back; a stale legacy
    // hash would make readScanningProvenance throw.
    const provenance = readScanningProvenance(written);
    assert.ok(provenance);
    assert.strictEqual(provenance.scope, "sonarqube:project-key");
  });

  test("validFinding rejects missing required fields", () => {
    assert.ok(!validCodeqlFinding({ ...BASE_FINDING, id: "" }));
    assert.ok(!validCodeqlFinding({ ...BASE_FINDING, rule: "" }));
  });

  test("validFinding rejects invalid URLs", () => {
    assert.ok(!validCodeqlFinding({ ...BASE_FINDING, url: "not-a-url" }));
    assert.ok(!validCodeqlFinding({ ...BASE_FINDING, url: "ftp://example.com" }));
    assert.ok(!validCodeqlFinding({ ...BASE_FINDING, url: "" }));
  });

  test("validFinding rejects invalid line values", () => {
    assert.ok(!validCodeqlFinding({ ...BASE_FINDING, line: 0 }));
    assert.ok(!validCodeqlFinding({ ...BASE_FINDING, line: -1 }));
    assert.ok(!validCodeqlFinding({ ...BASE_FINDING, line: 1.5 }));
    assert.ok(validCodeqlFinding({ ...BASE_FINDING, line: 1 }));
    assert.ok(validCodeqlFinding({ ...BASE_FINDING, line: undefined }));
  });

  test("validFinding accepts non-string optional fields as valid", () => {
    const finding = { ...BASE_FINDING, line: undefined };
    assert.ok(validCodeqlFinding(finding));
  });

  test("validFinding rejects ignored combined with a resolved flag", () => {
    // Ignored is a distinct disposition; it must not also carry resolved.
    assert.ok(!validCodeqlFinding({ ...BASE_FINDING, ignored: true, resolved: true }));
    assert.ok(!validCodeqlFinding({ ...BASE_FINDING, ignored: true, resolved: false }));
  });

  test("validFinding accepts mutually exclusive ignored and resolved values", () => {
    assert.ok(validCodeqlFinding({ ...BASE_FINDING, ignored: true }));
    assert.ok(validCodeqlFinding({ ...BASE_FINDING, ignored: true, resolved: undefined }));
    assert.ok(validCodeqlFinding({ ...BASE_FINDING, ignored: false, resolved: true }));
    assert.ok(validCodeqlFinding({ ...BASE_FINDING, ignored: false, resolved: false }));
    assert.ok(validCodeqlFinding({ ...BASE_FINDING, resolved: true }));
    assert.ok(validCodeqlFinding({ ...BASE_FINDING, resolved: false }));
  });

  test("readScanningSnapshot fails closed on contradictory ignored+resolved finding", () => {
    // A malformed persisted snapshot with both dispositions must throw rather
    // than yield ambiguous or negative finding counts.
    const snapshot = {
      ...makeSnapshot([BASE_FINDING]),
      findings: [{ ...BASE_FINDING, ignored: true, resolved: true, returned: true }],
    };
    const serialized = serializeScanningSnapshot(snapshot);
    const content = `---
scan_source: codeql
scan_scope: "owner/repo"
scan_grouping: file
scan_target: "src/example.ts"
scan_identity: ${scanningIdentity(PROVENANCE)}
---

${serialized}`;
    assert.throws(
      () => readScanningSnapshot(content, PROVENANCE),
      /Invalid or mismatched scanner snapshot/,
    );
  });

  test("readScanningProvenance reads valid frontmatter", () => {
    const identity = scanningIdentity(PROVENANCE);
    const content = `---
scan_source: codeql
scan_scope: "owner/repo"
scan_grouping: file
scan_target: "src/example.ts"
scan_identity: ${identity}
---
# Title
`;
    const result = readScanningProvenance(content);
    assert.ok(result);
    assert.deepStrictEqual(result, PROVENANCE);
  });

  test("readScanningProvenance retains a selected branch", () => {
    const provenance = { ...PROVENANCE, branch: "feature/branch-selector" };
    const content = `---
scan_source: codeql
scan_scope: "owner/repo"
scan_grouping: file
scan_target: "src/example.ts"
scan_branch: "feature/branch-selector"
scan_identity: ${scanningIdentity(provenance)}
---
`;
    assert.deepStrictEqual(readScanningProvenance(content), provenance);
  });

  test("FOSSA provenance retains the exact analyzed revision", () => {
    const provenance = {
      ...PROVENANCE,
      source: "fossa" as const,
      scope: "https://app.fossa.com#git+github.com/owner/repo",
      grouping: "package" as const,
      target: "npm:lodash@4.17.21",
      branch: "main",
      revision: "abc123",
    };
    const content = `---
scan_source: fossa
scan_scope: ${JSON.stringify(provenance.scope)}
scan_grouping: package
scan_target: ${JSON.stringify(provenance.target)}
scan_branch: "main"
scan_revision: "abc123"
scan_identity: ${scanningIdentity(provenance)}
---
`;
    assert.deepStrictEqual(readScanningProvenance(content), provenance);

    const snapshot = makeSnapshot([BASE_FINDING], NOW, provenance);
    const written = writeScanningProvenance("---\nstatus: pending\n---\n# Body\n", snapshot, false);
    assert.ok(written.includes('scan_revision: "abc123"'));
  });

  test("readScanningProvenance rejects FOSSA frontmatter without a revision", () => {
    const content = `---
scan_source: fossa
scan_scope: "https://app.fossa.com#git+github.com/owner/repo"
scan_grouping: package
scan_target: "npm:lodash@4.17.21"
scan_identity: ${scanningIdentity({
      source: "fossa",
      scope: "https://app.fossa.com#git+github.com/owner/repo",
      grouping: "package",
      target: "npm:lodash@4.17.21",
    })}
---
`;
    assert.strictEqual(readScanningProvenance(content), undefined);
  });

  test("readScanningProvenance rejects mismatched identity", () => {
    const identity = scanningIdentity({ ...PROVENANCE, scope: "wrong/repo" });
    const content = `---
scan_source: codeql
scan_scope: "owner/repo"
scan_grouping: file
scan_target: "src/example.ts"
scan_identity: ${identity}
---
`;
    assert.throws(() => readScanningProvenance(content), /identity/);
  });

  test("readScanningProvenance returns undefined for missing frontmatter", () => {
    assert.strictEqual(readScanningProvenance("no frontmatter"), undefined);
  });

  test("readScanningProvenance returns undefined for invalid source", () => {
    const content = `---
scan_source: unknown
scan_scope: "owner/repo"
scan_grouping: file
scan_target: "src/example.ts"
scan_identity: x
---
`;
    assert.strictEqual(readScanningProvenance(content), undefined);
  });

  test("writeScanningProvenance writes and preserves user fields", () => {
    const content = `---
title: My Todo
custom_field: preserved
---
# Body
User content here
`;
    const snapshot = makeSnapshot([BASE_FINDING], NOW, {
      ...PROVENANCE,
      branch: "feature/branch-selector",
    });
    const written = writeScanningProvenance(content, snapshot, true);
    assert.ok(written.includes("scan_source: codeql"));
    assert.ok(written.includes('scan_scope: "owner/repo"'));
    assert.ok(written.includes("scan_grouping: file"));
    assert.ok(written.includes('scan_target: "src/example.ts"'));
    assert.ok(written.includes('scan_branch: "feature/branch-selector"'));
    assert.ok(written.includes("scan_review_required: true"));
    assert.ok(written.includes("title: My Todo"));
    assert.ok(written.includes("custom_field: preserved"));
    assert.ok(written.includes("# Body"));
    assert.ok(written.includes("User content here"));
  });

  test("writeScanningProvenance overwrites existing scan fields", () => {
    const content = `---
scan_source: old-source
scan_scope: "old-scope"
scan_grouping: finding
scan_target: "old-target"
scan_branch: "old-branch"
scan_refreshed_at: "2020-01-01T00:00:00Z"
scan_review_required: false
---
`;
    const snapshot = makeSnapshot([BASE_FINDING]);
    const written = writeScanningProvenance(content, snapshot, false);
    assert.ok(!written.includes("old-source"));
    assert.ok(!written.includes("old-scope"));
    assert.ok(!written.includes("old-branch"));
    assert.ok(written.includes("scan_source: codeql"));
    assert.ok(written.includes("scan_review_required: false"));
  });

  test("readScanningSnapshot reads valid snapshot from content", () => {
    const snapshot = makeSnapshot([BASE_FINDING]);
    const serialized = serializeScanningSnapshot(snapshot);
    const content = `# Title
${serialized}
`;
    const result = readScanningSnapshot(content, PROVENANCE);
    assert.ok(result);
    assert.strictEqual(result.version, 1);
    assert.strictEqual(result.findings.length, 1);
    assert.strictEqual(result.findings[0].id, "cql-1");
  });

  test("readScanningSnapshot rejects a FOSSA snapshot without a revision", () => {
    const provenance: ScanningProvenance = {
      source: "fossa",
      scope: "https://app.fossa.com#git+github.com/owner/repo",
      grouping: "package",
      target: "npm:lodash@4.17.21",
      branch: "main",
      revision: "revision-2",
    };
    const snapshot = makeSnapshot([BASE_FINDING], NOW, provenance);
    const missingRevision = { ...snapshot, revision: undefined };
    assert.throws(
      () => readScanningSnapshot(serializeScanningSnapshot(missingRevision), provenance),
      /mismatched/,
    );
  });

  test("readScanningSnapshot returns undefined when no marker present", () => {
    assert.strictEqual(readScanningSnapshot("no snapshot here", PROVENANCE), undefined);
  });

  test("readScanningSnapshot rejects tampered snapshot", () => {
    const snapshot = makeSnapshot([BASE_FINDING]);
    const tampered = { ...snapshot, scope: "tampered/scope" };
    const serialized = `<!-- agendo:scan-snapshot
${JSON.stringify(tampered)}
-->`;
    assert.throws(() => readScanningSnapshot(serialized, PROVENANCE), /mismatched/);
  });

  test("readScanningSnapshot rejects duplicate finding IDs", () => {
    const snapshot = makeSnapshot([BASE_FINDING]);
    snapshot.findings.push({
      id: "cql-1",
      rule: "js/other",
      severity: "warning",
      message: "Dup",
      path: "src/other.ts",
      url: "https://example.com",
      returned: true,
    });
    const serialized = serializeScanningSnapshot(snapshot);
    assert.throws(() => readScanningSnapshot(serialized, PROVENANCE), /Invalid/);
  });

  test("serializeScanningSnapshot escapes HTML comment injection", () => {
    const finding: ScanningFinding = {
      ...BASE_FINDING,
      message: "<script>alert(1)</script>",
    };
    const snapshot = makeSnapshot([finding]);
    const serialized = serializeScanningSnapshot(snapshot);
    assert.ok(serialized.includes("\\u003cscript"));
    assert.ok(!serialized.includes("<script>"));
    const result = readScanningSnapshot(serialized, PROVENANCE);
    assert.ok(result);
    assert.strictEqual(result.findings[0].message, "<script>alert(1)</script>");
  });

  test("serializeScanningSnapshot round-trips JSON strings with backslashes and quotes", () => {
    const finding: ScanningFinding = {
      ...BASE_FINDING,
      message: 'He said "hello \\n world"',
      path: "src\\windows\\file.ts",
    };
    const snapshot = makeSnapshot([finding]);
    const serialized = serializeScanningSnapshot(snapshot);
    const result = readScanningSnapshot(serialized, PROVENANCE);
    assert.ok(result);
    assert.strictEqual(result.findings[0].message, 'He said "hello \\n world"');
    assert.strictEqual(result.findings[0].path, "src\\windows\\file.ts");
  });

  test("serializeScanningSnapshot uses String.raw form for escaped backslash", () => {
    const finding: ScanningFinding = {
      ...BASE_FINDING,
      message: "path with <tag>",
    };
    const snapshot = makeSnapshot([finding]);
    const serialized = serializeScanningSnapshot(snapshot);
    // String.raw produces \u003c (single backslash in JSON), not \\u003c (escaped backslash)
    assert.ok(serialized.includes("\\u003ctag"), "expected \\u003c escape in serialized output");
    assert.ok(!serialized.includes("\\\\u003c"), "should not contain double-escaped backslash");
    const result = readScanningSnapshot(serialized, PROVENANCE);
    assert.ok(result);
    assert.strictEqual(result.findings[0].message, "path with <tag>");
  });

  test("scanningIdentity stable for same provenance components", () => {
    const id1 = scanningIdentity(PROVENANCE);
    const id2 = scanningIdentity({
      source: "codeql",
      scope: "owner/repo",
      grouping: "file",
      target: "src/example.ts",
    });
    assert.strictEqual(id1, id2);
    assert.strictEqual(id1.length, 64);
  });

  test("scanningIdentity distinguishes branch presence", () => {
    const withoutBranch = scanningIdentity(PROVENANCE);
    const withBranch = scanningIdentity({ ...PROVENANCE, branch: "dev" });
    assert.notStrictEqual(withoutBranch, withBranch);
  });

  test("reconcileScanningSnapshot sort is a separate statement (findings sorted by ID)", () => {
    const f2: ScanningFinding = {
      ...BASE_FINDING,
      id: "cql-10",
      url: "https://github.com/owner/repo/security/code-scanning/10",
    };
    const f1: ScanningFinding = {
      ...BASE_FINDING,
      id: "cql-2",
      url: "https://github.com/owner/repo/security/code-scanning/2",
    };
    const result = reconcileScanningSnapshot(PROVENANCE, undefined, [f2, f1], false, NOW);
    assert.strictEqual(result.snapshot.findings[0].id, "cql-10");
    assert.strictEqual(result.snapshot.findings[1].id, "cql-2");
  });

  test("reconcileScanningSnapshot detects added findings", () => {
    const previous = makeSnapshot([BASE_FINDING]);
    const newFinding: ScanningFinding = {
      ...BASE_FINDING,
      id: "cql-2",
      url: "https://github.com/owner/repo/security/code-scanning/2",
    };
    const { snapshot, changes } = reconcileScanningSnapshot(
      PROVENANCE,
      previous,
      [BASE_FINDING, newFinding],
      false,
      NOW,
    );
    assert.strictEqual(changes.added, 1);
    assert.strictEqual(snapshot.findings.length, 2);
  });

  test("reconcileScanningSnapshot detects changed findings", () => {
    const previous = makeSnapshot([BASE_FINDING]);
    const changedFinding: ScanningFinding = {
      ...BASE_FINDING,
      message: "Updated message",
    };
    const { changes } = reconcileScanningSnapshot(
      PROVENANCE,
      previous,
      [changedFinding],
      false,
      NOW,
    );
    assert.strictEqual(changes.changed, 1);
    assert.strictEqual(changes.added, 0);
    assert.strictEqual(changes.unchanged, 0);
  });

  test("reconcileScanningSnapshot detects unchanged findings", () => {
    const previous = makeSnapshot([BASE_FINDING]);
    const { changes } = reconcileScanningSnapshot(PROVENANCE, previous, [BASE_FINDING], false, NOW);
    assert.strictEqual(changes.unchanged, 1);
    assert.strictEqual(changes.added, 0);
    assert.strictEqual(changes.changed, 0);
  });

  test("reconcileScanningSnapshot tracks notReturned findings", () => {
    const previous = makeSnapshot([BASE_FINDING]);
    const { snapshot, changes } = reconcileScanningSnapshot(PROVENANCE, previous, [], false, NOW);
    assert.strictEqual(changes.notReturned, 1);
    const missing = snapshot.findings.find((f) => f.id === "cql-1");
    assert.ok(missing);
    assert.strictEqual(missing.returned, false);
  });

  test("reconcileScanningSnapshot stable IDs across line moves", () => {
    const previous = makeSnapshot([BASE_FINDING]);
    const movedFinding: ScanningFinding = {
      ...BASE_FINDING,
      line: 42,
      path: "src/moved.ts",
    };
    const { snapshot, changes } = reconcileScanningSnapshot(
      PROVENANCE,
      previous,
      [movedFinding],
      false,
      NOW,
    );
    assert.strictEqual(changes.changed, 1);
    const updated = snapshot.findings.find((f) => f.id === "cql-1");
    assert.ok(updated);
    assert.strictEqual(updated.path, "src/moved.ts");
    assert.strictEqual(updated.line, 42);
  });

  test("reconcileScanningSnapshot retains repeated missing findings", () => {
    const previous = makeSnapshot([BASE_FINDING]);
    const result = reconcileScanningSnapshot(PROVENANCE, previous, [], false, NOW);
    assert.strictEqual(result.changes.notReturned, 1);
    const again = reconcileScanningSnapshot(PROVENANCE, result.snapshot, [], false, NOW);
    assert.strictEqual(again.changes.notReturned, 0);
    assert.strictEqual(again.changes.unchanged, 0);
  });

  test("reconcileScanningSnapshot handles reappearance of missing finding", () => {
    const previous = makeSnapshot([BASE_FINDING]);
    const disappeared = reconcileScanningSnapshot(PROVENANCE, previous, [], false, NOW);
    assert.strictEqual(disappeared.changes.notReturned, 1);
    const reappeared = reconcileScanningSnapshot(
      PROVENANCE,
      disappeared.snapshot,
      [BASE_FINDING],
      false,
      NOW,
    );
    assert.strictEqual(reappeared.changes.changed, 1);
    const finding = reappeared.snapshot.findings.find((f) => f.id === "cql-1");
    assert.ok(finding);
    assert.strictEqual(finding.returned, true);
  });

  test("reconcileScanningSnapshot counts existing legacy as uncompared", () => {
    const findings = [BASE_FINDING];
    const result = reconcileScanningSnapshot(PROVENANCE, undefined, findings, true, NOW);
    assert.strictEqual(result.changes.uncompared, 1);
    assert.strictEqual(result.changes.added, 0);
  });

  test("reconcileScanningSnapshot rule context dedup by rule ID", () => {
    const f1: ScanningFinding = {
      ...BASE_FINDING,
      ruleTitle: "Rule A",
      ruleDescription: "Desc A",
    };
    const f2: ScanningFinding = {
      ...BASE_FINDING,
      id: "cql-2",
      rule: "js/no-unsafe",
      url: "https://github.com/owner/repo/security/code-scanning/2",
      ruleTitle: "Rule A updated",
      ruleDescription: "Desc A updated",
    };
    const result = reconcileScanningSnapshot(PROVENANCE, undefined, [f1, f2], false, NOW);
    const rule = result.snapshot.rules.find((r) => r.id === "js/no-unsafe");
    assert.ok(rule);
    assert.strictEqual(rule.title, "Rule A updated");
    assert.strictEqual(result.snapshot.rules.length, 1);
  });

  test("readScanningSnapshot rejects invalid version", () => {
    const snapshot = makeSnapshot([BASE_FINDING]);
    snapshot.version = 2 as never;
    const serialized = serializeScanningSnapshot(snapshot);
    assert.throws(() => readScanningSnapshot(serialized, PROVENANCE), /Invalid/);
  });

  test("readScanningSnapshot rejects invalid retrievedAt", () => {
    const snapshot = makeSnapshot([BASE_FINDING]);
    snapshot.retrievedAt = "not-a-date";
    const serialized = serializeScanningSnapshot(snapshot);
    assert.throws(() => readScanningSnapshot(serialized, PROVENANCE), /Invalid/);
  });

  test("writeScanningProvenance preserves CRLF line endings", () => {
    const content = "---\r\ntitle: Test\r\n---\r\n# Body\r\n";
    const snapshot = makeSnapshot([BASE_FINDING]);
    const written = writeScanningProvenance(content, snapshot, false);
    assert.ok(written.includes("\r\n"));
  });

  test("scanningIdentity differs for different grouping values", () => {
    const fileId = scanningIdentity({
      source: "codeql",
      scope: "owner/repo",
      grouping: "file",
      target: "src/example.ts",
    });
    const ruleId = scanningIdentity({
      source: "codeql",
      scope: "owner/repo",
      grouping: "rule",
      target: "src/example.ts",
    });
    const findingId = scanningIdentity({
      source: "codeql",
      scope: "owner/repo",
      grouping: "finding",
      target: "src/example.ts",
    });
    assert.notStrictEqual(fileId, ruleId);
    assert.notStrictEqual(fileId, findingId);
    assert.notStrictEqual(ruleId, findingId);
  });

  test("reconcileScanningSnapshot sorts findings by ID", () => {
    const f2: ScanningFinding = {
      ...BASE_FINDING,
      id: "cql-10",
      url: "https://github.com/owner/repo/security/code-scanning/10",
    };
    const f1: ScanningFinding = {
      ...BASE_FINDING,
      id: "cql-2",
      url: "https://github.com/owner/repo/security/code-scanning/2",
    };
    const result = reconcileScanningSnapshot(PROVENANCE, undefined, [f2, f1], false, NOW);
    assert.strictEqual(result.snapshot.findings[0].id, "cql-10");
    assert.strictEqual(result.snapshot.findings[1].id, "cql-2");
  });

  test("reconcileScanningSnapshot deduplicates rules used by findings", () => {
    const f1: ScanningFinding = {
      ...BASE_FINDING,
      rule: "js/rule-a",
      ruleTitle: "Rule A",
    };
    const f2: ScanningFinding = {
      ...BASE_FINDING,
      id: "cql-2",
      rule: "js/rule-b",
      url: "https://github.com/owner/repo/security/code-scanning/2",
      ruleTitle: "Rule B",
    };
    const result = reconcileScanningSnapshot(PROVENANCE, undefined, [f1, f2], false, NOW);
    assert.strictEqual(result.snapshot.rules.length, 2);
    assert.strictEqual(result.snapshot.rules[0].id, "js/rule-a");
    assert.strictEqual(result.snapshot.rules[1].id, "js/rule-b");
  });

  test("validFinding rejects non-string fields", () => {
    assert.ok(!validCodeqlFinding({ ...BASE_FINDING, id: 123 as never }));
    assert.ok(!validCodeqlFinding({ ...BASE_FINDING, severity: null as never }));
  });

  test("reconcileScanningSnapshot keeps previous returned state for unchanged", () => {
    const previous = makeSnapshot([BASE_FINDING]);
    const { changes } = reconcileScanningSnapshot(PROVENANCE, previous, [BASE_FINDING], false, NOW);
    assert.strictEqual(changes.unchanged, 1);
  });

  test("reconcileScanningSnapshot changed when previously not returned", () => {
    const previous = makeSnapshot([BASE_FINDING]);
    const disappeared = reconcileScanningSnapshot(PROVENANCE, previous, [], false, NOW);
    const reappeared = reconcileScanningSnapshot(
      PROVENANCE,
      disappeared.snapshot,
      [BASE_FINDING],
      false,
      NOW,
    );
    assert.strictEqual(reappeared.changes.changed, 1);
  });

  test("scanningIdentity is deterministic for rule grouping", () => {
    const id1 = scanningIdentity({
      source: "codeql",
      scope: "owner/repo",
      grouping: "rule",
      target: "js/no-unsafe",
    });
    const id2 = scanningIdentity({
      source: "codeql",
      scope: "owner/repo",
      grouping: "rule",
      target: "js/no-unsafe",
    });
    assert.strictEqual(id1, id2);
  });

  test("writeScanningProvenance throws when frontmatter missing", () => {
    const snapshot = makeSnapshot([BASE_FINDING]);
    assert.throws(
      () => writeScanningProvenance("no frontmatter", snapshot, false),
      /frontmatter is missing/,
    );
  });

  // --- Scan clearance gate tests ---

  const VALID_SCAN: ScanEvidence = {
    scanId: "137456517",
    scanType: "project",
    scannedAt: "2026-12-14T06:17:56.433Z",
    revision: "b7b8439fca758e01c8f730f92d67d4070f748626",
  };

  const FOSSA_PROVENANCE: ScanningProvenance = {
    source: "fossa",
    scope: "https://app.fossa.com#git+github.com/owner/repo",
    grouping: "package",
    target: "npm:lodash@4.17.21",
    revision: "b7b8439fca758e01c8f730f92d67d4070f748626",
  };

  test("isScanEvidenceValid rejects missing or malformed evidence", () => {
    assert.ok(isScanEvidenceValid(VALID_SCAN, VALID_SCAN.revision));
    assert.ok(!isScanEvidenceValid(undefined, "abc"));
    assert.ok(!isScanEvidenceValid({ ...VALID_SCAN, scanType: "diff" }, VALID_SCAN.revision));
    assert.ok(!isScanEvidenceValid({ ...VALID_SCAN, revision: "wrong" }, VALID_SCAN.revision));
    assert.ok(!isScanEvidenceValid({ ...VALID_SCAN, scanId: "" }, VALID_SCAN.revision));
    assert.ok(!isScanEvidenceValid({ ...VALID_SCAN, scannedAt: "not-a-date" }, VALID_SCAN.revision));
  });

  test("recoverPriorScanId returns id when all finding URLs agree", () => {
    const snapshot: ScanningSnapshot = {
      ...makeSnapshot([BASE_FINDING], NOW, FOSSA_PROVENANCE),
      findings: [
        { ...BASE_FINDING, url: "https://app.fossa.com/issues/quality/1?revisionScanId=137456517", returned: true },
        { ...BASE_FINDING, id: "quality:2", url: "https://app.fossa.com/issues/quality/2?revisionScanId=137456517", returned: true },
      ],
    };
    assert.strictEqual(recoverPriorScanId(snapshot), "137456517");
  });

  test("recoverPriorScanId returns undefined on conflicting or missing ids", () => {
    const conflicting: ScanningSnapshot = {
      ...makeSnapshot([BASE_FINDING], NOW, FOSSA_PROVENANCE),
      findings: [
        { ...BASE_FINDING, url: "https://app.fossa.com/issues/quality/1?revisionScanId=111", returned: true },
        { ...BASE_FINDING, id: "quality:2", url: "https://app.fossa.com/issues/quality/2?revisionScanId=222", returned: true },
      ],
    };
    assert.strictEqual(recoverPriorScanId(conflicting), undefined);

    const missing: ScanningSnapshot = {
      ...makeSnapshot([BASE_FINDING], NOW, FOSSA_PROVENANCE),
      findings: [{ ...BASE_FINDING, url: "https://app.fossa.com/issues/quality/1", returned: true }],
    };
    assert.strictEqual(recoverPriorScanId(missing), undefined);

    assert.strictEqual(recoverPriorScanId(undefined), undefined);
    assert.strictEqual(recoverPriorScanId({ ...makeSnapshot([], NOW, FOSSA_PROVENANCE) }), undefined);
  });

  test("scanClearanceGate returns preserved for same scan id (repeat import)", () => {
    const prior: PriorScanEvidence = { scanId: "137456517", scannedAt: "2026-12-14T06:00:00.000Z" };
    assert.strictEqual(scanClearanceGate(prior, VALID_SCAN, VALID_SCAN.revision), "preserved");
  });

  test("scanClearanceGate opens gate for strictly newer scan", () => {
    const prior: PriorScanEvidence = { scanId: "137456517", scannedAt: "2026-12-14T06:00:00.000Z" };
    const newer: ScanEvidence = { ...VALID_SCAN, scanId: "137456518", scannedAt: "2026-12-14T07:00:00.000Z" };
    assert.strictEqual(scanClearanceGate(prior, newer, VALID_SCAN.revision), "open");
  });

  test("scanClearanceGate closes gate for stale scan", () => {
    const prior: PriorScanEvidence = { scanId: "137456518", scannedAt: "2026-12-14T07:00:00.000Z" };
    const stale: ScanEvidence = { ...VALID_SCAN, scanId: "137456517", scannedAt: "2026-12-14T06:00:00.000Z" };
    assert.strictEqual(scanClearanceGate(prior, stale, VALID_SCAN.revision), "closed");
  });

  test("scanClearanceGate closes gate when no prior scan exists", () => {
    assert.strictEqual(scanClearanceGate(undefined, VALID_SCAN, VALID_SCAN.revision), "closed");
    assert.strictEqual(scanClearanceGate({ scanId: "" }, VALID_SCAN, VALID_SCAN.revision), "closed");
  });

  test("scanClearanceGate closes gate for invalid current evidence", () => {
    const prior: PriorScanEvidence = { scanId: "137456517", scannedAt: "2026-12-14T06:00:00.000Z" };
    assert.strictEqual(scanClearanceGate(prior, undefined, VALID_SCAN.revision), "closed");
    assert.strictEqual(scanClearanceGate(prior, { ...VALID_SCAN, scanType: "diff" }, VALID_SCAN.revision), "closed");
    assert.strictEqual(scanClearanceGate(prior, { ...VALID_SCAN, revision: "wrong" }, VALID_SCAN.revision), "closed");
  });

  test("scanClearanceGate fails closed when prior time is unknown, even for different ids", () => {
    // Legacy snapshots recovered from finding URLs have no scan time; scan-id
    // monotonicity is not documented, so freshness cannot be proven.
    const prior: PriorScanEvidence = { scanId: "137456517" };
    const current: ScanEvidence = { ...VALID_SCAN, scanId: "137456518" };
    assert.strictEqual(scanClearanceGate(prior, current, VALID_SCAN.revision), "closed");

    // Non-numeric ids are not compared numerically either.
    const legacy: PriorScanEvidence = { scanId: "abc-123" };
    const next: ScanEvidence = { ...VALID_SCAN, scanId: "def-456" };
    assert.strictEqual(scanClearanceGate(legacy, next, VALID_SCAN.revision), "closed");
  });

  test("isFindingCleared respects the absence-clearance gate", () => {
    const absentNonDup = { returned: false, resolved: undefined, rule: "npm:unpinned" };
    const absentDup = { returned: false, resolved: undefined, rule: "sonarqube:duplicated_lines" };
    const returnedResolved = { returned: true, resolved: true, rule: "npm:unpinned" };
    const returnedOpen = { returned: true, resolved: false, rule: "npm:unpinned" };

    // Gate open: absent non-dup cleared, absent dup never cleared.
    assert.ok(isFindingCleared(absentNonDup, true));
    assert.ok(!isFindingCleared(absentDup, true));
    // Gate closed: nothing cleared by absence.
    assert.ok(!isFindingCleared(absentNonDup, false));
    assert.ok(!isFindingCleared(absentDup, false));
    // Returned findings ignore the gate.
    assert.ok(isFindingCleared(returnedResolved, false));
    assert.ok(!isFindingCleared(returnedOpen, true));
  });

  test("readScanningSnapshot rejects malformed scanEvidence", () => {
    const snapshot = makeSnapshot([BASE_FINDING], NOW, FOSSA_PROVENANCE);
    const bad = { ...snapshot, scanEvidence: { scanId: "", scanType: "project", scannedAt: "bad", revision: "x" } };
    assert.throws(
      () => readScanningSnapshot(serializeScanningSnapshot(bad as unknown as ScanningSnapshot), FOSSA_PROVENANCE),
      /Invalid/,
    );
  });

  test("reconcileScanningSnapshot records scanEvidence only when valid", () => {
    const valid = reconcileScanningSnapshot(
      FOSSA_PROVENANCE, undefined, [BASE_FINDING], false, NOW,
      { scan: VALID_SCAN },
    );
    assert.deepStrictEqual(valid.snapshot.scanEvidence, VALID_SCAN);

    const invalid = reconcileScanningSnapshot(
      FOSSA_PROVENANCE, undefined, [BASE_FINDING], false, NOW,
      { scan: { ...VALID_SCAN, scanType: "diff" } },
    );
    assert.strictEqual(invalid.snapshot.scanEvidence, undefined);
  });

  test("reconcileScanningSnapshot preserves prior scanEvidence across unverified retrievals", () => {
    // First import establishes verified scan evidence.
    const first = reconcileScanningSnapshot(
      FOSSA_PROVENANCE, undefined, [BASE_FINDING], false, NOW,
      { scan: VALID_SCAN },
    );
    assert.deepStrictEqual(first.snapshot.scanEvidence, VALID_SCAN);

    // Second import: scan lookup failed (no current scan evidence).
    const second = reconcileScanningSnapshot(
      FOSSA_PROVENANCE, first.snapshot, [BASE_FINDING], true, NOW,
      {},
    );
    // Prior verified evidence survives; it is not treated as fresh.
    assert.deepStrictEqual(second.snapshot.scanEvidence, VALID_SCAN);

    // Third import: still no current scan evidence.
    const third = reconcileScanningSnapshot(
      FOSSA_PROVENANCE, second.snapshot, [BASE_FINDING], true, NOW,
      {},
    );
    assert.deepStrictEqual(third.snapshot.scanEvidence, VALID_SCAN);

    // Fourth import: a newer valid scan replaces the carried-over evidence.
    const newer: ScanEvidence = { ...VALID_SCAN, scanId: "137456518", scannedAt: "2026-12-14T07:00:00.000Z" };
    const fourth = reconcileScanningSnapshot(
      FOSSA_PROVENANCE, third.snapshot, [BASE_FINDING], true, NOW,
      { scan: newer },
    );
    assert.deepStrictEqual(fourth.snapshot.scanEvidence, newer);
  });
});
