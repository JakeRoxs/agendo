import * as assert from "node:assert";
import {
  FOSSA_CATEGORIES,
  FossaApiError,
  type FossaRequest,
  discoverFossaProjects,
  fetchFossaFindings,
  fetchFossaProjectMetadata,
  fetchFossaScanEvidence,
  validateFossaUrl,
} from "../todos/fossaApi";

const SERVER = "https://app.fossa.com";
const LOCATOR = "git+github.com/JakeRoxs/agendo";
const REVISION = "abc123def456";

/** Mirrors the shape of a real FOSSA issue payload. */
function issue(id: number, overrides: Record<string, unknown> = {}) {
  return {
    id,
    severity: "high",
    title: "Unpinned dependency",
    details: "lodash is not pinned to an exact version.",
    type: "npm:unpinned-dependency",
    source: {
      name: "lodash",
      version: "4.17.21",
      id: "pkg:npm/lodash@4.17.21",
      packageManager: "npm",
    },
    projects: [{ id: LOCATOR, revisionId: REVISION, status: "active" }],
    ...overrides,
  };
}

function response(payload: unknown, status = 200): Response {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: async () => payload,
  } as unknown as Response;
}

function recorder(handler: (url: URL, call: number) => unknown): {
  request: FossaRequest;
  calls: URL[];
} {
  const calls: URL[] = [];
  const request: FossaRequest = async (url) => {
    calls.push(url);
    return handler(url, calls.length);
  };
  return { request, calls };
}

/** Mirrors the shape of a real FOSSA project discovery payload. */
function project(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    title: `Project ${id}`,
    branch: "main",
    type: "github",
    public: true,
    ...overrides,
  };
}

/** Runs `body` against a stubbed global fetch that returns `reply`. */
async function withFetch<T>(reply: () => Response, body: () => Promise<T>): Promise<T> {
  const original = globalThis.fetch;
  globalThis.fetch = (async () => reply()) as typeof fetch;
  try {
    return await body();
  } finally {
    globalThis.fetch = original;
  }
}

