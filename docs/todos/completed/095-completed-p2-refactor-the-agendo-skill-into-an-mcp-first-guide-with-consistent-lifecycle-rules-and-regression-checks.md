---
status: completed
priority: p2
issue_id: "095"
tags: [skill, documentation, mcp, agent-workflow, regression-testing]
dependencies: []
create_payload_hash: 5f820cf1731637d61f045d7582a925fe007745af909c954ac9b3fd9bc362e528
create_key_hash: 5d1e8a3ab1295c50f94c7607f4a013ba92938c35a3739fb0bb2ca6139605fbd8
group: "Agendo skill review"
---

# Refactor the Agendo skill into an MCP-first guide with consistent lifecycle rules and regression checks

## Problem Statement

The bundled resources/skill/SKILL.md (reviewed at version 1.10.1, 851 lines) asks agents to prefer MCP, then repeatedly directs them to bypass it. An agent following the examples can overlook scanner work, recommend the wrong task, write into the wrong root or bypass revision checks. Routine requests also load detailed editor, scanner and shell instructions that are irrelevant to most operations. Make the entry point a concise decision guide while retaining standalone operation.

### Findings and recommended changes

**1. Match the connected MCP contract (lines 27–54, 152–162, 474–540, 648–671, 744–759).** Replace the incomplete tool inventory with an intent → preferred operation → fallback table. Discover host-prefixed tools per session; older hosts may expose only a subset. The bundled copy already describes create_todo, but the installed copy inspected during review still recommends manual creation. Check how bundled updates reach installed skills; do not assume the two copies match.

- Use list_todos for discovery, triage and inventory during reconciliation. Support source, status, priority and group filters. Distinguish filtered total from page count.
- Use get_work_queue for /agendo and “what’s next”. statusCounts covers all filtered statuses; activeTotal covers only active work. Follow each tool’s own cursor when more rows are needed; never mix cursors or infer global totals from one page.
- Keep get_todo_context as the first read for a known ID. Reuse its dependency relations, resume data, recent log and revision. Request full Markdown only when custom sections matter. Use create_todo with a stable retry key for new regular pending work. Retain the single-purpose status, priority, group and criterion tools where appropriate.
- Use update_todos for guarded criteria, Work Log, Resume Context and completion changes. Reserve direct edits for unsupported content or genuine tool unavailability. Do not turn a rejected write into a manual override.
- Route explicit scanner imports to import_scanning with source and optional workspaceFolder only. Explain the extension bridge, unsupported manual roots, and how to report configuration, authentication or editor failures. Reading existing findings must never trigger an import.

**2. Resolve conflicting instructions before splitting the file.** Lines 111–120 both select and forbid the first registered root. Honor explicit target/context, use an unambiguous active or sole root, and clarify conflicts before lookup or mutation. Use absolute selectors for duplicate labels. Lines 172–227 must apply missing configuration defaults inside the resolved root, never redirect a custom or manual root to docs/todos. Lines 360–369, 509–511 and 576–583 disagree on ready: approval alone is not evidence of implementation. Create pending; use in-progress for work underway, ready for implemented work awaiting confirmation, completed for verified work. Update reopening, triage, cancellation and completion examples accordingly. Lines 530–539 and 778–805 use root-only shell shortcuts. Replace or clearly isolate them as fallback and cover regular plus all three scanner sources, including configured state folders.

**3. Load specialized guidance on demand.** Aim for roughly 200–300 lines in SKILL.md, prioritizing correctness over a hard limit. Keep activation, root selection, execution rules, routing, lifecycle, next-work policy and links with explicit “read when” conditions. Move detail into references/{filesystem-fallback,workspace-roots,scanner-workflows,diagnostics,sessions,canvas}.md as appropriate. Retain reconcile.md, subagent-workflow.md and assets/todo-template.md. Verify packaging and installation include nested files. Preserve standalone ID allocation, ignored-directory discovery, filename/frontmatter/folder synchronization, stable asset locations, scanner evidence boundaries, session disablement and diagnostic uncertainty.

**4. Lead with an execution contract.** Resolve root, prefer supported MCP operations, read before changing existing work, check blockers before implementation, record meaningful progress, require evidence for criteria and completion, preserve concurrent edits, and require explicit requests for commits, pushes or PRs. Distinguish requests to track work from requests to implement it.

**5. Define a reproducible recommendation policy.** Respect explicit user filters. Among unblocked candidates prefer in-progress, then ready, then pending; within a state rank p1 before p2 before p3, then greater dependency impact (define a measurable tie-break such as active direct dependents), then stable full-ID order. Explain the choice and next action. Exclude parked and terminal items from recommendations while retaining their status counts. A nonempty dependency list can be satisfied: completed and cancelled are terminal, but reassess assumptions about cancelled deliverables. If all work is blocked, report blockers instead of proposing blocked work.

