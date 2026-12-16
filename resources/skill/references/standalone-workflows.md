# Standalone filesystem workflows

Read this when Agendo MCP is unavailable, cannot reach the selected root, or does not support the requested operation. These procedures are not deprecated: many hosts omit gitignored todo files from search/glob indexes. An empty indexed result is not an empty todo root.

## Resolve root and configuration

Resolve the owning workspace folder first. In a workspace, read its folder-scoped `agendo.root` from the host API or that folder's `.vscode/settings.json`, relative to the workspace folder; default `docs/todos`. A registered manual root is its exact directory URI. Standalone use without a workspace defaults to `docs/todos`. Once a root is determined, a missing projection/config does not redirect it.

Read `{root}/.agendo-config.json` with a direct filesystem read, never workspace search/glob. Missing keys/defaults:

| Key | Default |
|---|---|
| `gitignored` | `true` |
| `sessionsEnabled` | `true` |
| `backloggedFolder` | `backlogged` |
| `cancelledFolder` | `cancelled` |
| `completedFolder` | `completed` |

A `backlog/` directory is custom; use it only if configured. Do not rename/migrate folders implicitly. If `gitignored` is true (including absent config), directly list directories (`ls`, `find`, `Get-ChildItem`, or host directory-read tool); never rely on search. If false, the root is intentionally visible to workspace discovery, so search/glob may be used, but direct enumeration remains the reliable fallback whenever results are empty or uncertain. Do not require that every todo file already be Git-tracked: visibility configuration and individual file tracking are distinct. The Agendo repository sets `gitignored: false` intentionally so its own todos are visible; other roots commonly use the default ignored layout. If listing fails, report an access error; do not reinterpret it as empty. If the selected root does not exist or is genuinely empty, confirm with the user before starting a new ID series. Never scan sibling roots.

Define `{root}`, `{backlog}`, `{cancelled}`, `{completed}` from this selected root and configured folder names. Use `{skill_dir}` for the directory containing `SKILL.md`.

## Discover and allocate IDs

Active regular files are directly in `{root}`; list each configured status folder separately. Scanner trees are separate. Assets and sessions are not todos. Regular numeric IDs are root-local and never reused. The next ID is the maximum existing regular ID across active and configured state folders plus one, zero-padded to at least three digits. Verify uniqueness immediately before writing. Do not include scanner IDs in the regular sequence. For Bash, enumerate with `find "{root}" -maxdepth 2 -type f -name '[0-9][0-9][0-9]*-*.md' -printf '%f\n'` and inspect names; for PowerShell list root and each state folder with `Get-ChildItem`. Review actual results before calculating. Do not execute a command that hides read errors or treats a missing root as zero.

For scanner discovery and their independent prefixed IDs, read [scanner workflows](./scanner-workflows.md).

The shorthand `-maxdepth 2` above covers ordinary numeric todos and their state folders only. Do not use it as scanner discovery: scanner files are deeper. List each source tree and its own configured active/state directories as described in the scanner reference.

Example direct listing on GNU/Linux:

```bash
for dir in "{root}" "{backlog}" "{cancelled}" "{completed}"; do
  if [ -d "$dir" ]; then
    printf '\n--- %s ---\n' "$dir"
    find "$dir" -maxdepth 1 -type f -name '*.md' -printf '%f\n'
  fi
done
```

Example on PowerShell:

```powershell
$directories = @("{root}", "{backlog}", "{cancelled}", "{completed}")
foreach ($directory in $directories) {
  if (Test-Path -LiteralPath $directory -PathType Container) {
    Get-ChildItem -LiteralPath $directory -File -Filter '*.md' |
      Select-Object -ExpandProperty Name
  }
}
```

These examples report missing configured state directories as empty, but do not suppress errors listing an existing directory. If an existing path cannot be read, stop and report it. Confirm the selected root itself exists; the user's confirmation is required before creating an absent root or new ID series.

After reviewing the listing and confirming the root is not empty, these commands calculate the next regular numeric ID from the root and its configured state folders. Do not run them against a different root, and do not use their result without the preceding direct listing and final collision check.

GNU/Linux Bash:

