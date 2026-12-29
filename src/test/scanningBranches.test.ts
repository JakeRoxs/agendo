import * as assert from "node:assert";
import {
  branchFindingDispositions,
  consolidatedScanningTarget,
  isBranchConsolidated,
  readScannerBranches,
  scannerBranchKey,
  serializeScannerBranches,
  type BranchFindingDispositionKind,
  type ScannerBranchRecord,
} from "../todos/scanningBranches";
import type { ScanningFinding, ScanningGrouping } from "../todos/codeScanningService";
import {
  DUPLICATION_RULE,
  type ScanningProvenance,
  type ScanningSnapshot,
  serializeScanningSnapshot,
} from "../todos/scanningSnapshot";
import type { ScanningSource } from "../todos/todoModel";

const NOW = "2026-10-25T22:00:00.000Z";

const CODEQL_FILE: ScanningProvenance = {
  source: "codeql",
  scope: "owner/repo",
  grouping: "file",
  target: "src/example.ts",
};

const FOSSA_PACKAGE: ScanningProvenance = {
  source: "fossa",
  scope: "https://app.fossa.com/#git+github.com/owner/repo",
  grouping: "package",
  target: "npm:diff@8.0.4",
  revision: "abc123def456",
};

const SONARQUBE_FILE: ScanningProvenance = {
  source: "sonarqube",
  scope: "sonarqube:project-key",
  grouping: "file",
  target: "src/main.ts",
};

const SOURCES: ScanningSource[] = ["codeql", "sonarqube", "fossa"];
const GROUPINGS: ScanningGrouping[] = ["file", "rule", "finding", "package"];

/** Snapshot findings carry an explicit `returned` flag; default to returned. */
type LaneFinding = ScanningFinding & { returned: boolean };

function codeqlFinding(
  id: string,
  overrides: Partial<LaneFinding> = {},
): LaneFinding {
  return {
    id,
    rule: "js/no-unsafe",
    severity: "warning",
    message: "Unsafe usage",
    path: "src/example.ts",
    line: 10,
    url: `https://github.com/owner/repo/security/code-scanning/${id}`,
    returned: true,
    ...overrides,
  };
}

function fossaFinding(id: string, overrides: Partial<LaneFinding> = {}): LaneFinding {
  return {
    id,
    rule: "vulnerability",
    severity: "high",
    message: "CVE-2026-0001",
    path: "npm:diff@8.0.4",
    url: "https://app.fossa.com/issues/vulnerability/1",
    returned: true,
    ...overrides,
  };
}

/** SonarQube findings carry no URL (URL-free provenance). */
function sonarFinding(id: string, overrides: Partial<LaneFinding> = {}): LaneFinding {
  return {
    id,
    rule: "sonar:rule1",
    severity: "CRITICAL",
    message: "Sonar finding",
    path: "src/main.ts",
    line: 10,
    returned: true,
    ...overrides,
  };
}

/** Hand-built lane snapshot; findings carry an explicit `returned` flag. */
function laneSnapshot(
  provenance: ScanningProvenance,
  findings: Array<ScanningFinding & { returned: boolean }>,
  clearedIds?: string[],
): ScanningSnapshot {
  return {
    ...provenance,
    version: 1,
    retrievedAt: NOW,
    findings,
    rules: [],
    ...(clearedIds ? { clearedIds } : {}),
  };
}

function record(
  provenance: ScanningProvenance,
  findings: Array<ScanningFinding & { returned: boolean }>,
  clearedIds?: string[],
  incomplete?: boolean,
): ScannerBranchRecord {
  const snapshot = laneSnapshot(provenance, findings, clearedIds);
  return incomplete === undefined ? { snapshot } : { snapshot, incomplete };
}

function dispositions(
  provenance: ScanningProvenance,
  findings: Array<ScanningFinding & { returned: boolean }>,
  clearedIds?: string[],
  incomplete?: boolean,
): Record<string, BranchFindingDispositionKind> {
  return Object.fromEntries(
    branchFindingDispositions(record(provenance, findings, clearedIds, incomplete)).map(
      (entry) => [entry.finding.id, entry.disposition],
    ),
  );
}

