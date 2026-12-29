/** Wire contract for the source-limited `import_scanning` MCP operation. */
export type ScanningImportSource = "codeql" | "sonarqube" | "fossa";

export type ScanningTodoStatus =
  | "pending"
  | "in-progress"
  | "ready"
  | "backlogged"
  | "completed"
  | "cancelled";

export interface ScanningTodoImportOutcome {
  todoId: string;
  findingCounts: {
    resolved: number;
    ignored: number;
    open: number;
    unknown: number;
    clearedByAbsence: number;
  };
  retrievedAt: string;
  analyzedAt?: string;
  revision?: string;
  completionEligible: boolean;
  lifecycle: {
    before?: ScanningTodoStatus;
    after: ScanningTodoStatus;
    action:
      | "created"
      | "refreshed"
      | "updated"
      | "unchanged"
      | "auto_completed"
      | "auto_backlogged"
      | "reopened"
      | "cancelled_unchanged";
  };
}

/** Machine-readable cause of a current-branch fallback. */
export type ScanningImportBranchFallbackCode =
  | "branch_detection_unavailable"
  | "scanner_branch_not_analyzed";

/**
 * Structured notice returned when the headless importer could not use the
 * workspace's current Git branch and fell back to the root's saved import
 * configuration. Additive field on the MCP result; absent when the current
 * branch was used or no fallback was needed.
 */
export interface ScanningImportBranchFallback {
  /** The branch the importer tried first (the workspace's current Git branch). */
  requestedBranch?: string;
  /** The branch actually used after falling back. */
  usedBranch?: string;
  /** Human-readable explanation of why the fallback occurred. */
  reason: string;
  /** Machine-readable cause for programmatic handling by MCP clients. */
  code: ScanningImportBranchFallbackCode;
}

/**
 * Safe response shape across the extension IPC boundary.
 * Never include scanner credentials, raw configuration, URLs, or raw findings.
 */
export interface ScanningImportMcpResult {
  source: ScanningImportSource;
  branch?: string;
  /** Set when a current-branch-first attempt fell back to the saved config. */
  branchFallback?: ScanningImportBranchFallback;
  created: number;
  updated: number;
  refreshed: number;
  autoCompleted: number;
  /** Todos moved to backlogged because every finding is explicitly ignored. */
  autoBacklogged: number;
  reopened: number;
  reviewRequiredCount: number;
  todoCount: number;
  outcomes: ScanningTodoImportOutcome[];
  outcomesTruncated: boolean;
}

export interface ScanningImportMcpRequest {
  source: ScanningImportSource;
  workspaceRoot: string;
  rootMode: "workspace" | "manual";
}

export type ScanningImportErrorCode =
  | "invalid_source"
  | "invalid_workspace"
  | "untrusted_workspace"
  | "manual_root_not_supported"
  | "root_not_found"
  | "config_missing"
  | "auth_required"
  | "scanner_failed"
  | "editor_unavailable";

export class ScanningImportError extends Error {
  constructor(
    public readonly code: ScanningImportErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "ScanningImportError";
  }
}