**6. Explain guarded completion.** For explicit IDs use expectedRevision from context (content hash and path), desired criterion states and an idempotent log append. Use dryRun when useful. Inspect every item result; one failure does not undo successes. On stale_revision reread, reconcile and retry only if still appropriate. After an uncertain write verify before retrying. Do not toggle importer-managed rows or infer scanner clearance from tests or an empty IDE snapshot. Open or unknown findings prevent completion. If implementation is finished but verification unavailable, leave ready and record the missing check.

**7. Improve activation.** Lead the frontmatter description with persistent project tracking and user verbs: create, triage, prioritize, resume, complete, audit, find next work, capture and recap. Name CodeQL, SonarQube and FOSSA. Distinguish these requests from ephemeral task lists and application todo entities.

**8. Prevent drift.** Inspect src/test/skillBundledUpdate.test.ts and the actual tool registrations, lifecycle and scanner definitions before choosing assertions. Check meaningful contracts and packaged relative links rather than snapshotting prose. Verify the intended bundled skill version/update policy rather than assuming extension and skill versions must always match.

### Suggested delivery order

Correct routing and inconsistent examples first. Extract references and verify a clean installation and upgrade. Then run focused regression checks and exercise representative requests against disposable fixtures with and without MCP. Record commands, observed outcomes and remaining limitations in the Work Log. Scope is skill content, distribution where needed, and tests; the proposed ranking is agent guidance, not a request to change server ordering.

## Acceptance Criteria

- [x] Treat standalone operation as a first-class workflow. The detailed filesystem guidance exists because agents repeatedly mistook gitignored todos for missing work. Verify both the default ignored layout and this project's intentionally tracked `gitignored: false` layout without changing either policy.

- [x] Frontmatter describes persistent Agendo use cases, session operations and all three scanner sources; the entry point distinguishes tracking from implementation.
- [x] The opening execution rules cover root selection, reads before edits, dependency checks, evidence, progress logging, concurrency and explicit Git authorization.
- [x] The routing table covers list_todos, get_work_queue, update_todos and import_scanning alongside existing tools; no normal workflow prescribes shell edits for supported operations.
- [x] An explicit create request uses create_todo with a retry key and produces one pending todo. A known-ID request obtains context without a redundant dependency query.
- [x] Two roots containing 005 cannot cause a first-root guess. A custom or manual root missing its config remains selected; duplicate labels use exact paths.
- [x] All lifecycle examples use the same six statuses. Approval alone never sets ready, and an unverified implementation cannot be marked completed.
- [x] A mixed, paginated fixture yields correct status totals and active counts across regular, cql-, sq- and fossa- items. Listing and queue cursors stay separate.
- [x] Next-work examples demonstrate state, priority, dependency-impact and ID tie-breaks, satisfied dependencies, cancellation reassessment, and an all-blocked result.
- [x] Guarded update examples show a stale revision and a partial batch failure; successful writes are preserved and retries cannot duplicate log entries.
- [x] Scanner guidance distinguishes human criteria from managed findings, prevents completion with open or unknown findings, and treats unconfirmed empty IDE diagnostics as inconclusive.
- [x] Only an explicit import invokes import_scanning; the guide names accepted inputs and reports unsupported manual roots or bridge errors without switching roots.
- [x] The concise main guide links to task-specific references with clear loading conditions. Reconciliation, delegation, canvas, session and template guidance remain reachable.
- [x] Standalone walkthrough covers ignored roots, custom status folders, scanner-aware discovery, unique IDs, synchronized moves and stable assets. Disabled sessions cannot be bypassed via file fallback.
- [x] Fresh installation and bundled update checks confirm all referenced files are shipped and relative links resolve from the installed skill.
- [x] Automated checks cover documented MCP names, lifecycle states, source/prefix mappings, relative links and the intended skill version policy without pinning exact prose.
- [x] Work Log records focused test commands and results plus representative MCP and standalone walkthroughs, including any unverified scenarios.

## Resume Context


**Current state:** Overview and final review checklist for the Agendo skill review group. Implementation is tracked in #096–#106.

**Next step:** Start with #096 (MCP routing). Use the Work Log index to review each follow-up’s evidence against this checklist.

## Work Log

### 2026-12-16 - Todo Created

**By:** Agendo MCP create_todo

**Actions:**

- Created todo 095 through the MCP create_todo operation



### 2026-12-16T21:03:51.392Z

Split implementation into 11 independently verifiable todos. Use #095 for final review rather than duplicating their work.