suite("scanningBranches", () => {
  suite("isBranchConsolidated", () => {
    test("consolidates CodeQL file, SonarQube file, and FOSSA package", () => {
      for (const source of SOURCES) {
        for (const grouping of GROUPINGS) {
          const expected =
            (source === "codeql" && grouping === "file") ||
            (source === "sonarqube" && grouping === "file") ||
            (source === "fossa" && grouping === "package");
          assert.strictEqual(
            isBranchConsolidated(source, grouping),
            expected,
            `${source}/${grouping}`,
          );
        }
      }
    });

    test("excludes SonarQube in non-file groupings", () => {
      for (const grouping of GROUPINGS.filter((g) => g !== "file")) {
        assert.strictEqual(isBranchConsolidated("sonarqube", grouping), false, grouping);
      }
    });

    test("excludes non-file CodeQL and non-package FOSSA groupings", () => {
      for (const grouping of GROUPINGS.filter((g) => g !== "file")) {
        assert.strictEqual(isBranchConsolidated("codeql", grouping), false, grouping);
      }
      for (const grouping of GROUPINGS.filter((g) => g !== "package")) {
        assert.strictEqual(isBranchConsolidated("fossa", grouping), false, grouping);
      }
    });
  });

  suite("consolidatedScanningTarget", () => {
    test("strips the final version from a FOSSA package coordinate", () => {
      assert.strictEqual(consolidatedScanningTarget("fossa", "package", "npm:diff@8.0.4"), "npm:diff");
      assert.strictEqual(consolidatedScanningTarget("fossa", "package", "npm:qs@6.16.1"), "npm:qs");
    });

    test("preserves an npm scoped name while stripping the version", () => {
      assert.strictEqual(
        consolidatedScanningTarget("fossa", "package", "npm:@types/node@18.19.0"),
        "npm:@types/node",
      );
      assert.strictEqual(
        consolidatedScanningTarget("fossa", "package", "npm:@babel/core@7.24.0"),
        "npm:@babel/core",
      );
    });

    test("is a no-op when the suffix is not a version", () => {
      assert.strictEqual(consolidatedScanningTarget("fossa", "package", "npm:diff"), "npm:diff");
      assert.strictEqual(consolidatedScanningTarget("fossa", "package", "npm:@types/node"), "npm:@types/node");
      assert.strictEqual(
        consolidatedScanningTarget("fossa", "package", "git+github.com/owner/repo"),
        "git+github.com/owner/repo",
      );
    });

    test("is a no-op for sources or groupings outside FOSSA package", () => {
      assert.strictEqual(consolidatedScanningTarget("codeql", "file", "src/a.ts@1.0.0"), "src/a.ts@1.0.0");
      assert.strictEqual(
        consolidatedScanningTarget("fossa", "finding", "npm:diff@8.0.4"),
        "npm:diff@8.0.4",
      );
      assert.strictEqual(
        consolidatedScanningTarget("sonarqube", "file", "npm:diff@8.0.4"),
        "npm:diff@8.0.4",
      );
    });

    test("rejects a malformed coordinate that would leave an empty head", () => {
      assert.strictEqual(consolidatedScanningTarget("fossa", "package", "@8.0.4"), "@8.0.4");
      assert.strictEqual(consolidatedScanningTarget("fossa", "package", "npm:diff/@8.0.4"), "npm:diff/@8.0.4");
    });

    test("handles prerelease and build metadata suffixes", () => {
      assert.strictEqual(
        consolidatedScanningTarget("fossa", "package", "npm:diff@1.0.0-beta.1"),
        "npm:diff",
      );
      assert.strictEqual(
        consolidatedScanningTarget("fossa", "package", "npm:diff@2.0.2+build.5"),
        "npm:diff",
      );
    });
  });

  suite("scannerBranchKey", () => {
    test("encodes the default lane as a distinct literal", () => {
      assert.strictEqual(scannerBranchKey(undefined), "default");
      assert.strictEqual(scannerBranchKey("default"), "b:default");
      assert.notStrictEqual(scannerBranchKey(undefined), scannerBranchKey("default"));
    });

    test("prefixes and escapes named branches", () => {
      assert.strictEqual(scannerBranchKey("main"), "b:main");
      assert.strictEqual(scannerBranchKey("feature/x"), "b:feature/x");
      assert.strictEqual(scannerBranchKey("a:b"), "b:a\\:b");
      assert.strictEqual(scannerBranchKey("a\\b"), "b:a\\\\b");
    });

    test("is collision-free across distinct branch values", () => {
      const keys = new Set([
        undefined,
        "default",
        "",
        "main",
        "main ",
        "a:b",
        "a\\:b",
        "a\\b",
        "a\\\\b",
        "b:main",
      ]);
      assert.strictEqual(keys.size, 10);
      assert.strictEqual(
        new Set([...keys].map((branch) => scannerBranchKey(branch))).size,
        10,
      );
    });

    test("round-trips through the reader's key decoder", () => {
      // Verified indirectly: readScannerBranches rejects a key that does not
      // decode to the lane's branch value.
      const provenance = CODEQL_FILE;
      const serialized = serializeScannerBranches([
        record(provenance, [codeqlFinding("cql-1")]),
        record({ ...provenance, branch: "dev" }, [codeqlFinding("cql-2")]),
      ]);
      const lanes = JSON.parse(serialized.slice(serialized.indexOf("\n") + 1, -3)) as {
        lanes: Array<{ key: string; branch: string | null }>;
      };
      assert.deepStrictEqual(
        lanes.lanes.map((lane) => lane.key),
        ["default", "b:dev"],
      );
      assert.deepStrictEqual(
        lanes.lanes.map((lane) => lane.branch),
        [null, "dev"],
      );
    });
  });

  suite("serializeScannerBranches", () => {
    test("emits a versioned single-line container", () => {
      const serialized = serializeScannerBranches([record(CODEQL_FILE, [codeqlFinding("cql-1")])]);
      assert.match(serialized, /^<!-- agendo:scan-branches\n/);
      assert.match(serialized, /\n-->$/);
      assert.strictEqual(serialized.split("\n").length, 3);
      const container = JSON.parse(serialized.slice(serialized.indexOf("\n") + 1, -3));
      assert.strictEqual(container.version, 1);
      assert.strictEqual(container.lanes.length, 1);
    });

    test("escapes angle brackets so the marker cannot terminate early", () => {
      const finding = codeqlFinding("cql-1", { message: "see <b> and --> here" });
      const serialized = serializeScannerBranches([record(CODEQL_FILE, [finding])]);
      const payload = serialized.slice(serialized.indexOf("\n") + 1, -3);
      assert.ok(!payload.includes("<b>"));
      assert.ok(!payload.includes("-->"));
      assert.ok(payload.includes("\\u003c"), "payload escapes the left angle bracket");
      assert.ok(payload.includes("\\u003e"), "payload escapes the right angle bracket");
      const parsed = JSON.parse(payload);
      assert.strictEqual(parsed.lanes[0].snapshot.findings[0].message, "see <b> and --> here");
    });

    test("omits the incomplete flag when unset and preserves it when set", () => {
      const plain = serializeScannerBranches([record(CODEQL_FILE, [codeqlFinding("cql-1")])]);
      assert.ok(!plain.includes('"incomplete"'));
      const incomplete = serializeScannerBranches([
        record(CODEQL_FILE, [codeqlFinding("cql-1")], undefined, true),
      ]);
      assert.ok(incomplete.includes('"incomplete":true'));
    });
  });

  suite("readScannerBranches", () => {
    test("returns undefined when the todo carries no container", () => {
      assert.strictEqual(readScannerBranches("# Plain todo\n", CODEQL_FILE), undefined);
      assert.strictEqual(readScannerBranches(serializeScanningSnapshot(laneSnapshot(CODEQL_FILE, [])), CODEQL_FILE), undefined);
    });

    test("round-trips multiple lanes including the default lane", () => {
      const lanes = [
        record(CODEQL_FILE, [codeqlFinding("cql-1")]),
        record({ ...CODEQL_FILE, branch: "dev" }, [codeqlFinding("cql-2")]),
        record({ ...CODEQL_FILE, branch: "release/1.2" }, [codeqlFinding("cql-3")]),
      ];
      const read = readScannerBranches(serializeScannerBranches(lanes), CODEQL_FILE);
      assert.ok(read);
      assert.strictEqual(read.length, 3);
      assert.deepStrictEqual(
        read.map((lane) => lane.snapshot.branch),
        [undefined, "dev", "release/1.2"],
      );
      assert.deepStrictEqual(
        read.map((lane) => lane.snapshot.findings.map((f) => f.id)),
        [["cql-1"], ["cql-2"], ["cql-3"]],
      );
    });

    test("preserves the default lane as distinct from a branch named default", () => {
      const lanes = [
        record(CODEQL_FILE, [codeqlFinding("cql-1")]),
        record({ ...CODEQL_FILE, branch: "default" }, [codeqlFinding("cql-2")]),
      ];
      const read = readScannerBranches(serializeScannerBranches(lanes), CODEQL_FILE);
      assert.ok(read);
      assert.deepStrictEqual(
        read.map((lane) => lane.snapshot.branch),
        [undefined, "default"],
      );
    });

    test("carries the incomplete flag through the round trip", () => {
      const read = readScannerBranches(
        serializeScannerBranches([record(CODEQL_FILE, [codeqlFinding("cql-1")], undefined, true)]),
        CODEQL_FILE,
      );
      assert.ok(read);
      assert.strictEqual(read[0].incomplete, true);
    });

    test("normalizes a raw-version target onto the expected target", () => {
      const expected: ScanningProvenance = { ...FOSSA_PACKAGE, target: "npm:diff" };
      const lanes = [record({ ...FOSSA_PACKAGE, target: "npm:diff@8.0.4" }, [fossaFinding("fossa:1")])];
      const read = readScannerBranches(serializeScannerBranches(lanes), expected);
      assert.ok(read);
      assert.strictEqual(read.length, 1);
      assert.strictEqual(read[0].snapshot.target, "npm:diff@8.0.4");
    });

    test("throws on a mismatched normalized target", () => {
      const expected: ScanningProvenance = { ...FOSSA_PACKAGE, target: "npm:diff" };
      const lanes = [record({ ...FOSSA_PACKAGE, target: "npm:qs@6.16.1" }, [fossaFinding("fossa:1")])];
      assert.throws(
        () => readScannerBranches(serializeScannerBranches(lanes), expected),
        /mismatched target/,
      );
    });

    test("throws on duplicate containers", () => {
      const one = serializeScannerBranches([record(CODEQL_FILE, [codeqlFinding("cql-1")])]);
      assert.throws(
        () => readScannerBranches(`${one}\n\n${one}`, CODEQL_FILE),
        /Duplicate consolidated branch containers/,
      );
    });

    test("throws on duplicate lane keys", () => {
      const lanes = [
        record(CODEQL_FILE, [codeqlFinding("cql-1")]),
        record(CODEQL_FILE, [codeqlFinding("cql-2")]),
      ];
      const serialized = serializeScannerBranches(lanes);
      assert.throws(
        () => readScannerBranches(serialized, CODEQL_FILE),
        /Duplicate consolidated branch lane "default" for branch "default"/,
      );
    });

    test("rejects a duplicate branch even across raw package versions", () => {
      const lanes = [
        record({ ...FOSSA_PACKAGE, target: "npm:diff@8.0.4" }, [fossaFinding("fossa:1")]),
        record({ ...FOSSA_PACKAGE, target: "npm:diff@9.0.0" }, [fossaFinding("fossa:2")]),
      ];
      assert.throws(
        () =>
          readScannerBranches(serializeScannerBranches(lanes), { ...FOSSA_PACKAGE, target: "npm:diff" }),
        /Duplicate consolidated branch lane "default" for branch "default"/,
      );
    });

    test("rejects a duplicate named branch even across raw package versions", () => {
      const provenance = { ...FOSSA_PACKAGE, branch: "dev" };
      const lanes = [
        record({ ...provenance, target: "npm:diff@8.0.4" }, [fossaFinding("fossa:1")]),
        record({ ...provenance, target: "npm:diff@9.0.0" }, [fossaFinding("fossa:2")]),
      ];
      assert.throws(
        () =>
          readScannerBranches(serializeScannerBranches(lanes), { ...provenance, target: "npm:diff" }),
        /Duplicate consolidated branch lane "b:dev" for branch "dev"/,
      );
    });

    test("accepts a single raw-version target for legacy seeding", () => {
      const lanes = [record({ ...FOSSA_PACKAGE, target: "npm:diff@8.0.4" }, [fossaFinding("fossa:1")])];
      const read = readScannerBranches(serializeScannerBranches(lanes), {
        ...FOSSA_PACKAGE,
        target: "npm:diff",
      });
      assert.ok(read);
      assert.strictEqual(read.length, 1);
      assert.strictEqual(read[0].snapshot.target, "npm:diff@8.0.4");
    });

    test("allows distinct named branches with the same normalized target", () => {
      const lanes = [
        record({ ...CODEQL_FILE, branch: "main" }, [codeqlFinding("cql-1")]),
        record({ ...CODEQL_FILE, branch: "dev" }, [codeqlFinding("cql-2")]),
      ];
      const read = readScannerBranches(serializeScannerBranches(lanes), CODEQL_FILE);
      assert.ok(read);
      assert.deepStrictEqual(read.map((lane) => lane.snapshot.branch), ["main", "dev"]);
    });

    test("distinguishes the default lane from a branch literally named null", () => {
      const lanes = [
        record(CODEQL_FILE, [codeqlFinding("cql-1")]),
        record({ ...CODEQL_FILE, branch: "null" }, [codeqlFinding("cql-2")]),
      ];
      const read = readScannerBranches(serializeScannerBranches(lanes), CODEQL_FILE);
      assert.ok(read);
      assert.deepStrictEqual(read.map((lane) => lane.snapshot.branch), [undefined, "null"]);
    });

    test("throws on a mismatched source, grouping, or scope", () => {
      const lanes = [record(CODEQL_FILE, [codeqlFinding("cql-1")])];
      assert.throws(
        () => readScannerBranches(serializeScannerBranches(lanes), { ...CODEQL_FILE, source: "fossa" }),
        /mismatched scanner source/,
      );
      assert.throws(
        () => readScannerBranches(serializeScannerBranches(lanes), { ...CODEQL_FILE, grouping: "rule" }),
        /mismatched grouping/,
      );
      assert.throws(
        () => readScannerBranches(serializeScannerBranches(lanes), { ...CODEQL_FILE, scope: "other/repo" }),
        /mismatched scope/,
      );
    });

    test("throws on malformed containers", () => {
      const base = "# Todo\n";
      assert.throws(
        () => readScannerBranches(`${base}<!-- agendo:scan-branches\nnot json\n-->`, CODEQL_FILE),
        /not valid JSON/,
      );
      assert.throws(
        () => readScannerBranches(`${base}<!-- agendo:scan-branches\n{"version":2,"lanes":[]}\n-->`, CODEQL_FILE),
        /unsupported version/,
      );
      assert.throws(
        () => readScannerBranches(`${base}<!-- agendo:scan-branches\n{"version":1,"lanes":[]}\n-->`, CODEQL_FILE),
        /no lanes/,
      );
      assert.throws(
        () => readScannerBranches(`${base}<!-- agendo:scan-branches\n{"version":1,"lanes":[{"key":"default"}]}\n-->`, CODEQL_FILE),
        /malformed/,
      );
    });

    test("throws when a lane key does not decode to its branch value", () => {
      const serialized = serializeScannerBranches([record(CODEQL_FILE, [codeqlFinding("cql-1")])]);
      const tampered = serialized.replace('"branch":null', '"branch":"dev"');
      assert.throws(() => readScannerBranches(tampered, CODEQL_FILE), /does not match its branch value/);
    });

    test("throws when a lane snapshot fails v1 validation", () => {
      const serialized = serializeScannerBranches([record(CODEQL_FILE, [codeqlFinding("cql-1")])]);
      const tampered = serialized.replace(`"retrievedAt":"${NOW}"`, '"retrievedAt":"not-a-date"');
      assert.notStrictEqual(tampered, serialized);
      assert.throws(() => readScannerBranches(tampered, CODEQL_FILE), /failed snapshot validation/);
    });

    test("round-trips SonarQube file lanes with multiple branches", () => {
      const lanes = [
        record(SONARQUBE_FILE, [sonarFinding("sq-1")]),
        record({ ...SONARQUBE_FILE, branch: "dev" }, [sonarFinding("sq-2")]),
      ];
      const read = readScannerBranches(serializeScannerBranches(lanes), SONARQUBE_FILE);
      assert.ok(read);
      assert.strictEqual(read.length, 2);
      assert.deepStrictEqual(
        read.map((lane) => lane.snapshot.branch),
        [undefined, "dev"],
      );
      assert.deepStrictEqual(
        read.map((lane) => lane.snapshot.findings.map((f) => f.id)),
        [["sq-1"], ["sq-2"]],
      );
    });

    test("accepts CRLF branch containers but rejects a truncated marker", () => {
      const lane = record(SONARQUBE_FILE, [sonarFinding("sq-1")]);
      const serialized = serializeScannerBranches([lane]);
      assert.deepStrictEqual(
        readScannerBranches(serialized.replace(/\n/g, "\r\n"), SONARQUBE_FILE),
        [lane],
      );
      assert.throws(
        () => readScannerBranches(serialized.slice(0, -3), SONARQUBE_FILE),
        /branch container is malformed/,
      );
    });

    test("rejects duplicate SonarQube branch lanes", () => {
      const lanes = [
        record(SONARQUBE_FILE, [sonarFinding("sq-1")]),
        record(SONARQUBE_FILE, [sonarFinding("sq-2")]),
      ];
      assert.throws(
        () => readScannerBranches(serializeScannerBranches(lanes), SONARQUBE_FILE),
        /Duplicate consolidated branch lane "default" for branch "default"/,
      );
    });

    test("rejects a mismatched SonarQube scope", () => {
      const lanes = [record(SONARQUBE_FILE, [sonarFinding("sq-1")])];
      assert.throws(
        () =>
          readScannerBranches(
            serializeScannerBranches(lanes),
            { ...SONARQUBE_FILE, scope: "sonarqube:other-key" },
          ),
        /mismatched scope/,
      );
    });

    test("rejects a mismatched SonarQube grouping", () => {
      const lanes = [record(SONARQUBE_FILE, [sonarFinding("sq-1")])];
      assert.throws(
        () =>
          readScannerBranches(
            serializeScannerBranches(lanes),
            { ...SONARQUBE_FILE, grouping: "rule" },
          ),
        /mismatched grouping/,
      );
    });

    test("rejects a mismatched SonarQube source", () => {
      const lanes = [record(SONARQUBE_FILE, [sonarFinding("sq-1")])];
      assert.throws(
        () =>
          readScannerBranches(
            serializeScannerBranches(lanes),
            { ...SONARQUBE_FILE, source: "codeql" },
          ),
        /mismatched scanner source/,
      );
    });

    test("preserves URL-free SonarQube provenance through the sidecar round trip", () => {
      const lanes = [
        record(SONARQUBE_FILE, [sonarFinding("sq-1")]),
        record({ ...SONARQUBE_FILE, branch: "dev" }, [sonarFinding("sq-2")]),
      ];
      const serialized = serializeScannerBranches(lanes);
      // No scanner hostname may appear in the serialized sidecar.
      assert.doesNotMatch(
        serialized,
        /(^|[^a-z0-9.-])sonar[.]example[.]com($|[^a-z0-9.-])/im,
      );
      const read = readScannerBranches(serialized, SONARQUBE_FILE);
      assert.ok(read);
      for (const lane of read) {
        assert.ok(
          lane.snapshot.scope.startsWith("sonarqube:"),
          "scope must remain canonical URL-free",
        );
        assert.doesNotMatch(
          lane.snapshot.scope,
          /(^|[^a-z0-9.-])sonar[.]example[.]com($|[^a-z0-9.-])/im,
          "no server hostname in canonical scope",
        );
      }
    });
  });

  suite("branchFindingDispositions", () => {
    test("maps scanner-reported state to open, ignored, and resolved", () => {
      const result = dispositions(CODEQL_FILE, [
        codeqlFinding("cql-1"),
        codeqlFinding("cql-2", { ignored: true }),
        codeqlFinding("cql-3", { resolved: true }),
      ]);
      assert.deepStrictEqual(result, {
        "cql-1": "open",
        "cql-2": "ignored",
        "cql-3": "resolved",
      });
    });

    test("reports cleared only for explicit clearedIds", () => {
      const result = dispositions(
        CODEQL_FILE,
        [
          codeqlFinding("cql-1", { returned: false }),
          codeqlFinding("cql-2", { returned: false }),
        ],
        ["cql-1"],
      );
      assert.deepStrictEqual(result, { "cql-1": "cleared", "cql-2": "unknown" });
    });

    test("never infers clearance outside clearedIds", () => {
      const result = dispositions(CODEQL_FILE, [codeqlFinding("cql-1", { returned: false })]);
      assert.strictEqual(result["cql-1"], "unknown");
    });

    test("never clears duplication findings by absence", () => {
      const result = dispositions(CODEQL_FILE, [
        { ...codeqlFinding("cql-1", { returned: false }), rule: "sonarqube:duplicated_lines" },
      ]);
      assert.strictEqual(result["cql-1"], "unknown");
    });

    test("fails closed for an incomplete lane", () => {
      const result = dispositions(
        CODEQL_FILE,
        [
          codeqlFinding("cql-1"),
          codeqlFinding("cql-2", { resolved: true }),
          codeqlFinding("cql-3", { returned: false }),
        ],
        ["cql-3"],
        true,
      );
      assert.deepStrictEqual(result, {
        "cql-1": "unknown",
        "cql-2": "unknown",
        "cql-3": "unknown",
      });
    });

    test("returns one entry per finding with the finding attached", () => {
      const entries = branchFindingDispositions(
        record(CODEQL_FILE, [codeqlFinding("cql-1"), codeqlFinding("cql-2")]),
      );
      assert.strictEqual(entries.length, 2);
      assert.deepStrictEqual(entries.map((entry) => entry.finding.id), ["cql-1", "cql-2"]);
      assert.deepStrictEqual(entries.map((entry) => entry.disposition), ["open", "open"]);
    });

    test("never clears SonarQube duplication findings by absence", () => {
      const result = dispositions(SONARQUBE_FILE, [
        { ...sonarFinding("sq-1", { returned: false }), rule: DUPLICATION_RULE },
      ]);
      assert.strictEqual(result["sq-1"], "unknown");
    });

    test("reports cleared only for explicit clearedIds in SonarQube lanes", () => {
      const result = dispositions(
        SONARQUBE_FILE,
        [
          sonarFinding("sq-1", { returned: false }),
          sonarFinding("sq-2", { returned: false }),
        ],
        ["sq-1"],
      );
      assert.deepStrictEqual(result, { "sq-1": "cleared", "sq-2": "unknown" });
    });

    test("fails closed for an incomplete SonarQube lane", () => {
      const result = dispositions(
        SONARQUBE_FILE,
        [
          sonarFinding("sq-1"),
          sonarFinding("sq-2", { resolved: true }),
          sonarFinding("sq-3", { returned: false }),
        ],
        ["sq-3"],
        true,
      );
      assert.deepStrictEqual(result, {
        "sq-1": "unknown",
        "sq-2": "unknown",
        "sq-3": "unknown",
      });
    });
  });
});
