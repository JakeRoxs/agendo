import { createHash } from "node:crypto";
import type { ScanningFinding, ScanningGrouping, ScanningSource } from "./codeScanningService";

export type { ScanningFinding } from "./codeScanningService";

export interface ScanningProvenance {
  source: ScanningSource;
  scope: string;
  grouping: ScanningGrouping;
  target: string;
  branch?: string;
  /** Exact scanner revision used for this import (FOSSA currently reports one). */
  revision?: string;
}

export interface FindingChanges {
  added: number;
  changed: number;
  unchanged: number;
  notReturned: number;
  uncompared: number;
}

/**
 * Verified evidence that a full-project scan completed for an exact revision.
 * Only FOSSA imports carry this; it is the shared gate that makes absence of
 * a finding meaningful. Without it, an import that merely retrieves existing
 * results can never clear a finding by absence.
 */
export interface ScanEvidence {
  scanId: string;
  scanType: string;
  /** ISO timestamp reported by the scanner for the scan. */
  scannedAt: string;
  revision: string;
}

export interface ScanningSnapshot extends ScanningProvenance {
  version: 1;
  retrievedAt: string;
  analysisBranch?: string;
  analyzedAt?: string;
  scanEvidence?: ScanEvidence;
  /** Finding IDs established as cleared by absence under a verified scan.
   * Carried forward across imports so a repeat of the same scan preserves
   * established clearance without re-deriving it from absence alone. */
  clearedIds?: string[];
  findings: Array<Omit<ScanningFinding, "ruleTitle" | "ruleDescription"> & { returned: boolean }>;
  rules: Array<{ id: string; title?: string; description?: string }>;
}

/** Prior scan evidence available for comparison; `scannedAt` may be unknown
 * when recovered from persisted finding URLs of older imports. */
export interface PriorScanEvidence {
  scanId: string;
  scannedAt?: string;
}

/** Outcome of the scan-freshness gate.
 *
 * - `"open"`: a strictly newer full-project scan may establish absence-based
 *   clearance for any absent finding.
 * - `"preserved"`: the current scan is the same as the prior scan (repeat
 *   import of a pinned scan). Only clearance already established by that scan
 *   is preserved; a previously-returned finding must not be newly cleared.
 * - `"closed"`: freshness cannot be proven (missing prior, stale, invalid,
 *   or no documented scan ordering). No absence-based clearance.
 */
export type ClearanceGate = "open" | "preserved" | "closed";

export const DUPLICATION_RULE = "sonarqube:duplicated_lines";

export function isFindingCleared(
  finding: Pick<ScanningSnapshot["findings"][number], "returned" | "resolved" | "rule">,
  allowAbsenceClearance: boolean,
): boolean {
  return finding.returned
    ? finding.resolved === true
    : allowAbsenceClearance && finding.rule !== DUPLICATION_RULE;
}

/** True when verified scan evidence can establish absence-based clearance for
 * `revision`. Any missing, malformed, or wrong-type evidence fails closed. */
export function isScanEvidenceValid(evidence: ScanEvidence | undefined, revision: string): boolean {
  if (!evidence) return false;
  return (
    evidence.scanType === "project" &&
    evidence.revision === revision &&
    typeof evidence.scanId === "string" &&
    evidence.scanId.trim() !== "" &&
    Number.isFinite(Date.parse(evidence.scannedAt))
  );
}

const SCAN_ID_QUERY = /revisionScanId=(\d+)/;

/**
 * Recovers the prior scan id from persisted finding URLs. Returns the id only
 * when every finding URL carries the same `revisionScanId`; anything else
 * (missing ids, conflicting ids, no findings) is ambiguous and fails closed.
 */
export function recoverPriorScanId(snapshot: ScanningSnapshot | undefined): string | undefined {
  if (!snapshot?.findings.length) return undefined;
  const ids = new Set<string>();
  for (const finding of snapshot.findings) {
    const match = SCAN_ID_QUERY.exec(finding.url);
    if (!match) return undefined;
    ids.add(match[1]);
  }
  return ids.size === 1 ? [...ids][0] : undefined;
}

/**
 * Decides whether a newly retrieved full-project scan may establish
 * absence-based clearance. Fail-closed whenever freshness cannot be proven:
 *
 * - invalid or missing current evidence: closed
 * - no prior scan evidence: closed
 * - same scan id as the prior scan: preserved (repeat import of a pinned
 *   scan); clearance already established is kept, nothing new is cleared
 * - known prior scan time: current scan must be strictly newer
 * - prior scan time unknown (recovered from finding URLs): closed; scan-id
 *   monotonicity is not documented, so ids cannot establish freshness
 */
export function scanClearanceGate(
  previous: PriorScanEvidence | undefined,
  current: ScanEvidence | undefined,
  revision: string,
): ClearanceGate {
  if (!current || !isScanEvidenceValid(current, revision)) return "closed";
  if (!previous?.scanId) return "closed";
  if (previous.scanId === current.scanId) return "preserved";
  const priorAt = previous.scannedAt ? Date.parse(previous.scannedAt) : Number.NaN;
  const currentAt = Date.parse(current.scannedAt);
  if (!Number.isFinite(priorAt)) return "closed";
  return currentAt > priorAt ? "open" : "closed";
}

