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
      | "reopened"
      | "cancelled_unchanged";
  };
}

/**
 * Safe response shape across the extension IPC boundary.
 * Never include scanner credentials, raw configuration, URLs, or raw findings.
 */
export interface ScanningImportMcpResult {
  source: ScanningImportSource;
  branch?: string;
  created: number;
  updated: number;
  refreshed: number;
  autoCompleted: number;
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