```bash
set -o pipefail
next_id=$(
  for dir in "{root}" "{backlog}" "{cancelled}" "{completed}"; do
    if [ -d "$dir" ]; then
      find "$dir" -maxdepth 1 -type f -name '[0-9]*-*.md' -printf '%f\n'
    fi
  done |
    sed -n 's/^\([0-9][0-9]*\)-.*/\1/p' |
    sort -n |
    tail -1 |
    awk 'END { if (NR == 0) printf "001"; else printf "%03d", $1 + 1 }'
)
printf 'Next regular ID: %s\n' "$next_id"
```

PowerShell:

```powershell
$ErrorActionPreference = 'Stop'
$directories = @("{root}", "{backlog}", "{cancelled}", "{completed}")
$files = foreach ($directory in $directories) {
  if (Test-Path -LiteralPath $directory -PathType Container) {
    Get-ChildItem -LiteralPath $directory -File -Filter '*.md'
  }
}
$ids = foreach ($file in $files) {
  if ($file.Name -match '^(\d+)-') { [long]$Matches[1] }
}
$maximum = ($ids | Measure-Object -Maximum).Maximum
if ($null -eq $maximum) { $maximum = 0 }
'{0:D3}' -f ($maximum + 1)
```

If there are no regular numeric IDs but the root already contains scanner todos, `001` is the next regular ID because scanner sequences are independent. The empty-root confirmation is based on the entire selected root, not merely the regular-todo listing.

## File format, states and locations

Filename: `{id}-{status}-{priority}-{description}.md`. YAML `status` and `priority` mirror filename tokens; folder mirrors status. Keep all three synchronized on every transition.

| Status | Meaning | Location |
|---|---|---|
| `pending` | Captured, not started/triaged | `{root}` |
| `in-progress` | Actively worked | `{root}` |
| `ready` | Implemented, awaiting verification | `{root}` |
| `backlogged` | Open, deprioritized | `{backlog}` |
| `completed` | Finished and verified | `{completed}` |
| `cancelled` | Abandoned/superseded | `{cancelled}` |

Create as pending, including approved but unstarted work. When implementation starts, use in-progress. Move to ready only when implementation awaits verification; never use ready to mean merely approved. Completion requires checked human criteria and evidence of working behavior. Cancellation satisfies a dependency graph mechanically but does not deliver the work; reassess dependents.

Required sections: Problem Statement, Acceptance Criteria, Resume Context (Current state and Next step), Work Log. Add Findings/Proposed Solutions/Recommended Action when investigation or triage warrants; do not manufacture options for straightforward work. External tracker `key` is optional and omitted when absent. Use [the template](../assets/todo-template.md).

Regular examples:

```text
001-pending-p2-investigate-login.md
002-in-progress-p1-fix-login.md
003-ready-p2-verify-login-fix.md
004-completed-p2-document-login.md
005-cancelled-p2-superseded-by-006.md
006-backlogged-p3-polish-login.md
```

## Create

When MCP `create_todo` is unavailable:

1. Confirm selected root and config; directly list it and all configured state folders before choosing an ID.
2. If root is absent/empty, confirm with the user before creating the root or series. Do not infer emptiness from glob/search.
3. Calculate next root-local regular ID and recheck collision.
4. Copy the template to `{root}/{id}-pending-{priority}-{description}.md`; fill core sections, tags, supplied context, and an initial Work Log. Create the file exclusively; on collision, relist and allocate again rather than overwrite.
5. Verify YAML, filename, `issue_id`, status, and unique ID. User approval does not change initial pending status.

Do not perform filesystem fallback for create if MCP is available and succeeds. On uncertain MCP outcome, query current state before retrying.

## Progress and transitions

At work start, read status, priority, dependencies, Resume Context and latest Work Log; verify dependency state and inspect relevant code. A concise Resume Context contains only:

```markdown
## Resume Context
**Current state:** What is true now.
**Next step:** One concrete actionable step.
```

Append a dated Work Log with actor, actions, changed paths, commands, tests/results, and learnings. Resume Context is current state, not a duplicate log. Before pausing/handoff, update both.

