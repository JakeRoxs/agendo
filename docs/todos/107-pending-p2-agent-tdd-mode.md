---
status: pending
priority: p2
issue_id: "107"
tags: [agent, tdd, acceptance-criteria, mcp, skill, sessions]
dependencies: ["090"]
---

# Add Configurable TDD Guidance for Agents

## Problem Statement

Agendo tasks already carry acceptance criteria, but agents do not have a consistent,
user-configurable workflow for turning those criteria into behavioral tests or recording
test-driven development progress. An optional TDD mode could make implementation more
verifiable while preserving existing agent behavior for users who do not opt in.

## Findings

- Todo acceptance criteria are already available in MCP through `get_todo` and the compact
  `get_todo_context`/work-queue context. They are human checklist text, not executable
  specifications or a mapping to test cases.
- The bundled skill already links detailed procedures under `resources/skill/references/`,
  so a TDD reference can follow an established on-demand pattern.
- There is no existing agent-behavior preference API. `src/configuration.ts` has settings
  entries for Agendo features, but none under `agent.*`; MCP currently exposes no general
  effective-settings tool. `agendo.mcp.resultFormat` is a narrow precedent that reads a
  projected `result-format` file.
- `.agendo-config.json` currently projects root/folder/gitignore/session options, not
  agent-behavior preferences (`src/todos/configService.ts`). The proposed design is a
  workspace-level preference projected to each selected todo root for MCP and standalone access.
- The existing work-session canvas is a dashboard, not the durable progress store. Durable
  progress can be written to a todo's `Work Log` and `Resume Context`; session capture/recap
  is a separate existing MCP feature (todo 084) and is not automatically linked to TDD state.
- Todo 090 is in progress. Its shared catalog and catalog-driven runtime validation are staged,
  but the board-settings adapter and remaining cross-surface parity work are not complete. Todo
  088 covers report-only developer friction and may touch adjacent skill/MCP surfaces, but does
  not define agent preferences.

## Recommended Action

Keep `agendo.agent.tddMode` as a proposal, not an established setting contract. Triage its
scope as workspace-level, matching the user's stated baseline for eventual task overrides.
Coordinate its setting definition, default, and manifest/UI parity with todo 090's shared
settings work before implementation. Define `disabled` as the default, `recommended` as
advisory, and `strict` as requiring agents to follow Red-Green-Refactor for applicable
implementation tasks, with documented exceptions. Strict is agent guidance; Agendo does not
currently execute tests or independently enforce TDD/completion gates.

Project the workspace preference into the selected todo root's `.agendo-config.json`, which
the standalone skill and MCP already read for session settings. Expose the effective value
through MCP (prefer a focused agent-preferences tool over overloading todo context) and keep
the direct config-file read as the skill fallback. Keep the main bundled skill concise and
load a dedicated TDD reference only when the effective mode and task make it appropriate.
Acceptance criteria should seed candidate tests, not be treated as test specifications; the
agent must check that each candidate is observable, relevant, and correctly scoped.

Record TDD phase, outcomes, latest validation, and next step in the todo's `Work Log` and
`Resume Context`, the durable source reopened by the work-session canvas. Use session capture
only as an optional summary, not as the source of truth: `capture_session` creates a separate
note and does not update the todo. Per-task mode overrides are a later extension, not required
initially.

## Acceptance Criteria

- [ ] Add `agendo.agent.tddMode` with `disabled` (default), `recommended`, and `strict`
      values, validation, and settings UI/manifest coverage consistent with existing agent
      configuration.
- [ ] Preserve current behavior when disabled; define recommended behavior as advisory and
      strict behavior as a required agent workflow for applicable implementation tasks, with
      documented exceptions. State explicitly that Agendo does not enforce execution or block
      completion based on TDD results.
- [ ] Expose effective TDD/development preferences through MCP and provide a documented
      `.agendo-config.json` fallback for agents without that MCP capability; project the
      workspace setting to the selected todo root and expose it through a focused MCP tool.
- [ ] Keep the main skill context lightweight and add an on-demand TDD reference describing
      applicability, Red-Green-Refactor, acceptance-criteria-to-test derivation, and exceptions.
- [ ] Direct agents to derive initial behavioral tests from applicable task acceptance criteria,
      verify meaningful expected Red failures before implementation, and check each criterion
      against observable behavior.
- [ ] Record TDD phase/status, test outcomes, validation summary, and the next concrete step in
      the todo's Work Log/Resume Context so another agent can reliably resume interrupted work;
      treat session capture as optional summary only.
- [ ] Include safeguards: do not weaken assertions merely to pass; do not count unrelated
      configuration/dependency failures as a successful Red phase; verify tests exercise
      observable behavior; document changed expectations; reproduce reported bugs with
      regression tests when practical; distinguish skipped from passing tests; and avoid
      meaningless coverage-only assertions.
- [ ] Add tests for setting validation/defaults, preference retrieval/fallback, session progress
      persistence/recovery, and skill guidance as applicable; run the relevant extension,
      MCP/shared, and asset validation checks.

## Resume Context

**Current state:** Proposed from the user’s feature outline; implementation has not started. The
settings dependency (todo 090) has a catalog and catalog-driven validation in progress, but its
remaining cross-surface settings adapter is not complete.

**Next step:** Coordinate the preference catalog and projection with todo 090. After that
dependency is complete, implement the workspace setting and MCP/file projection, coordinating
overlapping skill/MCP surfaces with todo 088.

## Work Log

### 2026-12-21 - Todo Created

**By:** Agent

**Actions:**

- Recorded the configurable TDD mode, acceptance-criteria integration, on-demand skill
  reference, resumable progress, and safeguards as one feature proposal.
- Kept per-task overrides explicitly deferred.

**Learnings:**

- MCP already exposes criteria, but they are human checklists rather than test specifications.
- No generic agent preference retrieval exists. The canvas is not the durable store for
  resumable TDD progress; todo markdown and session capture are distinct mechanisms.

### 2026-12-22 - Architecture triage

**By:** Agent

**Actions:**

- Inspected `src/configuration.ts`, `src/todos/configService.ts`,
  `resources/mcp/server.mjs`, `resources/mcp/result-format.mjs`, `resources/skill/SKILL.md`,
  and the related todos 084, 088, and 090.
- Clarified that acceptance criteria are available through existing MCP todo-context tools,
  on-demand skill references are already supported, and no general preference API exists.
- Reframed "work-session progress" as a design decision between todo Work Log/Resume Context
  and separately linked session capture; selected the todo as source of truth because the
  canvas opens that Markdown while `capture_session` creates a separate immutable note.
- Recommended workspace scope and root projection for MCP/standalone access, with strict mode
  explicitly treated as agent guidance rather than a runtime enforcement gate.

**Learnings:**

- Todo 090's shared settings catalog is now present and runtime consumers use it for board
  keys/defaults/enum domains and simple settings validation. The remaining adapter and
  cross-surface parity work still needs completion before this setting is added.
- Todo 088 is adjacent but report-only; coordinate shared skill/MCP surfaces without assuming
  its developer-feedback feature supplies preference infrastructure.
- The original 091 collides with an existing completed todo. The TDD todo was reassigned to
  107, the next available regular ID after scanning all lifecycle folders.