suite("fossa api adapter", () => {
  test("validates the server URL and rejects embedded credentials", () => {
    assert.strictEqual(
      validateFossaUrl("https://app.fossa.com/").toString(),
      "https://app.fossa.com/",
    );
    assert.throws(() => validateFossaUrl("http://app.fossa.com/"), /HTTPS FOSSA server URL/);
    assert.throws(
      () => validateFossaUrl("https://user:pw@app.fossa.com/"),
      /HTTPS FOSSA server URL/,
    );
    assert.throws(() => validateFossaUrl("https://app.fossa.com/?a=1"), /HTTPS FOSSA server URL/);
    assert.strictEqual(
      validateFossaUrl("http://localhost:8080").toString(),
      "http://localhost:8080/",
    );
  });

  test("project metadata request single-encodes the locator", async () => {
    const { request, calls } = recorder(() => ({
      default_branch: "main",
      tracking_branches: ["main", "release/1.x"],
      last_analyzed_revision: REVISION,
    }));
    const metadata = await fetchFossaProjectMetadata(SERVER, LOCATOR, "token", request);

    // Verified against the live API: single encoding returns HTTP 200.
    assert.strictEqual(calls[0].pathname, "/api/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo");
    assert.strictEqual(calls[0].search, "");
    assert.deepStrictEqual(metadata, {
      locator: LOCATOR,
      defaultBranch: "main",
      trackingBranches: ["main", "release/1.x"],
      lastAnalyzedRevision: REVISION,
    });
  });

  test("project metadata passes the branch ref through", async () => {
    const { request, calls } = recorder(() => ({
      default_branch: "main",
      tracking_branches: [],
      references: [{ type: "branch", name: "release/1.x", revision_id: REVISION }],
    }));
    const metadata = await fetchFossaProjectMetadata(
      SERVER,
      LOCATOR,
      "token",
      request,
      "release/1.x",
    );
    assert.strictEqual(calls[0].searchParams.get("ref"), "release/1.x");
    assert.strictEqual(calls[0].searchParams.get("ref_type"), "branch");
    assert.strictEqual(metadata.lastAnalyzedRevision, REVISION);
  });

  test("project metadata requires a default branch and a locator", async () => {
    await assert.rejects(
      fetchFossaProjectMetadata(SERVER, LOCATOR, "token", async () => ({ tracking_branches: [] })),
      /did not return a default branch/,
    );
    await assert.rejects(fetchFossaProjectMetadata(SERVER, "  ", "token"), /locator is required/);
  });

  test("metadata normalizes a locator-qualified revision to the raw commit SHA", async () => {
    const { request } = recorder(() => ({
      default_branch: "main",
      tracking_branches: [],
      last_analyzed_revision: `${LOCATOR}$${REVISION}`,
    }));
    const metadata = await fetchFossaProjectMetadata(SERVER, LOCATOR, "token", request);
    // Downstream, this revision is sent as `scope[revision]`; forwarding the
    // qualified form causes FOSSA to report `locator$locator$sha` not found.
    assert.strictEqual(metadata.lastAnalyzedRevision, REVISION);
  });

  test("resolves the requested branch from references, not the project-wide revision", async () => {
    // Regression: FOSSA reports a project-wide `last_analyzed_revision` for the
    // default branch, plus per-branch `references`. Selecting a non-default
    // branch must use that branch's revision, never the project-wide one.
    const { request, calls } = recorder(() => ({
      default_branch: "main",
      tracking_branches: ["main", "dev"],
      last_analyzed_revision: `${LOCATOR}$bdda9af5`,
      references: [
        {
          id: "r1",
          type: "branch",
          name: "main",
          revision_id: `${LOCATOR}$bdda9af5`,
          project_id: LOCATOR,
        },
        {
          id: "r2",
          type: "branch",
          name: "dev",
          revision_id: `${LOCATOR}$1db719a`,
          project_id: LOCATOR,
        },
      ],
    }));
    const metadata = await fetchFossaProjectMetadata(SERVER, LOCATOR, "token", request, "dev");
    assert.strictEqual(metadata.lastAnalyzedRevision, "1db719a");
    assert.strictEqual(calls[0].searchParams.get("ref"), "dev");
  });

  test("passes the resolved branch revision to the issues query, not the project-wide one", async () => {
    // End-to-end: metadata resolution must feed `scope[revision]` on every
    // category request. A project-wide main revision leaking here is the exact
    // bug that stamped main's scan as `dev`.
    const { request, calls } = recorder(() => ({
      default_branch: "main",
      tracking_branches: ["main", "dev"],
      last_analyzed_revision: `${LOCATOR}$bdda9af5`,
      references: [
        { type: "branch", name: "main", revision_id: `${LOCATOR}$bdda9af5` },
        { type: "branch", name: "dev", revision_id: `${LOCATOR}$1db719a` },
      ],
      issues: [],
    }));
    const metadata = await fetchFossaProjectMetadata(SERVER, LOCATOR, "token", request, "dev");
    const revision = metadata.lastAnalyzedRevision;
    assert.ok(revision, "metadata must resolve a revision for the selected branch");
    await fetchFossaFindings(SERVER, {
      locator: LOCATOR,
      revision,
      token: "token",
      request,
      categories: ["quality"],
    });
    const issueCalls = calls.filter((url) => url.pathname === "/api/v2/issues");
    assert.strictEqual(issueCalls.length, 1);
    assert.strictEqual(issueCalls[0].searchParams.get("scope[revision]"), "1db719a");
  });

  test("falls back to the project-wide revision only for the default branch", async () => {
    const { request } = recorder(() => ({
      default_branch: "main",
      tracking_branches: ["main"],
      last_analyzed_revision: `${LOCATOR}$bdda9af5`,
      references: [{ type: "branch", name: "main", revision_id: `${LOCATOR}$bdda9af5` }],
    }));
    const metadata = await fetchFossaProjectMetadata(SERVER, LOCATOR, "token", request, "main");
    assert.strictEqual(metadata.lastAnalyzedRevision, "bdda9af5");
  });

  test("fails closed when the selected branch has no reference", async () => {
    const { request, calls } = recorder(() => ({
      default_branch: "main",
      tracking_branches: ["main"],
      last_analyzed_revision: `${LOCATOR}$bdda9af5`,
      references: [{ type: "branch", name: "main", revision_id: `${LOCATOR}$bdda9af5` }],
    }));
    await assert.rejects(
      fetchFossaProjectMetadata(SERVER, LOCATOR, "token", request, "dev"),
      /no analyzed revision for branch "dev"/,
    );
    // No findings request may be issued with the wrong branch's revision.
    assert.strictEqual(calls.length, 1);
  });

  test("fails closed when FOSSA reports no branch references at all", async () => {
    const { request } = recorder(() => ({
      default_branch: "main",
      tracking_branches: ["main"],
      last_analyzed_revision: `${LOCATOR}$bdda9af5`,
    }));
    await assert.rejects(
      fetchFossaProjectMetadata(SERVER, LOCATOR, "token", request, "dev"),
      /did not report any branch references/,
    );
  });

  test("ignores non-branch references when resolving a branch", async () => {
    const { request } = recorder(() => ({
      default_branch: "main",
      tracking_branches: ["main", "dev"],
      last_analyzed_revision: `${LOCATOR}$bdda9af5`,
      references: [
        { type: "branch", name: "main", revision_id: `${LOCATOR}$bdda9af5` },
        { type: "tag", name: "dev", revision_id: `${LOCATOR}$tag-sha` },
      ],
    }));
    await assert.rejects(
      fetchFossaProjectMetadata(SERVER, LOCATOR, "token", request, "dev"),
      /no analyzed revision for branch "dev"/,
    );
  });

  test("matches a branch reference regardless of type casing", async () => {
    const { request } = recorder(() => ({
      default_branch: "main",
      tracking_branches: ["main", "dev"],
      last_analyzed_revision: `${LOCATOR}$bdda9af5`,
      references: [{ type: "BRANCH", name: "dev", revision_id: `${LOCATOR}$1db719a` }],
    }));
    const metadata = await fetchFossaProjectMetadata(SERVER, LOCATOR, "token", request, "dev");
    assert.strictEqual(metadata.lastAnalyzedRevision, "1db719a");
  });

  test("metadata rejects a locator-qualified revision from a foreign locator", async () => {
    const { request } = recorder(() => ({
      default_branch: "main",
      tracking_branches: [],
      last_analyzed_revision: "git+github.com/other/repo$abc123",
    }));
    await assert.rejects(
      fetchFossaProjectMetadata(SERVER, LOCATOR, "token", request),
      /unexpected locator-qualified revision/,
    );
  });

  test("metadata rejects a locator-qualified revision with no commit id", async () => {
    const { request } = recorder(() => ({
      default_branch: "main",
      tracking_branches: [],
      last_analyzed_revision: `${LOCATOR}$`,
    }));
    await assert.rejects(
      fetchFossaProjectMetadata(SERVER, LOCATOR, "token", request),
      /no commit id/,
    );
  });

  test("findings reject a locator-qualified revision passed to scope[revision]", async () => {
    const { request, calls } = recorder(() => ({ issues: [] }));
    await assert.rejects(
      fetchFossaFindings(SERVER, {
        locator: LOCATOR,
        revision: `${LOCATOR}$${REVISION}`,
        token: "token",
        request,
        categories: ["quality"],
      }),
      /looks locator-qualified/,
    );
    assert.strictEqual(calls.length, 0);
  });

  test("sends the documented query parameters for every category", async () => {
    const { request, calls } = recorder(() => ({ issues: [] }));
    const result = await fetchFossaFindings(SERVER, {
      locator: LOCATOR,
      revision: REVISION,
      token: "token",
      request,
      count: 25,
    });

    assert.deepStrictEqual(result.categories, ["licensing", "vulnerability", "quality"]);
    assert.strictEqual(calls.length, 3);
    for (const [index, url] of calls.entries()) {
      assert.strictEqual(url.pathname, "/api/v2/issues");
      assert.strictEqual(url.searchParams.get("category"), FOSSA_CATEGORIES[index]);
      assert.strictEqual(url.searchParams.get("scope[type]"), "project");
      assert.strictEqual(url.searchParams.get("scope[id]"), LOCATOR);
      assert.strictEqual(url.searchParams.get("scope[revision]"), REVISION);
      assert.strictEqual(url.searchParams.get("page"), "1");
      assert.strictEqual(url.searchParams.get("count"), "25");
      // Omitting status would default to active only and drop ignored issues.
      assert.strictEqual(url.searchParams.get("status"), "all");
    }
    assert.deepStrictEqual(result.findings, []);
    assert.strictEqual(result.scope, `https://app.fossa.com/#${LOCATOR}`);
    assert.strictEqual(result.revision, REVISION);
  });

  test("defaults to status=all so ignored issues are included", async () => {
    const { request, calls } = recorder(() => ({ issues: [] }));
    await fetchFossaFindings(SERVER, {
      locator: LOCATOR,
      revision: REVISION,
      token: "token",
      request,
      categories: ["quality"],
    });
    assert.strictEqual(calls[0].searchParams.get("status"), "all");
  });

  test("honors an explicit status filter", async () => {
    const { request, calls } = recorder(() => ({ issues: [] }));
    await fetchFossaFindings(SERVER, {
      locator: LOCATOR,
      revision: REVISION,
      token: "token",
      request,
      statusFilter: "ignored",
      categories: ["quality"],
    });
    for (const url of calls) {
      assert.strictEqual(url.searchParams.get("status"), "ignored");
    }
  });

  test("maps issues to scanning findings from the observed payload shape", async () => {
    const { request } = recorder(() => ({
      issues: [
        issue(101),
        issue(102, {
          severity: undefined,
          projects: [{ id: LOCATOR, revisionId: REVISION, status: "ignored" }],
        }),
        issue(103, { url: "https://app.fossa.com/issues/npm/103" }),
      ],
    }));
    const result = await fetchFossaFindings(SERVER, {
      locator: LOCATOR,
      revision: REVISION,
      token: "token",
      request,
      categories: ["licensing"],
    });

    assert.strictEqual(result.findings.length, 3);
    assert.strictEqual(result.ignored, 1);

    const first = result.findings[0];
    assert.strictEqual(first.id, "licensing:101");
    assert.strictEqual(first.rule, "npm:unpinned-dependency");
    assert.strictEqual(first.severity, "high");
    assert.strictEqual(first.path, "npm:lodash@4.17.21");
    assert.strictEqual(
      first.message,
      "Unpinned dependency\n\nlodash is not pinned to an exact version.",
    );
    assert.strictEqual(first.url, "https://app.fossa.com/issues/licensing/101");

    // Ignored is preserved, never reported as fixed or resolved; the explicit
    // ignored disposition is the machine-readable signal the import layer uses.
    const ignored = result.findings[1];
    assert.strictEqual(ignored.severity, "info");
    assert.match(ignored.message, /^Ignored in FOSSA: /);
    assert.strictEqual(ignored.resolved, undefined);
    assert.strictEqual(ignored.ignored, true);
    assert.strictEqual(first.ignored, undefined);

    assert.strictEqual(result.findings[2].url, "https://app.fossa.com/issues/npm/103");
  });

  test("active FOSSA issues map to resolved:false, not unknown", async () => {
    const { request } = recorder(() => ({
      issues: [issue(301)],
    }));
    const result = await fetchFossaFindings(SERVER, {
      locator: LOCATOR,
      revision: REVISION,
      token: "token",
      request,
      categories: ["licensing"],
    });
    assert.strictEqual(result.findings.length, 1);
    // Active means explicitly open, never unknown.
    assert.strictEqual(result.findings[0].resolved, false);
    assert.strictEqual(result.findings[0].ignored, undefined);
  });

  test("reads status from the matching project entry, not the top level", async () => {
    const { request } = recorder(() => ({
      issues: [
        issue(201, {
          // Top level says active; the scanned project entry says ignored.
          status: "active",
          projects: [
            { id: "git+github.com/other/repo", revisionId: REVISION, status: "ignored" },
            { id: LOCATOR, revisionId: "stale-sha", status: "ignored" },
            { id: LOCATOR, revisionId: `${LOCATOR}$${REVISION}`, status: "ignored" },
          ],
        }),
      ],
    }));
    const result = await fetchFossaFindings(SERVER, {
      locator: LOCATOR,
      revision: REVISION,
      token: "token",
      request,
      categories: ["quality"],
    });
    assert.strictEqual(result.ignored, 1);
    assert.match(result.findings[0].message, /^Ignored in FOSSA: /);
  });

  test("falls back to active when no project entry matches", async () => {
    const { request } = recorder(() => ({
      issues: [issue(202, { projects: [{ id: "git+github.com/other/repo", status: "ignored" }] })],
    }));
    const result = await fetchFossaFindings(SERVER, {
      locator: LOCATOR,
      revision: REVISION,
      token: "token",
      request,
      categories: ["quality"],
    });
    assert.strictEqual(result.ignored, 0);
    assert.doesNotMatch(result.findings[0].message, /Ignored in FOSSA/);
  });

  test("emits distinct category-scoped ids across all three categories", async () => {
    const { request } = recorder(() => ({ issues: [issue(7)] }));
    const result = await fetchFossaFindings(SERVER, {
      locator: LOCATOR,
      revision: REVISION,
      token: "token",
      request,
    });
    // The import pipeline rejects duplicate finding ids, so each category must
    // produce a unique id for the same FOSSA issue.
    assert.strictEqual(result.findings.length, 3);
    assert.deepStrictEqual(
      result.findings.map((finding) => finding.id),
      ["licensing:7", "vulnerability:7", "quality:7"],
    );
    assert.strictEqual(new Set(result.findings.map((finding) => finding.id)).size, 3);
  });

  test("includes details and quality rule notes in the message", async () => {
    const { request } = recorder(() => ({
      issues: [
        issue(301, {
          type: "quality:outdated-package",
          title: "Outdated package",
          details: "lodash 4.17.21 is outdated.",
          qualityRule: { notes: "Upgrade to 4.17.22.", latestVersion: "4.17.22" },
        }),
      ],
    }));
    const result = await fetchFossaFindings(SERVER, {
      locator: LOCATOR,
      revision: REVISION,
      token: "token",
      request,
      categories: ["quality"],
    });
    assert.strictEqual(
      result.findings[0].message,
      "Outdated package\n\nlodash 4.17.21 is outdated.\n\nUpgrade to 4.17.22.\n\nLatest available version: 4.17.22",
    );
  });

  test("rejects an issue payload without a numeric id", async () => {
    const { request } = recorder(() => ({ issues: [{ title: "no id" }] }));
    await assert.rejects(
      fetchFossaFindings(SERVER, { locator: LOCATOR, revision: REVISION, token: "token", request }),
      /missing its numeric id/,
    );
  });

  test("paginates until a page returns fewer than count results", async () => {
    const pages = [[issue(1), issue(2)], [issue(3), issue(4)], [issue(5)]];
    const { request, calls } = recorder((url) => {
      const category = url.searchParams.get("category") ?? "quality";
      const page = Number(url.searchParams.get("page"));
      return { issues: pages[page - 1].map((entry) => ({ ...entry, category })) };
    });
    const result = await fetchFossaFindings(SERVER, {
      locator: LOCATOR,
      revision: REVISION,
      token: "token",
      request,
      count: 2,
      categories: ["quality"],
    });
    assert.strictEqual(calls.length, 3);
    assert.strictEqual(result.findings.length, 5);
    assert.deepStrictEqual(
      result.findings.map((finding) => finding.id),
      ["quality:1", "quality:2", "quality:3", "quality:4", "quality:5"],
    );
  });

  test("throws when a category exceeds the bounded page maximum", async () => {
    const { request, calls } = recorder(() => ({ issues: [issue(1), issue(2)] }));
    await assert.rejects(
      fetchFossaFindings(SERVER, {
        locator: LOCATOR,
        revision: REVISION,
        token: "token",
        request,
        count: 2,
        categories: ["quality"],
      }),
      /FOSSA quality issues exceed 400 results\. No todos were imported\./,
    );
    assert.strictEqual(calls.length, 200);
  });

  test("stops immediately on an empty first page", async () => {
    const { request, calls } = recorder(() => ({ issues: [] }));
    const result = await fetchFossaFindings(SERVER, {
      locator: LOCATOR,
      revision: REVISION,
      token: "token",
      request,
      categories: ["vulnerability"],
    });
    assert.strictEqual(calls.length, 1);
    assert.strictEqual(result.findings.length, 0);
    assert.strictEqual(result.ignored, 0);
  });

  test("surfaces the 202 build-status message as empty results", async () => {
    const message = await withFetch(
      () => response({ message: "Build in progress." }, 202),
      () =>
        fetchFossaFindings(SERVER, {
          locator: LOCATOR,
          revision: REVISION,
          token: "token",
          categories: ["quality"],
        }),
    );
    assert.deepStrictEqual(message.findings, []);
    assert.strictEqual(message.message, "Build in progress.");
  });

  test("does not report a stale 202 message alongside findings from another category", async () => {
    const { request } = recorder((url) =>
      url.searchParams.get("category") === "licensing"
        ? { __fossaEmpty: true, message: "Licensing build in progress." }
        : { issues: [issue(301)] },
    );
    const result = await fetchFossaFindings(SERVER, {
      locator: LOCATOR,
      revision: REVISION,
      token: "token",
      request,
      categories: ["licensing", "quality"],
    });
    assert.strictEqual(result.findings.length, 1);
    assert.strictEqual(result.message, undefined);
    // The 202 is tracked independently so the clearance gate can force closed.
    assert.strictEqual(result.incomplete, true);
  });

  test("fetchFossaFindings sets incomplete when any category returns 202", async () => {
    const { request } = recorder((url) =>
      url.searchParams.get("category") === "quality"
        ? { __fossaEmpty: true, message: "Quality build in progress." }
        : { issues: [] },
    );
    const result = await fetchFossaFindings(SERVER, {
      locator: LOCATOR,
      revision: REVISION,
      token: "token",
      request,
      categories: ["vulnerability", "quality"],
    });
    assert.strictEqual(result.findings.length, 0);
    assert.strictEqual(result.incomplete, true);
  });

  test("fetchFossaFindings surfaces the first incomplete category's message", async () => {
    // When multiple categories return 202, only the first build-status message
    // is surfaced; a later category must not overwrite it. This pins the
    // nullish-assignment semantics in fetchFossaFindings.
    const { request } = recorder((url) => {
      const category = url.searchParams.get("category");
      return { __fossaEmpty: true, message: `${category} build in progress.` };
    });
    const result = await fetchFossaFindings(SERVER, {
      locator: LOCATOR,
      revision: REVISION,
      token: "token",
      request,
      categories: ["licensing", "vulnerability", "quality"],
    });
    assert.strictEqual(result.findings.length, 0);
    assert.strictEqual(result.incomplete, true);
    // Licensing is the first category in FOSSA_CATEGORIES order.
    assert.strictEqual(result.message, "licensing build in progress.");
  });

  test("fetchFossaFindings does not set incomplete when all categories return results", async () => {
    const { request } = recorder(() => ({ issues: [] }));
    const result = await fetchFossaFindings(SERVER, {
      locator: LOCATOR,
      revision: REVISION,
      token: "token",
      request,
    });
    assert.strictEqual(result.incomplete, undefined);
  });

  test("rejects malformed payloads", async () => {
    for (const payload of [null, "issues", { issues: "nope" }, { issues: [42] }]) {
      const { request } = recorder(() => payload);
      await assert.rejects(
        fetchFossaFindings(SERVER, {
          locator: LOCATOR,
          revision: REVISION,
          token: "token",
          request,
          categories: ["quality"],
        }),
        /Unexpected FOSSA issues response/,
      );
    }
  });

  test("preserves non-2xx errors without leaking the token", async () => {
    await withFetch(
      () =>
        response(
          { code: 2001, name: "UnauthorizedError", message: "Invalid or expired token." },
          401,
        ),
      () =>
        fetchFossaFindings(SERVER, {
          locator: LOCATOR,
          revision: REVISION,
          token: "super-secret-token",
          categories: ["quality"],
        }),
    ).then(
      () => assert.fail("expected the request to fail"),
      (error: unknown) => {
        assert.ok(error instanceof FossaApiError);
        assert.strictEqual(error.status, 401);
        assert.strictEqual(error.code, 2001);
        assert.strictEqual(error.fossaName, "UnauthorizedError");
        assert.match(error.message, /HTTP 401/);
        assert.match(error.message, /Invalid or expired token\./);
        assert.ok(!error.message.includes("super-secret-token"));
      },
    );
  });

  test("omits the server-message suffix when FOSSA returns no message", async () => {
    await withFetch(
      () => response({ code: 500, name: "ServerError" }, 500),
      () =>
        fetchFossaFindings(SERVER, {
          locator: LOCATOR,
          revision: REVISION,
          token: "token",
          categories: ["quality"],
        }),
    ).then(
      () => assert.fail("expected the request to fail"),
      (error: unknown) => {
        assert.ok(error instanceof FossaApiError);
        assert.strictEqual(error.status, 500);
        assert.strictEqual(
          error.message,
          "FOSSA request failed (HTTP 500). " +
            "Check the server URL, project locator, revision, and API token.",
        );
      },
    );
  });

  test("falls back to the locator when the package name is missing and drops the version suffix when absent", async () => {
    const { request } = recorder(() => ({
      issues: [
        issue(401, { source: { name: "lodash", packageManager: "npm" } }),
        issue(402, { source: { version: "1.2.3" } }),
      ],
    }));
    const result = await fetchFossaFindings(SERVER, {
      locator: LOCATOR,
      revision: REVISION,
      token: "token",
      request,
      categories: ["quality"],
    });
    assert.strictEqual(result.findings[0].path, "npm:lodash");
    assert.strictEqual(result.findings[1].path, LOCATOR);
  });

  test("rejects missing revision, locator, token, and invalid count", async () => {
    const noop: FossaRequest = async () => ({ issues: [] });
    await assert.rejects(
      fetchFossaFindings(SERVER, { locator: LOCATOR, revision: "", token: "t", request: noop }),
      /revision is required/,
    );
    await assert.rejects(
      fetchFossaFindings(SERVER, { locator: "", revision: REVISION, token: "t", request: noop }),
      /locator is required/,
    );
    await assert.rejects(
      fetchFossaFindings(SERVER, { locator: LOCATOR, revision: REVISION, token: " " }),
      /token is missing/,
    );
    await assert.rejects(
      fetchFossaFindings(SERVER, { locator: LOCATOR, revision: REVISION, token: "t", count: 0 }),
      /positive integer/,
    );
    await assert.rejects(
      fetchFossaFindings(SERVER, {
        locator: LOCATOR,
        revision: REVISION,
        token: "t",
        categories: [],
      }),
      /at least one valid issue category/,
    );
    await assert.rejects(
      fetchFossaFindings(SERVER, {
        locator: LOCATOR,
        revision: REVISION,
        token: "t",
        categories: [],
        count: 0,
      }),
      /at least one valid issue category/,
    );
  });

  test("sends a bearer header on the default transport", async () => {
    let seen: { url: URL; headers: Headers } | undefined;
    const result = await withFetch(
      () => {
        return response({ issues: [] });
      },
      async () => {
        // Capture the outgoing request by wrapping the stub.
        const original = globalThis.fetch;
        globalThis.fetch = (async (
          input: Parameters<typeof fetch>[0],
          init?: Parameters<typeof fetch>[1],
        ) => {
          seen = { url: new URL(String(input)), headers: new Headers(init?.headers) };
          return original(input, init);
        }) as typeof fetch;
        try {
          return await fetchFossaFindings(SERVER, {
            locator: LOCATOR,
            revision: REVISION,
            token: "placeholder-token",
            categories: ["quality"],
          });
        } finally {
          globalThis.fetch = original;
        }
      },
    );
    assert.strictEqual(seen?.headers.get("Authorization"), "Bearer placeholder-token");
    assert.strictEqual(seen?.url.searchParams.get("scope[id]"), LOCATOR);
    assert.strictEqual(seen?.url.searchParams.get("status"), "all");
    assert.strictEqual(result.findings.length, 0);
  });

  test("reports transport failures with an actionable message", async () => {
    await withFetch(
      () => {
        throw new Error("getaddrinfo ENOTFOUND app.fossa.com");
      },
      () =>
        fetchFossaFindings(SERVER, {
          locator: LOCATOR,
          revision: REVISION,
          token: "token",
          categories: ["quality"],
        }),
    ).then(
      () => assert.fail("expected the request to fail"),
      (error: unknown) => {
        assert.ok(error instanceof FossaApiError);
        assert.strictEqual(error.status, 0);
        assert.match(error.message, /did not complete/);
        assert.match(error.message, /ENOTFOUND/);
      },
    );
  });

  test("discovery forwards exact-match locators verbatim without case folding", async () => {
    const { request, calls } = recorder(() => ({ total: 0, projects: [] }));
    await discoverFossaProjects(SERVER, {
      token: "token",
      locators: ["git+github.com/Owner/Repo", "git+github.com/other/repo"],
      title: "Agendo",
      request,
    });
    assert.strictEqual(calls.length, 1);
    assert.strictEqual(calls[0].pathname, "/api/v2/projects");
    // FOSSA filters exact-match server-side; the adapter must not fold case.
    assert.deepStrictEqual(calls[0].searchParams.getAll("locators[]"), [
      "git+github.com/Owner/Repo",
      "git+github.com/other/repo",
    ]);
    assert.strictEqual(calls[0].searchParams.get("title"), "Agendo");
    // page is 1-based and count is the documented default.
    assert.strictEqual(calls[0].searchParams.get("page"), "1");
    assert.strictEqual(calls[0].searchParams.get("count"), "100");
  });

  test("discovery clamps count to the documented maximum of 1000", async () => {
    const { request, calls } = recorder(() => ({ total: 0, projects: [] }));
    await discoverFossaProjects(SERVER, { token: "token", count: 5000, request });
    assert.strictEqual(calls[0].searchParams.get("count"), "1000");
    await assert.rejects(
      discoverFossaProjects(SERVER, { token: "token", count: 0 }),
      /positive integer/,
    );
  });

  test("discovery paginates until a short page and stops on empty results", async () => {
    const pages = [
      [project("a"), project("b")],
      [project("c"), project("d")],
      [project("e")],
    ];
    const { request, calls } = recorder((url) => {
      const page = Number(url.searchParams.get("page"));
      return { total: 5, projects: pages[page - 1] };
    });
    const result = await discoverFossaProjects(SERVER, {
      token: "token",
      count: 2,
      request,
    });
    assert.strictEqual(calls.length, 3);
    assert.strictEqual(result.total, 5);
    assert.deepStrictEqual(
      result.projects.map((entry) => entry.id),
      ["a", "b", "c", "d", "e"],
    );

    const empty = recorder(() => ({ total: 0, projects: [] }));
    const emptyResult = await discoverFossaProjects(SERVER, { token: "token", request: empty.request });
    assert.strictEqual(empty.calls.length, 1);
    assert.deepStrictEqual(emptyResult, { projects: [], total: 0 });
  });

  test("discovery throws when results exceed the bounded page maximum", async () => {
    const { request, calls } = recorder(() => ({
      total: 1_000_000,
      projects: [project("a"), project("b")],
    }));
    await assert.rejects(
      discoverFossaProjects(SERVER, { token: "token", count: 2, request }),
      /exceed 400 results/,
    );
    assert.strictEqual(calls.length, 200);
  });

  test("discovery accepts exactly the bounded page maximum", async () => {
    const { request, calls } = recorder((url) => {
      const page = Number(url.searchParams.get("page"));
      return { total: 200, projects: [project(`project-${page}`)] };
    });
    const result = await discoverFossaProjects(SERVER, {
      token: "token",
      count: 1,
      request,
    });
    assert.strictEqual(calls.length, 200);
    assert.strictEqual(result.total, 200);
    assert.strictEqual(result.projects.length, 200);
  });

  test("clamps a negative server-reported total to zero", async () => {
    const { request } = recorder(() => ({ total: -10, projects: [] }));
    const result = await discoverFossaProjects(SERVER, { token: "token", request });
    assert.strictEqual(result.total, 0);
  });

  test("discovery counts collected projects when the API omits total", async () => {
    const { request, calls } = recorder((url) => {
      const page = Number(url.searchParams.get("page"));
      return page === 1
        ? { projects: [project("a"), project("b")] }
        : { projects: [project("c")] };
    });
    const result = await discoverFossaProjects(SERVER, {
      token: "token",
      count: 2,
      request,
    });
    assert.strictEqual(calls.length, 2);
    assert.strictEqual(result.total, 3);
    assert.strictEqual(result.projects.length, 3);
  });

  test("discovery preserves the canonical server id and builds a web URL", async () => {
    const { request } = recorder(() => ({
      total: 1,
      projects: [
        {
          id: "git+github.com/JakeRoxs/agendo",
          title: "Agendo",
          branch: "main",
          type: "github",
          public: false,
        },
      ],
    }));
    const result = await discoverFossaProjects(SERVER, { token: "token", request });
    // `id` is the canonical locator; it must pass through untouched.
    assert.strictEqual(result.projects[0].id, LOCATOR);
    assert.strictEqual(result.projects[0].title, "Agendo");
    assert.strictEqual(result.projects[0].public, false);
    assert.strictEqual(
      result.projects[0].url,
      `https://app.fossa.com/projects/${encodeURIComponent(LOCATOR)}`,
    );
  });

  test("discovery deduplicates overlapping ids across pages", async () => {
    const { request, calls } = recorder((url) => {
      const page = Number(url.searchParams.get("page"));
      if (page === 1) return { total: 4, projects: [project("dup"), project("a")] };
      if (page === 2) return { total: 4, projects: [project("dup"), project("b")] };
      return { total: 4, projects: [project("c")] };
    });
    const result = await discoverFossaProjects(SERVER, { token: "token", count: 2, request });
    assert.strictEqual(calls.length, 3);
    assert.strictEqual(result.total, 4);
    assert.deepStrictEqual(
      result.projects.map((entry) => entry.id),
      ["dup", "a", "b", "c"],
    );
  });

  test("discovery rejects malformed payloads", async () => {
    for (const payload of [null, "projects", { projects: "nope" }, { projects: [{ id: 42 }] }]) {
      const { request } = recorder(() => payload);
      await assert.rejects(
        discoverFossaProjects(SERVER, { token: "token", request }),
        /Unexpected FOSSA projects response/,
      );
    }
  });

  test("discovery does not leak the token in errors or URLs", async () => {
    await withFetch(
      () => response({ code: 2001, name: "UnauthorizedError", message: "Invalid or expired token." }, 401),
      () =>
        discoverFossaProjects(SERVER, {
          token: "super-secret-discovery-token",
          locators: [LOCATOR],
        }),
    ).then(
      () => assert.fail("expected the request to fail"),
      (error: unknown) => {
        assert.ok(error instanceof FossaApiError);
        assert.strictEqual(error.status, 401);
        assert.match(error.message, /HTTP 401/);
        assert.ok(!error.message.includes("super-secret-discovery-token"));
      },
    );
  });

  test("discovery sends a bearer header and never the token as a query parameter", async () => {
    let seen: { url: URL; headers: Headers } | undefined;
    await withFetch(
      () => response({ total: 0, projects: [] }),
      async () => {
        const original = globalThis.fetch;
        globalThis.fetch = (async (
          input: Parameters<typeof fetch>[0],
          init?: Parameters<typeof fetch>[1],
        ) => {
          seen = { url: new URL(String(input)), headers: new Headers(init?.headers) };
          return original(input, init);
        }) as typeof fetch;
        try {
          await discoverFossaProjects(SERVER, { token: "placeholder-token" });
        } finally {
          globalThis.fetch = original;
        }
      },
    );
    assert.strictEqual(seen?.headers.get("Authorization"), "Bearer placeholder-token");
    assert.ok(seen);
    assert.ok(!seen.url.search.includes("placeholder-token"));
  });

  test("discovery requires a token", async () => {
    await assert.rejects(
      discoverFossaProjects(SERVER, { token: " " }),
      /token is missing/,
    );
  });

  // --- fetchFossaScanEvidence tests ---

  test("fetchFossaScanEvidence returns the most recent completed project scan", async () => {
    const { request, calls } = recorder(() => ({
      results: [
        { id: 111, scanType: "project", scanned_at: "2026-12-13T10:00:00Z", revisionId: `${LOCATOR}$${REVISION}` },
        { id: 222, scanType: "project", scanned_at: "2026-12-14T10:00:00Z", revisionId: `${LOCATOR}$${REVISION}` },
      ],
    }));
    const result = await fetchFossaScanEvidence(SERVER, {
      locator: LOCATOR,
      revision: REVISION,
      token: "tok",
      request,
    });
    assert.strictEqual(result.scanId, "222");
    assert.strictEqual(result.scanType, "project");
    assert.strictEqual(result.scannedAt, "2026-12-14T10:00:00Z");
    assert.strictEqual(result.revision, REVISION);
    // The scans endpoint is keyed by the revision locator (locator$sha).
    assert.strictEqual(
      calls[0].pathname,
      `/api/revisions/${encodeURIComponent(`${LOCATOR}$${REVISION}`)}/scans`,
    );
  });

  test("fetchFossaScanEvidence picks the first scan when timestamps tie", async () => {
    // Two project scans share the same scanned_at; the first must win, not the
    // later one. This pins the reduce tie-break preserved by the explicit seed.
    const { request } = recorder(() => ({
      results: [
        { id: 111, scanType: "project", scanned_at: "2026-12-14T10:00:00Z", revisionId: `${LOCATOR}$${REVISION}` },
        { id: 222, scanType: "project", scanned_at: "2026-12-14T10:00:00Z", revisionId: `${LOCATOR}$${REVISION}` },
      ],
    }));
    const result = await fetchFossaScanEvidence(SERVER, {
      locator: LOCATOR,
      revision: REVISION,
      token: "tok",
      request,
    });
    assert.strictEqual(result.scanId, "111");
  });

  test("fetchFossaScanEvidence does not require undocumented resolved/status fields", async () => {
    // Scan entries document only id, scanned_at, scanType, and revisionId. The
    // exact revision path plus a successful project scan response is the proof.
    const { request } = recorder(() => ({
      results: [{ id: 1, scanType: "project", scanned_at: "2026-12-14T10:00:00Z", revisionId: `${LOCATOR}$${REVISION}` }],
    }));
    const result = await fetchFossaScanEvidence(SERVER, {
      locator: LOCATOR,
      revision: REVISION,
      token: "tok",
      request,
    });
    assert.strictEqual(result.scanId, "1");
  });

  test("fetchFossaScanEvidence accepts a raw SHA as revisionId", async () => {
    const { request } = recorder(() => ({
      results: [{ id: 1, scanType: "project", scanned_at: "2026-12-14T10:00:00Z", revisionId: REVISION }],
    }));
    const result = await fetchFossaScanEvidence(SERVER, {
      locator: LOCATOR,
      revision: REVISION,
      token: "tok",
      request,
    });
    assert.strictEqual(result.scanId, "1");
  });

  test("fetchFossaScanEvidence fails closed when revisionId is missing", async () => {
    const { request } = recorder(() => ({
      results: [{ id: 1, scanType: "project", scanned_at: "2026-12-14T10:00:00Z" }],
    }));
    await assert.rejects(
      fetchFossaScanEvidence(SERVER, {
        locator: LOCATOR,
        revision: REVISION,
        token: "tok",
        request,
      }),
      /missing its revisionId/,
    );
  });

  test("fetchFossaScanEvidence fails closed when revisionId does not match", async () => {
    const { request } = recorder(() => ({
      results: [{ id: 1, scanType: "project", scanned_at: "2026-12-14T10:00:00Z", revisionId: "wrong-sha" }],
    }));
    await assert.rejects(
      fetchFossaScanEvidence(SERVER, {
        locator: LOCATOR,
        revision: REVISION,
        token: "tok",
        request,
      }),
      /does not match the requested revision/,
    );
  });

  test("fetchFossaScanEvidence throws on HTTP 202 (incomplete build)", async () => {
    // Simulate 202 by returning the __fossaEmpty shape from requestJson.
    const request202: FossaRequest = async () => ({ __fossaEmpty: true, message: "Build in progress" });
    await assert.rejects(
      fetchFossaScanEvidence(SERVER, {
        locator: LOCATOR,
        revision: REVISION,
        token: "tok",
        request: request202,
      }),
      /incomplete|202/,
    );
  });

  test("fetchFossaScanEvidence throws when no project scans exist", async () => {
    const { request } = recorder(() => ({
      results: [{ id: 1, scanType: "diff", scanned_at: "2026-12-14T10:00:00Z" }],
    }));
    await assert.rejects(
      fetchFossaScanEvidence(SERVER, {
        locator: LOCATOR,
        revision: REVISION,
        token: "tok",
        request,
      }),
      /no completed full-project scan/,
    );
  });

  test("fetchFossaScanEvidence throws on malformed response", async () => {
    const { request } = recorder(() => ({ unexpected: true }));
    await assert.rejects(
      fetchFossaScanEvidence(SERVER, {
        locator: LOCATOR,
        revision: REVISION,
        token: "tok",
        request,
      }),
      /Unexpected FOSSA scans response/,
    );
  });

  test("fetchFossaScanEvidence throws when scan id is missing", async () => {
    const { request } = recorder(() => ({
      results: [{ scanType: "project", scanned_at: "2026-12-14T10:00:00Z", revisionId: `${LOCATOR}$${REVISION}` }],
    }));
    await assert.rejects(
      fetchFossaScanEvidence(SERVER, {
        locator: LOCATOR,
        revision: REVISION,
        token: "tok",
        request,
      }),
      /missing its id/,
    );
  });

  test("fetchFossaScanEvidence throws on invalid scanned_at", async () => {
    const { request } = recorder(() => ({
      results: [{ id: 1, scanType: "project", scanned_at: "garbage", revisionId: `${LOCATOR}$${REVISION}` }],
    }));
    await assert.rejects(
      fetchFossaScanEvidence(SERVER, {
        locator: LOCATOR,
        revision: REVISION,
        token: "tok",
        request,
      }),
      /invalid or missing scanned_at/,
    );
  });

  // --- scanId pinning tests ---

  test("fetchFossaFindings pins scope[revisionScanId] when scanId is provided", async () => {
    const { request, calls } = recorder(() => ({ issues: [] }));
    await fetchFossaFindings(SERVER, {
      locator: LOCATOR,
      revision: REVISION,
      token: "tok",
      scanId: "137456517",
      request,
    });
    assert.ok(calls[0].searchParams.get("scope[revisionScanId]"), "expected revisionScanId pin");
    assert.strictEqual(calls[0].searchParams.get("scope[revisionScanId]"), "137456517");
  });

  test("fetchFossaFindings does not pin scanId when not provided", async () => {
    const { request, calls } = recorder(() => ({ issues: [] }));
    await fetchFossaFindings(SERVER, {
      locator: LOCATOR,
      revision: REVISION,
      token: "tok",
      request,
    });
    assert.strictEqual(calls[0].searchParams.get("scope[revisionScanId]"), null);
  });
});
