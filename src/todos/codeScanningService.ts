import { execFile } from "node:child_process";
import { isDeepStrictEqual, promisify } from "node:util";
import * as vscode from "vscode";

import TurndownService = require("turndown");

import { planTransition } from "../../resources/canvas/agendo-work-session/statusLifecycle.js";

import type { ScanningTodoImportOutcome } from "../mcp/scanningImportContract";
import type { ConfigService } from "./configService";
import { readText } from "./fileSystem";
import { validateFossaUrl } from "./fossaApi";
import {
  canonicalScanningIdentity,
  canonicalSonarScope,
  DUPLICATION_RULE,
  type FindingChanges,
  isFindingCleared,
  isScanEvidenceValid,
  readScanningProvenance,
  readScanningSnapshot,
  reconcileScanningSnapshot,
  recoverPriorScanId,
  scanClearanceGate,
  scopeMatches,
  type ClearanceGate,
  type ScanEvidence,
  type ScanningProvenance,
  type ScanningSnapshot,
  sonarProjectFromScope,
  serializeScanningSnapshot,
  validFinding,
  writeScanningProvenance,
} from "./scanningSnapshot";
import {
  branchFindingDispositions,
  consolidatedScanningTarget,
  isBranchConsolidated,
  readScannerBranches,
  scannerBranchKey,
  serializeScannerBranches,
  type BranchFindingDispositionKind,
  type ScannerBranchRecord,
} from "./scanningBranches";
import {
  buildFileName,
  codeScanningBase,
  getTodoSource,
  parseFrontmatter,
  SCANNING_ID_PREFIX,
  SCANNING_SOURCES,
  SCANNING_SOURCE_LABEL,
  splitFrontmatter,
  type ScanningSource,
  type Todo,
  type TodoPriority,
} from "./todoModel";
import type { TodoRepository } from "./todoRepository";

export type { ScanningSource } from "./todoModel";
export type ScanningGrouping = "file" | "rule" | "finding" | "package";
export class ScanningImportCancelledError extends Error {
  constructor() {
    super("Scanner import cancelled before any todos were written.");
    this.name = "ScanningImportCancelledError";
  }
}
export interface ScanningFinding {
  id: string;
  rule: string;
  severity: string;
  message: string;
  path: string;
  line?: number;
  /** Full scanner issue URL. Required for CodeQL/FOSSA findings; omitted in
   * persisted SonarQube snapshots so the server hostname is never written to
   * todo files. The canvas host resolves it at click time from workspace
   * settings. Legacy snapshots may still carry it. */
  url?: string;
  ruleTitle?: string;
  ruleDescription?: string;
  /** True when the scanner reports this finding as resolved/fixed/closed. */
  resolved?: boolean;
  /** True when the scanner reports this finding as explicitly ignored.
   * Ignored is a distinct disposition, never resolved/fixed; it keeps the todo
   * active but eligible for auto-backlog when every finding in the group is
   * explicitly ignored. */
  ignored?: boolean;
}

