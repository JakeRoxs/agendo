/**
 * Read-only adapter for the FOSSA API (https://docs.fossa.com/docs/api).
 *
 * This module never mutates anything: it only issues GET requests and maps the
 * responses onto Agendo's existing `ScanningFinding` shape so the code-scanning
 * import pipeline can treat FOSSA like CodeQL and SonarQube.
 *
 * Endpoint assumptions come from the published reference:
 *   - GET https://app.fossa.com/api/v2/issues  (paginated issue search)
 *   - GET https://app.fossa.com/api/v2/projects (project discovery/search)
 *   - GET https://app.fossa.com/api/projects/{locator}  (project metadata)
 *
 * Branch-scoped revisions: the project metadata endpoint computes its
 * `last_analyzed_revision` for the requested `ref`, but the response also
 * carries a `references` array describing every branch FOSSA has scanned.
 * `resolveAnalyzedRevision` prefers the matching reference so a selected
 * non-default branch never silently inherits the project-wide revision; when
 * no reference exists it fails closed with an actionable error instead of
 * falling back across branches.
 *
 * Status handling: the default request sets `status=all`, so FOSSA returns both
 * active and ignored issues. Ignored issues are kept (never silently dropped)
 * and their status is surfaced in the finding message, an explicit `ignored`
 * disposition on the finding, and the aggregate count. Ignored is never
 * reported as fixed or resolved. Filtering happens only when the caller passes
 * an explicit `statusFilter`, which is forwarded verbatim to the API.
 *
 * Status is read from the issue's `projects[]` entry matching the requested
 * revision, falling back to the top-level `status` and finally to `active`.
 *
 * Field names of the FOSSA issue payload are not fully specified in the
 * reference, so the mapper is defensive: it prefers observed fields
 * (`source`, `details`, `projects`), falls back to plausible aliases, and only
 * hard-fails when a stable issue ID is missing.
 */

import type { ScanningFinding } from "./codeScanningService";
import type { ScanEvidence } from "./scanningSnapshot";

/** Issue categories supported by the FOSSA issues API. */
export type FossaCategory = "licensing" | "vulnerability" | "quality";

/** Every category Agendo imports from, in stable order. */
export const FOSSA_CATEGORIES: readonly FossaCategory[] = ["licensing", "vulnerability", "quality"];

/**
 * FOSSA's own issue status values. `all` is a request-side value meaning
 * active + ignored; it never appears in a response payload.
 */
export type FossaIssueStatus = "active" | "ignored" | "all";

/** Default request-side status filter: both active and ignored issues. */
export const FOSSA_DEFAULT_STATUS: FossaIssueStatus = "all";

export interface FossaProjectMetadata {
  /** Raw locator, e.g. `git+github.com/owner/repo`. */
  locator: string;
  defaultBranch: string;
  trackingBranches: string[];
  /**
   * Commit SHA of the most recent FOSSA scan for the requested `ref`; omitted
   * when FOSSA has none. Resolved from the matching `references` entry when a
   * branch was requested, so it never describes a different branch.
   */
  lastAnalyzedRevision?: string;
}

export interface FossaScanOptions {
  locator: string;
  /** Exact revision to scan. Required; never guessed from metadata. */
  revision: string;
  token: string;
  /** Injectable request layer, mirroring `fetchSonarQube`. */
  request?: FossaRequest;
  /** Categories to fetch. Defaults to all three. */
  categories?: readonly FossaCategory[];
  /** Page size forwarded as `count`. Clamped to 1..500. */
  count?: number;
  /** Forwarded as `status`. Defaults to `"all"` (active + ignored). */
  statusFilter?: FossaIssueStatus;
  /** Pins the issue query to a verified full-project scan via `scope[revisionScanId]`. */
  scanId?: string;
  reportProgress?: (message: string) => void;
}

export interface FossaScanResult {
  /** `${server}#${locator}`, matching the SonarQube scope convention. */
  scope: string;
  revision: string;
  categories: readonly FossaCategory[];
  findings: ScanningFinding[];
  /** Number of findings whose FOSSA status is `ignored`. */
  ignored: number;
  /** FOSSA 202 build-status message when a category returns no results. */
  message?: string;
  /**
   * True when any category returned HTTP 202 (build in progress / no results
   * yet). Tracked independently of `message` so the clearance gate can force
   * itself closed even when another category returned findings.
   */
  incomplete?: boolean;
}