Fallback transition: verify current state, ensure the configured target folder exists under the selected root (create it there if needed), rename/move to the correct filename and configured folder, edit frontmatter to match, then reread both path and content. Never redirect to another root when a state folder is absent. For backlog, retain assets in place. For cancellation, add a cancellation tag and contextual banner; if superseded, record the target ID. Reopen only after moving back to root with a new status and removing stale banner. For completion, require ready status, verified acceptance criteria and final log entry, then move to configured completed folder. After completion, inspect active dependents.

Keep assets under `{root}/assets/{id}/`; scanner assets use their source root and full prefixed ID. Assets remain in place across status moves. Check ignore policy before putting local-only files there. Never put secrets in todo files, logs or assets.

If an edit command fails, returns an uncertain result or appears to have made no change, read the file and inspect the current directory state before retrying. After a rename, locate and read the destination rather than assuming the old path still exists. Never repeat the same patch blindly or overwrite content changed by another actor.

## Dependencies

`dependencies: ["002", "sq-003"]` lists blockers; IDs must resolve uniquely in this root. Missing, ambiguous/duplicate, or nonterminal dependencies block ready transitions. Read actual referenced todos, not only text matching. Unblocked means no dependency remains nonterminal; an empty list is not the only eligible case. Completed and cancelled are graph-terminal, but cancelled prerequisites require reassessing whether the dependent work still makes sense. Dependencies do not cross roots.

## Guarded MCP updates (when the tool exists)

For structured progress use `get_todo_context` and pass its `revision.content` and `revision.path` as `expectedRevision` to `update_todos`. Criteria indices are zero-based human criteria; use desired `met` values, not toggles. Use an idempotency key for a log append. Resume Context replacement must retain Current state and Next step. Optional dry-run validates a proposal but is not a write reservation.

Inspect every item outcome: batch items fail independently. On stale revision, reload and reconcile before retry. On uncertain delivery, read current state first and retry the same logical log key to avoid duplication. A rename changes the path revision. Do not fall back to filesystem writes after a rejected/failed guarded write merely to bypass its checks. Completion can be rejected for not-ready status, unmet criteria or unresolved/unknown scanner findings. If verification is unavailable, leave ready and record the missing check.

For example, a three-item response may say `applied`, `stale_revision`, and `update_failed`. Keep the first confirmed write, reread/reconcile the second before deciding whether to retry, and report the third failure. Do not assume the batch rolled back or repeat all three operations. A dry-run success only means the proposal validated at that point; apply still checks revisions.

## Queries without MCP

List root files plus each configured status folder. Count regular and scanner todos separately, then report per status; exclude assets and session notes. For “what's next,” inspect dependency references and rank unblocked work by in-progress, ready, pending; p1, p2, p3; active direct dependent count; stable full ID. Explicit filters take precedence. Show blockers when all candidates are blocked.

Search can supplement, not replace, direct listings. For ignored roots, use commands against the resolved directory (`grep -R`, `find`, `ls`) and report permission/read failures distinctly. Never report zero work from an empty workspace index.

When matching dependencies or tags with shell search, constrain results to todo Markdown in active and configured state directories; avoid treating session notes, assets or this skill's references as todos. Inspect parsed frontmatter and terminal state rather than relying on a text match alone. Quotes and wildcard expansion vary by shell; use literal paths and inspect command output before mutation.

## Group, filters and work summaries

If MCP group/list operations are unavailable, groups and filters are presentation metadata, not a reason to change files. Read each todo's tags and frontmatter, then apply the user's requested grouping in the response. Do not invent or persist a group when the user only asked for a grouped view. Scanner and regular collections may be displayed separately, but their dependencies remain root-wide.

For all-status counts, count filename status tokens in the root and each configured sibling folder, then independently count scanner source trees and their configured state folders. Verify frontmatter/folder consistency when reporting integrity issues; do not silently repair historical files as a side effect of a summary. Exclude assets and session notes. State if a directory was unreadable or the inventory incomplete.

For ID-allocation checks, compare only numeric regular IDs in this root. Scanner sequences are source-specific; use full prefixed identities for scanner dependencies. Identical IDs in different roots are unrelated.
