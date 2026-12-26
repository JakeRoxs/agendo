/**
 * Branch-evidence primitives for consolidated scanner todos.
 *
 * Consolidation merges several scanner lanes (one per selected branch, or per
 * FOSSA package version) into a single todo. The v1 primary snapshot written
 * by `serializeScanningSnapshot` remains the authoritative record for the most
 * recent lane; this module adds an *additive* sidecar block that preserves the
 * other lanes so no evidence is silently dropped when lanes merge.
 *
 * This module is deliberately free of `vscode` and of any scanner I/O. It only
 * reads and writes markdown text.
 */

import type { ScanningFinding, ScanningGrouping } from "./codeScanningService";
import {
  DUPLICATION_RULE,
  isFindingCleared,
  readScanningSnapshot,
  scopeMatches,
  serializeScanningSnapshot,
  type ScanningProvenance,
  type ScanningSnapshot,
} from "./scanningSnapshot";
import type { ScanningSource } from "./todoModel";

/**
 * Sources and groupings that may be consolidated across branches/versions.
 *
 * CodeQL file todos are stable across branches: GitHub assigns the same
 * finding ID to the same code-scanning alert regardless of the branch it was
 * found on, so a file todo can safely aggregate lanes. FOSSA package todos are
 * version-specific: the package coordinate embeds the version, so lanes differ
 * only by version and consolidate on the package name.
 *
 * SonarQube file todos consolidate on the file path, not the branch. Its
 * duplication tracking and issue references are branch-scoped, so lanes are
 * kept strictly isolated: the sidecar preserves every lane's own evidence, and
 * readers such as `getTrackedSonarDuplications` select only the lane for the
 * branch being refreshed. A lane never clears or resolves a finding observed
 * on a different lane.
 */
export function isBranchConsolidated(source: ScanningSource, grouping: ScanningGrouping): boolean {
  return (
    (source === "codeql" && grouping === "file") ||
    (source === "fossa" && grouping === "package") ||
    (source === "sonarqube" && grouping === "file")
  );
}

/**
 * Matches a trailing package version segment: `8.0.4`, `18.19.0`, `7.24.0`,
 * `1.0.0-beta.1`, `2.0.2+build.5`. Deliberately narrow so a package name that
 * merely contains digits is never mistaken for a version.
 */
const VERSION_SUFFIX = /^\d+(?:\.\d+)*(?:[-+][0-9A-Za-z.]+)?$/;

/**
 * Canonical consolidation target for a scanner lane.
 *
 * FOSSA package lanes are keyed by the adapter's canonical coordinate
 * `manager:name@version`. Consolidation strips the final `@version` so all
 * versions of a package collapse onto one todo, while preserving npm scoped
 * names (`npm:@types/node@18.19.0` -> `npm:@types/node`). Every other source
 * or grouping is a no-op: the target is already the consolidation key.
 *
 * The strip is skipped when the suffix is not a version or when removing it
 * would leave an empty or slash-terminated head (a malformed coordinate).
 */
export function consolidatedScanningTarget(
  source: ScanningSource,
  grouping: ScanningGrouping,
  target: string,
): string {
  if (source !== "fossa" || grouping !== "package") return target;
  const separator = target.lastIndexOf("@");
  if (separator <= 0) return target;
  const suffix = target.slice(separator + 1);
  if (!VERSION_SUFFIX.test(suffix)) return target;
  const head = target.slice(0, separator);
  if (!head || head.endsWith("/")) return target;
  return head;
}

/** One scanner lane retained inside a consolidated todo. */
export interface ScannerBranchRecord {
  /** Full v1 snapshot for this lane, validated by the existing reader. */
  snapshot: ScanningSnapshot;
  /**
   * True when the scanner reported HTTP 202 (build in progress / no results
   * yet) for this lane. Dispositions fail closed: no clearance is inferred.
   */
  incomplete?: boolean;
}

/** Disposition of a single finding within a consolidated lane. */
export type BranchFindingDispositionKind = "open" | "ignored" | "resolved" | "cleared" | "unknown";

/** A finding paired with its current disposition. */
export interface BranchFindingDisposition {
  finding: ScanningFinding;
  disposition: BranchFindingDispositionKind;
}

const DEFAULT_BRANCH_KEY = "default";

/**
 * Collision-free key for a lane.
 *
 * The default lane (no branch selected) is encoded as the bare literal
 * `default`; named lanes are prefixed `b:` with `:` and `\` escaped. Because
 * escaping is injective and the prefix distinguishes the default lane from any
 * branch literally named `default`, two distinct branch values (including
 * `undefined`) never collide.
 */
export function scannerBranchKey(branch: string | undefined): string {
  return branch === undefined ? DEFAULT_BRANCH_KEY : `b:${escapeBranchKey(branch)}`;
}

function escapeBranchKey(branch: string): string {
  let escaped = "";
  for (const character of branch) {
    escaped += character === "\\" || character === ":" ? `\\${character}` : character;
  }
  return escaped;
}