export type FossaRequest = (url: URL) => Promise<unknown>;

/**
 * Thrown for any FOSSA API failure. `status` is 0 when the request never
 * produced an HTTP response (DNS/TLS/timeout/reset).
 */
export class FossaApiError extends Error {
  readonly status: number;
  readonly code?: number;
  readonly fossaName?: string;
  readonly fossaMessage?: string;

  constructor(message: string, status: number, details?: FossaErrorBody) {
    super(message);
    this.name = "FossaApiError";
    this.status = status;
    this.code = details?.code;
    this.fossaName = details?.name;
    this.fossaMessage = details?.message;
  }
}

interface FossaErrorBody {
  code?: number;
  message?: string;
  name?: string;
}

const DEFAULT_COUNT = 100;
const MAX_COUNT = 500;
const DISCOVERY_DEFAULT_COUNT = 100;
const DISCOVERY_MAX_COUNT = 1000;
const MAX_PAGES = 200;
const TIMEOUT_MS = 30_000;

/** Validates a FOSSA base URL: HTTPS only (HTTP allowed on loopback), no credentials. */
export function validateFossaUrl(value: string): URL {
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
      "Use an HTTPS FOSSA server URL (HTTP is allowed only on loopback), without credentials, query, or fragment.",
    );
  }
  url.pathname = `${url.pathname.replace(/\/$/, "")}/`;
  return url;
}

/**
 * FOSSA project locators are percent-encoded once for the path segment.
 * Query parameters carry the raw locator.
 */
function encodeLocatorPath(locator: string): string {
  return encodeURIComponent(locator);
}

function requireToken(token: string): string {
  const value = token?.trim();
  if (!value) {
    throw new Error("FOSSA API token is missing. Add a FOSSA API token in Settings.");
  }
  return value;
}

function requireRevision(revision: string): string {
  const value = revision?.trim();
  if (!value) {
    throw new Error(
      "A FOSSA revision is required. Read the project metadata first to get the last analyzed revision.",
    );
  }
  // FOSSA revision ids are raw commit SHAs. A `$` indicates the locator-qualified
  // `locator$sha` form leaking into a scope[revision] parameter, which FOSSA
  // rejects with "Project revision not found: locator$locator$sha".
  if (value.includes("$")) {
    throw new Error(
      "The FOSSA revision looks locator-qualified (for example `locator$sha`). " +
        "Pass the raw commit SHA from project metadata instead.",
    );
  }
  return value;
}

/** One entry of FOSSA's computed `references` metadata. */
interface FossaBranchReference {
  name: string;
  revision: string;
}

/**
 * Parses FOSSA's computed `references` array into branch name → raw commit SHA.
 * Only `type: "branch"` entries are considered; the documented fields are
 * `name` and `revision_id`. Malformed entries are skipped rather than fatal,
 * so a partial response still resolves the branches it does describe.
 */
function parseBranchReferences(payload: Record<string, unknown>): FossaBranchReference[] {
  const raw = payload.references;
  if (!Array.isArray(raw)) return [];
  const references: FossaBranchReference[] = [];
  for (const entry of raw) {
    if (!isRecord(entry)) continue;
    // FOSSA documents `type` as a lowercase enum (`branch`/`tag`); compare
    // case-insensitively so a casing drift cannot fail every non-default
    // branch import closed.
    if (asString(entry.type)?.toLowerCase() !== "branch") continue;
    const name = asString(entry.name);
    const revision = asString(entry.revision_id);
    if (!name || !revision) continue;
    references.push({ name, revision });
  }
  return references;
}

/**
 * Thrown when FOSSA's project metadata carries no reference for the requested
 * branch (and the branch is not the project default). The headless MCP
 * importer uses this typed signal to distinguish "FOSSA has no analysis for
 * this branch" — the authoritative evidence needed to fall back to the root's
 * saved configuration — from other FOSSA failures (auth, network, malformed
 * payloads), which must propagate.
 */
export class FossaBranchUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FossaBranchUnavailableError";
  }
}

/**
 * Resolves the revision to scan for the requested ref. An explicit `ref` must
 * come from FOSSA's `references` metadata; only the default branch may fall
 * back to the project-wide `last_analyzed_revision`. Without this, selecting a
 * non-default branch would silently import another branch's findings under the
 * requested branch's label.
 */