- #096 MCP tool routing and fallback
- #097 Root selection and configuration defaults
- #098 Lifecycle and file transitions
- #099 Scanner-inclusive discovery and pagination
- #100 Next-work ranking and blockers
- #101 Revision-safe updates and completion
- #102 Scanner imports and IDE evidence
- #103 Execution contract and request boundaries
- #104 Activation and frontmatter
- #105 On-demand references and installation
- #106 Regression checks and version policy

req:095-review-index-20261216


### 2026-12-16T21:24:44.822Z

2026-12-16 integration review: resources/skill/SKILL.md is now 99 lines (baseline was 851); references preserve filesystem, scanner/diagnostics, session/canvas, reconciliation, delegation and template guidance. Updated MCP routing, lifecycle and ranking examples; fixed stale {complete} placeholders and the >=1000 ID discovery pattern. Tests: npm test → 824 passing, 1 pending, exit 0; npx tsc -p ./ passed; npm run validate:assets passed; git diff --check passed; source-contract and installed-link tests passed. Disposable ignored/visible fixtures found 10 todos across six statuses and regular/scanner IDs, with next regular ID 043. Marked only criteria directly evidenced by docs/code/tests. Remaining unverified: full two-root and manual/partial-host walkthroughs, full MCP-vs-filesystem mixed pagination parity, source-update mismatch behavioral test, obsolete installed-file cleanup, and specific real transition simulations. Reviewer also flagged pruning removed payload files; not implemented.

req:review-20261216-095


### 2026-12-16T21:36:36.194Z

2026-12-16 continuation: Added recursive installed payload inventory and pruning of previously managed files no longer present in the bundled/source payload, while preserving unrelated user files. Added fetch injection for tests, rejects source metadata whose version differs from the bundled skill before fetching/writing payload, writes source metadata last, and recognizes file|symlink entries. Tests: matching-version source update fetches nested references; mismatched source version preserves existing installed files; stale tracked file is removed while unrelated note remains; negative link fixture fails as intended. Standalone temp Git fixtures: ignored absent-config root confirmed by git check-ignore and visible gitignored:false root with custom state folders confirmed tracked; both enumerated 9 todos (P2/IP2/R2/B1/C1/X1) and next regular ID 043. Full runs: npx tsc -p ./ passes; npm test → 828 passing, 1 pending, exit 0; npm run validate:assets passes; git diff --check passes. Still unverified: actual empty workspace-search simulation, duplicate-root MCP routing, and mixed paginated MCP/fallback parity.

req:review-cont-095-20261216


### 2026-12-16T21:48:36.390Z

2026-12-16 execution evidence: `node --test resources/mcp/test/multiRoot.test.mjs resources/mcp/test/todoQuery.test.mjs` passed 23/23 after adding exact duplicate-label roots containing ID 005 and a mixed 9-item paginated fixture (regular + cql-/sq-/fossa-, all six statuses, custom folders). The latter confirmed list_todos total/count and get_work_queue filteredTotal/activeTotal/statusCounts across pages. `node --test --test-name-pattern='isolates per-item failures' resources/mcp/test/updateTodos.test.mjs` passed; its mixed batch preserves one applied update and reports stale_revision plus update_failed, with disk state verified. `node --test --test-name-pattern='Completion and reopening preserve' resources/canvas/agendo-work-session/test/canvas.test.mjs` passed; regular and SonarQube items complete/reopen without duplicate filename tokens and retain source/assets. Together with prior direct Git fixtures (ignored/default and visible/custom roots, including an explicitly empty simulated search index), evidence is recorded; actual model-host prompt behavior remains untested.

req:verify-mcp-workflows-095-20261216


### 2026-12-16T21:55:18.142Z

Final integrated verification: `npm test` passed 836 with 1 pending (UI E2E gated on AGENDO_UI_E2E); `node --test resources/mcp/test/*.test.mjs resources/canvas/agendo-work-session/test/*.test.mjs` passed 635/635; `npm run validate:assets` passed; `git diff --check` passed. Focused checks additionally covered mismatched/malformed skill source versions, nested source references, update failure atomicity, manifest self-healing/pruning, broken links, duplicate-root ID 005, mixed paginated all-status scanner inventory, update_todos per-item failures, regular/scanner completion+reopen, and ignored/visible standalone roots.

req:final-validation-20261216-095-106


### 2026-12-16T21:55:49.998Z

Guarded completion: every acceptance criterion is checked and validated. Final: npm test 836 passing/1 pending (exit 0); MCP+canvas node tests 635/635; validate:assets and git diff --check passed. Evidence and residual host-specific limitation are in the Work Log.

req:complete-095-20261216