type DecodedBranch = { ok: true; branch: string | undefined } | { ok: false };

function decodeBranchKey(key: string): DecodedBranch {
  if (key === DEFAULT_BRANCH_KEY) return { ok: true, branch: undefined };
  if (!key.startsWith("b:")) return { ok: false };
  let branch = "";
  let index = 2;
  while (index < key.length) {
    const character = key[index];
    if (character === "\\") {
      const next = key[index + 1];
      if (next !== "\\" && next !== ":") return { ok: false };
      branch += next;
      index += 2;
      continue;
    }
    branch += character;
    index += 1;
  }
  return { ok: true, branch };
}

const BRANCHES_MARKER = /<!-- agendo:scan-branches\r?\n([\s\S]*?)\r?\n-->/g;

interface SerializedLane {
  key: string;
  branch: string | null;
  incomplete?: boolean;
  snapshot: ScanningSnapshot;
}

interface SerializedContainer {
  version: 1;
  lanes: SerializedLane[];
}

/**
 * Serializes lanes into the additive sidecar block.
 *
 * The container is versioned so a future schema change can be detected rather
 * than silently misread. `<` and `>` are escaped as JSON unicode escapes so a
 * finding message containing `-->` cannot terminate the marker early; the
 * container is emitted on a single line, matching `serializeScanningSnapshot`.
 */
export function serializeScannerBranches(records: readonly ScannerBranchRecord[]): string {
  const lanes: SerializedLane[] = records.map((record) => ({
    key: scannerBranchKey(record.snapshot.branch),
    branch: record.snapshot.branch ?? null,
    ...(record.incomplete === undefined ? {} : { incomplete: record.incomplete }),
    snapshot: record.snapshot,
  }));
  const container: SerializedContainer = { version: 1, lanes };
  const json = JSON.stringify(container);
  const escaped = json
    .split("<")
    .join(String.raw`\u003c`)
    .split(">")
    .join(String.raw`\u003e`);
  return `<!-- agendo:scan-branches
${escaped}
-->`;
}

/**
 * Reads the additive sidecar block.
 *
 * Returns `undefined` when the todo carries no block (the common case for a
 * non-consolidated todo). Throws when the block is present but malformed,
 * duplicated, or inconsistent with the expected provenance: source, grouping,
 * scope, normalized target, lane keys, or any lane's snapshot.
 *
 * Each lane is validated through the existing v1 snapshot reader, so lane
 * evidence stays byte-for-byte compatible with the primary snapshot format.
 * The default lane (`branch: undefined`) is preserved as a distinct lane and
 * never folded into a named branch.
 *
 * **Uniqueness:** exactly one lane per scanner branch. Multiple FOSSA package
 * versions within one branch are separate findings inside a single
 * normalized-target snapshot, never separate lanes. A raw versioned target
 * (`npm:diff@8.0.4`) is still accepted for legacy seeding, but a duplicate
 * branch is rejected even when the raw targets differ.
 */
export function readScannerBranches(
  content: string,
  expected: ScanningProvenance,
): ScannerBranchRecord[] | undefined {
  const matches = [...content.matchAll(BRANCHES_MARKER)];
  const markerCount = [...content.matchAll(/<!-- agendo:scan-branches\b/g)].length;
  if (markerCount === 0) return undefined;
  if (markerCount > 1) {
    throw new Error("Duplicate consolidated branch containers; remove the extra block.");
  }
  if (matches.length !== 1) throw new Error("Consolidated branch container is malformed.");
  const container = parseBranchContainer(matches[0][1]);
  const expectedTarget = consolidatedScanningTarget(
    expected.source,
    expected.grouping,
    expected.target,
  );
  const seen = new Set<string>();
  const records: ScannerBranchRecord[] = [];
  for (const lane of container.lanes) {
    records.push(validateLane(lane, expected, expectedTarget, seen));
  }
  return records;
}

interface ParsedContainer {
  lanes: unknown[];
}

function parseBranchContainer(raw: string): ParsedContainer {
  let container: unknown;
  try {
    container = JSON.parse(raw);
  } catch {
    throw new Error("Consolidated branch container is not valid JSON.");
  }
  if (!isRecord(container) || container.version !== 1) {
    throw new Error("Consolidated branch container is missing or has an unsupported version.");
  }
  const lanes = container.lanes;
  if (!Array.isArray(lanes) || lanes.length === 0) {
    throw new Error("Consolidated branch container has no lanes.");
  }
  return { lanes };
}

