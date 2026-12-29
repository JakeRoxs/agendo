---
name: agendo
description: >-
  Manage persistent Agendo project todos, dependencies, priorities, acceptance
  criteria, work logs, and session notes. Use to create, triage, prioritize,
  resume, complete, audit, or find next work; capture or recap sessions; and
  handle imported CodeQL, SonarQube, and FOSSA findings. Prefer connected
  Agendo MCP tools for supported operations; standalone filesystem workflows
  are first-class and required when MCP is unavailable or incomplete.
argument-hint: "[todo operation]"
category: tracking
user-invocable: true
version: 1.11.3
---

# Agendo — Persistent Project Todo Tracking

Agendo stores project work as Markdown todos in a configured root. It is distinct from application todo records and ephemeral session task lists.

Use this skill for requests to create, triage, prioritize, resume, complete, audit, or find work; manage dependencies and groups; track scanner findings; and capture or recap Agendo sessions. Do not turn an implementation request into a tracking-only response: interpret the user's requested action.

## Execution contract

1. Resolve the target workspace folder and todo root before lookup, ID resolution, dependency checks, imports, summaries, or writes. Explicit file/task context owns its root. Honor explicit selection. If multiple roots remain plausible, ask; never guess by registration order or search a sibling root.
2. Read current context before modifying an existing todo. Check actual unresolved dependencies before starting blocked work.
3. Prefer connected Agendo MCP for each operation it supports. This is a convenience, not a prerequisite: filesystem workflows are first-class. If MCP is absent, unreachable, or lacks an operation, use the standalone procedure in [references/standalone-workflows.md](./references/standalone-workflows.md). Never interpret an empty search/glob result as proof that an ignored root is empty.
4. Record meaningful progress in Resume Context and Work Log. Mark criteria only with evidence; mark work completed only after verification. Preserve concurrent edits and verify uncertain writes before retrying.
5. Do not commit, push, or create a PR unless explicitly requested.
6. Do not put Agendo todo IDs or references to specific todo numbers in source-code comments or other code files. Keep tracking references in todo records, work logs, or review context instead.

## Agendo developer mode (opt-in)

Developer mode is per-session and opt-in. Without an explicit opt-in prompt the requested task proceeds normally and no feedback report is produced; the opt-in is not stored and applies only to the session in which it was pasted.

When a session includes the Agendo developer-mode opt-in prompt, the agent performs the requested task normally and then appends an **Agendo friction report** with these rules:

- At most three actionable findings. Each names the Agendo tool, skill instruction, or integration involved, describes what happened and its impact, and suggests a specific improvement.
- Separate observations from hypotheses. Distinguish host limitations (e.g., an unavailable MCP bridge, missing editor diagnostics) from Agendo behavior.
- State explicitly when no noteworthy friction was observed.
- No credentials, raw prompts, or full tool results.
- The report stays in the conversation. No telemetry, issue filing, or todo creation.

Copyable opt-in prompt (paste once per session):

```
Agendo developer mode. Complete this task normally. Then append an Agendo friction report with at most three actionable findings about the Agendo tools, skill instructions, or integrations used. For each finding, name the tool, skill instruction, or integration; describe what happened and its impact; and suggest a specific improvement. Separate observations from hypotheses and distinguish host limitations from Agendo behavior. State explicitly if no noteworthy friction was observed. Do not include credentials, raw prompts, or full tool results. Keep the report in this conversation only; no telemetry, issue filing, or todo creation.
```

## Resolve the root before every operation

A workspace folder is not itself a todo root. For workspace folders, resolve folder-scoped `agendo.root` relative to that folder (default `docs/todos`). A registered manual root is already the root directory; it has no folder-scoped `agendo.root`. Read `.agendo-config.json` directly from the resolved root. Missing keys use defaults in place and must not redirect an already selected custom/manual root. If the selected root is missing, unreadable, or unexpectedly empty, report that fact; do not silently initialize another root.

Workspace search indexes and glob tools commonly exclude ignored directories. The default `gitignored` setting is `true`. When true, list actual directories directly even if search returns no results. Never create a new series or choose the next ID from empty indexed results. Follow [the standalone guide](./references/standalone-workflows.md) for config, direct listings, duplicate-root guards, ID allocation, and filesystem writes. `gitignored: false` means the root is intentionally visible to workspace discovery; it does not require every file to already be Git-tracked. This repository uses `gitignored: false` intentionally. Direct directory listing remains the reliable fallback for empty or uncertain results.

In multi-root workspaces, use owning file/task context, explicit selection, or an unambiguous active/sole root. If ambiguous, ask before reading or writing. Use an exact absolute `workspaceFolder` when labels collide. IDs, dependencies, groups and sequences are isolated per root. Diagnostic routing has separate `bridgeId` and open-folder selectors; see [diagnostics](./references/diagnostics.md).

## MCP operation routing

Discover available Agendo tools in the current host; prefixes may be added. Use each available tool independently, then use filesystem procedures only for unsupported operations or unavailable tools.

- **Full MCP host:** use the preferred operation in the table for each request.
- **Partial host:** use whichever relevant operations exist; route only unsupported operations to the standalone procedure. One missing tool does not disable other MCP tools.
- **Absent or unreachable MCP:** go directly to the standalone procedure, resolve the root and read its config by path, then enumerate directories. Do not search first or infer emptiness from an index.