function resolveAnalyzedRevision(
  locator: string,
  defaultBranch: string,
  payload: Record<string, unknown>,
  ref: string | undefined,
): string | undefined {
  const projectRevision = asString(payload.last_analyzed_revision);
  if (!ref) {
    return projectRevision ? normalizeLastAnalyzedRevision(projectRevision, locator) : undefined;
  }

  const references = parseBranchReferences(payload);
  const match = references.find((reference) => reference.name === ref);
  if (match) return normalizeLastAnalyzedRevision(match.revision, locator);

  // Only the default branch may fall back to the project-wide revision; any
  // other branch must be resolved from FOSSA's own reference metadata.
  if (ref === defaultBranch) {
    return projectRevision ? normalizeLastAnalyzedRevision(projectRevision, locator) : undefined;
  }

  const known = references.map((reference) => reference.name).join(", ");
  throw new FossaBranchUnavailableError(
    `FOSSA has no analyzed revision for branch "${ref}" of ${locator}. ` +
      (known
        ? `FOSSA reports analyzed branches: ${known}. Import one of those, or scan "${ref}" in FOSSA first.`
        : "FOSSA did not report any branch references for this project."),
  );
}

/**
 * Normalizes FOSSA's `last_analyzed_revision`, which may be returned as
 * `${locator}$<sha>` (locator-qualified) or as a raw commit SHA. Returns the
 * raw SHA either way; unknown locator-qualified forms are rejected rather than
 * silently forwarded as a revision.
 */
function normalizeLastAnalyzedRevision(value: string, locator: string): string {
  const prefix = `${locator}$`;
  if (value.startsWith(prefix)) {
    const sha = value.slice(prefix.length);
    if (!sha) {
      throw new Error(
        `FOSSA returned a locator-qualified revision with no commit id: "${value}".`,
      );
    }
    return sha;
  }
  if (value.includes("$")) {
    throw new Error(
      `FOSSA returned an unexpected locator-qualified revision for "${locator}": "${value}". ` +
        "Expected a raw commit SHA or this project's locator prefix.",
    );
  }
  return value;
}

function normalizeCount(count: number | undefined): number {
  if (count === undefined) return DEFAULT_COUNT;
  if (!Number.isInteger(count) || count < 1) {
    throw new Error("FOSSA page count must be a positive integer.");
  }
  return Math.min(count, MAX_COUNT);
}

function normalizeCategories(
  categories: readonly FossaCategory[] | undefined,
): readonly FossaCategory[] {
  const requested = categories ?? FOSSA_CATEGORIES;
  const unique = [...new Set(requested)].filter((category) =>
    (FOSSA_CATEGORIES as readonly string[]).includes(category),
  );
  if (unique.length === 0) {
    throw new Error("FOSSA import needs at least one valid issue category.");
  }
  return FOSSA_CATEGORIES.filter((category) => unique.includes(category));
}

async function requestJson(
  url: URL,
  token: string,
  request: FossaRequest | undefined,
): Promise<unknown> {
  if (request) return request(url);
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    redirect: "error",
  }).catch((error: unknown) => {
    throw new FossaApiError(
      `The FOSSA request did not complete (${describeError(error)}). ` +
        "Check the server URL and network connectivity.",
      0,
      { message: describeError(error) },
    );
  });

  const body = await parseBody(response);
  const status = response.status;
  if (status === 202) {
    // FOSSA reports "no results yet" with a build-status message; treat as empty.
    return { __fossaEmpty: true, ...body };
  }
  if (status < 200 || status >= 300) {
    const fosssaMessage = typeof body.message === "string" ? body.message : undefined;
    const detail = fosssaMessage ? `: ${fosssaMessage}` : "";
    throw new FossaApiError(
      `FOSSA request failed (HTTP ${status})${detail}. ` +
        "Check the server URL, project locator, revision, and API token.",
      status,
      {
        code: typeof body.code === "number" ? body.code : undefined,
        name: typeof body.name === "string" ? body.name : undefined,
        message: fosssaMessage,
      },
    );
  }
  return body;
}