const SNAPSHOT = /<!-- agendo:scan-snapshot\n([\s\S]*?)\n-->/;
const ESCAPE_LT = String.raw`\u003c`;

export function scanningIdentity(provenance: ScanningProvenance): string {
  const { source, scope, grouping, target, branch } = provenance;
  let identity: string[];
  if (branch === undefined) {
    identity = grouping === "rule" ? [source, scope, target] : [source, scope, grouping, target];
  } else {
    identity =
      grouping === "rule"
        ? [source, scope, branch, target]
        : [source, scope, branch, grouping, target];
  }
  return createHash("sha256").update(JSON.stringify(identity)).digest("hex");
}

export function validFinding(finding: ScanningFinding): boolean {
  try {
    return (
      [
        finding.id,
        finding.rule,
        finding.severity,
        finding.message,
        finding.path,
        finding.url,
      ].every((value) => typeof value === "string") &&
      Boolean(finding.id && finding.rule) &&
      (finding.resolved === undefined || typeof finding.resolved === "boolean") &&
      (finding.ignored === undefined || typeof finding.ignored === "boolean") &&
      // Ignored and resolved are mutually exclusive dispositions; a finding
      // explicitly ignored must not also carry a resolved flag.
      !(finding.ignored === true && finding.resolved !== undefined) &&
      ["http:", "https:"].includes(new URL(finding.url).protocol) &&
      (finding.line === undefined || (Number.isInteger(finding.line) && finding.line > 0))
    );
  } catch {
    return false;
  }
}

export function readScanningProvenance(content: string): ScanningProvenance | undefined {
  const header = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(content)?.[1];
  if (!header) return;
  const field = (name: string): string | undefined => {
    const value = new RegExp(String.raw`^${name}:\s*([^\r\n]*)$`, "m").exec(header)?.[1].trim();
    if (value === undefined) return;
    if (value.startsWith('"')) {
      const decoded: unknown = JSON.parse(value);
      if (typeof decoded !== "string") throw new Error("Invalid scanner provenance.");
      return decoded;
    }
    return value;
  };
  const source = field("scan_source");
  const scope = field("scan_scope");
  const grouping = field("scan_grouping");
  const target = field("scan_target");
  const branch = field("scan_branch");
  const revision = field("scan_revision");
  if (
    !scope ||
    target === undefined ||
    !["codeql", "sonarqube", "fossa"].includes(source || "") ||
    !["file", "rule", "finding", "package"].includes(grouping || "") ||
    (grouping === "package" && source !== "fossa") ||
    (branch !== undefined && !branch) ||
    (revision !== undefined && !revision) ||
    (source === "fossa" && !revision)
  )
    return;
  const provenance = {
    source: source as ScanningSource,
    scope,
    grouping: grouping as ScanningGrouping,
    target,
    ...(branch === undefined ? {} : { branch }),
    ...(revision === undefined ? {} : { revision }),
  };
  if (field("scan_identity") !== scanningIdentity(provenance)) {
    throw new Error(
      "Scanner provenance does not match its identity; re-import the original scope/grouping.",
    );
  }
  return provenance;
}

export function writeScanningProvenance(
  content: string,
  snapshot: ScanningSnapshot,
  review: boolean,
): string {
  const header = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(content);
  if (!header) throw new Error("Scanner frontmatter is missing.");
  const eol = header[0].includes("\r\n") ? "\r\n" : "\n";
  const lines = header[1]
    .split(/\r?\n/)
    .filter(
      (line) =>
        !/^scan_(?:source|scope|grouping|target|branch|revision|analysis_branch|analyzed_at|refreshed_at|review_required):/.test(line),
    );
  lines.push(
    `scan_source: ${snapshot.source}`,
    `scan_scope: ${JSON.stringify(snapshot.scope)}`,
    `scan_grouping: ${snapshot.grouping}`,
    `scan_target: ${JSON.stringify(snapshot.target)}`,
    ...(snapshot.branch === undefined ? [] : [`scan_branch: ${JSON.stringify(snapshot.branch)}`]),
    ...(snapshot.revision === undefined ? [] : [`scan_revision: ${JSON.stringify(snapshot.revision)}`]),
    `scan_refreshed_at: ${JSON.stringify(snapshot.retrievedAt)}`,
    ...(snapshot.analysisBranch ? [`scan_analysis_branch: ${JSON.stringify(snapshot.analysisBranch)}`] : []),
    ...(snapshot.analyzedAt ? [`scan_analyzed_at: ${JSON.stringify(snapshot.analyzedAt)}`] : []),
    `scan_review_required: ${review}`,
  );
  return `---${eol}${lines.join(eol)}${eol}---${eol}${content.slice(header[0].length)}`;
}

