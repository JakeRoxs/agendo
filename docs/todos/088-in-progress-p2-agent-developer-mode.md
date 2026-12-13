---
status: in-progress
priority: p2
issue_id: "088"
tags: [agent, developer-experience, mcp, skill]
dependencies: []
---

# Add opt-in Agendo Developer Mode for agent testing

## Problem Statement

When testing Agendo with an agent, the developer has to inspect the interaction manually to spot confusing skill instructions, unclear MCP errors, unnecessary retries, or missing capabilities. The agent should surface actionable friction from the work it just performed, without adding noise to normal use.

## Recommended Action

Start with a report-only, per-session opt-in documented in the bundled Agendo skill. Provide a copyable prompt that asks the agent to perform the requested task normally and then report friction across the Agendo surfaces it used. Use real test reports to decide which MCP diagnostics would help and whether a persistent toggle in Settings and About is warranted.

Possible MCP follow-up: attach concise, opt-in context about root selection, rejection reasons and corrective inputs, or response truncation. External stdio clients need their own explicit opt-in; do not assume a VS Code toggle reaches them. Preserve the default MCP response contract and do not expose raw arguments, todo contents, or secrets.

## Acceptance Criteria

- [ ] Document a copyable per-session opt-in in the bundled Agendo skill. With no opt-in, the task proceeds normally and no feedback report is added.
- [ ] At the end of an opted-in task, report at most three actionable findings. Each names the Agendo tool, skill instruction, or integration involved; describes what happened and its impact; and suggests a specific improvement.
- [ ] Separate observations from hypotheses, distinguish host limitations from Agendo behavior, and say when no noteworthy friction was observed. Do not include credentials, raw prompts, or full tool results.
- [ ] Verify the behavior in a real agent session with the mode off and on, including a clean run and a run with friction. Use those results to record which MCP diagnostics, if any, should be pursued separately.
- [ ] Keep reporting local to the conversation. No automatic telemetry, issue filing, or todo creation.

## Resume Context

**Current state:** The report-only first iteration is agreed; implementation has not started.

**Next step:** Draft the copyable opt-in prompt in `resources/skill/SKILL.md` and test it against a normal Agendo workflow and one that requires clarification or a retry.

## Work Log

### 2026-12-12 - Triaged and approved

**By:** Agent

**Actions:**

- Approved at P2; moved to in-progress. Kept the scope as the report-only skill iteration first; MCP diagnostics are deferred until real test reports justify them.

**Learnings:**

- The friction report is the user-facing feature; MCP diagnostics are implementation detail driven by observed reports, not the reverse.
