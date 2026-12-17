# Agendo sessions and work-session canvas

Read this when capturing, recapping, archiving a session, or using a supported canvas host.

Resolve the correct todo root before every session operation. Read `.agendo-config.json` directly from it. If `sessionsEnabled` is false, stop; a `sessions_disabled` tool response also disables filesystem fallback. Do not move notes to another root to bypass the setting.

## Capture

When the user asks to capture, prefer `capture_session` with title, lowercase topic slug, related todo IDs and Markdown summary. Keep returned session ID. If unavailable, create under `{root}/sessions/` as `YYYY-MM-DD-topic-unique.md` using exclusive creation; use a fresh suffix on collision.

Include capture timestamp with timezone, related todos, decisions/rationale, observed verification and next action/blocker. Exclude credentials, raw prompts and full tool output.

## Recap

If an ID is supplied, use `get_session`. Otherwise use `list_sessions`, scoped by topic/todo when known, then fetch the matching note. If several unrelated matches remain, present titles/timestamps for selection. With filesystem fallback, use Markdown directly under `sessions/` and exclude subfolders by default. Include archive only when requested or locating a specific older note. Check current status and Resume Context of linked todos; fall back to relevant todo log/context when no session matches.

## Archive

On request, collect matching active IDs with `list_sessions` before calling `archive_sessions`; page fully before moving based on age. Filesystem fallback moves only matching notes into `sessions/archive/`, never overwriting existing files. Report conflicts and leave those notes in place.

## Canvas (optional host capability)

A VS Code board's Work session action opens the selected todo in the canvas. Use the ordinary Back/Forward controls or their history menus to return to the board or switch among recent views. In a supported Copilot host, open canvas `agendo-work-session` with input `{ "todoId": "{issue_id}" }` and fixed instance ID `agendo-work-session`, reusing the shared panel. Open once when starting/switching todos, not per edit. It reloads from the same Markdown file. Canvas is optional: if unavailable, skip it and use normal workflows. Never require Copilot for file tracking.