/** Parses the JSON body, tolerating a non-JSON or empty response. */
async function parseBody(
  response: Response,
): Promise<Partial<FossaErrorBody> & Record<string, unknown>> {
  try {
    const body: unknown = await response.json();
    return isRecord(body) ? (body as Partial<FossaErrorBody> & Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function describeError(error: unknown): string {
  if (error instanceof Error) return error.message;
  return typeof error === "string" ? error : "unknown transport failure";
}

function buildQuery(base: URL, endpoint: string, params: Record<string, string | number>): URL {
  const url = new URL(endpoint, base);
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    search.set(key, String(value));
  }
  url.search = search.toString();
  return url;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function asNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function safeHttpsUrl(value: unknown): string | undefined {
  const candidate = asString(value);
  if (!candidate) return undefined;
  try {
    const url = new URL(candidate);
    if ((url.protocol !== "https:" && url.protocol !== "http:") || url.username || url.password) {
      return undefined;
    }
    return url.toString();
  } catch {
    return undefined;
  }
}

/**
 * Reads the issue status from the `projects[]` entry that matches the locator
 * and revision under scan, falling back to the top-level `status`, then to
 * `active`. FOSSA omits `status` on active issues, so absence means active.
 */
function resolveStatus(issue: Record<string, unknown>, locator: string, revision: string): string {
  const projects = Array.isArray(issue.projects) ? issue.projects : [];
  const match = projects.find(
    (entry) =>
      isRecord(entry) &&
      entry.id === locator &&
      (entry.revisionId === revision ||
        (typeof entry.revisionId === "string" && entry.revisionId.endsWith(`$${revision}`))),
  );
  const fromProject = isRecord(match) ? asString(match.status) : undefined;
  if (fromProject === "ignored" || fromProject === "active") return fromProject;
  const topLevel = asString(issue.status);
  if (topLevel === "ignored" || topLevel === "active") return topLevel;
  return "active";
}

/** Builds the message body from the observed `details` plus quality rule notes. */
function buildMessage(issue: Record<string, unknown>, status: string): string {
  const title = asString(issue.title) ?? asString(issue.name);
  const description =
    asString(issue.details) ?? asString(issue.description) ?? asString(issue.summary);
  const qualityRule = isRecord(issue.qualityRule) ? issue.qualityRule : undefined;
  const notes = qualityRule ? asString(qualityRule.notes) : undefined;
  const latestVersion = qualityRule ? asString(qualityRule.latestVersion) : undefined;
  const issueType = asString(issue.type) ?? asString(issue.issue_type);

  const parts = [
    title && title !== description ? title : undefined,
    description || (title && title !== description ? undefined : description),
    notes,
    latestVersion ? `Latest available version: ${latestVersion}` : undefined,
  ].filter((part): part is string => Boolean(part));

  const body = parts.join("\n\n") || issueType || "No description provided.";
  return status === "ignored" ? `Ignored in FOSSA: ${body}` : body;
}

/**
 * Maps one FOSSA issue payload to Agendo's `ScanningFinding`.
 *
 * `id` is category-scoped (`${category}:${numericId}`) so the same FOSSA issue
 * can appear in three categories without colliding in the shared snapshot.
 * `path` carries the package coordinate (name@version) because FOSSA findings
 * are dependency-level, not file-level. `line` is always undefined.
 */
function toFinding(
  issue: Record<string, unknown>,
  category: FossaCategory,
  base: URL,
  locator: string,
  status: string,
): ScanningFinding {
  const numericId = asNumber(issue.id);
  if (numericId === undefined) {
    throw new Error("Unexpected FOSSA issues response: an issue is missing its numeric id.");
  }

  const source = isRecord(issue.source) ? issue.source : {};
  const packageName = asString(source.name) ?? asString(issue.package_name);
  const version = asString(source.version);
  const packageManager = asString(source.packageManager);
  const versionSuffix = version ? `@${version}` : "";
  const coordinate = packageName ? `${packageName}${versionSuffix}` : locator;
  const packageLabel = packageManager ? `${packageManager}:${coordinate}` : coordinate;

  const severity = asString(issue.severity)?.toLowerCase() ?? "info";

  return {
    id: `${category}:${numericId}`,
    rule: asString(issue.type) ?? asString(issue.issue_type) ?? `${category} issue`,
    severity,
    message: buildMessage(issue, status),
    path: packageLabel,
    url:
      safeHttpsUrl(issue.url) ??
      safeHttpsUrl(issue.html_url) ??
      safeHttpsUrl(issue.link) ??
      new URL(`issues/${category}/${numericId}`, base).toString(),
    /** FOSSA encodes ignored as a message prefix; the explicit flag is the
     * machine-readable disposition the import layer counts separately from
     * resolved, open, and unknown findings. Active issues are explicitly open
     * (resolved: false), never unknown. */
    ...(status === "ignored" ? { ignored: true } : {}),
    ...(status === "active" ? { resolved: false } : {}),
  };
}

export async function fetchFossaProjectMetadata(
  server: string,
  locator: string,
  token: string,
  request?: FossaRequest,
  ref?: string,
): Promise<FossaProjectMetadata> {
  const base = validateFossaUrl(server);
  const raw = requireLocator(locator);
  const url = new URL(`api/projects/${encodeLocatorPath(raw)}`, base);
  if (ref) {
    url.searchParams.set("ref", ref);
    url.searchParams.set("ref_type", "branch");
  }

  const payload = await requestJson(url, requireToken(token), request);
  if (!isRecord(payload)) {
    throw new Error("Unexpected FOSSA project response: expected an object.");
  }
  const defaultBranch = asString(payload.default_branch);
  if (!defaultBranch) {
    throw new Error(
      `FOSSA did not return a default branch for "${raw}". Check the project locator and token.`,
    );
  }
  const tracking = payload.tracking_branches;
  const trackingBranches = Array.isArray(tracking)
    ? tracking.map((entry) => asString(entry)).filter((entry): entry is string => Boolean(entry))
    : [];
  const lastAnalyzedRevision = resolveAnalyzedRevision(raw, defaultBranch, payload, ref);

  return {
    locator: raw,
    defaultBranch,
    trackingBranches,
    ...(lastAnalyzedRevision ? { lastAnalyzedRevision } : {}),
  };
}

function requireLocator(locator: string): string {
  const value = locator?.trim();
  if (!value) {
    throw new Error("A FOSSA project locator is required (for example git+github.com/owner/repo).");
  }
  return value;
}

/** A project returned by the FOSSA discovery endpoint (`GET /api/v2/projects`). */
export interface FossaDiscoveredProject {
  /** Canonical FOSSA project id, preserved exactly as the server returned it. */
  id: string;
  title: string;
  branch?: string;
  type?: string;
  public?: boolean;
  /** FOSSA web URL for the project. */
  url: string;
}

export interface FossaDiscoveryOptions {
  /** API token for the bearer header. Never forwarded as a query parameter. */
  token: string;
  /** Exact-match locators, forwarded as repeated `locators[]` parameters. */
  locators?: readonly string[];
  /** Title filter forwarded as the `title` parameter. */
  title?: string;
  /** Page size forwarded as `count`. Clamped to 1..1000. */
  count?: number;
  /** Injectable request layer, mirroring `fetchSonarQube`. */
  request?: FossaRequest;
  reportProgress?: (message: string) => void;
}

export interface FossaDiscoveryResult {
  /** Deduplicated projects across all fetched pages. */
  projects: FossaDiscoveredProject[];
  /** Total number of matching projects reported by FOSSA. */
  total: number;
}

function normalizeDiscoveryCount(count: number | undefined): number {
  if (count === undefined) return DISCOVERY_DEFAULT_COUNT;
  if (!Number.isInteger(count) || count < 1) {
    throw new Error("FOSSA page count must be a positive integer.");
  }
  return Math.min(count, DISCOVERY_MAX_COUNT);
}

/** Builds a `GET /api/v2/projects` URL with exact-match locator parameters. */
function buildDiscoveryQuery(
  base: URL,
  locators: readonly string[],
  title: string | undefined,
  page: number,
  count: number,
): URL {
  const url = new URL("api/v2/projects", base);
  const search = new URLSearchParams();
  // Locators are exact-match filters; forward them verbatim (no case folding).
  for (const locator of locators) {
    search.append("locators[]", locator);
  }
  if (title) {
    search.set("title", title);
  }
  search.set("page", String(page));
  search.set("count", String(count));
  url.search = search.toString();
  return url;
}

function toDiscoveredProject(entry: Record<string, unknown>, base: URL): FossaDiscoveredProject {
  const id = asString(entry.id);
  if (!id) {
    throw new Error("Unexpected FOSSA projects response: a project is missing its id.");
  }
  const branch = asString(entry.branch);
  const type = asString(entry.type);
  return {
    id,
    title: asString(entry.title) ?? "",
    url: safeHttpsUrl(entry.url) ?? new URL(`projects/${encodeLocatorPath(id)}`, base).toString(),
    ...(branch ? { branch } : {}),
    ...(type ? { type } : {}),
    ...(typeof entry.public === "boolean" ? { public: entry.public } : {}),
  };
}

/** Normalized inputs shared by the discovery pagination helpers. */
interface FossaDiscoveryContext {
  base: URL;
  token: string;
  count: number;
  locators: string[];
  title: string | undefined;
  request?: FossaRequest;
  reportProgress?: (message: string) => void;
}

/** One `GET api/v2/projects` page result. */
interface FossaDiscoveryPage {
  /** Raw project entries; `null` when FOSSA reported "no results yet". */
  entries: Record<string, unknown>[] | null;
  /** Server-reported total count, as returned by the first page. */
  total: number | undefined;
}

/**
 * Fetches a single page of discovered projects. Returns the raw entries and
 * server-reported total, or `null` entries when FOSSA reports "no results
 * yet"; throws on a malformed payload.
 */
async function fetchDiscoveryPage(
  context: FossaDiscoveryContext,
  page: number,
): Promise<FossaDiscoveryPage> {
  const url = buildDiscoveryQuery(
    context.base,
    context.locators,
    context.title,
    page,
    context.count,
  );
  const payload = await requestJson(url, context.token, context.request);

  if (isRecord(payload) && payload.__fossaEmpty === true) {
    // FOSSA reported "no results yet"; treat as empty.
    return { entries: null, total: undefined };
  }
  if (!isRecord(payload) || !Array.isArray(payload.projects)) {
    throw new Error(
      "Unexpected FOSSA projects response: expected an object with a `projects` array.",
    );
  }
  const value = asNumber(payload.total);
  return {
    entries: payload.projects,
    total: value === undefined ? undefined : Math.max(value, 0),
  };
}

/** Adds a page's project entries to the dedup map, validating each entry. */
function addDiscoveredProjects(
  entries: Record<string, unknown>[],
  base: URL,
  byId: Map<string, FossaDiscoveredProject>,
): void {
  for (const entry of entries) {
    if (!isRecord(entry)) {
      throw new Error("Unexpected FOSSA projects response: a project entry is not an object.");
    }
    const project = toDiscoveredProject(entry, base);
    if (!byId.has(project.id)) {
      byId.set(project.id, project);
    }
  }
}

/**
 * Pages through discovered projects until a short page, the bounded page
 * maximum, or a FOSSA "no results yet" response. Returns the server-reported
 * total (clamped to >= 0) from the first page, or undefined when FOSSA omits it.
 */
async function collectDiscoveredProjects(
  context: FossaDiscoveryContext,
  byId: Map<string, FossaDiscoveredProject>,
): Promise<number | undefined> {
  let reportedTotal: number | undefined;

  for (let page = 1; page <= MAX_PAGES; page++) {
    context.reportProgress?.(`Fetching FOSSA projects (page ${page})…`);
    const result = await fetchDiscoveryPage(context, page);
    if (result.entries === null) break;
    const projects = result.entries;

    if (page === 1) {
      reportedTotal = result.total;
    }

    addDiscoveredProjects(projects, context.base, byId);

    // Paginate until a page returns fewer than `count` results.
    if (projects.length < context.count) break;
    if (
      page === MAX_PAGES &&
      (reportedTotal === undefined || reportedTotal > MAX_PAGES * context.count)
    ) {
      throw new Error(
        `FOSSA projects exceed ${MAX_PAGES * context.count} results. Narrow the locators or title filter.`,
      );
    }
  }

  return reportedTotal;
}

/**
 * Lists/searches FOSSA projects via `GET /api/v2/projects`. Locators and title
 * are forwarded verbatim as query parameters; FOSSA performs the exact-match
 * filtering server-side, so no case folding is applied here. Pagination stops
 * when a page returns fewer than `count` results or the bounded page maximum
 * is reached.
 */
export async function discoverFossaProjects(
  server: string,
  options: FossaDiscoveryOptions,
): Promise<FossaDiscoveryResult> {
  const context: FossaDiscoveryContext = {
    base: validateFossaUrl(server),
    token: requireToken(options.token),
    count: normalizeDiscoveryCount(options.count),
    locators: (options.locators ?? []).map((locator) => locator.trim()).filter(Boolean),
    title: options.title?.trim(),
    request: options.request,
    reportProgress: options.reportProgress,
  };

  const byId = new Map<string, FossaDiscoveredProject>();
  const reportedTotal = await collectDiscoveredProjects(context, byId);

  return { projects: [...byId.values()], total: reportedTotal ?? byId.size };
}

/** Normalized inputs shared by the per-category fetch helpers. */
interface FossaScanContext {
  base: URL;
  locator: string;
  revision: string;
  token: string;
  count: number;
  statusFilter: FossaIssueStatus | undefined;
  scanId: string | undefined;
  request: FossaRequest | undefined;
}

/** Deduplicated findings accumulator shared across categories. */
interface FossaFindingsAccumulator {
  byId: Map<string, ScanningFinding>;
  ignored: number;
}

/** One `GET api/v2/issues` page result. */
interface FossaIssuesPage {
  issues: unknown[];
  /** FOSSA 202 build-status message; set when the page reports "no results yet". */
  emptyMessage?: string;
}

/**
 * Fetches a single page of issues for one category. Returns the parsed issues
 * or the FOSSA build-status message; throws on a malformed payload.
 */
async function fetchIssuesPage(
  context: FossaScanContext,
  category: FossaCategory,
  page: number,
): Promise<FossaIssuesPage> {
  const params: Record<string, string | number> = {
    category,
    "scope[type]": "project",
    "scope[id]": context.locator,
    "scope[revision]": context.revision,
    page,
    count: context.count,
    // Default to active + ignored so ignored issues are never silently dropped.
    status: context.statusFilter ?? FOSSA_DEFAULT_STATUS,
    ...(context.scanId ? { "scope[revisionScanId]": context.scanId } : {}),
  };
  const url = buildQuery(context.base, "api/v2/issues", params);
  const payload = await requestJson(url, context.token, context.request);

  if (isRecord(payload) && payload.__fossaEmpty === true) {
    // FOSSA reports "no results yet" with a build-status message; treat as empty.
    return {
      issues: [],
      emptyMessage: asString(payload.message) ?? "FOSSA returned no results for this scope.",
    };
  }
  if (!isRecord(payload) || !Array.isArray(payload.issues)) {
    throw new Error("Unexpected FOSSA issues response: expected an object with an `issues` array.");
  }
  return { issues: payload.issues };
}

/**
 * Maps one page of issue payloads onto findings, resolving each issue's status
 * for the scanned project and deduplicating by finding id. Increments the
 * shared ignored counter for newly added ignored findings.
 */
function mapIssuesToFindings(
  issues: unknown[],
  category: FossaCategory,
  context: FossaScanContext,
  accumulator: FossaFindingsAccumulator,
): void {
  for (const entry of issues) {
    if (!isRecord(entry)) {
      throw new Error("Unexpected FOSSA issues response: an issue entry is not an object.");
    }
    const status = resolveStatus(entry, context.locator, context.revision);
    const finding = toFinding(entry, category, context.base, context.locator, status);
    if (!accumulator.byId.has(finding.id)) {
      accumulator.byId.set(finding.id, finding);
      if (status === "ignored") accumulator.ignored++;
    }
  }
}

/**
 * Pages through one category's issues until a short page, the bounded page
 * maximum, or a FOSSA "no results yet" response. Returns the build-status
 * message when FOSSA reports no results; otherwise undefined.
 */
async function collectCategoryFindings(
  context: FossaScanContext,
  category: FossaCategory,
  accumulator: FossaFindingsAccumulator,
): Promise<string | undefined> {
  for (let page = 1; page <= MAX_PAGES; page++) {
    const result = await fetchIssuesPage(context, category, page);
    if (result.emptyMessage !== undefined) {
      return result.emptyMessage;
    }
    mapIssuesToFindings(result.issues, category, context, accumulator);

    // Paginate until a page returns fewer than `count` items.
    if (result.issues.length < context.count) break;
    if (page === MAX_PAGES) {
      throw new Error(
        `FOSSA ${category} issues exceed ${MAX_PAGES * context.count} results. No todos were imported.`,
      );
    }
  }
  return undefined;
}

export async function fetchFossaFindings(
  server: string,
  options: FossaScanOptions,
): Promise<FossaScanResult> {
  const base = validateFossaUrl(server);
  const locator = requireLocator(options.locator);
  const revision = requireRevision(options.revision);
  const token = requireToken(options.token);
  const categories = normalizeCategories(options.categories);
  const count = normalizeCount(options.count);
  const context: FossaScanContext = {
    base,
    locator,
    revision,
    token,
    statusFilter: options.statusFilter,
    scanId: options.scanId,
    request: options.request,
    count,
  };
  const accumulator: FossaFindingsAccumulator = { byId: new Map(), ignored: 0 };
  let message: string | undefined;
  let incomplete = false;

  for (const category of categories) {
    options.reportProgress?.(`Fetching ${category} issues from FOSSA…`);
    const emptyMessage = await collectCategoryFindings(context, category, accumulator);
    if (emptyMessage !== undefined) {
      incomplete = true;
      message ??= emptyMessage;
    }
  }

  const findings = [...accumulator.byId.values()];
  return {
    scope: `${context.base.toString()}#${context.locator}`,
    revision: context.revision,
    categories,
    findings,
    ignored: accumulator.ignored,
    ...(message && findings.length === 0 ? { message } : {}),
    ...(incomplete ? { incomplete: true } : {}),
  };
}

export interface FossaScanEvidenceOptions {
  locator: string;
  revision: string;
  token: string;
  request?: FossaRequest;
}

/**
 * Fetches verified full-project scan evidence from
 * `GET /api/revisions/{locator}/scans`. Throws on any failure so the caller
 * can fail closed (no absence-based clearance) rather than guessing.
 */
export async function fetchFossaScanEvidence(
  server: string,
  options: FossaScanEvidenceOptions,
): Promise<ScanEvidence> {
  const base = validateFossaUrl(server);
  const locator = requireLocator(options.locator);
  const revision = requireRevision(options.revision);
  const token = requireToken(options.token);

  // The scans endpoint is keyed by the revision locator (`locator$sha`),
  // not the bare project locator.
  const revisionLocator = `${locator}$${revision}`;
  const url = new URL(`api/revisions/${encodeLocatorPath(revisionLocator)}/scans`, base);
  const payload = await requestJson(url, token, options.request);

  if (isRecord(payload) && payload.__fossaEmpty === true) {
    throw new Error(
      "FOSSA reported the scan as incomplete (HTTP 202). No verified full-project scan is available.",
    );
  }
  if (!isRecord(payload) || !Array.isArray(payload.results)) {
    throw new Error(
      "Unexpected FOSSA scans response: expected an object with a `results` array.",
    );
  }

  const projectScans = payload.results.filter(
    (entry): entry is Record<string, unknown> =>
      isRecord(entry) && asString(entry.scanType)?.toLowerCase() === "project",
  );
  if (projectScans.length === 0) {
    throw new Error(
      "FOSSA returned no completed full-project scan for this revision.",
    );
  }

  // Pick the most recent by scanned_at. `projectScans` is guaranteed non-empty
  // above, so the first scan seeds the reduction; strict `>` keeps the first
  // scan on timestamp ties.
  const [firstScan, ...remainingScans] = projectScans;
  const mostRecent = remainingScans.reduce((best, entry) => {
    const bestTime = Date.parse(asString(best.scanned_at) ?? "");
    const entryTime = Date.parse(asString(entry.scanned_at) ?? "");
    return Number.isFinite(entryTime) && entryTime > bestTime ? entry : best;
  }, firstScan);

  const rawId = mostRecent.id;
  const scanId = typeof rawId === "number" && Number.isFinite(rawId)
    ? String(rawId)
    : asString(rawId);
  const scannedAt = asString(mostRecent.scanned_at);

  // The documented schema includes `revisionId` as the locator-qualified
  // revision. Verify it matches the requested revision locator; fail closed
  // when missing or mismatched.
  const expectedRevisionId = `${locator}$${revision}`;
  const revisionId = asString(mostRecent.revisionId);
  if (!revisionId) {
    throw new Error("FOSSA scan entry is missing its revisionId.");
  }
  if (revisionId !== expectedRevisionId && revisionId !== revision) {
    throw new Error(
      `FOSSA scan revisionId "${revisionId}" does not match the requested revision "${revision}" for "${locator}".`,
    );
  }

  if (!scanId) {
    throw new Error("FOSSA scan entry is missing its id.");
  }
  if (!scannedAt || !Number.isFinite(Date.parse(scannedAt))) {
    throw new Error("FOSSA scan entry has an invalid or missing scanned_at timestamp.");
  }

  return {
    scanId,
    scanType: "project",
    scannedAt,
    revision,
  };
}
