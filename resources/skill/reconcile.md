# Reconciling / Auditing Todos

Use this workflow when asked to reconcile, audit, "clean up," or re-check todos against the current
codebase — that is, when todos may be stale relative to the actual implementation.

Reconciliation compares each todo's recorded intent (problem, acceptance criteria, Resume Context)
against the repository *as it stands now* and produces **reviewable recommendations**. It does not
silently rewrite history.

Everything in this file inherits the conventions in [SKILL.md](./SKILL.md): the `{root}` and state
folder placeholders, the filename/frontmatter/folder rules, the status lifecycle, and the
rule that filename, frontmatter, and folder always stay in sync. Resolve the `.agendo-config.json` file first, exactly as SKILL.md instructs.

## Safety first (non-negotiable)

- **Propose, don't apply.** Present recommendations and let the user decide what to apply. Never
  auto-move a file, change a status, or rewrite a todo without explicit approval.
- **Keep filename, frontmatter `status`/`priority`, and folder in sync** for any lifecycle change,
  and route every transition through the Agendo lifecycle. This is the same rule SKILL.md applies
  to every status change.
- **`completed` only with verified acceptance criteria.** Recommend `completed` only when every
  acceptance criterion is demonstrably satisfied and the work is confirmed working. If the boxes
  are stale, include checking them in the proposed update before the status transition.
- **`ready` when implemented but unconfirmed.** Recommend `ready` when the implementation appears
  done but has not been confirmed to work.
- **Backlog is a user decision; cancellation requires evidence.** Never recommend `backlogged`
  without a user-stated prioritization decision. Recommend `cancelled` only with an explicit,
  evidence-backed reason such as a named replacement, superseding implementation, or abandoned
  requirement; applying either transition still requires user approval.
- **Preserve history.** Never rewrite Work Log entries or historical wording to "modernize" them.
  Append a reconciliation entry instead.

## Scope and default behavior

Treat an unscoped request such as "reconcile my todos," "review all todos," or "clean up my todos"
as a request to review the **whole todo repository**. The user should not need to name every todo
or repeatedly request the next batch.

- Fully review every non-terminal todo: `pending`, `in-progress`, `ready`, and `backlogged`.
- Inventory `completed` and `cancelled` todos so they can provide dependency, replacement, and
  supersession evidence, but do not semantically re-review terminal history unless an integrity
  problem or an explicit user request points to it.
- A narrower request (one ID, active todos only, backlog only, a group, or an explicit ID range)
  limits the semantic review to that scope while retaining terminal todos as supporting evidence.
- A whole-repository request continues through all required batches automatically. Do not stop to
  ask the user to request each next batch; ask for approval only after presenting the consolidated
  recommendations, unless missing information genuinely blocks the review.

## Inventory and batching

Before reviewing code, build one stable inventory from the resolved configuration:

1. Directly list active files in `{root}` and files in `{backlog}`, `{completed}`, and `{cancelled}`.
   Also inventory `code-scanning/codeql`, `code-scanning/sonarqube`, and `code-scanning/fossa` under
   `{root}` and each source's own configured lifecycle subfolders, including when scanning imports
   are disabled.
   Follow the config discovery and `gitignored` rules in SKILL.md; never infer absence from an empty
   workspace search result.
2. Record each todo's ID, status, priority, path, dependencies, and `superseded_by` value.
3. Sort the semantic-review queue by namespace and numeric issue ID, retaining full prefixed scanner
   IDs such as `cql-001`. Freeze that ordered ID manifest for the run
   so moves or newly created todos do not cause skipped or duplicate reviews.
4. Run the deterministic checks below across the complete inventory before semantic batches begin.

Review the full queue in one pass when context permits. If focused code evidence for every todo
would exceed the available context, split the frozen manifest into the largest practical contiguous
batches. Batch boundaries are an execution detail, not a user burden.

After each batch, retain a compact checkpoint:

```text
Scope: all non-terminal todos
Manifest: [028, 029, 030, 031, 032]
Reviewed: [028, 029]
Remaining: [030, 031, 032]
Recommendations: complete=[...]; cancelled/superseded=[...]; unchanged=[...]; investigate=[...]
```

The next batch must use `Remaining` from the checkpoint rather than rediscovering files. At the end,
verify that `Reviewed` and `Remaining` partition the original manifest, `Remaining` is empty, and
each manifest ID was reviewed exactly once. Then merge the batch findings into one report grouped
by outcome, with one subsection per todo:

- Recommend `completed`
- Recommend `cancelled` / superseded
- Keep current status
- Needs investigation

Do not create an `archive` status or folder. In this workflow, "archive old todos" means reconciling
stale non-terminal records and proposing the existing `completed` or `cancelled` lifecycle transition.

## Pass 1 — Deterministic integrity checks (no model required)

These checks catch structural problems and run entirely on file contents and folder layout.

- **Filename / frontmatter / folder sync**
  - Filename status token matches the frontmatter `status`.
  - Filename priority token matches the frontmatter `priority`.
  - Folder placement matches the status: active states in `{root}`, `backlogged` in `{backlog}`,
    `completed` in `{completed}`, `cancelled` in `{cancelled}`.
    For scanner todos, these locations are relative to their `code-scanning/{source}` root.