| Intent | Preferred operation | Guidance |
|---|---|---|
| Read a known todo | `get_todo_context` | Use the full ID including `cql-`, `sq-`, or `fossa-`; it includes dependencies, resume context, recent logs, and revision. Request more log history or full Markdown only if needed. |
| Inventory, filters, triage | `list_todos` | Use source/status/priority/group filters and its own cursor. `total` is filtered across pages; `count` is this page. |
| Summary and next work | `get_work_queue` | Use queue counts and blockers; its cursor is not interchangeable with `list_todos`. Its status filter accepts only active states (`pending`, `in-progress`, `ready`), although `statusCounts` includes every status. Ranking policy below applies to recommendations. |
| Create a todo | `create_todo` | Creates a canonical pending todo and allocates its ID. Supply a stable `idempotencyKey` for retry-safe creation. |
| Update progress, criteria, or verified completion | `update_todos` | Read context first; use the returned expected revision. Inspect every per-item outcome. See [guarded updates](./references/standalone-workflows.md#guarded-mcp-updates). |
| One status, priority, group, or criterion change | `set_status`, `set_priority`, `set_group`, `toggle_criterion` | Use only when the requested operation is supported and the transition is justified. Verify result. |
| Explicit scanner refresh/import | `import_scanning` | Only on explicit request to import/refresh; accepts source and optional workspace selector. Listing/read does not import. See [scanner workflows](./references/scanner-workflows.md). |
| Session capture, recap, archive | `capture_session`, `get_session`, `list_sessions`, `archive_sessions` | Check `sessionsEnabled`; follow [session guide](./references/sessions-and-canvas.md). |
| Group/dependency queries | `list_groups`, `list_group_members`, `get_dependencies` | Context already contains relations for a known todo; avoid an immediate duplicate query. |
| File path only | `get_todo_file` | Use only when path is all that is needed. |

Use filesystem fallback only if the relevant MCP operation is missing or cannot reach Agendo. Do not bypass a validation error, ambiguous-root error, revision conflict, or rejected operation by editing files behind the server's back. For manual editing, follow the exact fallback and verification rules in the standalone guide.

## Lifecycle and work boundaries

- `pending`: captured, not yet started or triaged
- `in-progress`: actively being worked
- `ready`: implementation is believed complete and awaits confirmation/verification; approval alone is not enough
- `backlogged`: still open, deliberately deprioritized
- `completed`: finished and verified
- `cancelled`: abandoned or superseded; dependent work needs reassessment

Create new work as `pending`, including approved but unstarted work. Move to `in-progress` when work begins; use `ready` only after implementation awaits verification. The ready transition is blocked until dependencies resolve uniquely to terminal todos. Do not complete unverified work. Backlogged and terminal work are excluded from active recommendations. Every filesystem transition synchronizes filename status/priority, frontmatter mirrors, and configured folder. Scanner todos remain in their source root. Full fallback workflows and filename examples are in [standalone workflows](./references/standalone-workflows.md).

A request to track work creates a todo. A request to implement work means implement it; use a todo only if requested or the work warrants durable tracking. An explicit create request takes precedence over the trivial-work heuristic. Status-only queries and reconciliation do not silently change todo state.

## Summaries and choosing next work

`/agendo` without an argument gives a concise summary (under 15 lines): counts for all six statuses, pending items needing triage, active work and next steps, and blocked work. Include regular and scanner todos. Distinguish totals from returned page sizes and disclose when a listing is partial.

For “what's next,” honor user filters, inspect all relevant pages/sources, and exclude blocked, backlogged, completed, and cancelled candidates. Among unblocked work, rank `in-progress`, then `ready`, then `pending`; within a state rank p1, p2, p3; then more active direct dependents; then stable full-ID order. Explain why the winner and its next action were selected. A nonempty dependency list may be satisfied: completed and cancelled are terminal for graph purposes, but cancellation means the deliverable may be absent and must be reassessed. If all candidates are blocked, report blockers rather than recommending blocked work. This is agent guidance, not a claim about server sorting.

Example: unblocked `042-in-progress-p3` outranks `003-pending-p1` because lifecycle state is the first tie-break. If both are pending, a p1 outranks p2/p3; among same-state/same-priority items, prefer the one with more active direct dependents, then lower stable full ID. Continue pagination before selecting: a later-page p1 can outrank a first-page p2. If every candidate is blocked, summarize the blockers and do not call a blocked item “next.”

## Detailed procedures (load only when relevant)

- [Standalone files, ignored roots, ID allocation, lifecycle transitions, dependencies, guarded updates](./references/standalone-workflows.md) — read whenever MCP is unavailable/incomplete or you need direct file operations
- [Scanner imports and evidence](./references/scanner-workflows.md) — read for scanner todos, imports, or findings
- [SonarQube IDE diagnostics](./references/diagnostics.md) — read only when checking editor-published diagnostics
- [Sessions and work-session canvas](./references/sessions-and-canvas.md) — read for session or canvas operations
- [Todo template](./assets/todo-template.md) — use as a starting point for standalone todo creation
- [Reconciliation procedure](./reconcile.md) — required for reconcile/audit/clean-up requests
- [Subagent workflow](./subagent-workflow.md) — read only when delegating through a supported host workflow

## Argument handling

Treat text after `/agendo` as the request. Extract operation and IDs; use supplied details without asking the user to repeat them. If priority is unspecified, use p2; use p1 only when urgency/criticality is stated. If `/agendo` has no argument, show the summary above instead of asking what the user wants.

Examples:

- `/agendo create a todo investigating the login bug` → create a pending todo with the supplied context
- `/agendo what's next` → summarize unblocked recommendations using the ranking policy
- `/agendo triage pending work` → list pending todos, including scanner todos, and review them without treating approval alone as implementation
- `/agendo resume sq-042` → resolve the full ID in the selected root, read its scanner evidence, blockers, Resume Context and latest Work Log
- `/agendo complete 005` → read current context, verify evidence and criteria, then perform a guarded completion if eligible
- `/agendo audit all todos` → follow the full repository reconciliation procedure
- `/agendo recap session for 005` → locate and recap the matching session, checking linked todo context