function validateLane(
  lane: unknown,
  expected: ScanningProvenance,
  expectedTarget: string,
  seen: Set<string>,
): ScannerBranchRecord {
  if (
    !isRecord(lane) ||
    typeof lane.key !== "string" ||
    !("branch" in lane) ||
    !isRecord(lane.snapshot)
  ) {
    throw new Error("Consolidated branch lane is malformed.");
  }
  const key = lane.key;
  const incomplete = lane.incomplete;
  if (incomplete !== undefined && typeof incomplete !== "boolean") {
    throw new Error(`Consolidated branch lane "${key}" has an invalid incomplete flag.`);
  }
  const decoded = decodeBranchKey(key);
  if (!decoded.ok) throw new Error(`Consolidated branch lane key "${key}" is not decodable.`);
  const laneBranch = laneBranchOf(key, lane.branch);
  if (decoded.branch !== laneBranch) {
    throw new Error(`Consolidated branch lane key "${key}" does not match its branch value.`);
  }

  const snapshot = lane.snapshot as unknown as ScanningSnapshot;
  // JSON.stringify distinguishes the default lane (null) from a branch
  // literally named "null" or "__default__".
  const laneBranchId = JSON.stringify(decoded.branch ?? null);
  if (seen.has(laneBranchId)) {
    throw new Error(
      `Duplicate consolidated branch lane "${key}" for branch "${decoded.branch ?? "default"}".`,
    );
  }
  seen.add(laneBranchId);

  if (snapshot.branch !== laneBranch) {
    throw new Error(`Consolidated branch lane "${key}" disagrees with its snapshot branch.`);
  }
  validateSnapshotAgainstProvenance(key, snapshot, expected, expectedTarget);
  validateSnapshotReader(key, snapshot, expected);

  return {
    snapshot,
    ...(incomplete === undefined ? {} : { incomplete }),
  };
}

function laneBranchOf(key: string, value: unknown): string | undefined {
  if (value === null) return undefined;
  if (typeof value !== "string") {
    throw new TypeError(`Consolidated branch lane "${key}" has an invalid branch value.`);
  }
  return value;
}

function validateSnapshotAgainstProvenance(
  key: string,
  snapshot: ScanningSnapshot,
  expected: ScanningProvenance,
  expectedTarget: string,
): void {
  if (snapshot.source !== expected.source) {
    throw new Error(`Consolidated branch lane "${key}" has a mismatched scanner source.`);
  }
  if (snapshot.grouping !== expected.grouping) {
    throw new Error(`Consolidated branch lane "${key}" has a mismatched grouping.`);
  }
  if (!scopeMatches(snapshot.scope, expected.scope, expected.source)) {
    throw new Error(`Consolidated branch lane "${key}" has a mismatched scope.`);
  }
  if (
    consolidatedScanningTarget(expected.source, expected.grouping, snapshot.target) !== expectedTarget
  ) {
    throw new Error(`Consolidated branch lane "${key}" has a mismatched target.`);
  }
}

/**
 * Validate the lane through the existing v1 reader so evidence format
 * stays identical to the primary snapshot. The lane's own branch and
 * target are authoritative here; cross-lane consistency was checked above.
 */
function validateSnapshotReader(
  key: string,
  snapshot: ScanningSnapshot,
  expected: ScanningProvenance,
): void {
  try {
    readScanningSnapshot(serializeScanningSnapshot(snapshot), {
      ...expected,
      branch: snapshot.branch,
      target: snapshot.target,
    });
  } catch (error) {
    throw new Error(
      `Consolidated branch lane "${key}" failed snapshot validation: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Maps every finding in a lane to a disposition.
 *
 * Clearance is never inferred: a finding is `cleared` only when it is listed
 * explicitly in the lane snapshot's `clearedIds`. Otherwise an absent finding
 * is `unknown`, matching the importer's fail-closed clearance gate.
 *
 * An incomplete lane (HTTP 202) reports every finding as `unknown`. The scanner
 * did not finish, so neither absence-based nor scanner-reported state can be
 * trusted; the importer already blocks auto-completion in that case.
 *
 * `isFindingCleared` is reused only for returned, non-ignored findings. Its
 * ordering semantics are safe there because `validFinding` enforces that
 * `ignored` and `resolved` are mutually exclusive, so checking `ignored` first
 * cannot be shadowed.
 */
export function branchFindingDispositions(
  record: ScannerBranchRecord,
): BranchFindingDisposition[] {
  const clearedIds = new Set(record.snapshot.clearedIds ?? []);
  return record.snapshot.findings.map((finding) => ({
    finding,
    disposition: dispositionOf(finding, record, clearedIds),
  }));
}

/** Persisted snapshot finding shape (carries the importer's `returned` flag). */
type ScannerBranchFinding = ScanningSnapshot["findings"][number];

function dispositionOf(
  finding: ScannerBranchFinding,
  record: ScannerBranchRecord,
  clearedIds: Set<string>,
): BranchFindingDispositionKind {
  if (record.incomplete) return "unknown";
  if (!finding.returned) {
    // Absence-based clearance is only honored when the lane explicitly
    // established it; duplication findings are never cleared by absence.
    if (finding.rule === DUPLICATION_RULE) return "unknown";
    return clearedIds.has(finding.id) ? "cleared" : "unknown";
  }
  if (finding.ignored === true) return "ignored";
  return isFindingCleared(finding, false) ? "resolved" : "open";
}