- **IDs**
  - No duplicate issue IDs across the root and every state subfolder.
  - IDs have at least 3 numeric digits and are unique within their namespace; scanner IDs include
    the `cql-`, `sq-`, or `fossa-` prefix and never collide with regular numeric IDs.
- **Dependencies**
  - Every ID in `dependencies:` points to a real todo that exists.
  - A todo with dependencies is correctly flagged as blocked when any dependency is not yet
    terminal (`completed` or `cancelled`).
  - If a dependency is `cancelled`, flag it: the dependency will not be delivered, so dependent work
    must be reassessed rather than left mechanically blocked.
- **Structure**
  - Required core sections are present: Problem Statement, Acceptance Criteria, Resume Context,
    Work Log.
  - Todos with substantive work should have Resume Context; skip only for trivial, self-evident items.
- **Cancelled hygiene**
  - `cancelled` todos carry the `cancelled` tag and the `> **CANCELLED**` (or
    `> **CANCELLED / SUPERSEDED by [NNN]**`) banner under the title.
  - `superseded_by` frontmatter, when present, points to a real todo.
  - Orphaned `superseded_by` references are flagged (the referenced todo does not exist).
- **Tag hygiene**
  - Tags are kebab-case (lowercase, hyphens, no spaces).
  - No duplicate tags within a single todo.
  - Tags are consistent across related todos (e.g., same feature uses same tag).
- **Stale references**
  - No other todo still references an old filename after a rename/move.
  - No dead links to other todos (references to todos that no longer exist).

## Pass 2 — Semantic review (the reconciliation value-add)

This is the part that requires understanding the codebase. Gather **focused** evidence, never the
entire workspace:

- The todo's full contents: frontmatter, Problem Statement, Acceptance Criteria, Resume Context,
  and the latest Work Log entry.
- Code paths, symbols, and tests the todo references or that implement it.
- The current state of its dependencies.
- Recent changes to the affected areas (`git log`/`git diff` on relevant paths, when available).

Then evaluate:

- Does the described problem still exist, or has it already been solved?
- Is each acceptance criterion actually implemented and satisfied in the current code?
- Has a newer change superseded this todo (making it a cancellation candidate)?
- Is the Resume Context `Current state` / `Next step` still accurate?
- Is any wording now stale relative to current naming, APIs, or architecture?

For a supersession recommendation, identify the replacement todo, implementation, or decision that
made the older todo obsolete. When another todo is the replacement, recommend both the cancellation
banner and `superseded_by: "NNN"`; never infer that relationship from age or title similarity alone.

## Presenting recommendations

Present findings as a concise report grouped by todo. For each recommendation, use a structured
format that includes the todo ID, current status, recommendation, evidence, and confidence:

```
## Reconciliation Report

### [ID] · [title] — [current status] → [recommended status] (confidence: high/medium/low)
- **What**: [brief description of recommendation]
- **Evidence**:
  - [file:path] — [one-line reason]
  - [file:path] — [one-line reason]
- **Acceptance criteria**: [X/Y satisfied] (when status change recommended)
- **Missing verification**: [what is still needed, if any]
- **Action**: [approve / defer / investigate further]
```

For each recommendation:

- The todo ID and current status.
- What is recommended (a status change, a wording/Resume Context edit, or a structural fix).
- The evidence: file paths and, where useful, line references and a one-line reason.
- Per-acceptance-criterion assessments when a status change is recommended.
- Confidence level (high: evidence is complete and unambiguous; medium: evidence suggests a conclusion but gaps exist; low: evidence is sparse or conflicting).
- Any verification that is still needed.

Example:

```
### 020 · Dependency visualization — ready → complete (confidence: high)
- **What**: All acceptance criteria satisfied; implementation verified.
- **Evidence**:
  - src/todos/todoTreeProvider.ts:49-74 — DependencyNode type and rendering implemented
  - src/test/todoModel.test.ts:615 — Regression coverage passes
  - Manual extension-host verification — dependency nodes render and navigate correctly
- **Acceptance criteria**: 5/5 satisfied
- **Missing verification**: None
- **Action**: approve status change to complete

### 032 · Todo templates — pending (confidence: medium)
- **What**: Resume Context `Next step` references a completed prerequisite; update to reflect current state.
- **Evidence**:
  - {completed}/031-completed-p3-prerequisite.md — Status is `completed`; 032 lists it as a pending dependency
- **Recommended edit**: Update Resume Context `Next step` from "wait for 031" to "begin template design"
- **Action**: approve wording update
```

Ask the user to approve each change. Apply only what is approved, using the Agendo lifecycle.

For a batched whole-repository review, present this report once after all batches are complete. Do
not ask for approval batch by batch unless the user explicitly requests incremental application.

If evidence is insufficient, say so plainly rather than guessing — list what is missing instead of
inventing a conclusion.

## Notes

- Run the deterministic pass first; its findings can inform what the semantic pass needs to
  inspect.
- Reconciliation is read-heavy: prefer targeted reads and searches over dumping large files.
- This workflow is advisory. The human (or an explicit, deliberate agent step) is the final
  authority on what changes.