export function readScanningSnapshot(
  content: string,
  provenance: ScanningProvenance,
): ScanningSnapshot | undefined {
  const match = SNAPSHOT.exec(content);
  if (!match) return;
  const snapshot = JSON.parse(match[1]) as ScanningSnapshot;
  if (
    snapshot?.version !== 1 ||
    !Number.isFinite(Date.parse(snapshot.retrievedAt)) ||
    (snapshot.analyzedAt !== undefined &&
      (typeof snapshot.analyzedAt !== "string" || !Number.isFinite(Date.parse(snapshot.analyzedAt)))) ||
    (snapshot.analysisBranch !== undefined && typeof snapshot.analysisBranch !== "string") ||
    (snapshot.revision !== undefined && typeof snapshot.revision !== "string") ||
    (snapshot.source === "fossa" && !snapshot.revision) ||
    (snapshot.scanEvidence !== undefined &&
      (typeof snapshot.scanEvidence.scanId !== "string" ||
        snapshot.scanEvidence.scanId.trim() === "" ||
        typeof snapshot.scanEvidence.scanType !== "string" ||
        typeof snapshot.scanEvidence.revision !== "string" ||
        typeof snapshot.scanEvidence.scannedAt !== "string" ||
        !Number.isFinite(Date.parse(snapshot.scanEvidence.scannedAt)))) ||
    (snapshot.clearedIds !== undefined &&
      (!Array.isArray(snapshot.clearedIds) || !snapshot.clearedIds.every((id) => typeof id === "string"))) ||
    snapshot.source !== provenance.source ||
    snapshot.scope !== provenance.scope ||
    snapshot.grouping !== provenance.grouping ||
    snapshot.target !== provenance.target ||
    snapshot.branch !== provenance.branch ||
    !Array.isArray(snapshot.findings) ||
    !snapshot.findings.every((f) => validFinding(f) && typeof f.returned === "boolean") ||
    new Set(snapshot.findings.map((f) => f.id)).size !== snapshot.findings.length ||
    !Array.isArray(snapshot.rules) ||
    !snapshot.rules.every(
      (rule) =>
        typeof rule.id === "string" &&
        (rule.title === undefined || typeof rule.title === "string") &&
        (rule.description === undefined || typeof rule.description === "string"),
    )
  ) {
    throw new Error("Invalid or mismatched scanner snapshot; restore it before refreshing.");
  }
  return snapshot;
}

export function serializeScanningSnapshot(snapshot: ScanningSnapshot): string {
  return `<!-- agendo:scan-snapshot\n${JSON.stringify(snapshot).split("<").join(ESCAPE_LT)}\n-->`;
}

export function reconcileScanningSnapshot(
  provenance: ScanningProvenance,
  previous: ScanningSnapshot | undefined,
  findings: ScanningFinding[],
  existing: boolean,
  retrievedAt: string,
  analysis: { analysisBranch?: string; analyzedAt?: string; scan?: ScanEvidence } = {},
): { snapshot: ScanningSnapshot; changes: FindingChanges } {
  const old = new Map(previous?.findings.map((f) => [f.id, f]) ?? []);
  const rules = new Map(previous?.rules.map((rule) => [rule.id, rule]) ?? []);
  const changes = { added: 0, changed: 0, unchanged: 0, notReturned: 0, uncompared: 0 };
  const current = findings.map((finding) => {
    const { ruleTitle, ruleDescription, ...fields } = finding;
    if (ruleTitle || ruleDescription)
      rules.set(finding.rule, { id: finding.rule, title: ruleTitle, description: ruleDescription });
    const observation = { ...fields, returned: true };
    const before = old.get(finding.id);
    old.delete(finding.id);
    if (existing && !previous) changes.uncompared++;
    else if (!before) changes.added++;
    else if (
      ["rule", "severity", "message", "path", "line", "url", "resolved", "ignored"].some(
        (key) => before[key as keyof typeof fields] !== fields[key as keyof typeof fields],
      ) ||
      !before.returned
    )
      changes.changed++;
    else changes.unchanged++;
    return observation;
  });
  for (const missing of old.values()) {
    const { resolved: _lastResolution, ...observation } = missing;
    current.push({ ...observation, returned: false });
    if (missing.returned) changes.notReturned++;
  }
  const usedRules = new Set(current.map((finding) => finding.rule));
  current.sort((a, b) => a.id.localeCompare(b.id));
  const { scan, ...analysisFields } = analysis;
  // Record the most recent verified scan evidence. When no valid current scan
  // exists (e.g. the scan lookup failed), preserve the prior evidence rather
  // than dropping it; the freshness gate in the caller decides clearance, not
  // this field.
  const scanEvidence =
    scan && isScanEvidenceValid(scan, provenance.revision ?? "")
      ? scan
      : previous?.scanEvidence;
  return {
    snapshot: {
      ...provenance,
      version: 1,
      retrievedAt,
      ...analysisFields,
      ...(scanEvidence ? { scanEvidence } : {}),
      findings: current,
      rules: [...rules.values()]
        .filter((rule) => usedRules.has(rule.id))
        .sort((a, b) => a.id.localeCompare(b.id)),
    },
    changes,
  };
}