const START = "<!-- agendo:scan-evidence:start -->";
const END = "<!-- agendo:scan-evidence:end -->";
const exec = promisify(execFile);
const ruleMarkdown = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced" });
ruleMarkdown.remove(["script", "style", "iframe"]);
ruleMarkdown.addRule("sonarSubheadings", {
  filter: ["h1", "h2", "h3", "h4", "h5", "h6"],
  replacement: (content) => `\n\n##### ${content}\n\n`,
});
ruleMarkdown.addRule("sonarCodeExamples", {
  filter: "pre",
  replacement: (_content, node) => {
    const content = node.textContent;
    const code = typeof content === "string" ? content : "";
    const fence = "`".repeat(
      Math.max(3, ...Array.from(code.matchAll(/`+/g), (match) => match[0].length + 1)),
    );
    return `\n\n${fence}\n${code.replace(/^\r?\n/, "").trimEnd()}\n${fence}\n\n`;
  },
});

export async function sonarQubeDefaults(
  workspace: vscode.Uri,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ server: string; project: string; token: string }> {
  let properties = "";
  try {
    properties = await readText(vscode.Uri.joinPath(workspace, "sonar-project.properties"));
  } catch (error) {
    if (!(error instanceof vscode.FileSystemError) || error.code !== "FileNotFound") {
      throw error;
    }
  }
  const sonarQubeUrl = env.SONARQUBE_URL?.trim();
  const server = sonarQubeUrl || env.SONAR_HOST_URL?.trim() || "";
  const token = (sonarQubeUrl ? env.SONARQUBE_TOKEN : env.SONAR_TOKEN)?.trim() || "";
  return {
    server,
    project: env.SONAR_PROJECT_KEY?.trim() || readProjectKey(properties),
    token: server ? token : "",
  };
}

function readProjectKey(properties: string): string {
  const key = "sonar.projectKey";
  for (const line of properties.split(/\r\n?|\n/)) {
    const trimmed = line.trimStart();
    if (!trimmed.startsWith(key)) continue;
    const assignment = trimmed.slice(key.length).trimStart();
    if (assignment.startsWith("=") || assignment.startsWith(":")) {
      return assignment.slice(1).trim();
    }
  }
  return "";
}

export function sonarQubeEnvironmentToken(
  server: string,
  defaults: { server: string; token: string },
): string {
  if (!defaults.server) {
    return "";
  }
  try {
    return validateSonarUrl(server).toString() === validateSonarUrl(defaults.server).toString()
      ? defaults.token
      : "";
  } catch {
    return "";
  }
}

export function scanningPriority(severity: string): TodoPriority {
  switch (severity.toLowerCase()) {
    case "blocker":
    case "critical":
    case "high":
    case "error":
      return "p1";
    case "minor":
    case "low":
    case "info":
    case "note":
    case "recommendation":
      return "p3";
    default:
      return "p2";
  }
}

function text(value: string): string {
  return value.replace(/[\r\n]+/g, " ").replace(/[\\`*_{}[\]<>#|!]/g, String.raw`\$&`);
}

function replaceGroup(content: string, group: string | undefined): string {
  const match = /^---(\r?\n)([\s\S]*?)\r?\n---/.exec(content);
  if (!match) return content;
  const lineEnding = match[1];
  const lines = match[2].split(/\r?\n/);
  const groupIndex = lines.findIndex((line) => /^group\s*:/.test(line));
  if (group === undefined) {
    if (groupIndex < 0) return content;
    lines.splice(groupIndex, 1);
  } else if (groupIndex >= 0) {
    lines[groupIndex] = `group: ${JSON.stringify(group)}`;
  } else {
    lines.push(`group: ${JSON.stringify(group)}`);
  }
  const replacement = `---${lineEnding}${lines.join(lineEnding)}${lineEnding}---`;
  return content.slice(0, match.index) + replacement + content.slice(match.index + match[0].length);
}

function scannerGroup(content: string): string | undefined {
  const group = parseFrontmatter(splitFrontmatter(content).data).group;
  return typeof group === "string" ? group : undefined;
}

function updateImportedGroup(
  content: string,
  source: ScanningSource,
  grouping: ScanningGrouping,
  target: string,
  findings: ScanningFinding[],
  previous: ScanningSnapshot | undefined,
): string {
  const current = parseFrontmatter(splitFrontmatter(content).data).group;
  if (typeof current !== "string") return content;
  const sourceGroup = SCANNING_SOURCE_LABEL[source];
  if (current === sourceGroup) {
    const priorFinding = previous?.findings.find((finding) => finding.id === target);
    const finding = findings[0] || priorFinding;
    const group =
      grouping === "finding" && finding ? finding.path || "Project-level findings" : undefined;
    return replaceGroup(content, group);
  }
  if (grouping !== "finding" || findings.length === 0) return content;
  const priorFinding = previous?.findings.find((finding) => finding.id === target);
  const priorGroup = priorFinding?.path || "Project-level findings";
  if (!priorFinding || current !== priorGroup) return content;
  return replaceGroup(content, findings[0].path || "Project-level findings");
}

const RESUME_START = "<!-- agendo:scan-resume:start -->";
const RESUME_END = "<!-- agendo:scan-resume:end -->";

function updatedFence(line: string, fence: string | undefined): string | undefined {
  const marker = /^(`{3,}|~{3,})/.exec(line)?.[1];
  if (!fence) return marker;
  return marker?.startsWith(fence) && line === marker ? undefined : fence;
}

function sectionHeading(line: string): string | undefined {
  const heading = /^##\s+/.exec(line);
  if (!heading) return undefined;
  const title = line.slice(heading[0].length);
  let end = title.length;
  while (end > 1 && title[end - 1] === "#") end--;
  return title.slice(0, end).trimEnd() || undefined;
}

function todoSections(lines: string[]) {
  const sections: Array<{ heading: string; start: number; end: number }> = [];
  const closeSection = (index: number) => {
    const previous = sections[sections.length - 1];
    if (previous?.end === lines.length) previous.end = index;
  };
  let fence: string | undefined;
  let evidence = false;
  for (const [index, line] of lines.entries()) {
    const trimmed = line.trim();
    if (!fence && trimmed === START) {
      evidence = true;
      closeSection(index);
    }
    if (evidence) {
      // The consolidated splice can concatenate the branch block's closing
      // "-->" with the evidence-end marker, so the marker is not always on a
      // line of its own. Match it as a suffix rather than an exact line.
      if (trimmed.endsWith(END)) evidence = false;
      continue;
    }
    const inFence = Boolean(fence);
    fence = updatedFence(trimmed, fence);
    if (inFence || fence) continue;
    const heading = sectionHeading(trimmed);
    if (heading) {
      closeSection(index);
      sections.push({ heading, start: index, end: lines.length });
    }
  }
  return sections;
}

function updateTodoSection(
  content: string,
  heading: string,
  update: (previous: string) => string,
): string {
  const eol = content.includes("\r\n") ? "\r\n" : "\n";
  const lines = content.split(/\r?\n/);
  const sections = todoSections(lines).filter((section) => section.heading.toLowerCase() === heading.toLowerCase());
  const previous = sections
    .map(({ start, end }) => lines.slice(start + 1, end).join(eol).replace(/^\s*\n/, "").trimEnd())
    .filter(Boolean)
    .join(eol + eol);
  const replacement = [`## ${heading}`, "", update(previous).trimEnd(), ""];
  for (const section of sections.slice(1).reverse()) {
    lines.splice(section.start, section.end - section.start);
  }
  const first = sections[0];
  if (first) {
    const trailingBlank = first.end < lines.length ||
      lines[lines.length - 1] === "";
    const replacementLines = trailingBlank ? [...replacement, ""] : replacement;
    lines.splice(first.start, first.end - first.start, ...replacementLines);
  } else {
    return `${content.trimEnd()}${eol}${eol}${replacement.join(eol)}`;
  }
  return lines.join(eol);
}

function updateImportNotes(
  content: string,
  retrievedAt: string,
  summary: string,
  nextStep: string,
  statusChange: string,
  recordScannerImport: boolean,
  backlogReason?: string,
): string {
  const eol = content.includes("\r\n") ? "\r\n" : "\n";
  const withResume = updateTodoSection(content, "Resume Context", (previous) => {
    const start = previous.indexOf(RESUME_START);
    const end = start < 0 ? -1 : previous.indexOf(RESUME_END, start);
    const notes = end < 0
      ? previous
      : (previous.slice(0, start) + previous.slice(end + RESUME_END.length)).trim();
    const context = [
      RESUME_START,
      `**Current state:** Scanner results retrieved at ${retrievedAt}. ${summary}`,
      `**Next step:** ${nextStep}`,
      RESUME_END,
    ].join(eol);
    if (!notes) return context;
    const priorContext = end < 0 ? `### Previous context${eol}${eol}${notes}` : notes;
    return `${priorContext}${eol}${eol}${context}`;
  });
  if (!recordScannerImport) return withResume;
  return updateTodoSection(withResume, "Work Log", (previous) =>
    [
      `### ${retrievedAt} - Scanner import`,
      "",
      summary + statusChange + (backlogReason ? ` ${backlogReason}` : ""),
      "",
      previous,
    ].join(eol),
  );
}

function findingCriterionLine(finding: ScanningFinding, met: boolean, returned: boolean): string {
  let location: string;
  if (!finding.path) {
    location = "project-level";
  } else if (finding.line) {
    location = `${finding.path}:${finding.line}`;
  } else {
    location = finding.path;
  }
  const status = returned ? "" : " (not returned)";
  const ignored = finding.ignored === true ? " (ignored)" : "";
  return `- [${met ? "x" : " "}] [${finding.id}] \`${finding.rule}\` — ${text(finding.message)} (${location})${ignored}${status}`;
}

const FINDINGS_SECTION = "### Findings";
const FINDINGS_END = "### End Findings";
const FINDING_ENTRY_RE = /^-\s*\[([ xX])\]\s*\[([^\]]+)\]\s(.*)$/;
const FINDINGS_BLOCK = /^### Findings[ \t]*\r?\n[\s\S]*?^### End Findings[ \t]*$/m;
/** Legacy criterion texts from older imports, before the gates were split. */
const LEGACY_SCAN_CRITERION = "Review each finding and address or document its disposition";
const LEGACY_TEST_CRITERION = "Verify changes with tests and a new scan";
const SCAN_CRITERION = "Scan findings are resolved and cleared by the latest scanner results";
const TEST_CRITERION = "Verify changes with local tests";

/** Durable work-log reason recorded once when a scanner group auto-backlogs.
 * The scanner APIs do not expose issue-level rationale, so the reason never
 * asserts a legal or security risk acceptance or infers a missing attack
 * vector; it only records the scanner-reported disposition. */
const AUTO_BACKLOG_REASON = "All outstanding findings have scanner-reported ignored disposition.";

interface ReconciledCriteria {
  content: string;
  legacyCleared: number;
  legacyUnknown: number;
  /** True when the scanner cannot prove every tracked finding is resolved. */
  scanPending: boolean;
  /** True when a non-generated user criterion is still unchecked. */
  otherCriteriaPending: boolean;
  /** True when scanner criteria were migrated, restored, or changed by the user. */
  criteriaChanged: boolean;
  findingsChanged: boolean;
}

export function buildFindingsChecklist(findings: ScanningFinding[]): string {
  return [
    FINDINGS_SECTION,
    "",
    ...findings.map((finding) => findingCriterionLine(finding, finding.resolved === true, true)),
    "",
    FINDINGS_END,
    "",
  ].join("\n");
}

/** Custom link scheme for SonarQube findings. The todo file persists only the
 * issue key, project key, and branch; the extension host resolves the full
 * `project/issues` URL at click time from the workspace SonarQube settings, so
 * the server hostname never appears in todo files. */
export const SONAR_ISSUE_SCHEME = "sonarqube-issue://";

/** Accepted charset for a SonarQube project key. Colons are legitimate
 * (`org:project`); control characters, whitespace, and URL-significant
 * characters are rejected so a hand-edited `scan_scope` cannot smuggle a
 * second parameter or break out of the query string it is encoded into. */
const SONAR_PROJECT_KEY = /^[A-Za-z0-9_.:-]{1,100}$/;

/** True when `project` is a bounded, injection-safe SonarQube project key. */
export function validSonarProjectKey(project: string): boolean {
  return SONAR_PROJECT_KEY.test(project);
}

/** Workspace-state key holding a root's saved SonarQube import record. Shared
 * with the import command so both derive the same key from the same root id. */
export function savedScanningImportKey(rootId: string, source: ScanningSource): string {
  return `agendo.codeScanningImportBySource.${encodeURIComponent(rootId)}.${source}`;
}

/** Legacy per-root import key, read as a fallback for records written before
 * the per-source key existed. */
export function legacySavedScanningImportKey(rootId: string): string {
  return `agendo.codeScanningImport.${encodeURIComponent(rootId)}`;
}

/** Validate the server URL stored in a saved import record. Unknown or
 * malformed records yield `undefined`, and the stored URL is re-validated so
 * a corrupt workspaceState value cannot steer finding navigation. */
export function savedSonarServer(record: unknown): string | undefined {
  if (!record || typeof record !== "object") return undefined;
  const candidate = record as { source?: unknown; sonar?: unknown };
  if (candidate.source !== "sonarqube") return undefined;
  const sonar = candidate.sonar as { server?: unknown } | undefined;
  if (!sonar || typeof sonar.server !== "string") return undefined;
  try {
    return validateSonarUrl(sonar.server).toString();
  } catch {
    return undefined;
  }
}

/** URL-free evidence link for one SonarQube finding. The finding key travels
 * in the query so the canvas click handler can recover it without relying on
 * URL host/pathname semantics. */
export function sonarIssueReference(findingId: string, project: string, branch?: string): string {
  const params = new URLSearchParams({ key: findingId, project });
  if (branch) params.set("branch", branch);
  return `${SONAR_ISSUE_SCHEME}open?${params.toString()}`;
}

/** Reconstructs the full SonarQube issue URL from workspace settings and the
 * URL-free reference persisted in the todo file. */
export function buildSonarIssueUrl(
  server: string,
  ref: { key: string; project: string; branch?: string },
): string {
  const base = validateSonarUrl(server);
  const url = new URL("project/issues", base);
  const params = new URLSearchParams({ id: ref.project, issues: ref.key });
  if (ref.branch) params.set("branch", ref.branch);
  url.search = params.toString();
  return url.toString();
}

function reconcileCriteria(
  criteria: string,
  snapshot: ScanningSnapshot,
  resetVerification: boolean,
  gate: ClearanceGate,
  priorCleared: Set<string>,
): ReconciledCriteria {
  const canClearAbsent = (id: string): boolean =>
    gate === "open" || (gate === "preserved" && priorCleared.has(id));
  const knownIds = new Set(snapshot.findings.map((finding) => finding.id));
  const block = FINDINGS_BLOCK.exec(criteria);
  // Older imports may have a checklist but no snapshot. Keep unobserved IDs visible.
  const legacyMissing = (block?.[0].split(/\r?\n/) ?? []).flatMap((line) => {
    const entry = FINDING_ENTRY_RE.exec(line);
    if (!entry || knownIds.has(entry[2])) return [];
    const cleared = canClearAbsent(entry[2]) && !entry[3].startsWith(`\`${DUPLICATION_RULE}\` `);
    const description = entry[3].replace(/ \(not returned\)$/, "");
    return [{ cleared, line: `- [${cleared ? "x" : " "}] [${entry[2]}] ${description} (not returned)` }];
  });
  const eol = criteria.includes("\r\n") ? "\r\n" : "\n";
  const findingRows = [
    ...snapshot.findings.map((finding) =>
      findingCriterionLine(finding, isFindingCleared(finding, canClearAbsent(finding.id)), finding.returned),
    ),
    ...legacyMissing.map((finding) => finding.line),
  ];
  const findingsBlock = [
    FINDINGS_SECTION,
    "",
    ...findingRows,
    "",
    FINDINGS_END,
  ].join(eol);
  const otherCriteria = block ? criteria.replace(FINDINGS_BLOCK, "") : criteria;

  let scanGateSeen = false;
  let testGateSeen = false;
  let otherCriteriaPending = false;
  const scanPending = snapshot.findings.some(
    (finding) => !isFindingCleared(finding, canClearAbsent(finding.id)),
  ) || legacyMissing.some((finding) => !finding.cleared);

  let fence: string | undefined;
  let humanCriteria = otherCriteria.split(/\r?\n/).map((line) => {
    const inFence = Boolean(fence);
    fence = updatedFence(line.trim(), fence);
    if (inFence || fence) return line;
    const checkbox = /^(\s*-\s*\[)([ xX])(\]\s+)(.+)/.exec(line);
    if (!checkbox) return line;
    const text = checkbox[4].trim();

    // Scan gate: derived from scanner findings, never from a manual check.
    if (text === SCAN_CRITERION || text === LEGACY_SCAN_CRITERION) {
      scanGateSeen = true;
      return `${checkbox[1]}${scanPending ? " " : "x"}${checkbox[3]}${SCAN_CRITERION}`;
    }
    // Test gate: the user's attestation; the scanner never checks it, but
    // scanner clearance satisfies the gate for completion purposes. It is
    // rendered unchecked and never falsely attested by the importer.
    if (text === TEST_CRITERION || text === LEGACY_TEST_CRITERION) {
      testGateSeen = true;
      if (resetVerification) {
        return `${checkbox[1]} ${checkbox[3]}${TEST_CRITERION}`;
      }
      return `${checkbox[1]}${checkbox[2]}${checkbox[3]}${TEST_CRITERION}`;
    }
    // Any other unchecked checkbox is a user-authored gate and stays unchecked.
    if (checkbox[2] === " ") {
      otherCriteriaPending = true;
    }
    return line;
  }).join(eol).trim();

  // Compare criteria BEFORE restoring missing gates so the importer's own
  // gate restoration doesn't count as a user criteria edit.
  const criteriaChanged = otherCriteria.trim() !== humanCriteria;

  // Restore generated gates if a user or older template removed either one.
  const missingGates: string[] = [];
  if (!scanGateSeen) {
    const scanCheckbox = scanPending ? " " : "x";
    missingGates.push(`- [${scanCheckbox}] ${SCAN_CRITERION}`);
  }
  if (!testGateSeen) missingGates.push(`- [ ] ${TEST_CRITERION}`);
  if (missingGates.length) {
    humanCriteria = [humanCriteria, ...missingGates].filter(Boolean).join(eol);
  }

  return {
    content: [findingsBlock, humanCriteria].filter(Boolean).join(eol + eol),
    legacyCleared: legacyMissing.filter((finding) => finding.cleared).length,
    legacyUnknown: legacyMissing.filter((finding) => !finding.cleared).length,
    scanPending,
    otherCriteriaPending,
    criteriaChanged,
    findingsChanged: (() => {
      if (!block) return true;
      const storedRows = block[0].split(/\r?\n/).filter((line) => FINDING_ENTRY_RE.test(line));
      return !isDeepStrictEqual(storedRows, findingRows);
    })(),
  };
}

export function updateFindingsChecklist(
  content: string,
  snapshot: ScanningSnapshot,
  gate: ClearanceGate = "closed",
): string {
  return updateTodoSection(content, "Acceptance Criteria", (previous) =>
    reconcileCriteria(previous, snapshot, false, gate, new Set()).content,
  );
}

function evidence(
  findings: ScanningFinding[],
  snapshot?: ScanningSnapshot,
  gate: ClearanceGate = "closed",
  priorCleared: Set<string> = new Set(),
): string {
  const rules = new Map<string, ScanningFinding>();
  for (const finding of findings) {
    if (finding.ruleTitle || finding.ruleDescription) rules.set(finding.rule, finding);
  }
  const problem = [...rules]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(
      ([key, rule]) =>
        `\n\n### Rule: ${text(rule.ruleTitle || key)}\n\n**Rule ID:** ${text(key)}\n\n${(rule.ruleDescription || "").replace(/<!--/g, "&lt;!--")}`,
    )
    .join("");
  const missing = new Set(
    snapshot?.findings.filter((finding) => !finding.returned).map((finding) => finding.id),
  );
  const targetLabel = snapshot?.source === "fossa" ? "Package" : "File";
  const rows = [...findings]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map(
      (finding) => {
        let observation = "";
        if (missing.has(finding.id)) {
          if (finding.rule === DUPLICATION_RULE) {
            observation = "**Observation:** Duplication status is unknown.\n\n";
          } else if (gate === "open" || (gate === "preserved" && priorCleared.has(finding.id))) {
            observation = "**Observation:** Cleared because it was absent from the latest successful result.\n\n";
          } else {
            observation =
              "**Observation:** Not returned by the latest results; clearance unverified (no newer full-project scan).\n\n";
          }
        }
        const targetDescription = `#### ${targetLabel}: ${text(finding.path || "Project-level finding")}`;
        const target = snapshot?.source === "fossa"
          ? targetDescription
          : `${targetDescription} | Line: ${finding.line || "not reported"}`;
        // SonarQube findings persist a URL-free reference resolved at click
        // time; other sources keep their full scanner URL.
        const link =
          snapshot?.source === "sonarqube"
            ? (() => {
                const project = sonarProjectFromScope(snapshot.scope);
                return project
                  ? `[View finding ${text(finding.id)}](${sonarIssueReference(finding.id, project, snapshot.branch)})`
                  : `View finding ${text(finding.id)}`;
              })()
            : `[View finding ${text(finding.id)}](<${(finding.url ?? "").replace(/[<>\r\n]/g, "")}>)`;
        return `${target}\n\n**Rule:** ${text(finding.rule)}\n\n**Problem:** ${text(finding.message)}\n\n**Severity:** ${text(finding.severity)}\n\n${observation}${link}`;
      },
    );
  let latestAnalysis = "";
  if (snapshot?.source === "sonarqube") {
    latestAnalysis = `**Latest analysis reported by SonarQube:** ${snapshot.analyzedAt ?? "Unknown"}\n\n`;
  } else if (snapshot?.analyzedAt) {
    latestAnalysis = `**Latest analysis reported by ${SCANNING_SOURCE_LABEL[snapshot.source]}:** ${snapshot.analyzedAt}\n\n`;
  }
  let refresh = "";
  if (snapshot) {
    const revisionLine = snapshot.revision ? `**Revision:** ${text(snapshot.revision)}\n\n` : "";
    const scanLine = gate !== "closed" && snapshot.scanEvidence
      ? `**Scan verification:** Full-project scan ${text(snapshot.scanEvidence.scanId)} completed at ${text(snapshot.scanEvidence.scannedAt)} for revision ${text(snapshot.revision ?? "")}.\n\n`
      : "";
    refresh = `**Retrieved:** ${snapshot.retrievedAt}\n\n**Branch:** ${text(snapshot.analysisBranch || snapshot.branch || "Default branch")}\n\n${revisionLine}${scanLine}${latestAnalysis}${findings.length - missing.size} reported; ${missing.size} not returned. This retrieves existing scanner results, not a new analysis.\n\n`;
  }
  const baseline = snapshot ? `\n\n${serializeScanningSnapshot(snapshot)}` : "";
  return `${START}\n## Scanner Evidence\n\n${refresh}### Affected Locations\n\n${rows.join("\n\n")}${problem}${baseline}\n${END}`;
}

/** Only replace scanner-owned evidence, never lifecycle fields or user-authored sections. */
export function updateScanningEvidence(
  content: string,
  findings: ScanningFinding[],
  snapshot?: ScanningSnapshot,
  gate: ClearanceGate = "closed",
  priorCleared: Set<string> = new Set(),
): string {
  const start = content.indexOf(START);
  const end = content.indexOf(END, start);
  if (
    start < 0 ||
    end < start ||
    content.includes(START, start + START.length) ||
    content.includes(END, end + END.length)
  ) {
    throw new Error("Scanner evidence markers are missing; restore them before importing again.");
  }
  return content.slice(0, start) + evidence(findings, snapshot, gate, priorCleared) + content.slice(end + END.length);
}

export function validateSonarUrl(value: string): URL {
  const url = new URL(value);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (
    (url.protocol !== "https:" && !(local && url.protocol === "http:")) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      "Use an HTTPS SonarQube server URL (HTTP is allowed only on loopback), without credentials, query, or fragment.",
    );
  }
  url.pathname = `${url.pathname.replace(/\/$/, "")}/`;
  return url;
}

type GitHubRunner = (
  args: string[],
  options: { cwd: string; timeout: number; maxBuffer?: number },
) => Promise<{ stdout: string }>;

export interface ScanningBranches {
  defaultBranch: string;
  branches: string[];
}

const runGitHub = (args: string[], options: Parameters<GitHubRunner>[1]) =>
  exec("gh", args, options);

export async function fetchCodeQLBranches(
  cwd: string,
  run: GitHubRunner = runGitHub,
): Promise<ScanningBranches> {
  const { stdout: repoOutput } = await run(
    ["repo", "view", "--json", "nameWithOwner,defaultBranchRef"],
    { cwd, timeout: 30_000 },
  );
  const repo = JSON.parse(repoOutput) as {
    nameWithOwner?: unknown;
    defaultBranchRef?: { name?: unknown } | null;
  };
  if (
    typeof repo.nameWithOwner !== "string" ||
    !/^[\w.-]+\/[\w.-]+$/.test(repo.nameWithOwner) ||
    typeof repo.defaultBranchRef?.name !== "string"
  ) {
    throw new Error("Unable to determine the GitHub repository's default branch.");
  }
  const { stdout } = await run(
    ["api", `repos/${repo.nameWithOwner}/branches?per_page=100`, "--paginate", "--slurp"],
    { cwd, timeout: 120_000, maxBuffer: 32 * 1024 * 1024 },
  );
  const pages: unknown = JSON.parse(stdout);
  if (!Array.isArray(pages) || !pages.every(Array.isArray)) {
    throw new Error("Unexpected GitHub branches response.");
  }
  const branches = pages.flatMap((page: unknown[]) =>
    page.map((branch: unknown) =>
      branch && typeof branch === "object" && "name" in branch ? branch.name : undefined,
    ),
  );
  if (!branches.every((branch): branch is string => typeof branch === "string")) {
    throw new Error("Unexpected GitHub branch entry.");
  }
  if (!branches.includes(repo.defaultBranchRef.name)) {
    throw new Error("GitHub did not return the repository's default branch.");
  }
  return { defaultBranch: repo.defaultBranchRef.name, branches };
}

export async function fetchCodeQL(
  cwd: string,
  run: GitHubRunner = runGitHub,
  branch?: string,
): Promise<{ scope: string; branch?: string; findings: ScanningFinding[] }> {
  const { stdout: repoOutput } = await run(
    ["repo", "view", "--json", "nameWithOwner", "--jq", ".nameWithOwner"],
    { cwd, timeout: 30_000 },
  );
  const scope = repoOutput.trim();
  if (!/^[\w.-]+\/[\w.-]+$/.test(scope)) {
    throw new TypeError("Unable to determine the GitHub repository from gh.");
  }

  const fetchAlerts = async (state: string): Promise<ScanningFinding[]> => {
    const query = new URLSearchParams({ state, per_page: "100", tool_name: "CodeQL" });
    if (branch) query.set("ref", `refs/heads/${branch}`);
    const { stdout } = await run(
      ["api", `repos/${scope}/code-scanning/alerts?${query}`, "--paginate", "--slurp"],
      { cwd, timeout: 120_000, maxBuffer: 32 * 1024 * 1024 },
    );
    const pages = JSON.parse(stdout) as Array<
      Array<{
        number: number;
        state?: string;
        rule: { id: string; severity?: string; security_severity_level?: string };
        most_recent_instance: {
          location: { path: string; start_line?: number };
          message: { text: string };
        };
      }>
    >;
    if (!Array.isArray(pages) || !pages.every(Array.isArray)) {
      throw new Error("Unexpected GitHub code-scanning response.");
    }
    return pages.flat().map((alert) => {
      const url = new URL(`https://github.com/${scope}/security/code-scanning/${alert.number}`);
      if (branch) url.searchParams.set("ref", `refs/heads/${branch}`);
      let resolved: boolean | undefined;
      let ignored: boolean | undefined;
      if (alert.state === "closed" || alert.state === "fixed") {
        resolved = true;
      } else if (alert.state === "dismissed") {
        // A dismissed alert is an explicit ignore disposition, not a fix.
        ignored = true;
      } else if (alert.state === "open") {
        resolved = false;
      }
      return {
        id: String(alert.number),
        rule: alert.rule.id,
        severity: alert.rule.security_severity_level || alert.rule.severity || "warning",
        message: alert.most_recent_instance.message.text,
        path: alert.most_recent_instance.location.path,
        line: alert.most_recent_instance.location.start_line,
        url: url.toString(),
        resolved,
        ignored,
      };
    });
  };

  const findingsByState = await Promise.all(
    ["open", "closed", "dismissed", "fixed"].map((state) => fetchAlerts(state)),
  );

  // Merge and deduplicate by alert number across every supported state.
  const findingsById = new Map<string, ScanningFinding>();
  for (const finding of findingsByState.flat()) {
    findingsById.set(finding.id, finding);
  }

  return {
    scope,
    ...(branch ? { branch } : {}),
    findings: [...findingsById.values()],
  };
}

/** Authoritative per-branch evidence for the current-branch-first import path.
 *
 * `GET /repos/{owner}/{repo}/code-scanning/analyses?ref=refs/heads/<branch>`
 * enumerates the scanner's own analysis records for a ref. A 200 response
 * with zero analyses is definitive: the scanner has never analyzed that ref,
 * which is the branch-unavailability evidence needed to fall back to the root's
 * saved configuration. Any other failure (403, 404 on the repository, 5xx,
 * transport error) is NOT branch evidence and must propagate so the caller can
 * report `scanner_failed` rather than silently falling back on an infra error.
 *
 * Note: the alerts endpoint cannot serve this role — zero alerts do not prove
 * the absence of a scan.
 */
export type CodeQLBranchAnalysisStatus = "analyzed" | "not_analyzed" | "unknown";

export async function fetchCodeQLBranchAnalysisStatus(
  cwd: string,
  branch: string,
  run: GitHubRunner = runGitHub,
): Promise<CodeQLBranchAnalysisStatus> {
  const { stdout: repoOutput } = await run(
    ["repo", "view", "--json", "nameWithOwner", "--jq", ".nameWithOwner"],
    { cwd, timeout: 30_000 },
  );
  const scope = repoOutput.trim();
  if (!/^[\w.-]+\/[\w.-]+$/.test(scope)) {
    throw new TypeError("Unable to determine the GitHub repository from gh.");
  }
  const query = new URLSearchParams({
    ref: `refs/heads/${branch}`,
    tool_name: "CodeQL",
    per_page: "1",
  });
  try {
    const { stdout } = await run(
      ["api", `repos/${scope}/code-scanning/analyses?${query}`],
      { cwd, timeout: 30_000 },
    );
    const analyses = JSON.parse(stdout) as unknown;
    if (!Array.isArray(analyses)) {
      throw new TypeError("Unexpected GitHub code-scanning analyses response.");
    }
    return analyses.length > 0 ? "analyzed" : "not_analyzed";
  } catch {
    // gh exits non-zero on 403/404/5xx and transport failures; none of those
    // is authoritative branch-unavailability evidence.
    return "unknown";
  }
}

type SonarCliRunner = (args: string[], cwd: string) => Promise<string>;

async function runSonarCli(args: string[], cwd: string): Promise<string> {
  try {
    const { stdout } = await exec("sonar", args, {
      cwd,
      timeout: 120_000,
      maxBuffer: 32 * 1024 * 1024,
    });
    return stdout;
  } catch {
    // Do not surface CLI stdout/stderr, which can contain authentication details.
    throw new Error(
      "SonarQube CLI request failed. Ensure sonar is on VS Code's PATH and run sonar auth login, then retry.",
    );
  }
}

export async function sonarQubeCliServer(
  cwd: string,
  run: SonarCliRunner = runSonarCli,
): Promise<string> {
  const status = JSON.parse(await run(["auth", "status", "--format", "json"], cwd));
  if (status?.status !== "connected" || typeof status.server !== "string") {
    throw new Error("SonarQube CLI is not connected. Run sonar auth login, then retry.");
  }
  return validateSonarUrl(status.server).toString();
}

export async function fetchSonarQubeCli(
  cwd: string,
  server: string,
  project: string,
  run: SonarCliRunner = runSonarCli,
  branch?: string,
  reportProgress?: (message: string) => void,
  trackedDuplications: readonly ScanningFinding[] = [],
): Promise<{ scope: string; branch?: string; findings: ScanningFinding[] } & SonarAnalysis> {
  return fetchSonarQube(
    server,
    project,
    "",
    createSonarCliRequest(cwd, server, run),
    { branch, reportProgress, trackedDuplications },
  );
}

class SonarCliConnectionChangedError extends Error {}

function createSonarCliRequest(
  cwd: string,
  server: string,
  run: SonarCliRunner,
): (url: URL) => Promise<unknown> {
  const base = validateSonarUrl(server);
  const expectedServer = base.toString();
  const checkConnection = async () => {
    if ((await sonarQubeCliServer(cwd, run)) !== expectedServer) {
      throw new SonarCliConnectionChangedError("SonarQube CLI connection changed. Start the import again.");
    }
  };
  return async (url) => {
    await checkConnection();
    // sonar api routes relative endpoints against the active connection, including its context path.
    const output = await run(
      ["api", "get", `/${url.pathname.slice(base.pathname.length)}${url.search}`],
      cwd,
    );
    await checkConnection();
    return JSON.parse(output);
  };
}

export async function fetchSonarQubeBranches(
  server: string,
  project: string,
  token: string,
  request?: (url: URL) => Promise<unknown>,
): Promise<ScanningBranches> {
  const base = validateSonarUrl(server);
  const url = new URL("api/project_branches/list", base);
  url.search = new URLSearchParams({ project }).toString();
  const payload = (await (request ? request(url) : fetchSonarQubePage(url, token))) as {
    branches?: Array<{ name?: unknown; isMain?: unknown }>;
  };
  const branches = Array.isArray(payload?.branches)
    ? payload.branches.filter((branch): branch is { name: string; isMain: boolean } =>
        Boolean(
          branch &&
            typeof branch === "object" &&
            typeof branch.name === "string" &&
            typeof branch.isMain === "boolean",
        ),
      )
    : [];
  if (!Array.isArray(payload?.branches) || branches.length !== payload.branches.length) {
    throw new Error("Unexpected SonarQube project branches response.");
  }
  const mainBranch = branches.find((branch) => branch.isMain);
  if (!mainBranch?.name) {
    throw new Error("SonarQube did not return the project's main branch.");
  }
  return { defaultBranch: mainBranch.name, branches: branches.map((branch) => branch.name) };
}

export async function fetchSonarQubeCliBranches(
  cwd: string,
  server: string,
  project: string,
  run: SonarCliRunner = runSonarCli,
): Promise<ScanningBranches> {
  return fetchSonarQubeBranches(server, project, "", createSonarCliRequest(cwd, server, run));
}

interface SonarIssue {
  key: string;
  rule: string;
  severity: string;
  message: string;
  component: string;
  line?: number;
  issueStatus?: string;
  status?: string;
  resolution?: string;
  resolved?: boolean | string;
}

const SONAR_INACTIVE_STATUSES = new Set(["CLOSED", "RESOLVED", "FIXED"]);
const SONAR_IGNORED_STATUSES = new Set(["FALSE_POSITIVE", "ACCEPTED"]);
const SONAR_ACTIVE_STATUSES = new Set(["OPEN", "CONFIRMED", "REOPENED", "IN_SANDBOX"]);
const SONAR_IGNORED_RESOLUTIONS = new Set(["WONTFIX", "FALSE_POSITIVE", "ACCEPTED"]);
const SONAR_RESOLVED_RESOLUTIONS = new Set(["FIXED", "CLOSED", "RESOLVED", "REMOVED"]);

/** Scanner-reported disposition for one SonarQube issue. Ignored and resolved
 * are mutually exclusive; neither is inferred from the other. */
interface SonarDisposition {
  resolved?: boolean;
  ignored?: boolean;
}

/** Maps a SonarQube status token to its disposition. Shared by the modern
 * `issueStatus` field and the legacy `status` field. `undefined` means the
 * token is not a recognized disposition. */
function sonarStatusDisposition(status: string): SonarDisposition | undefined {
  if (SONAR_INACTIVE_STATUSES.has(status)) return { resolved: true };
  if (SONAR_IGNORED_STATUSES.has(status)) return { ignored: true };
  if (SONAR_ACTIVE_STATUSES.has(status)) return { resolved: false };
  return undefined;
}

/** Legacy payloads carry the explicit `resolved` flag as either a boolean or
 * its string form. `undefined` means the payload did not state one. */
function sonarResolvedFlagDisposition(resolved: unknown): SonarDisposition | undefined {
  if (resolved === true || resolved === "true") return { resolved: true };
  if (resolved === false || resolved === "false") return { resolved: false };
  return undefined;
}

function sonarLegacyDisposition(issue: SonarIssue): SonarDisposition {
  const resolution = issue.resolution ?? "";
  if (SONAR_IGNORED_RESOLUTIONS.has(resolution)) return { ignored: true };
  const flagDisposition = sonarResolvedFlagDisposition(issue.resolved);
  if (flagDisposition !== undefined) return flagDisposition;
  // Legacy payloads encode an explicit ignore as a terminal status
  // (`RESOLVED`/`CLOSED`) plus a `WONTFIX`/`FALSE_POSITIVE` resolution. The
  // resolution is the scanner's authoritative disposition, so it must be
  // checked before the terminal status; otherwise an ignored issue is
  // misread as fixed and the todo auto-completes instead of backlogging.
  if (SONAR_RESOLVED_RESOLUTIONS.has(resolution)) return { resolved: true };
  const legacyStatus = issue.status;
  if (legacyStatus === undefined) return {};
  const statusDisposition = sonarStatusDisposition(legacyStatus);
  if (statusDisposition === undefined) return {};
  return statusDisposition;
}

function sonarIssueDisposition(issue: SonarIssue): SonarDisposition {
  // The modern `issueStatus` field is authoritative when present. Legacy
  // payloads never carry it, so they fall through to the legacy fields below.
  const modern = issue.issueStatus;
  if (modern === undefined) return sonarLegacyDisposition(issue);
  const modernDisposition = sonarStatusDisposition(modern);
  if (modernDisposition === undefined) return {};
  return modernDisposition;
}

function sonarIssueFinding(
  issue: SonarIssue,
  base: URL,
  project: string,
  branch?: string,
): ScanningFinding {
  const link = new URL("project/issues", base);
  const params = new URLSearchParams({ id: project, issues: issue.key });
  if (branch) params.set("branch", branch);
  link.search = params.toString();
  const disposition = sonarIssueDisposition(issue);
  return {
    id: issue.key,
    rule: issue.rule,
    severity: issue.severity,
    message: issue.message,
    path: issue.component.startsWith(`${project}:`)
      ? issue.component.slice(project.length + 1)
      : issue.component,
    line: issue.line,
    url: link.toString(),
    resolved: disposition.resolved,
    ignored: disposition.ignored,
  };
}

async function fetchPaginatedIssues(
  base: URL,
  project: string,
  token: string,
  request?: (url: URL) => Promise<unknown>,
  branch?: string,
  reportProgress?: (message: string) => void,
): Promise<ScanningFinding[]> {
  const findings: ScanningFinding[] = [];
  for (let page = 1; ; page++) {
    const url = new URL("api/issues/search", base);
    const params = new URLSearchParams({
      componentKeys: project,
      ps: "500",
      p: String(page),
    });
    if (branch) params.set("branch", branch);
    url.search = params.toString();
    const payload = (await (request ? request(url) : fetchSonarQubePage(url, token))) as {
      issues: SonarIssue[];
      paging: { total: number };
    };
    if (
      !Array.isArray(payload?.issues) ||
      !Number.isInteger(payload.paging?.total) ||
      payload.paging.total < 0
    ) {
      throw new Error("Unexpected SonarQube issues response.");
    }
    for (const issue of payload.issues) {
      findings.push(sonarIssueFinding(issue, base, project, branch));
    }
    reportProgress?.(`Fetching issues: ${findings.length}/${payload.paging.total}`);
    if (findings.length >= payload.paging.total) {
      break;
    }
    if (!payload.issues.length || page >= 20) {
      throw new Error(
        "SonarQube results are incomplete or exceed its 10,000-issue search limit. No todos were imported.",
      );
    }
  }
  return findings;
}

async function fetchRuleDetail(
  base: URL,
  key: string,
  token: string,
  request?: (url: URL) => Promise<unknown>,
): Promise<{ title: string; description: string }> {
  const url = new URL("api/rules/show", base);
  url.search = new URLSearchParams({ key }).toString();
  const payload = (await (request ? request(url) : fetchSonarQubePage(url, token))) as {
    rule?: {
      key: string;
      name: string;
      descriptionSections?: Array<{ key: string; content: string }>;
      htmlDesc?: string;
      mdDesc?: string;
    };
  };
  const rule = payload?.rule;
  if (rule?.key !== key || typeof rule.name !== "string") {
    throw new Error("Unexpected SonarQube rule response. No todos were imported.");
  }
  const sections = rule.descriptionSections
    ?.map((section) => {
      const headings: Record<string, string> = {
        root_cause: "Why is this an issue?",
        how_to_fix: "How to fix it",
        resources: "References",
        assess_the_problem: "Assess the problem",
        introduction: "Overview",
      };
      const heading = headings[section.key] || section.key.replace(/_/g, " ");
      return `#### ${text(heading)}\n\n${ruleMarkdown.turndown(section.content)}`;
    })
    .join("\n\n");
  const description =
    sections || (rule.htmlDesc ? ruleMarkdown.turndown(rule.htmlDesc) : rule.mdDesc || "");
  return {
    title: rule.name,
    description: description.replace(/<!--/g, "&lt;!--"),
  };
}

const DUPLICATION_RULE_DESCRIPTION =
  "This file has a high density of duplicated lines. Consider refactoring to extract shared code or remove redundant blocks.";

async function readDuplicationMetrics(
  url: URL,
  token: string,
  request?: (url: URL) => Promise<unknown>,
): Promise<{ density: number; duplicatedLines: number } | undefined> {
  const payload = (await (request ? request(url) : fetchSonarQubePage(url, token))) as {
    component?: { measures?: Array<{ metric: string; value: string | number }> };
  };
  const measures = payload?.component?.measures;
  if (!Array.isArray(measures)) return undefined;
  const density = measures.find((measure) => measure.metric === "duplicated_lines_density");
  const lines = measures.find((measure) => measure.metric === "duplicated_lines");
  return {
    density: density ? Number(density.value) : 0,
    duplicatedLines: lines ? Number(lines.value) : 0,
  };
}

async function duplicationFindingForFile(
  base: URL,
  project: string,
  filePath: string,
  token: string,
  request: ((url: URL) => Promise<unknown>) | undefined,
  branch: string | undefined,
  options: { threshold: number; description: string },
): Promise<ScanningFinding | undefined> {
  try {
    const url = new URL("api/measures/component", base);
    url.search = new URLSearchParams({
      component: `${project}:${filePath}`,
      metricKeys: "duplicated_lines,duplicated_lines_density",
      ...(branch ? { branch } : {}),
    }).toString();
    const measures = await readDuplicationMetrics(url, token, request);
    if (!measures) return undefined;
    const { density, duplicatedLines } = measures;
    if (density < options.threshold || duplicatedLines <= 0) return undefined;
    const link = new URL("project/issues", base);
    const linkParams = new URLSearchParams({
      id: project,
      view: "duplications",
      file: filePath,
    });
    if (branch) linkParams.set("branch", branch);
    link.search = linkParams.toString();
    return {
      id: `dup-${project}-${filePath}`,
      rule: DUPLICATION_RULE,
      severity: "MAJOR",
      resolved: false,
      message: `${duplicatedLines} duplicated lines (${Math.round(density)}% density) in ${filePath}`,
      path: filePath,
      url: link.toString(),
      ruleTitle: "Duplicated code detected",
      ruleDescription: options.description,
    };
  } catch (error) {
    if (error instanceof SonarCliConnectionChangedError) throw error;
    // Skip files where duplication metrics are unavailable
    return undefined;
  }
}

async function refreshTrackedDuplication(
  base: URL,
  project: string,
  finding: ScanningFinding,
  token: string,
  request: ((url: URL) => Promise<unknown>) | undefined,
  branch?: string,
): Promise<ScanningFinding | undefined> {
  const url = new URL("api/duplications/show", base);
  url.searchParams.set("key", `${project}:${finding.path}`);
  if (branch) url.searchParams.set("branch", branch);
  try {
    const payload = await (request ? request(url) : fetchSonarQubePage(url, token));
    if (!payload || typeof payload !== "object" || Array.isArray(payload) || "errors" in payload) {
      return undefined;
    }
    // An empty duplication list can be omitted from the JSON response.
    const omitted = Object.keys(payload).every((key) => key === "files");
    const emptyDuplications = omitted ? [] : undefined;
    const duplications = "duplications" in payload ? payload.duplications : emptyDuplications;
    if (!Array.isArray(duplications) ||
        !duplications.every((group) => Array.isArray(group?.blocks))) {
      return undefined;
    }
    const groupCount = duplications.filter((group) => group.blocks.length > 0).length;
    const resolved = groupCount === 0;
    return {
      ...finding,
      resolved,
      message: resolved
        ? `SonarQube reported no duplication blocks in ${finding.path}`
        : `SonarQube reported ${groupCount} duplication groups in ${finding.path}`,
    };
  } catch (error) {
    if (error instanceof SonarCliConnectionChangedError) throw error;
    return undefined;
  }
}

export async function getTrackedSonarDuplications(
  repository: TodoRepository,
  server: string,
  project: string,
  grouping: ScanningGrouping,
  branch?: string,
  target?: string,
): Promise<ScanningFinding[]> {
  await repository.refresh();
  const scope = canonicalSonarScope(`${validateSonarUrl(server)}#${project}`) ??
    `${validateSonarUrl(server)}#${project}`;
  const tracked = new Map<string, ScanningFinding>();
  for (const todo of repository.getTodos()) {
    const fields = todo.frontmatter;
    if (getTodoSource(todo) !== "sonarqube" ||
        !scopeMatches(fields.scan_scope, scope, "sonarqube") ||
        fields.scan_grouping !== grouping ||
        (target !== undefined && fields.scan_target !== target)) {
      continue;
    }
    const content = await readText(todo.uri);
    const provenance = readScanningProvenance(content);
    if (!provenance) continue;
    // Consolidated todos keep every branch lane in the additive sidecar and
    // the frontmatter branch is only the most recently imported lane.
    // Duplication state and issue references are branch-scoped, so exactly
    // one lane may contribute tracked duplications: the lane for the branch
    // being refreshed. Another lane's evidence never leaks into this refresh.
    const lane = trackedLaneSnapshot(content, provenance, branch);
    if (!lane) continue;
    for (const { returned: _returned, ...finding } of lane.findings) {
      if (finding.rule !== DUPLICATION_RULE || !finding.path) continue;
      const rule = lane.rules.find((entry) => entry.id === finding.rule);
      tracked.set(finding.path, {
        ...finding,
        ruleTitle: rule?.title,
        ruleDescription: rule?.description,
      });
    }
  }
  return [...tracked.values()];
}

/**
 * Selects the snapshot whose evidence governs one refresh of a SonarQube todo.
 *
 * Consolidated todos carry every branch lane in the `agendo:scan-branches`
 * sidecar, so the frontmatter branch only identifies the most recently
 * imported lane. The requested lane is looked up by its own branch value; a
 * missing lane means that branch has never been tracked for this file and no
 * duplication evidence is available for it. Pre-consolidation todos keep their
 * single lane in the v1 snapshot block and fall back to it.
 */
function trackedLaneSnapshot(
  content: string,
  provenance: ScanningProvenance,
  branch: string | undefined,
): ScanningSnapshot | undefined {
  const lanes = readScannerBranches(content, provenance);
  if (lanes) {
    return lanes.find((lane) => lane.snapshot.branch === branch)?.snapshot;
  }
  // Legacy v1 todo (no sidecar): its single lane is the frontmatter branch.
  if (provenance.branch !== branch) return undefined;
  const start = content.indexOf(START);
  const end = content.indexOf(END, start);
  const owned = start >= 0 && end > start ? content.slice(start, end) : "";
  return readScanningSnapshot(owned, provenance);
}

async function checkDuplicationMetrics(
  base: URL,
  project: string,
  filePaths: Set<string>,
  token: string,
  request: ((url: URL) => Promise<unknown>) | undefined,
  branch: string | undefined,
  options: { threshold: number; description: string; reportProgress?: (message: string) => void; trackedDuplications: readonly ScanningFinding[] },
): Promise<ScanningFinding[]> {
  const trackedByPath = new Map(options.trackedDuplications.map((finding) => [finding.path, finding]));
  for (const path of trackedByPath.keys()) filePaths.add(path);
  const duplicationFindings: ScanningFinding[] = [];
  let checked = 0;
  if (filePaths.size) options.reportProgress?.(`Checking duplication: 0/${filePaths.size} files`);
  for (const filePath of filePaths) {
    const tracked = trackedByPath.get(filePath);
    const finding = tracked
      ? await refreshTrackedDuplication(base, project, tracked, token, request, branch)
      : await duplicationFindingForFile(base, project, filePath, token, request, branch, options);
    if (finding) duplicationFindings.push(finding);
    checked++;
    options.reportProgress?.(`Checking duplication: ${checked}/${filePaths.size} files`);
  }
  return duplicationFindings;
}

type SonarAnalysis = { analysisBranch?: string; analyzedAt?: string };

async function readSonarAnalysis(
  base: URL,
  project: string,
  token: string,
  request?: (url: URL) => Promise<unknown>,
  branch?: string,
): Promise<SonarAnalysis> {
  const url = new URL("api/project_branches/list", base);
  url.searchParams.set("project", project);
  try {
    const payload = (await (request ? request(url) : fetchSonarQubePage(url, token))) as {
      branches?: Array<{ name?: string; isMain?: boolean; analysisDate?: string }>;
    };
    const selected = payload.branches?.find((entry) =>
      branch === undefined ? entry.isMain === true : entry.name === branch,
    );
    if (!selected?.name) return {};
    const timestamp = Date.parse(selected.analysisDate ?? "");
    return {
      analysisBranch: selected.name,
      ...(Number.isFinite(timestamp) ? { analyzedAt: new Date(timestamp).toISOString() } : {}),
    };
  } catch (error) {
    if (error instanceof SonarCliConnectionChangedError) throw error;
    // Some editions/permissions do not expose branch metadata.
    return {};
  }
}

export async function fetchSonarQube(
  server: string,
  project: string,
  token: string,
  request?: (url: URL) => Promise<unknown>,
  {
    duplicationThreshold, branch, reportProgress, trackedDuplications = [],
  }: {
    duplicationThreshold?: number;
    branch?: string;
    reportProgress?: (message: string) => void;
    trackedDuplications?: readonly ScanningFinding[];
  } = {},
): Promise<{ scope: string; branch?: string; findings: ScanningFinding[] } & SonarAnalysis> {
  const base = validateSonarUrl(server);
  const threshold = duplicationThreshold ?? 0.05;
  reportProgress?.("Fetching issues…");
  const findings = await fetchPaginatedIssues(base, project, token, request, branch, reportProgress);
  const rules = new Map<string, { title: string; description: string }>();
  const ruleKeys = new Set(findings.map((finding) => finding.rule));
  if (ruleKeys.size) reportProgress?.(`Fetching rule details: 0/${ruleKeys.size}`);
  for (const key of ruleKeys) {
    rules.set(key, await fetchRuleDetail(base, key, token, request));
    reportProgress?.(`Fetching rule details: ${rules.size}/${ruleKeys.size}`);
  }
  for (const finding of findings) {
    const rule = rules.get(finding.rule);
    finding.ruleTitle = rule?.title;
    finding.ruleDescription = rule?.description;
  }
  const duplicationFindings = await checkDuplicationMetrics(
    base,
    project,
    new Set(findings.filter((finding) => finding.resolved !== true).map((finding) => finding.path)),
    token,
    request,
    branch,
    {
      threshold,
      description: rules.get(DUPLICATION_RULE)?.description ?? DUPLICATION_RULE_DESCRIPTION,
      reportProgress,
      trackedDuplications,
    },
  );
  findings.push(...duplicationFindings);
  reportProgress?.("Reading analysis metadata…");
  const analysis = await readSonarAnalysis(base, project, token, request, branch);
  return { scope: `${base.toString()}#${project}`, ...(branch ? { branch } : {}), ...analysis, findings };
}

async function fetchSonarQubePage(url: URL, token: string): Promise<unknown> {
  const credentials = Buffer.from(`${token}:`).toString("base64");
  const response = await fetch(url, {
    headers: { Authorization: `Basic ${credentials}` },
    signal: AbortSignal.timeout(30_000),
    redirect: "error",
  });
  if (!response.ok) {
    throw new Error(
      `SonarQube request failed (HTTP ${response.status}). Check the server, project key, and token.`,
    );
  }
  return response.json();
}

export interface ScanningImportResult {
  created: number;
  updated: number;
  refreshed: number;
  autoCompleted: number;
  reopened: number;
  /** Todos moved to backlogged because every finding is explicitly ignored. */
  autoBacklogged: number;
  changes: FindingChanges;
  reviewRequired: string[];
  /** Total todos touched by this import, including unchanged refreshes. */
  todoCount: number;
  /** Per-todo sanitized outcomes derived from the reconciliation pass. */
  outcomes: ScanningTodoImportOutcome[];
}

/** Outcome of processing one scanner import group. */
interface ImportGroupWrite {
  uri: vscode.Uri;
  /** Source URI for existing todos (used when the target differs, e.g. auto-complete move). */
  sourceUri?: vscode.Uri;
  before?: string;
  after: string;
  changed: boolean;
  reviewRequired: string[];
  /** True when this write auto-completed the todo to completed status. */
  autoCompleted?: boolean;
  reopened?: boolean;
  /** True when this write moved the todo to backlogged because every
   * remaining finding is explicitly ignored. */
  autoBacklogged?: boolean;
  /** Sanitized per-todo outcome for the shared MCP import contract. */
  outcome?: ScanningTodoImportOutcome;
  /** True when the v1 render detected a user criteria edit. */
  criteriaChanged?: boolean;
}

/** Finding state counts derived from a reconciled snapshot, sanitized for the wire contract. */
function importFindingCounts(snapshot: ScanningSnapshot, gate: ClearanceGate, priorCleared: Set<string>) {
  const returned = snapshot.findings.filter((finding) => finding.returned);
  const resolved = returned.filter((finding) => finding.resolved === true).length;
  const ignored = returned.filter((finding) => finding.ignored === true).length;
  const open = returned.filter((finding) => finding.resolved === false && finding.ignored !== true).length;
  const clearedByAbsence = snapshot.findings.filter(
    (finding) =>
      !finding.returned &&
      isFindingCleared(finding, gate === "open" || (gate === "preserved" && priorCleared.has(finding.id))),
  ).length;
  const unknown = snapshot.findings.length - resolved - ignored - open - clearedByAbsence;
  return { resolved, ignored, open, unknown, clearedByAbsence };
}

/** True when a previously-cleared finding reappears unresolved in the latest
 * snapshot. Explicitly ignored findings are not treated as regressions; they
 * are a deliberate scanner disposition, not a fix that was undone. */
function hasNewlyUnresolvedFindings(
  previous: ScanningSnapshot | undefined,
  snapshot: ScanningSnapshot,
  gate: ClearanceGate,
  priorCleared: Set<string>,
): boolean {
  if (previous === undefined) return false;
  const previousById = new Map(previous.findings.map((finding) => [finding.id, finding]));
  return snapshot.findings.some((finding) => {
    const prior = previousById.get(finding.id);
    const clears = (id: string): boolean => gate === "open" || (gate === "preserved" && priorCleared.has(id));
    return (
      finding.returned &&
      finding.ignored !== true &&
      !isFindingCleared(finding, clears(finding.id)) &&
      (!prior || isFindingCleared(prior, clears(prior.id)))
    );
  });
}

/** Status the todo takes after reconciliation, given completion eligibility and
 * the count of explicitly open findings. A backlogged todo reopens to pending
 * only when the scanner reports at least one explicitly open finding; unknown,
 * incomplete, or stale findings do not by themselves un-backlog. */
function importStatusFor(
  todoStatus: Todo["status"],
  canComplete: boolean,
  openCount: number,
): Todo["status"] {
  if (todoStatus === "completed" && !canComplete) return "in-progress";
  if (todoStatus === "backlogged" && openCount > 0) return "pending";
  if (todoStatus !== "cancelled" && canComplete) return "completed";
  return todoStatus;
}

/** The "Scanner findings:" summary line rendered under the evidence block. */
function importGroupSummary(
  resolved: number,
  ignored: number,
  open: number,
  remainingUnknown: number,
  cleared: number,
): string {
  const ignoredSummary = ignored ? `, ${ignored} ignored` : "";
  const clearedSummary = cleared ? `, ${cleared} cleared (not returned)` : "";
  return `Scanner findings: ${resolved} resolved${ignoredSummary}, ${open} open, ${remainingUnknown} unknown${clearedSummary}.`;
}

/** Destination URI for a planned status-folder transition, or the todo's current URI. */
function transitionedImportUri(
  context: ImportContext,
  todo: Todo,
  transition: ReturnType<typeof planTransition> | undefined,
): vscode.Uri {
  if (!transition) return todo.uri;
  return vscode.Uri.joinPath(
    context.root,
    codeScanningBase(todo.folder) ?? "",
    transition.targetFolder,
    transition.fileName,
  );
}

function scannerNextStep(content: string): string | undefined {
  const start = content.indexOf(RESUME_START);
  const end = start < 0 ? -1 : content.indexOf(RESUME_END, start);
  if (end < 0) return undefined;
  const line = content.slice(start, end).split(/\r?\n/).find((entry) =>
    entry.startsWith("**Next step:** "),
  );
  return line?.slice("**Next step:** ".length);
}

/** A todo is rewritten only when scanner state actually changed. */
function materialImportChange(
  changed: boolean,
  transition: ReturnType<typeof planTransition> | undefined,
  groupChanged: boolean,
  nextStepChanged: boolean,
  criteriaChanged: boolean,
  findingsChecklistChanged: boolean,
  reviewRequiredChanged: boolean,
): boolean {
  return changed || Boolean(transition) || groupChanged || nextStepChanged || criteriaChanged ||
    findingsChecklistChanged || reviewRequiredChanged;
}

/** Lifecycle action label reported for a refreshed existing todo. */
function importLifecycleAction(
  todoStatus: Todo["status"],
  autoCompleted: boolean,
  reopened: boolean,
  autoBacklogged: boolean,
  materialChange: boolean,
): ScanningTodoImportOutcome["lifecycle"]["action"] {
  if (todoStatus === "cancelled") return "cancelled_unchanged";
  if (autoBacklogged) return "auto_backlogged";
  if (autoCompleted) return "auto_completed";
  if (reopened) return "reopened";
  if (materialChange) return "updated";
  return "refreshed";
}

// --- Shared import-group helpers -------------------------------------------------

interface ImportLifecycleSignals {
  evidenceOnlyHint: boolean;
  clearedIdsChanged: boolean;
  status: Todo["status"];
  todoStatus: Todo["status"];
  nextStepChanged: boolean;
  reviewRequiredChanged: boolean;
  groupChanged: boolean;
  criteriaChanged: boolean;
  findingsChecklistChanged: boolean;
}

/** True when the only snapshot change is scan evidence: no finding-level,
 * clearance, status, next-step, review, group, or criteria change. The caller
 * refines this hint against the computed lifecycle signals. */
function isEvidenceOnlySuppression(signals: ImportLifecycleSignals): boolean {
  return (
    signals.evidenceOnlyHint &&
    !signals.clearedIdsChanged &&
    signals.status === signals.todoStatus &&
    !signals.nextStepChanged &&
    !signals.reviewRequiredChanged &&
    !signals.groupChanged &&
    !signals.criteriaChanged &&
    !signals.findingsChecklistChanged
  );
}

interface ImportCompletionState {
  allResolved: boolean;
  canComplete: boolean;
}

/** Completion eligibility derived from scanner disposition counts. The scan
 * gate comes from findings; any unmet user-authored criterion blocks. The
 * importer-generated local-test criterion never blocks — scanner clearance
 * satisfies it (user decision). */
function computeCompletionState(
  resolved: number,
  cleared: number,
  open: number,
  remainingUnknown: number,
  scanPending: boolean,
  otherCriteriaPending: boolean,
): ImportCompletionState {
  const allResolved = resolved + cleared > 0 && open === 0 && remainingUnknown === 0;
  return { allResolved, canComplete: allResolved && !scanPending && !otherCriteriaPending };
}

/** Status the todo takes after reconciliation. Cancelled stays cancelled; an
 * all-ignored group backlogs; otherwise delegate to the per-status rules. */
function resolveImportStatus(
  todoStatus: Todo["status"],
  canComplete: boolean,
  openCount: number,
  allIgnored: boolean,
): Todo["status"] {
  if (todoStatus === "cancelled") return "cancelled";
  if (allIgnored) return "backlogged";
  return importStatusFor(todoStatus, canComplete, openCount);
}

/** Durable work-log reason recorded once when a scanner group auto-backlogs.
 * Later refreshes of an already-backlogged todo must not duplicate it. */
function computeBacklogReason(
  allIgnored: boolean,
  status: Todo["status"],
  todoStatus: Todo["status"],
  before: string,
): string | undefined {
  if (
    allIgnored &&
    status === "backlogged" &&
    todoStatus !== "backlogged" &&
    !before.includes(AUTO_BACKLOG_REASON)
  ) {
    return AUTO_BACKLOG_REASON;
  }
  return undefined;
}

interface ImportLifecycleFlags {
  autoCompleted: boolean;
  reopened: boolean;
  autoBacklogged: boolean;
}

/** Lifecycle transitions derived from the reconciled status versus the todo's
 * prior status. */
function computeLifecycleFlags(
  status: Todo["status"],
  todoStatus: Todo["status"],
): ImportLifecycleFlags {
  return {
    autoCompleted: status === "completed" && todoStatus !== status,
    reopened: status === "in-progress" && (todoStatus === "completed" || todoStatus === "backlogged"),
    autoBacklogged: status === "backlogged" && todoStatus !== status,
  };
}

interface ClearanceGateInput {
  source: ScanningSource;
  incomplete: boolean | undefined;
  previous: ScanningSnapshot | undefined;
  todo: Todo | undefined;
  scan: ScanEvidence | undefined;
  revision: string | undefined;
  priorScan: { scanId: string; scannedAt?: string } | undefined;
}

/** Decides the scan-freshness gate for an import group. The gate applies only
 * to FOSSA; CodeQL and SonarQube imports always clear by absence. */
function resolveClearanceGate(input: ClearanceGateInput): ClearanceGate {
  if (input.source !== "fossa") return "open";
  if (input.incomplete) return "closed";
  if (!input.previous) {
    return input.todo || !isScanEvidenceValid(input.scan, input.revision ?? "") ? "closed" : "open";
  }
  if (input.previous.revision !== undefined && input.previous.revision !== input.revision) {
    // A revision change is not itself proof of freshness. Both FOSSA callers
    // deliberately continue without scan evidence when the scan lookup fails,
    // so requiring only a different revision would open the absence-clearance
    // gate on an unverified refresh. Require valid evidence for the new
    // revision before clearing anything by absence.
    return isScanEvidenceValid(input.scan, input.revision ?? "") ? "open" : "closed";
  }
  return scanClearanceGate(input.priorScan, input.scan, input.revision ?? "");
}

/** Finding IDs cleared by absence under an open gate; otherwise the prior
 * clearance set is carried forward unchanged. */
function deriveClearedIds(
  gate: ClearanceGate,
  reconciled: ScanningSnapshot,
  priorCleared: Set<string>,
): string[] {
  if (gate !== "open") return [...priorCleared];
  return reconciled.findings
    .filter((finding) => !finding.returned && finding.rule !== DUPLICATION_RULE)
    .map((finding) => finding.id);
}

/** True when the only snapshot change is scan evidence: no finding-level or
 * clearance change. */
function isEvidenceOnlyChange(
  changed: boolean,
  changes: FindingChanges,
  clearedIdsChanged: boolean,
): boolean {
  return (
    changed &&
    changes.added === 0 &&
    changes.changed === 0 &&
    changes.notReturned === 0 &&
    changes.uncompared === 0 &&
    !clearedIdsChanged
  );
}

/**
 * Older imports persisted an empty `clearedIds` array; the current reconciler
 * omits the key entirely when nothing was cleared. Normalizing both sides of
 * the change comparison keeps a semantically empty clearance set from being
 * reported as a material change forever.
 */
function normalizeSnapshotClearedIds(snapshot: ScanningSnapshot): ScanningSnapshot {
  return { ...snapshot, clearedIds: snapshot.clearedIds ?? [] };
}

/** Persists the reconciled snapshot, preserving the previous retrieval
 * timestamp when the change is evidence-only or not material. */
function persistSnapshot(
  previous: ScanningSnapshot | undefined,
  changed: boolean,
  evidenceOnlyChange: boolean,
  snapshot: ScanningSnapshot,
): ScanningSnapshot {
  if (previous && (!changed || evidenceOnlyChange)) {
    return { ...snapshot, retrievedAt: previous.retrievedAt, analyzedAt: previous.analyzedAt };
  }
  return snapshot;
}

/** Auto-backlog requires every tracked finding to be explicitly ignored with
 * none open or unknown. Cleared-by-absence and unknown dispositions never
 * count as ignored. */
function isAllIgnored(
  incomplete: boolean | undefined,
  ignored: number,
  open: number,
  unknown: number,
): boolean {
  return !incomplete && ignored > 0 && open + unknown === 0;
}

interface NewImportWriteParams {
  context: ImportContext;
  provenance: ScanningProvenance;
  snapshot: ScanningSnapshot;
  observations: ScanningFinding[];
  alerts: ScanningFinding[];
  id: string;
  gate: ClearanceGate;
  allIgnored: boolean;
}

/** Grouped inputs for an existing import group; `snapshot` is the persisted
 * snapshot and `outcomeSnapshot` the freshly reconciled one. */
interface ExistingImportGroupParams {
  context: ImportContext;
  key: string;
  alerts: ScanningFinding[];
  todo: Todo;
  before: string;
  previous?: ScanningSnapshot;
  snapshot: ScanningSnapshot;
  observations: ScanningFinding[];
  changed: boolean;
  outcomeSnapshot: ScanningSnapshot;
  gate: ClearanceGate;
  priorCleared: Set<string>;
  /** True when every tracked finding is explicitly ignored with none open or
   * unknown; the group auto-backlogs. */
  allIgnored: boolean;
  /** True when a consolidated checklist replaces the v1 render wholesale and
   * lists every lane's findings. The v1 lane-only view cannot decide whether the
   * checklist changed, so the caller compares the spliced content instead. */
  consolidatedChecklist?: boolean;
  /** Hint from the caller: the only snapshot change is scan evidence (no
   * finding-level or clearance changes). Refined inside against the computed
   * lifecycle signals before skipping Work Log and Resume-context rewrites. */
  evidenceOnlyHint: boolean;
  /** True when the established clearedIds set differs from the prior import. */
  clearedIdsChanged: boolean;
  /** Cross-lane dispositions from the consolidated aggregate. Overrides the
   * lane-only counts for the lifecycle decision on multi-lane imports so
   * `resolveImportStatus`, `computeCompletionState`, the work log, and the
   * outcome all agree with the aggregate before `planTransition` runs. */
  consolidatedCounts?: ConsolidatedCounts;
}

function processExistingImportGroup({
  context,
  key,
  alerts,
  todo,
  before,
  previous,
  snapshot,
  observations,
  changed,
  outcomeSnapshot,
  gate,
  priorCleared,
  allIgnored,
  evidenceOnlyHint,
  clearedIdsChanged,
  consolidatedCounts,
  consolidatedChecklist,
}: ExistingImportGroupParams): ImportGroupWrite {
  const { source, grouping } = context.provenance;
  const {
    resolved: laneResolved,
    ignored: laneIgnored,
    open: laneOpen,
    unknown: laneUnknown,
    clearedByAbsence: laneCleared,
  } = importFindingCounts(snapshot, gate, priorCleared);
  // On multi-lane imports the consolidated aggregate is the authority for every
  // disposition; the lane-only counts can miss a finding tracked on another
  // branch.
  const consolidated = consolidatedCounts;
  const open = consolidated?.open ?? laneOpen;
  const effectiveAllIgnored = consolidated?.allIgnored ?? allIgnored;
  const newlyUnresolved = hasNewlyUnresolvedFindings(previous, snapshot, gate, priorCleared);
  const unknown = consolidated?.unknown ?? laneUnknown;
  let resolved = laneResolved;
  let ignored = laneIgnored;
  let cleared = laneCleared;
  let remainingUnknown = laneUnknown;
  let scanPending = false;
  let otherCriteriaPending = false;
  let criteriaChanged = false;
  // The consolidated checklist replaces the v1 render wholesale and lists every
  // lane's findings, so v1's lane-only view cannot decide whether the checklist
  // changed. The caller compares the spliced content instead. A single-lane
  // consolidated import keeps the v1 signal; its checklist is lane-only too.
  let findingsChecklistChanged = false;
  const resetVerification = newlyUnresolved || (todo.status === "completed" && open + unknown > 0);
  const withCriteria = updateTodoSection(before, "Acceptance Criteria", (criteria) => {
    const reconciled = reconcileCriteria(criteria, snapshot, resetVerification, gate, priorCleared);
    cleared += reconciled.legacyCleared;
    remainingUnknown += reconciled.legacyUnknown;
    scanPending = reconciled.scanPending;
    otherCriteriaPending = reconciled.otherCriteriaPending;
    criteriaChanged = reconciled.criteriaChanged;
    if (!consolidatedChecklist) findingsChecklistChanged = reconciled.findingsChanged;
    return reconciled.content;
  });
  // A sibling lane's unknown or incomplete findings block auto-completion even
  // when the refreshed lane cleared. The consolidated counts describe the same
  // distinct findings the checklist renders, so they replace the lane-only view
  // wholesale rather than only raising a floor.
  if (consolidated) {
    resolved = consolidated.resolved;
    ignored = consolidated.ignored;
    cleared = consolidated.clearedByAbsence;
    remainingUnknown = consolidated.unknown;
    // The generated scan gate is rendered from this flag below. Keep it in
    // sync with the consolidated evidence, not only the branch refreshed now.
    scanPending = consolidated.open > 0 || consolidated.unknown > 0;
  }
  const { allResolved, canComplete } = computeCompletionState(
    resolved,
    cleared,
    open,
    remainingUnknown,
    scanPending,
    otherCriteriaPending,
  );
  // Auto-backlog wins over completion: a group whose only remaining findings
  // are explicitly ignored has no actionable work, even for a completed todo.
  // A cancelled todo stays cancelled regardless of scanner disposition.
  const status = resolveImportStatus(todo.status, canComplete, open, effectiveAllIgnored);
  const review = !canComplete;
  const summary = importGroupSummary(resolved, ignored, open, remainingUnknown, cleared);
  const nextStep = importNextStep(status, allResolved, otherCriteriaPending, effectiveAllIgnored);
  const nextStepChanged = scannerNextStep(before) !== nextStep;
  const statusChange = status !== todo.status ? ` Status changed to ${status}.` : "";
  const updated = updateImportedGroup(withCriteria, source, grouping, key, alerts, previous);
  const groupChanged = scannerGroup(before) !== scannerGroup(updated);
  const reviewRequiredChanged = todo.frontmatter.scan_review_required !== review;
  // Record the backlog reason once per todo file; later refreshes of an
  // already-backlogged todo must not duplicate it.
  const backlogReason = computeBacklogReason(effectiveAllIgnored, status, todo.status, before);
  // Evidence-only suppression is a hint from the caller; confirm nothing beyond
  // scan evidence changed before skipping Work Log and Resume-context rewrites.
  // A gate flip that establishes or changes clearance changes the derived
  // checklist, status, or next step, so it must not be suppressed.
  const evidenceOnly = isEvidenceOnlySuppression({
    evidenceOnlyHint,
    clearedIdsChanged,
    status,
    todoStatus: todo.status,
    nextStepChanged,
    reviewRequiredChanged,
    groupChanged,
    criteriaChanged,
    findingsChecklistChanged,
  });
  // When only scan evidence changed, skip Work Log and Resume-context rewrites
  // to avoid retrieval-timestamp-only churn. The rendered evidence block still
  // updates to show the new scan evidence.
  const annotated = evidenceOnly
    ? updateScanningEvidence(updated, observations, snapshot, gate, priorCleared)
    : updateImportNotes(
        updateScanningEvidence(updated, observations, snapshot, gate, priorCleared),
        snapshot.retrievedAt,
        summary,
        nextStep,
        statusChange,
        changed,
        backlogReason,
      );
  const content = writeScanningProvenance(annotated, snapshot, review);
  const transition = planTransition({
    content,
    id: todo.id,
    status: todo.status,
    priority: todo.priority,
    description: todo.description,
    newStatus: status,
    folders: { backlogged: context.backloggedFolder, completed: context.completedFolder },
  });
  // Do not rewrite a todo when neither the snapshot nor reconciled scanner
  // state changed. A new fetch timestamp alone is not a material change.
  const stableCompletedTodo = todo.status === "completed" && !changed && status === "completed";
  const materialChange = stableCompletedTodo
    ? false
    : materialImportChange(
        changed,
        transition,
        groupChanged,
        nextStepChanged,
        criteriaChanged,
        findingsChecklistChanged,
        reviewRequiredChanged,
      );
  const { autoCompleted, reopened, autoBacklogged } = computeLifecycleFlags(status, todo.status);
  const action = importLifecycleAction(todo.status, autoCompleted, reopened, autoBacklogged, materialChange);
  const transitionContent = transition?.newContent ?? content;
  return {
    uri: transitionedImportUri(context, todo, transition),
    sourceUri: todo.uri,
    before,
    after: materialChange ? transitionContent : before,
    changed: materialChange,
    reviewRequired: review ? [todo.id] : [],
    autoCompleted,
    reopened,
    autoBacklogged,
    criteriaChanged,
    outcome: {
      todoId: todo.id,
      findingCounts: { resolved, ignored, open, unknown: remainingUnknown, clearedByAbsence: cleared },
      ...importOutcomeMetadata(outcomeSnapshot),
      completionEligible: canComplete && todo.status !== "cancelled",
      lifecycle: {
        before: todo.status,
        after: status,
        action,
      },
    },
  };
}

function importOutcomeMetadata(snapshot: ScanningSnapshot) {
  return {
    retrievedAt: snapshot.retrievedAt,
    ...(snapshot.analyzedAt ? { analyzedAt: snapshot.analyzedAt } : {}),
    ...(snapshot.revision ? { revision: snapshot.revision } : {}),
  };
}

interface ImportContext {
  provenance: Omit<ScanningProvenance, "target">;
  target?: string;
  existing: Todo[];
  root: vscode.Uri;
  retrievedAt: string;
  analysis: SonarAnalysis;
  /** Verified scan evidence for FOSSA imports; gates absence-based clearance. */
  scan?: ScanEvidence;
  /** True when any FOSSA category returned HTTP 202 (build in progress). */
  incomplete?: boolean;
  /** Completed folder name (e.g. "completed") for moving auto-completed todos. */
  completedFolder: string;
  /** Backlogged folder name (e.g. "later") for auto-backlogged todos. */
  backloggedFolder: string;
}

async function readImportBaseline(context: ImportContext, provenance: ScanningProvenance) {
  const identity = canonicalScanningIdentity(provenance);
  const matches = context.existing.filter(
    (candidate) =>
      candidate.frontmatter.scan_source === provenance.source &&
      candidate.frontmatter.scan_grouping === provenance.grouping &&
      candidate.frontmatter.scan_target === provenance.target &&
      (candidate.frontmatter.scan_branch as string | undefined) === provenance.branch &&
      scopeMatches(candidate.frontmatter.scan_scope, provenance.scope, provenance.source),
  );
  if (matches.length > 1)
    throw new Error("Duplicate scanner import identity; reconcile it before refreshing.");
  const todo = matches[0];
  if (todo && getTodoSource(todo) !== provenance.source)
    throw new Error("Scanner identity belongs to a different source.");
  if (context.target !== undefined && !todo)
    throw new Error("The imported refresh target no longer exists.");
  const before = todo ? await readText(todo.uri) : undefined;
  const oldProvenance = before ? readScanningProvenance(before) : undefined;
  if (oldProvenance && canonicalScanningIdentity(oldProvenance) !== identity)
    throw new Error("Scanner refresh scope does not match its provenance.");
  const owned = before?.slice(before.indexOf(START), before.indexOf(END) + END.length);
  const previous = owned ? readScanningSnapshot(owned, provenance) : undefined;
  return { todo, before, previous };
}

function importNextStep(
  todoStatus: Todo["status"] | undefined,
  allResolved: boolean,
  otherCriteriaPending: boolean,
  allIgnored: boolean,
): string {
  if (todoStatus === "cancelled") return "This todo is cancelled.";
  if (todoStatus === "backlogged" && allIgnored)
    return "All scanner findings are explicitly ignored; review the backlog before completing.";
  if (!allResolved) return "Verify the remaining findings against the scanner before completing this todo.";
  if (otherCriteriaPending) {
    return "Complete the remaining acceptance criteria.";
  }
  return "All findings and recorded acceptance criteria are satisfied.";
}


async function processImportGroup(
  context: ImportContext,
  key: string,
  alerts: ScanningFinding[],
  nextId: number,
): Promise<{ write: ImportGroupWrite; changes: FindingChanges; nextId: number }> {
  const provenance = { ...context.provenance, target: key };
  const { todo, before, previous } = await readImportBaseline(context, provenance);
  // The scan-freshness gate applies only to FOSSA, whose imports retrieve
  // existing results rather than triggering a new analysis. CodeQL and
  // SonarQube preserve their established absence-clearance behavior.
  const recoveredId = recoverPriorScanId(previous);
  let priorScan: { scanId: string; scannedAt?: string } | undefined;
  if (previous?.scanEvidence) {
    priorScan = {
      scanId: previous.scanEvidence.scanId,
      scannedAt: previous.scanEvidence.scannedAt,
    };
  } else if (recoveredId) {
    priorScan = { scanId: recoveredId };
  }

  const gate = resolveClearanceGate({
    source: provenance.source,
    incomplete: context.incomplete,
    previous,
    todo,
    scan: context.scan,
    revision: provenance.revision,
    priorScan,
  });
  // Established clearance is tracked explicitly in the snapshot so a repeat
  // of the same scan preserves it without re-deriving from absence alone.
  // Always persist the scan as baseline (even when the gate is closed) so a
  // subsequent newer scan can be compared; the gate only controls clearance.
  const priorCleared = new Set(previous?.clearedIds ?? []);
  // URL-free provenance: persisted SonarQube snapshots must not carry the
  // scanner server hostname. The canvas host resolves finding URLs at click
  // time from the workspace SonarQube settings. Legacy snapshots may still
  // carry URLs; they are scrubbed by the first canonical refresh.
  const importFindings =
    provenance.source === "sonarqube"
      ? alerts.map(({ url: _url, ...rest }) => rest)
      : alerts;
  const { snapshot: reconciled, changes } = reconcileScanningSnapshot(
    provenance,
    previous,
    importFindings,
    Boolean(todo),
    context.retrievedAt,
    { ...context.analysis, ...(context.scan ? { scan: context.scan } : {}) },
  );
  const clearedIds = deriveClearedIds(gate, reconciled, priorCleared);
  const snapshot = clearedIds.length ? { ...reconciled, clearedIds } : reconciled;
  const changed =
    !previous ||
    // Compare the persisted JSON shape, ignoring key order and scanner timestamps.
    !isDeepStrictEqual(
      normalizeSnapshotClearedIds(previous),
      normalizeSnapshotClearedIds(
        JSON.parse(
          JSON.stringify({
            ...snapshot,
            retrievedAt: previous.retrievedAt,
            analyzedAt: previous.analyzedAt,
          }),
        ),
      ),
    );
  // A gate flip (closed -> open) can change established clearance without any
  // finding-level change; that is material and must not be treated as
  // evidence-only. Compare the persisted clearedIds set explicitly.
  const clearedIdsChanged = !isDeepStrictEqual(clearedIds, previous?.clearedIds ?? []);
  // When only scan evidence changed (no finding-level or clearance changes),
  // preserve the previous retrieval timestamp to avoid retrieval-timestamp-only
  // churn in the Resume context and Work Log. The scan evidence itself still
  // advances.
  const evidenceOnlyChange = isEvidenceOnlyChange(changed, changes, clearedIdsChanged);
  const persistedSnapshot = persistSnapshot(previous, changed, evidenceOnlyChange, snapshot);
  const rules = new Map(snapshot.rules.map((rule) => [rule.id, rule]));
  const observations = snapshot.findings.map(({ returned: _returned, ...finding }) => ({
    ...finding,
    ruleTitle: rules.get(finding.rule)?.title,
    ruleDescription: rules.get(finding.rule)?.description,
  }));
  // Auto-backlog requires every tracked finding to be explicitly ignored with
  // none open or unknown. Cleared-by-absence and unknown dispositions never
  // count as ignored.
  const counts = importFindingCounts(snapshot, gate, priorCleared);
  const allIgnored = isAllIgnored(context.incomplete, counts.ignored, counts.open, counts.unknown);

  if (todo && before !== undefined) {
    return {
      write: processExistingImportGroup({
        context,
        key,
        alerts,
        todo,
        before,
        previous,
        snapshot: persistedSnapshot,
        observations,
        changed,
        outcomeSnapshot: snapshot,
        gate,
        priorCleared,
        allIgnored,
        evidenceOnlyHint: evidenceOnlyChange,
        clearedIdsChanged,
      }),
      changes,
      nextId,
    };
  }
  const id = `${SCANNING_ID_PREFIX[provenance.source]}-${String(nextId).padStart(3, "0")}`;
  return {
    write: newImportWrite({ context, provenance, snapshot, observations, alerts, id, gate, allIgnored }),
    changes,
    nextId: nextId + 1,
  };
}

function importTitle(grouping: ScanningGrouping, key: string, finding: ScanningFinding): string {
  if (grouping === "file" || grouping === "package") {
    return key || "Project-level findings";
  }
  if (grouping === "rule") return key;
  const linePart = finding.line ? `:${finding.line}` : "";
  return `${finding.path || "Project"}${linePart} - ${finding.rule}`;
}

function newImportWrite(params: NewImportWriteParams): ImportGroupWrite {
  const { context, provenance, snapshot, observations, alerts, id, gate, allIgnored } = params;
  const { source, grouping, target: key } = provenance;
  const identity = canonicalScanningIdentity(provenance);
  const title = importTitle(grouping, key, alerts[0]);
  const priority = alerts
    .map((alert) => scanningPriority(alert.severity))
    .sort((a, b) => a.localeCompare(b))[0];
  const group = grouping === "finding" ? alerts[0].path || "Project-level findings" : undefined;
  // A group whose only findings are explicitly ignored is created directly in
  // the backlogged folder; it has no actionable work to review.
  const status: Todo["status"] = allIgnored ? "backlogged" : "pending";
  const folder = vscode.Uri.joinPath(
    context.root,
    "code-scanning",
    source,
    ...(allIgnored ? [context.backloggedFolder] : []),
  );
  const uri = vscode.Uri.joinPath(folder, buildFileName(id, status, priority, title));
  const content = [
    "---",
    `status: ${status}`,
    `priority: ${priority}`,
    `issue_id: "${id}"`,
    `tags: [code-scanning, ${source}]`,
    ...(group ? [`group: ${JSON.stringify(group)}`] : []),
    "dependencies: []",
    `scan_identity: ${identity}`,
    `scan_source: ${source}`,
    `scan_grouping: ${grouping}`,
    `scan_target: ${JSON.stringify(key)}`,
    "---",
    "",
    `# ${text(title)}`,
    "",
    "Review these scanner findings and verify any fix before completing this todo.",
    "",
    evidence(observations, snapshot, gate),
    "",
    "## Acceptance Criteria",
    "",
    buildFindingsChecklist(observations),
    "",
    `- [ ] ${SCAN_CRITERION}`,
    `- [ ] ${TEST_CRITERION}`,
    "",
    "## Work Log",
    "",
  ].join("\n");
  const counts = importFindingCounts(snapshot, gate, new Set());
  const allResolved = counts.resolved > 0 && counts.open === 0 && counts.unknown === 0;
  const after = writeScanningProvenance(
    updateImportNotes(
      content,
      snapshot.retrievedAt,
      importGroupSummary(counts.resolved, counts.ignored, counts.open, counts.unknown, 0),
      importNextStep(status, allResolved, false, allIgnored),
      "",
      true,
      allIgnored ? AUTO_BACKLOG_REASON : undefined,
    ),
    snapshot,
    true,
  );
  return {
    uri,
    after,
    changed: false,
    reviewRequired: [id],
    outcome: {
      todoId: id,
      findingCounts: {
        resolved: counts.resolved,
        ignored: counts.ignored,
        open: counts.open,
        unknown: counts.unknown,
        clearedByAbsence: 0,
      },
      ...importOutcomeMetadata(snapshot),
      completionEligible: false,
      lifecycle: {
        after: status,
        action: "created",
      },
    },
  };
}

function assertCleanImportDocuments(write: ImportGroupWrite): void {
  const paths = new Set([write.uri.toString(), write.sourceUri?.toString()]);
  if (vscode.workspace.textDocuments.some((document) =>
    document.isDirty && paths.has(document.uri.toString()),
  )) {
    throw new Error("Save todo changes before refreshing scanner evidence.");
  }
}

async function preflightWrites(writes: ImportGroupWrite[]): Promise<void> {
  for (const write of writes) {
    assertCleanImportDocuments(write);
    const sourceUri = write.sourceUri ?? write.uri;
    if (write.before !== undefined && (await readText(sourceUri)) !== write.before)
      throw new Error("A scanner todo changed while preparing the refresh; retry.");
    if (write.before === undefined || sourceUri.toString() !== write.uri.toString()) {
      await assertNewImportPath(write.uri);
    }
  }
}

async function assertNewImportPath(uri: vscode.Uri): Promise<void> {
  try {
    await vscode.workspace.fs.stat(uri);
    throw new Error("A new scanner todo already exists; refresh and retry.");
  } catch (error) {
    if (!(error instanceof vscode.FileSystemError) || error.code !== "FileNotFound") throw error;
  }
}

async function writeImportResults(
  writes: ImportGroupWrite[],
  root: vscode.Uri,
  source: ScanningSource,
): Promise<void> {
  for (const write of writes) {
    await writeScannerTodo(write, root, source);
  }
}

async function moveScannerTodo(write: ImportGroupWrite, sourceUri: vscode.Uri, before: string): Promise<void> {
  await vscode.workspace.fs.createDirectory(vscode.Uri.joinPath(write.uri, ".."));
  await vscode.workspace.fs.rename(sourceUri, write.uri, { overwrite: false });
  try {
    await vscode.workspace.fs.writeFile(write.uri, Buffer.from(write.after, "utf8"));
  } catch (error) {
    try {
      await vscode.workspace.fs.writeFile(write.uri, Buffer.from(before, "utf8"));
      await vscode.workspace.fs.rename(write.uri, sourceUri, { overwrite: false });
    } catch (rollbackError) {
      throw new Error(`Scanner todo move could not be rolled back for ${write.uri.fsPath}: ${String(rollbackError)}`);
    }
    throw error;
  }
}

async function writeScannerTodo(
  write: ImportGroupWrite,
  root: vscode.Uri,
  source: ScanningSource,
): Promise<void> {
  assertCleanImportDocuments(write);
  if (write.before !== undefined) {
    const sourceUri = write.sourceUri ?? write.uri;
    if ((await readText(sourceUri)) !== write.before)
      throw new Error("A scanner todo changed during refresh; retry.");
    if (write.sourceUri && write.sourceUri.toString() !== write.uri.toString()) {
      await moveScannerTodo(write, sourceUri, write.before);
    } else {
      await vscode.workspace.fs.writeFile(write.uri, Buffer.from(write.after, "utf8"));
    }
  } else {
    await vscode.workspace.fs.createDirectory(vscode.Uri.joinPath(root, "code-scanning", source));
    const edit = new vscode.WorkspaceEdit();
    edit.createFile(write.uri, { overwrite: false });
    edit.insert(write.uri, new vscode.Position(0, 0), write.after);
    if (
      !(await vscode.workspace.applyEdit(edit)) ||
      !(await (await vscode.workspace.openTextDocument(write.uri)).save())
    ) {
      throw new Error("Unable to create and save the imported scanner todo.");
    }
  }
}

function groupImportFindings(
  findings: ScanningFinding[],
  grouping: ScanningGrouping,
  source: ScanningSource,
) {
  const groups = new Map<string, ScanningFinding[]>();
  const findingIds = new Set<string>();
  for (const finding of findings) {
    if (!validFinding(finding, source) || findingIds.has(finding.id)) {
      throw new Error("Scanner returned an invalid finding. No todos were imported.");
    }
    findingIds.add(finding.id);
    let key: string;
    if (grouping === "file" || grouping === "package") {
      key = finding.path;
    } else if (grouping === "rule") {
      key = finding.rule;
    } else {
      key = finding.id;
    }
    const group = groups.get(key) ?? [];
    group.push(finding);
    groups.set(key, group);
  }
  return groups;
}

async function addExistingImportGroups(
  groups: Map<string, ScanningFinding[]>,
  existing: Todo[],
  scope: Omit<ScanningProvenance, "target">,
): Promise<Set<string>> {
  const targets = new Set<string>();
  for (const todo of existing) {
    if (
      getTodoSource(todo) !== scope.source ||
      !scopeMatches(todo.frontmatter.scan_scope, scope.scope, scope.source) ||
      todo.frontmatter.scan_grouping !== scope.grouping ||
      todo.frontmatter.scan_branch !== scope.branch
    ) {
      continue;
    }
    const provenance = readScanningProvenance(await readText(todo.uri));
    if (provenance?.source !== scope.source)
      throw new Error("Invalid scanner provenance for an existing import.");
    targets.add(provenance.target);
    if (!groups.has(provenance.target)) groups.set(provenance.target, []);
  }
  return targets;
}

function accumulateImportResult(
  result: ScanningImportResult,
  write: ImportGroupWrite,
  changes: FindingChanges,
): void {
  if (write.before === undefined) {
    result.created++;
  } else {
    result.refreshed++;
    if (write.changed) result.updated++;
  }
  result.todoCount++;
  for (const field of Object.keys(result.changes) as Array<keyof FindingChanges>) {
    result.changes[field] += changes[field];
  }
  result.reviewRequired.push(...write.reviewRequired);
  if (write.autoCompleted) result.autoCompleted++;
  if (write.reopened) result.reopened++;
  if (write.autoBacklogged) result.autoBacklogged++;
  if (write.outcome) result.outcomes.push(write.outcome);
}

function filterResolvedSonarQubeFindings(
  groups: Map<string, ScanningFinding[]>,
  existingTargets: Set<string>,
): void {
  for (const [key, alerts] of groups) {
    if (existingTargets.has(key)) continue;
    // Keep terminal observations for reconciliation, not as new active work.
    const active = alerts.filter((finding) => finding.resolved !== true);
    if (active.length) groups.set(key, active);
    else groups.delete(key);
  }
}

/** Parameters for a single scanner import run. All context is bundled so the
 * consolidated path stays under the parameter-count limit and callers can pass
 * one options object. */
type ImportRequest = {
  config: ConfigService;
  repository: TodoRepository;
  source: ScanningSource;
  scope: string;
  findings: ScanningFinding[];
  grouping: ScanningGrouping;
  options: ScanningImportOptions;
  root: vscode.Uri;
};

type ScanningImportOptions = {
  target?: string;
  branch?: string;
  revision?: string;
  analysisBranch?: string;
  analyzedAt?: string;
  /** Verified full-project scan evidence for FOSSA; gates absence-based clearance. */
  scan?: ScanEvidence;
  /** True when any FOSSA category returned HTTP 202 (build in progress). */
  incomplete?: boolean;
  onProgress?: (progress: { completed: number; total: number; label: string }) => void;
  onWriting?: () => void;
  isCancellationRequested?: () => boolean;
};

/** Validates the scanner source and scope pair. */
function validateScannerSourceScope(source: ScanningSource, scope: string): void {
  if (!SCANNING_SOURCES.includes(source) || !scope || /[\r\n]/.test(scope)) {
    throw new Error("Invalid scanner source or scope.");
  }
}

/** Validates the scanner revision; FOSSA requires an exact revision, others reject malformed ones. */
function validateScannerRevision(source: ScanningSource, revision?: string): void {
  const invalid =
    (source === "fossa" && !revision?.trim()) ||
    (revision !== undefined && (!revision.trim() || /[\r\n]/.test(revision)));
  if (invalid) {
    throw new Error(source === "fossa"
      ? "An exact, valid scanner revision is required for FOSSA imports."
      : "Invalid scanner revision.");
  }
}

/** Validates the scanner scope URL when it looks like an absolute URL. */
function validateScannerScopeUrl(source: ScanningSource, scope: string): void {
  if (!scope.includes("://")) return;
  const base = scope.split("#")[0];
  if (source === "fossa") validateFossaUrl(base);
  else validateSonarUrl(base);
}

/** Validates scanner import inputs; throws the same errors as before in the same order. */
function validateImportRequest(
  config: ConfigService,
  source: ScanningSource,
  scope: string,
  grouping: ScanningGrouping,
  options: ScanningImportOptions,
): vscode.Uri {
  if (!["file", "rule", "finding", "package"].includes(grouping)) {
    throw new Error("Choose a supported scanner import grouping.");
  }
  const root = config.getRootUri();
  if (!root) {
    throw new Error("Open a workspace before importing code-scanning todos.");
  }
  validateScannerSourceScope(source, scope);
  if (grouping === "package" && source !== "fossa") {
    throw new Error("Package grouping is only supported for FOSSA findings.");
  }
  if (options.branch !== undefined && (!options.branch.trim() || /[\r\n]/.test(options.branch))) {
    throw new Error("Invalid scanner branch.");
  }
  validateScannerRevision(source, options.revision);
  validateScannerScopeUrl(source, scope);
  return root;
}

export async function importScanningFindings(
  config: ConfigService,
  repository: TodoRepository,
  source: ScanningSource,
  scope: string,
  findings: ScanningFinding[],
  grouping: ScanningGrouping = "file",
  options: ScanningImportOptions = {},
): Promise<ScanningImportResult> {
  const root = validateImportRequest(config, source, scope, grouping, options);
  if (isBranchConsolidated(source, grouping)) {
    return importConsolidatedScanningFindings({
      config, repository, source, scope, findings, grouping, options, root,
    });
  }
  await repository.refresh();
  const existing = repository.getTodos();
  // URL-free provenance: canonicalize the SonarQube scope before any matching
  // or persistence so legacy `<server>#<project>` scopes migrate on write and
  // canonical scopes match canonical identities.
  const canonicalScope =
    source === "sonarqube" ? canonicalSonarScope(scope) ?? scope : scope;
  const groups = groupImportFindings(findings, grouping, source);
  const provenance = {
    source,
    scope: canonicalScope,
    grouping,
    ...(options.branch === undefined ? {} : { branch: options.branch }),
    ...(options.revision === undefined ? {} : { revision: options.revision }),
  };
  const existingTargets = await addExistingImportGroups(groups, existing, provenance);
  filterResolvedSonarQubeFindings(groups, existingTargets);
  if (options.target !== undefined) {
    const findingsForTarget = groups.get(options.target) ?? [];
    groups.clear();
    groups.set(options.target, findingsForTarget);
  }
  const importGroups = [...groups].sort(([a], [b]) => a.localeCompare(b));
  options.onProgress?.({ completed: 0, total: importGroups.length, label: "Preparing findings" });
  let nextId = repository.getMaxId(source) + 1;
  const result: ScanningImportResult = {
    created: 0,
    updated: 0,
    refreshed: 0,
    autoCompleted: 0,
    reopened: 0,
    autoBacklogged: 0,
    changes: { added: 0, changed: 0, unchanged: 0, notReturned: 0, uncompared: 0 },
    reviewRequired: [],
    todoCount: 0,
    outcomes: [],
  };
  const writes: ImportGroupWrite[] = [];
  const context: ImportContext = {
    provenance,
    target: options.target,
    existing,
    root,
    retrievedAt: new Date().toISOString(),
    analysis: {
      analysisBranch: options.analysisBranch,
      analyzedAt: options.analyzedAt,
    },
    scan: options.scan,
    incomplete: options.incomplete,
    completedFolder: config.completedFolder,
    backloggedFolder: config.backloggedFolder,
  };
  for (const [index, [key, alerts]] of importGroups.entries()) {
    const {
      write,
      changes,
      nextId: nextIdAfter,
    } = await processImportGroup(context, key, alerts, nextId);
    nextId = nextIdAfter;
    if (write.before === undefined || write.changed) writes.push(write);
    accumulateImportResult(result, write, changes);
    options.onProgress?.({
      completed: index + 1,
      total: importGroups.length,
      label: key,
    });
  }
  await preflightWrites(writes);
  if (options.isCancellationRequested?.()) throw new ScanningImportCancelledError();
  if (writes.length) options.onWriting?.();
  await writeImportResults(writes, root, source);
  if (result.created) {
    await config.writeConfigFile({ force: true });
    await config.applyGitignore({ force: true });
  }
  await repository.refresh();
  return result;
}

// --- Consolidated branch import (CodeQL/SonarQube file, FOSSA package) -----

function stableFindingIdentity(source: ScanningSource, finding: ScanningFinding): string {
  return source === "fossa" ? `${finding.id}@${finding.path}` : finding.id;
}

const DISPOSITION_SEVERITY: Record<BranchFindingDispositionKind, number> = {
  open: 0,
  unknown: 1,
  resolved: 2,
  cleared: 3,
  ignored: 4,
};

interface ConsolidatedAggregate {
  status: Todo["status"];
  canComplete: boolean;
  materialChange: boolean;
  reviewRequired: boolean;
  autoCompleted: boolean;
  reopened: boolean;
  autoBacklogged: boolean;
  action: ScanningTodoImportOutcome["lifecycle"]["action"];
  statusChange: string;
  anyOpen: boolean;
  anyUnknown: boolean;
  anyIncomplete: boolean;
  /** Raw presence of any ignored disposition across lanes, regardless of
   * siblings. The backlog rule keys on this, not `allIgnored` (every lane). */
  hasIgnored: boolean;
  allIgnored: boolean;
  allClear: boolean;
}

/** Cross-lane dispositions the v1 lifecycle path must honor so its status,
 * criteria, work log, and outcome agree with the consolidated aggregate. */
interface ConsolidatedCounts {
  open: number;
  unknown: number;
  allIgnored: boolean;
  /** Resolved and cleared counts deduplicated across lanes. The lane-only
   * counts miss terminal dispositions observed on a sibling branch. */
  resolved: number;
  ignored: number;
  clearedByAbsence: number;
}

/** First Markdown H1 heading text from a rendered todo, or undefined. */
function firstHeadingTitle(content: string): string | undefined {
  return content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.startsWith("# "))
    ?.slice(2)
    .trim() || undefined;
}

/** Normalized import groups, existing todos indexed by target, and the set of
 * targets to process (incoming groups plus existing todos whose tracked lanes
 * include the incoming branch). */
interface ConsolidatedImportSetup {
  canonicalScope: string;
  groups: Map<string, ScanningFinding[]>;
  existingByTarget: Map<string, Todo[]>;
  targetsToProcess: Set<string>;
}

/** Normalize raw scanner groups into canonical consolidated target keys. */
function normalizeImportGroups(
  rawGroups: Map<string, ScanningFinding[]>,
  source: ScanningSource,
  grouping: ScanningGrouping,
): Map<string, ScanningFinding[]> {
  const groups = new Map<string, ScanningFinding[]>();
  for (const [rawKey, groupFindings] of rawGroups) {
    const normalizedKey = consolidatedScanningTarget(source, grouping, rawKey);
    const group = groups.get(normalizedKey) ?? [];
    group.push(...groupFindings);
    groups.set(normalizedKey, group);
  }
  return groups;
}

/** Index existing scanner todos by their normalized consolidated target. */
function indexExistingTodosByTarget(
  existing: Todo[],
  source: ScanningSource,
  grouping: ScanningGrouping,
  canonicalScope: string,
): Map<string, Todo[]> {
  const existingByTarget = new Map<string, Todo[]>();
  for (const todo of existing) {
    if (getTodoSource(todo) !== source) continue;
    if (!scopeMatches(todo.frontmatter.scan_scope, canonicalScope, source)) continue;
    if (todo.frontmatter.scan_grouping !== grouping) continue;
    const target = todo.frontmatter.scan_target;
    if (typeof target !== "string") continue;
    const normalizedStored = consolidatedScanningTarget(source, grouping, target);
    const list = existingByTarget.get(normalizedStored) ?? [];
    list.push(todo);
    existingByTarget.set(normalizedStored, list);
  }
  return existingByTarget;
}

/** Throw when more than one scanner todo matches the same normalized target. */
function assertUniqueTargets(
  existingByTarget: Map<string, Todo[]>,
  source: ScanningSource,
  grouping: ScanningGrouping,
): void {
  for (const [target, todos] of existingByTarget) {
    if (todos.length > 1) {
      throw new Error(
        `Multiple scanner todos match ${source} ${grouping} target "${target}": ` +
        `${todos.map(t => t.id).join(", ")}. Reconcile them manually before importing.`,
      );
    }
  }
}

/** Expand the target set with existing todos whose tracked lanes include the
 * incoming branch, so a subsequent verified scan can clear a previously
 * incomplete lane. The current result's clearance gate decides that. */
async function collectTrackedTargets(
  existingByTarget: Map<string, Todo[]>,
  groups: Map<string, ScanningFinding[]>,
  incomingLaneKey: string,
  source: ScanningSource,
  grouping: ScanningGrouping,
): Promise<Set<string>> {
  const targetsToProcess = new Set<string>(groups.keys());
  for (const [target, todos] of existingByTarget) {
    if (targetsToProcess.has(target)) continue;
    const todo = todos[0];
    const before = await readText(todo.uri);
    const provenance = readScanningProvenance(before);
    if (!provenance) continue;
    let records = readScannerBranches(before, provenance);
    if (!records) {
      // Legacy v1 todo (no branch block): its single lane is the default lane.
      const owned = before.slice(before.indexOf(START), before.indexOf(END) + END.length);
      const v1Snapshot = readScanningSnapshot(owned, provenance);
      if (v1Snapshot) {
        records = [{ snapshot: { ...v1Snapshot, target: consolidatedScanningTarget(source, grouping, v1Snapshot.target) } }];
      }
    }
    if (!records) continue;
    const trackedLaneKeys = new Set(records.map(r => scannerBranchKey(r.snapshot.branch)));
    if (!trackedLaneKeys.has(incomingLaneKey)) continue;
    targetsToProcess.add(target);
  }
  return targetsToProcess;
}

async function prepareConsolidatedImport(
  source: ScanningSource,
  grouping: ScanningGrouping,
  scope: string,
  findings: ScanningFinding[],
  existing: Todo[],
  incomingLaneKey: string,
): Promise<ConsolidatedImportSetup> {
  const canonicalScope = source === "sonarqube" ? canonicalSonarScope(scope) ?? scope : scope;
  const groups = normalizeImportGroups(groupImportFindings(findings, grouping, source), source, grouping);
  const existingByTarget = indexExistingTodosByTarget(existing, source, grouping, canonicalScope);
  assertUniqueTargets(existingByTarget, source, grouping);
  // Retain terminal observations for an existing file todo, even on a new
  // branch. A resolved-only result for an untracked file isn't new work.
  if (source === "sonarqube") {
    filterResolvedSonarQubeFindings(groups, new Set(existingByTarget.keys()));
  }
  const targetsToProcess = await collectTrackedTargets(existingByTarget, groups, incomingLaneKey, source, grouping);
  return { canonicalScope, groups, existingByTarget, targetsToProcess };
}

/** Baseline read for one existing consolidated todo: file content, provenance,
 * branch records (with the legacy v1 fallback), and the preserved title. */
async function readConsolidatedBaseline(
  todo: Todo,
  source: ScanningSource,
  grouping: ScanningGrouping,
): Promise<{
  before: string;
  records: ScannerBranchRecord[] | undefined;
  originalTitle: string | undefined;
  hasBranchBlock: boolean;
}> {
  const before = await readText(todo.uri);
  const provenance = readScanningProvenance(before);
  if (!provenance) throw new Error(`Todo ${todo.id} has no scanner provenance.`);
  let records = readScannerBranches(before, provenance);
  const hasBranchBlock = records !== undefined;
  if (!records) {
    const owned = before.slice(before.indexOf(START), before.indexOf(END) + END.length);
    const v1Snapshot = readScanningSnapshot(owned, provenance);
    if (v1Snapshot) {
      records = [{ snapshot: { ...v1Snapshot, target: consolidatedScanningTarget(source, grouping, v1Snapshot.target) } }];
    }
  }
  return { before, records, originalTitle: firstHeadingTitle(before), hasBranchBlock };
}

/** Gate, clearance, change detection, and persisted snapshot for one lane. */
interface LaneSnapshotResult {
  laneProvenance: ScanningProvenance;
  gate: ClearanceGate;
  priorCleared: Set<string>;
  clearedIds: string[];
  laneSnapshot: ScanningSnapshot;
  changes: FindingChanges;
  changed: boolean;
  clearedIdsChanged: boolean;
  evidenceOnlyChange: boolean;
  persistedSnapshot: ScanningSnapshot;
}

function resolveLaneSnapshot(input: {
  source: ScanningSource;
  canonicalScope: string;
  grouping: ScanningGrouping;
  target: string;
  incomingBranch: string | undefined;
  incomingRecord: ScannerBranchRecord | undefined;
  groupFindings: ScanningFinding[];
  todo: Todo | undefined;
  options: ScanningImportOptions;
}): LaneSnapshotResult {
  const laneProvenance: ScanningProvenance = {
    source: input.source, scope: input.canonicalScope, grouping: input.grouping, target: input.target,
    ...(input.incomingBranch !== undefined ? { branch: input.incomingBranch } : {}),
    ...(input.options.revision !== undefined ? { revision: input.options.revision } : {}),
  };
  const { snapshot: reconciled, changes } = reconcileScanningSnapshot(
    laneProvenance,
    input.incomingRecord?.snapshot,
    input.groupFindings,
    input.todo !== undefined,
    new Date().toISOString(),
    {
      analysisBranch: input.options.analysisBranch,
      analyzedAt: input.options.analyzedAt,
      ...(input.options.scan ? { scan: input.options.scan } : {}),
    },
  );
  const gate = resolveClearanceGate({
    source: input.source,
    incomplete: input.options.incomplete,
    previous: input.incomingRecord?.snapshot,
    todo: input.todo,
    scan: input.options.scan,
    revision: input.options.revision,
    priorScan: input.incomingRecord?.snapshot?.scanEvidence
      ? { scanId: input.incomingRecord.snapshot.scanEvidence.scanId, scannedAt: input.incomingRecord.snapshot.scanEvidence.scannedAt }
      : undefined,
  });
  const priorCleared = new Set(input.incomingRecord?.snapshot?.clearedIds ?? []);
  const clearedIds = deriveClearedIds(gate, reconciled, priorCleared);
  const laneSnapshot = clearedIds.length ? { ...reconciled, clearedIds } : reconciled;
  // Mirror v1 change detection exactly.
  const previousSnapshot = input.incomingRecord?.snapshot;
  const changed = !previousSnapshot || !isDeepStrictEqual(
    normalizeSnapshotClearedIds(previousSnapshot),
    normalizeSnapshotClearedIds(JSON.parse(JSON.stringify({
      ...laneSnapshot,
      retrievedAt: previousSnapshot.retrievedAt,
      analyzedAt: previousSnapshot.analyzedAt,
    }))),
  );
  const clearedIdsChanged = !isDeepStrictEqual(clearedIds, previousSnapshot?.clearedIds ?? []);
  const evidenceOnlyChange = isEvidenceOnlyChange(changed, changes, clearedIdsChanged);
  const persistedSnapshot = persistSnapshot(previousSnapshot, changed, evidenceOnlyChange, laneSnapshot);
  return { laneProvenance, gate, priorCleared, clearedIds, laneSnapshot, changes, changed, clearedIdsChanged, evidenceOnlyChange, persistedSnapshot };
}

/** The cross-lane aggregate with the v1 lifecycle correction applied. For a
 * new todo the aggregate is the created-todo form; for an existing todo the
 * corrected status replaces the aggregate's own classification. */
/** Apply the v1 lifecycle correction to the raw cross-lane aggregate. The
 * sibling module classifies `resolved: undefined` as "open" while v1 counts it
 * as "unknown"; v1's counts win so the two agree. For multi-lane imports the
 * aggregate's cross-lane classification is authoritative for `anyOpen`. */
function resolveCorrectedStatus(
  aggregateRaw: ConsolidatedAggregate,
  v1AnyUnknown: boolean,
  v1CurrentStatus: Todo["status"],
  effectiveAnyOpen: boolean,
): Todo["status"] {
  if (effectiveAnyOpen || v1AnyUnknown || aggregateRaw.anyIncomplete) {
    if (v1CurrentStatus === "completed") return "in-progress";
    if (v1CurrentStatus === "backlogged" && effectiveAnyOpen) return "pending";
    return v1CurrentStatus;
  }
  if (aggregateRaw.allIgnored) return "backlogged";
  if (aggregateRaw.allClear) return "completed";
  return v1CurrentStatus;
}

function deriveConsolidatedAggregate(input: {
  aggregateRaw: ConsolidatedAggregate;
  counts: { open: number; unknown: number };
  v1CurrentStatus: Todo["status"];
  multiLane: boolean;
  isNew: boolean;
}): ConsolidatedAggregate {
  const { aggregateRaw, counts, v1CurrentStatus, multiLane, isNew } = input;
  const effectiveAnyOpen = multiLane ? aggregateRaw.anyOpen : counts.open > 0;
  const v1AnyUnknown = counts.unknown > 0;
  const correctedStatus = resolveCorrectedStatus(
    aggregateRaw,
    v1AnyUnknown,
    v1CurrentStatus,
    effectiveAnyOpen,
  );
  if (isNew) {
    return {
      ...aggregateRaw,
      status: aggregateRaw.allIgnored ? "backlogged" : "pending",
      canComplete: false,
      reviewRequired: true,
      autoCompleted: false,
      reopened: false,
      autoBacklogged: aggregateRaw.allIgnored,
      action: "created",
      statusChange: "",
      materialChange: true,
    };
  }
  return {
    ...aggregateRaw,
    anyOpen: effectiveAnyOpen,
    anyUnknown: v1AnyUnknown,
    status: correctedStatus,
    canComplete: correctedStatus === "completed",
    autoCompleted: correctedStatus === "completed" && v1CurrentStatus !== "completed",
    reopened: (correctedStatus === "in-progress") && (v1CurrentStatus === "completed" || v1CurrentStatus === "backlogged"),
    autoBacklogged: correctedStatus === "backlogged" && v1CurrentStatus !== "backlogged",
    materialChange: correctedStatus !== v1CurrentStatus,
  };
}

/** Cross-lane blocking dispositions for the v1 lifecycle path. Only defined
 * for multi-lane imports; otherwise the lane-only counts govern. An incomplete
 * lane is the exception: it must block completion even when it is the only lane.
 *
 * Counts are taken from the worst-disposition dedup so they describe distinct
 * findings, never a per-lane sum. Collapsing them to a boolean would let two
 * open findings on two branches render as "1 open" while the checklist showed
 * two unchecked rows. */
function consolidatedCountsFor(
  aggregateRaw: ConsolidatedAggregate,
  records: ScannerBranchRecord[],
  source: ScanningSource,
): ConsolidatedCounts | undefined {
  const values = [...collectConsolidatedDispositions(records, source).values()];
  const count = (kind: BranchFindingDispositionKind): number =>
    values.filter((disposition) => disposition === kind).length;
  if (!aggregateRaw.anyIncomplete && records.length <= 1) return undefined;
  return {
    open: count("open"),
    // An incomplete scan cannot prove any disposition; fail closed so the todo
    // cannot auto-complete on a partial result.
    unknown: aggregateRaw.anyIncomplete ? Math.max(count("unknown"), 1) : count("unknown"),
    resolved: count("resolved"),
    ignored: count("ignored"),
    clearedByAbsence: count("cleared"),
    allIgnored:
      aggregateRaw.hasIgnored &&
      !aggregateRaw.anyOpen &&
      !aggregateRaw.anyUnknown &&
      !aggregateRaw.anyIncomplete,
  };
}

/** Splice the branch block and consolidated checklist into the v1 render, then
 * apply the consolidated change-detection and no-op refresh overrides. */
function applyConsolidatedPostProcessing(
  write: ImportGroupWrite,
  input: {
    allRecords: ScannerBranchRecord[];
    source: ScanningSource;
    changed: boolean;
    clearedIdsChanged: boolean;
    aggregate: ConsolidatedAggregate;
    wasLegacy: boolean;
    originalTitle: string | undefined;
  },
): ImportGroupWrite {
  let content = write.after;
  // Strip any stale branch container from a prior consolidated import before
  // splicing the fresh one (v1 render preserves the old evidence block).
  content = content.replace(/<!-- agendo:scan-branches\r?\n[\s\S]*?\r?\n-->/g, "");
  const branchBlock = serializeScannerBranches(input.allRecords);
  content = content.replace(END, branchBlock + END);
  if (input.allRecords.length > 1) {
    const consolidatedChecklist = consolidatedFindingsChecklist(input.allRecords, input.source);
    content = content.replace(FINDINGS_BLOCK, consolidatedChecklist.trimEnd());
  }
  // When the consolidated splice is a no-op (block identical to what v1
  // rendered), don't mark the write as changed. This prevents spurious
  // updates on single-lane imports where nothing actually changed.
  const spliceChanged = content !== write.after;
  // Only propagate aggregate lifecycle changes for multi-lane imports; for
  // single-lane imports v1 is the authority and its change detection is
  // sufficient.
  const propagateAggregate = input.allRecords.length > 1;
  const noOpRefresh =
    !input.changed && !input.clearedIdsChanged && !input.aggregate.materialChange && !input.wasLegacy && !propagateAggregate;
  const result: ImportGroupWrite = {
    ...write,
    after: content,
    changed: write.changed
      || (propagateAggregate && input.aggregate.materialChange)
      || input.wasLegacy
      || (spliceChanged && !noOpRefresh && (propagateAggregate || input.aggregate.materialChange || input.wasLegacy)),
  };
  if (noOpRefresh && !result.criteriaChanged && result.outcome?.lifecycle?.action === "updated") {
    result.outcome = {
      ...result.outcome,
      lifecycle: { ...result.outcome.lifecycle, action: "refreshed" },
    };
  }
  // v1 change detection cannot see a consolidated-only change (the spliced
  // checklist or branch block), so it may have reported no material change even
  // though the rendered content did change. Correct the reported action.
  if (result.changed && result.outcome?.lifecycle?.action === "refreshed") {
    result.outcome = {
      ...result.outcome,
      lifecycle: { ...result.outcome.lifecycle, action: "updated" },
    };
  }
  if (input.originalTitle !== undefined) {
    result.after = result.after.replace(/^# .+$/m, `# ${text(input.originalTitle)}`);
  }
  return result;
}

/** All lane records flattened into per-finding disposition observations. */
function allDispositions(
  records: ScannerBranchRecord[],
): { finding: ScanningFinding; disposition: BranchFindingDispositionKind }[] {
  return records.flatMap((record) => branchFindingDispositions(record));
}

/** True when any lane record carries the given finding disposition. */
function hasAnyDisposition(
  records: ScannerBranchRecord[],
  kind: BranchFindingDispositionKind,
): boolean {
  return allDispositions(records).some(({ disposition }) => disposition === kind);
}

/** Worst-disposition dedup: one entry per stable finding ID across lanes. */
type ConsolidatedDispositions = Map<string, BranchFindingDispositionKind>;

function collectConsolidatedDispositions(
  records: ScannerBranchRecord[],
  source: ScanningSource,
): ConsolidatedDispositions {
  const worst: ConsolidatedDispositions = new Map();
  for (const record of records) {
    for (const { finding, disposition } of branchFindingDispositions(record)) {
      const key = stableFindingIdentity(source, finding);
      const current = worst.get(key);
      if (current === undefined || DISPOSITION_SEVERITY[disposition] < DISPOSITION_SEVERITY[current]) {
        worst.set(key, disposition);
      }
    }
  }
  return worst;
}

function deriveConsolidatedFlags(
  dispositions: ConsolidatedDispositions,
  anyIncomplete: boolean,
  hasIgnored: boolean,
): { allIgnored: boolean; allClear: boolean } {
  const values = [...dispositions.values()];
  const anyOpen = values.includes("open");
  const anyUnknown = values.includes("unknown");
  const blocked = anyOpen || anyUnknown || anyIncomplete;
  return {
    allIgnored: !blocked && hasIgnored && values.every((d) => d === "ignored"),
    allClear: !blocked && !hasIgnored && values.length > 0 &&
      values.every((d) => d === "resolved" || d === "cleared"),
  };
}

/** Next lifecycle status for the cross-lane aggregate, given derived flags. */
function nextConsolidatedStatus(
  current: Todo["status"],
  anyOpen: boolean,
  anyUnknown: boolean,
  anyIncomplete: boolean,
  flags: { allIgnored: boolean; allClear: boolean; humanCriteriaPending?: boolean },
): Todo["status"] {
  // Open findings reopen completed/backlogged todos. Unknown or incomplete
  // alone only blocks completion and auto-backlog; they never un-backlog.
  if (anyOpen || anyUnknown || anyIncomplete) {
    if (current === "completed") return "in-progress";
    if (current === "backlogged" && anyOpen) return "pending";
    return current;
  }
  if (flags.allIgnored) return "backlogged";
  if (flags.allClear && !flags.humanCriteriaPending) return "completed";
  return current;
}

/** Lifecycle fields derived from the chosen next status and the current one. */
function consolidatedLifecycleFields(
  current: Todo["status"],
  next: Todo["status"],
): Pick<ConsolidatedAggregate, "canComplete" | "autoCompleted" | "reopened" | "autoBacklogged" | "materialChange" | "reviewRequired"> {
  const canComplete = next === "completed";
  const autoCompleted = canComplete && current !== "completed";
  const reopened = next === "in-progress" && (current === "completed" || current === "backlogged");
  const autoBacklogged = next === "backlogged" && current !== "backlogged";
  return {
    canComplete,
    autoCompleted,
    reopened,
    autoBacklogged,
    materialChange: next !== current || autoCompleted || reopened || autoBacklogged,
    reviewRequired: !canComplete,
  };
}

/** Build a ConsolidatedAggregate from the current status and next status. */
function buildConsolidatedAggregate(
  current: Todo["status"],
  next: Todo["status"],
  anyOpen: boolean,
  anyUnknown: boolean,
  anyIncomplete: boolean,
  hasIgnored: boolean,
  flags: { allIgnored: boolean; allClear: boolean },
): ConsolidatedAggregate {
  const lifecycle = consolidatedLifecycleFields(current, next);
  return {
    status: next,
    ...lifecycle,
    action: importLifecycleAction(current, lifecycle.autoCompleted, lifecycle.reopened, lifecycle.autoBacklogged, lifecycle.materialChange),
    statusChange: next !== current ? ` Status changed to ${next}.` : "",
    anyOpen, anyUnknown, anyIncomplete, hasIgnored,
    ...flags,
  };
}

function aggregateConsolidatedLifecycle(
  records: ScannerBranchRecord[],
  todoStatus: Todo["status"] | undefined,
  source: ScanningSource,
  humanCriteriaPending: boolean,
): ConsolidatedAggregate {
  const anyIncomplete = records.some((record) => record.incomplete);
  const anyOpen = hasAnyDisposition(records, "open");
  const anyUnknown = hasAnyDisposition(records, "unknown");
  // Raw ignored presence across every lane, before the worst-disposition dedup
  // can drop it (resolved outranks ignored). The backlog rule keys on this.
  const hasIgnored = hasAnyDisposition(records, "ignored");
  const flags = deriveConsolidatedFlags(
    collectConsolidatedDispositions(records, source),
    anyIncomplete,
    hasIgnored,
  );

  const current = todoStatus ?? "pending";
  if (current === "cancelled") {
    return buildConsolidatedAggregate("cancelled", "cancelled", anyOpen, anyUnknown, anyIncomplete, hasIgnored, flags);
  }

  // Open findings reopen completed/backlogged todos. Unknown or incomplete
  // alone only blocks completion and auto-backlog; they never un-backlog.
  const next = nextConsolidatedStatus(current, anyOpen, anyUnknown, anyIncomplete, { ...flags, humanCriteriaPending });

  return buildConsolidatedAggregate(current, next, anyOpen, anyUnknown, anyIncomplete, hasIgnored, flags);
}

function consolidatedFindingsChecklist(
  records: ScannerBranchRecord[],
  source: ScanningSource,
): string {
  const aggregate = new Map<string, {
    finding: ScanningFinding;
    returned: boolean;
    laneDispositions: Map<string | undefined, BranchFindingDispositionKind>;
  }>();
  for (const record of records) {
    const laneBranch = record.snapshot.branch;
    for (const { finding, disposition } of branchFindingDispositions(record)) {
      const key = stableFindingIdentity(source, finding);
      let entry = aggregate.get(key);
      if (!entry) {
        entry = { finding, returned: true, laneDispositions: new Map() };
        aggregate.set(key, entry);
      }
      // One row per stable scanner ID; the disposition is taken from each lane
      // record and the first observation wins so the rendered row is stable
      // across refreshes (no-op safe).
      if (!entry.laneDispositions.has(laneBranch)) {
        entry.laneDispositions.set(laneBranch, disposition);
      }
      entry.returned = (finding as { returned?: boolean }).returned ?? true;
    }
  }

  const multiLane = records.length > 1;
  const sonarProject = source === "sonarqube" && records[0]
    ? sonarProjectFromScope(records[0].snapshot.scope)
    : undefined;
  const rows = [...aggregate.values()].map(({ finding, returned, laneDispositions }) => {
    // Met reflects every lane's own record. An ignored or open sibling lane
    // must not mark the finding checked just because another branch cleared.
    const met = [...laneDispositions.values()].every(
      (disposition) => disposition === "resolved" || disposition === "cleared",
    );
    let line = findingCriterionLine(finding, met, returned);
    if (multiLane) {
      // The sidecar branch block is invisible in the rendered todo, so every
      // stored observation must surface its branch and disposition here.
      const labels = [...laneDispositions.entries()].map(([branch, disposition]) => {
        const label = `${text(branch ?? "default")}: ${disposition}`;
        if (!sonarProject || finding.rule === DUPLICATION_RULE) return label;
        return `${label} ([View finding](${sonarIssueReference(finding.id, sonarProject, branch)}))`;
      });
      line += ` — ${labels.join(" · ")}`;
    }
    return line;
  });

  return [FINDINGS_SECTION, "", ...rows, "", FINDINGS_END, ""].join("\n");
}

/** Shared context for processing one consolidated import group. */
interface ConsolidatedGroupContext {
  config: ConfigService;
  source: ScanningSource;
  grouping: ScanningGrouping;
  canonicalScope: string;
  options: ScanningImportOptions;
  root: vscode.Uri;
  existing: Todo[];
  incomingBranch: string | undefined;
  incomingLaneKey: string;
}

interface ConsolidatedGroupInput {
  target: string;
  groupFindings: ScanningFinding[];
  existingByTarget: Map<string, Todo[]>;
  nextId: number;
}

interface ConsolidatedGroupOutcome {
  write: ImportGroupWrite;
  changes: FindingChanges;
  isNew: boolean;
  nextId: number;
}

/** Reconcile, classify, and render one consolidated import group. */
async function processConsolidatedGroup(
  ctx: ConsolidatedGroupContext,
  input: ConsolidatedGroupInput,
): Promise<ConsolidatedGroupOutcome> {
  const { config, source, grouping, canonicalScope, options, root, existing, incomingBranch, incomingLaneKey } = ctx;
  const { target, groupFindings, existingByTarget, nextId } = input;

  const todo = (existingByTarget.get(target) ?? [])[0];
  const isNew = !todo;

  let before: string | undefined;
  let records: ScannerBranchRecord[] | undefined;
  let originalTitle: string | undefined;
  let hasBranchBlock = true;
  if (todo) {
    const baseline = await readConsolidatedBaseline(todo, source, grouping);
    before = baseline.before;
    records = baseline.records;
    originalTitle = baseline.originalTitle;
    hasBranchBlock = baseline.hasBranchBlock;
  }
  const wasLegacy = todo !== undefined && !hasBranchBlock;
  const incomingRecord = records?.find(r => scannerBranchKey(r.snapshot.branch) === incomingLaneKey);

  const lane = resolveLaneSnapshot({
    source, canonicalScope, grouping, target,
    incomingBranch, incomingRecord, groupFindings, todo, options,
  });

  const allRecords: ScannerBranchRecord[] = (records ?? []).filter(r =>
    scannerBranchKey(r.snapshot.branch) !== incomingLaneKey
  ).map((record) => {
    // Legacy Sonar snapshots can retain raw server URLs or a project-only
    // scope. Migrate sibling lanes too, not just the incoming snapshot.
    if (source !== "sonarqube") return record;
    const snapshot = record.snapshot;
    return {
      ...record,
      snapshot: {
        ...snapshot,
        scope: canonicalScope,
        findings: snapshot.findings.map(({ url: _url, ...finding }) => finding),
      },
    };
  });
  allRecords.push({
    snapshot: lane.persistedSnapshot,
    ...(options.incomplete ? { incomplete: true } : {}),
  });
  // Lane order must not depend on which branch the caller refreshed. Sorting by
  // lane key keeps the serialized branch block and the consolidated checklist
  // identical across refreshes, so an unchanged import stays a no-op.
  allRecords.sort((a, b) => {
    const left = scannerBranchKey(a.snapshot.branch);
    const right = scannerBranchKey(b.snapshot.branch);
    if (left < right) {
      return -1;
    }
    if (left > right) {
      return 1;
    }
    return 0;
  });
  const propagateAggregate = allRecords.length > 1;

  const aggregateRaw = aggregateConsolidatedLifecycle(allRecords, todo?.status, source, false);
  const counts = importFindingCounts(lane.laneSnapshot, lane.gate, lane.priorCleared);
  const allIgnored = isAllIgnored(options.incomplete, counts.ignored, counts.open, counts.unknown);
  const rules = new Map(lane.persistedSnapshot.rules.map((rule) => [rule.id, rule]));
  const observations = lane.persistedSnapshot.findings.map(({ returned: _returned, ...finding }) => ({
    ...finding,
    ruleTitle: rules.get(finding.rule)?.title,
    ruleDescription: rules.get(finding.rule)?.description,
  }));

  const aggregate = deriveConsolidatedAggregate({
    aggregateRaw,
    counts,
    v1CurrentStatus: todo?.status ?? "pending",
    multiLane: propagateAggregate,
    isNew,
  });

  const context: ImportContext = {
    provenance: { source, scope: canonicalScope, grouping },
    target,
    existing,
    root,
    retrievedAt: new Date().toISOString(),
    analysis: { analysisBranch: options.analysisBranch, analyzedAt: options.analyzedAt },
    ...(options.scan ? { scan: options.scan } : {}),
    ...(options.incomplete ? { incomplete: options.incomplete } : {}),
    completedFolder: config.completedFolder,
    backloggedFolder: config.backloggedFolder,
  };

  const id = todo?.id ?? `${SCANNING_ID_PREFIX[source]}-${String(nextId).padStart(3, "0")}`;
  const incrementedNextId = isNew ? nextId + 1 : nextId;

  // Consolidate the cross-lane blocking dispositions so the v1 lifecycle
  // path (status, criteria, work log, outcome) agrees with the aggregate
  // before planTransition runs. Any sibling unknown, incomplete, or ignored
  // finding blocks auto-completion even when the refreshed lane cleared.
  const consolidatedCounts = consolidatedCountsFor(aggregateRaw, allRecords, source);

  const v1Write = todo && before !== undefined
    ? processExistingImportGroup({
        context,
        key: target,
        alerts: groupFindings,
        todo,
        before,
        previous: incomingRecord?.snapshot,
        snapshot: lane.persistedSnapshot,
        observations,
        changed: lane.changed,
        outcomeSnapshot: lane.laneSnapshot,
        gate: lane.gate,
        priorCleared: lane.priorCleared,
        allIgnored,
        consolidatedCounts,
        consolidatedChecklist: propagateAggregate,
        evidenceOnlyHint: lane.evidenceOnlyChange,
        clearedIdsChanged: lane.clearedIdsChanged,
      })
    : newImportWrite({
        context,
        provenance: lane.laneProvenance,
        snapshot: lane.persistedSnapshot,
        observations,
        alerts: groupFindings,
        id,
        gate: lane.gate,
        allIgnored,
      });

  // Splice the branch block and consolidated checklist into the v1 render,
  // then apply the consolidated change-detection and no-op refresh overrides.
  const write = applyConsolidatedPostProcessing(v1Write, {
    allRecords,
    source,
    changed: lane.changed,
    clearedIdsChanged: lane.clearedIdsChanged,
    aggregate,
    wasLegacy,
    originalTitle,
  });

  return { write, changes: lane.changes, isNew, nextId: incrementedNextId };
}

async function importConsolidatedScanningFindings(
  request: ImportRequest,
): Promise<ScanningImportResult> {
  const { config, repository, source, scope, findings, grouping, options, root } = request;
  await repository.refresh();
  const existing = repository.getTodos();

  const incomingBranch = options.branch;
  const incomingLaneKey = scannerBranchKey(incomingBranch);
  const { canonicalScope, groups, existingByTarget, targetsToProcess } =
    await prepareConsolidatedImport(source, grouping, scope, findings, existing, incomingLaneKey);

  const result: ScanningImportResult = {
    created: 0, updated: 0, refreshed: 0,
    autoCompleted: 0, reopened: 0, autoBacklogged: 0,
    changes: { added: 0, changed: 0, unchanged: 0, notReturned: 0, uncompared: 0 },
    reviewRequired: [], todoCount: 0, outcomes: [],
  };

  const writes: ImportGroupWrite[] = [];
  const sortedTargets = [...targetsToProcess].sort((a, b) => a.localeCompare(b));
  let importGroups = sortedTargets.map(target => [target, groups.get(target) ?? []] as const);
  // Honor a targeted refresh: when the caller specifies a target, only that
  // group is processed (mirrors v1 behavior). The target is normalized the
  // same way as group keys so a raw versioned FOSSA coordinate matches.
  if (options.target !== undefined) {
    const normalizedTarget = consolidatedScanningTarget(source, grouping, options.target);
    importGroups = importGroups.filter(([t]) => t === normalizedTarget);
    if (importGroups.length === 0) {
      throw new Error(
        `No scanner todo group matches target "${options.target}" for ${source} ${grouping}.`,
      );
    }
  }
  options.onProgress?.({ completed: 0, total: importGroups.length, label: "Preparing findings" });

  let nextId = repository.getMaxId(source) + 1;

  for (const [index, [target, groupFindings]] of importGroups.entries()) {
    const outcome = await processConsolidatedGroup(
      { config, source, grouping, canonicalScope, options, root, existing, incomingBranch, incomingLaneKey },
      { target, groupFindings, existingByTarget, nextId },
    );
    nextId = outcome.nextId;
    if (outcome.isNew || outcome.write.changed) writes.push(outcome.write);
    accumulateImportResult(result, outcome.write, outcome.changes);
    options.onProgress?.({ completed: index + 1, total: importGroups.length, label: target });
  }

  await preflightWrites(writes);
  if (options.isCancellationRequested?.()) throw new ScanningImportCancelledError();
  if (writes.length) options.onWriting?.();
  await writeImportResults(writes, root, source);
  if (result.created) {
    await config.writeConfigFile({ force: true });
    await config.applyGitignore({ force: true });
  }
  await repository.refresh();
  return result;
}
