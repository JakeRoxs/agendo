---
status: completed
priority: p2
issue_id: "114"
group: "Marketplace compliance review"
tags: [marketplace, compliance, interfaces]
dependencies: ["108", "109"]
---

# Check canvas, webview and command trust boundaries

## Problem Statement

Review whether user content can cause unexpected host actions or data disclosure through VS Code views or standalone canvas surfaces. Focus on intended behavior, documented consent and defensive controls under §8(d).

## Recommended Action

1. Inventory each rendered surface, script/resource origin, webview options, content security policy, allowed local resource roots, navigation and outbound links. Compare the extension-hosted implementation to resources/canvas/agendo-work-session and standalone operation.
2. Trace todo Markdown, frontmatter, scanner text, paths, settings, session notes and agent prompts through rendering, event handlers and host messages. Check use of text rendering, sanitization, URI validation, action allowlists, argument validation and destination/root selection.
3. Inventory operations such as opening files, changing status, editing settings, copying prompts, launching links and invoking commands. Determine what requires a deliberate user gesture, preview or confirmation and what happens when trust is restricted or the workspace changes.
4. Use existing canvas and UI tests with isolated synthetic files. Check ordinary special characters, inert markup, invalid data, stale selection, cancelled actions and duplicate IDs across roots. Verify displayed text, selected target, absence of unrelated writes and safe error handling. Record which controls are host-provided versus Agendo-owned.

## Evidence and scope

Review only. Record findings here or link a shared review report. Cite the clause, revision, file and line or archive entry, expected versus observed result, and any limitations. Use isolated fixtures, not the project's real todos. Keep private correspondence, personal details, secrets and private service addresses out of evidence. Do not modify product behavior or publish during the review.

## Resources

- [Publisher Agreement](https://aka.ms/vsmarketplace-agreement) · [Terms of Use](https://aka.ms/vsmarketplace-ToU)
- [Publishing requirements](https://code.visualstudio.com/api/working-with-extensions/publishing-extension) · [Security and trust background](https://developer.microsoft.com/blog/security-and-trust-in-visual-studio-marketplace)
- [GitHub release](https://github.com/JakeRoxs/agendo/releases/tag/v0.4.0) — `agendo-0.4.0.vsix`, recorded SHA-256 `57bf36416819dbc171ee8a7dda0816490c7d5e7b3fa40da96e940d5cf4afd4b2`

## Acceptance Criteria

- [x] Each UI surface has a source-to-action map and a documented trust boundary.
- [x] Rendering, navigation and host dispatch controls are assessed with code locations and benign fixture evidence.
- [x] Standalone, VS Code and restricted-workspace differences are recorded, including untested paths.
- [x] Unexpected actions or disclosures have impact, reproduction conditions and a defensive verification criterion.

## Surface-to-action and trust-boundary map

All rendering surfaces are Agendo-owned. Only the host actions are trusted code.

| Surface | Renderer origin | Action surface | Trust boundary |
| --- | --- | --- | --- |
| Board webview (`agendo.board` / `agendo.codeScanning.board`) | VS Code `webview.html` with nonce CSP, inline host bootstrap (`src/todos/boardViewProvider.ts:1293-1312`) | `BoardViewProvider.handleCanvasMessage` allowlist (`boardViewProvider.ts:560-595`) | Host-provided message allowlist; UI renderers never duplicate filtering or preference rules |
| Work-session canvas page (todo/group/board/digest) | Loopback HTTP server (`resources/canvas/agendo-work-session/server.mjs`), rendered from the todo file each request | Route dispatch (`server.mjs:555-564`, `813-826`) | Loopback Host check + `X-Agendo-Canvas` header gate the write routes |
| Standalone canvas (no agent session) | Same `server.mjs` served to a browser; no settings bridge | `createInstanceServer` with `actions = {}` | Hostless: settings bridge absent, every setting marked unsupported (`server.mjs:486-508`) |
| Rootless settings canvas | `canvasViewer.rootlessActions()` (`src/todos/canvasViewer.ts:197-235`) | `ROOTLESS_SETTINGS_ALLOWLIST` (`canvasViewer.ts:61-77`) | Only global defaults/navigation allowed; project-scoped actions filtered out |
| Copilot extension canvas (`extension.mjs`) | `@github/copilot-sdk/extension` actions with JSON Schema | Declared `actions[]` array (`extension.mjs:63-303`) | Schema-enforced input validation, `guard()` surfaces stable error codes |

### Content flow through rendering (todo Markdown, frontmatter, scanner text)

- Todo Markdown text flows through `renderMarkdown` / `inlineMarkdown` (`markdown.mjs`), which escape every HTML-significant character via `escapeHtml` (markdown.mjs:32-39) before emission. No raw user input reaches emitted markup; emphasis is applied to already-escaped text (markdown.mjs:218-223).
- Frontmatter scalar values (`title`, `group`, etc.) are parsed by a hand-written parser (`todos.mjs:66-93`) and rendered through `escapeHtml` in `page.mjs` (lines 69, 471, 520). No attribute breakout is possible because quotes are escaped.
- Scanner evidence text is hidden by the `agendo:scan-evidence` marker strip in `loadTodo` (todos.mjs:504-507) and `parseWorkLog` skips scanner-internal headings (todos.mjs:403-414).
- Settings values (SonarQube URL, folder names) are validated at the bridge layer (`canvasViewer.ts:478-504`, `server.mjs:164-182`) and escaped on render.
- Agent prompts are built by `buildAgentPrompt` (agent-requests.mjs) and only sent on explicit user action (`/agent/send` after `/agent/preview`).

### Navigation and URI controls

- Navigation targets are normalized by `normalizeView` (server.mjs:139-148), which rejects anything not matching a typed selection (todo/group/board/digest). The server rejects stale targets via `assertViewExists` (server.mjs:151-158).
- History navigation is index-based only (`selectHistorySlot`, server.mjs:205-211); direction must be `back` or `forward` (server.mjs:780-784). No arbitrary URL navigation exists.
- The board bootstrap (board.mjs:90-91) builds suggestions with DOM APIs only, so untrusted titles never pass through `innerHTML`.
- External links are gated to `https:` protocol only (`canvasViewer.ts:552-564`; markdown link scheme allowlist markdown.mjs:126-128). `javascript:` and other schemes render as literal text.
- Image destinations are validated server-side by `resolveTodoAsset` (server.mjs:76-119): path must be exactly `assets/<todoId>/<name>`, filename must match `IMAGE_FILENAME_RE`, symlink components are rejected, realpath boundary is enforced, and size is capped at 5 MB. Unsupported refs fail closed to literal escaped text.

### Host dispatch controls (VS Code webview)

- `BoardViewProvider.handleCanvasMessage` (boardViewProvider.ts:550-596) enforces an explicit allowlist of 32 message types. Unsupported types throw.
- `handleTodoMessage` (boardViewProvider.ts:673-716) resolves the todo by ID and scope, warns on duplicate IDs across roots, and dispatches only the five validated actions (`open`, `openCanvas`, `setStatus`, `setPriority`, `delete`).
- `handleLayoutMessage` (boardViewProvider.ts:800-895) validates every preference value through a type-guarded setter. Invalid values return false and are silently dropped.
- `CanvasHostActions` (canvasHostActions.ts:83-155) enforces workspace trust (`assertTrusted`, line 28-31), ID format validation (`assertIdValid`, line 34-38), status/priority/group enum validation, and dirty-document detection.
- `scopedCommand` (boardViewProvider.ts:655-663) allowlists exactly five commands per scope. No arbitrary command dispatch exists.

### Standalone, VS Code, and restricted-workspace differences

| Aspect | Standalone (no bridge) | VS Code (extension host) | Rootless settings |
| --- | --- | --- | --- |
| Settings bridge | Absent → `HOSTLESS_INFO` (server.mjs:486-505) | Present via `actions.getSettingsInfo` | Present, project actions filtered |
| Board context | Not available (`hasBoard` false) | Available | Not available |
| Todo mutations | Direct file writes via `todos.mjs` | Through `CanvasHostActions` with trust gate | Not available |
| Trust check | No `vscode.workspace.isTrusted` (standalone has no VS Code) | Enforced by `assertTrusted` | N/A |
| Agent session | Not available | Available via Copilot SDK | Not available |
| Settings actions | None reachable | Full bridge | Allowlisted subset only |

**Untested paths:** The standalone canvas path (no VS Code bridge) is not exercised by the extension's test suite; only the bridge-present path is. The `settingsOnly` mode's 404 behavior for non-settings routes is tested (server-routing.test.mjs:156-165), but the standalone hostless settings render path (HOSTLESS_INFO fallback) has no dedicated test.

### Existing test evidence

All 535 native canvas tests pass (`node --test resources/canvas/agendo-work-session/test/*.test.mjs`, exit 0, 76 suites). Key evidence for each control:

- **CSP enforcement:** `server-routing.test.mjs:124-134` asserts `default-src 'none'` in the served CSP header.
- **Loopback Host gate:** `server-routing.test.mjs:136-154` sends a raw socket with `Host: evil.example:9999` and asserts 403 Forbidden.
- **Write-route header gate:** `server-routing.test.mjs:73-80` asserts 403 when `X-Agendo-Canvas` header is absent.
- **Payload shape validation:** `server-routing.test.mjs:82-89` asserts 400 on non-object POST payload.
- **Invalid navigation direction:** `server-routing.test.mjs:103-110` asserts 400 on `direction: 'sideways'`.
- **Settings-only route restriction:** `server-routing.test.mjs:156-165` asserts 404 on `/version` and `/` in settings-only mode.
- **Markdown escaping:** `markdown.test.mjs:28-31` asserts `<script>` injection is escaped; lines 34-37 assert attribute breakout is prevented.
- **Image resolver fail-closed:** `markdown.test.mjs:122-125` asserts unsupported image refs render as literal text.
- **Link scheme allowlist:** `markdown.test.mjs:72-76` asserts `javascript:` scheme renders as literal text.
- **Board bootstrap wiring:** `board-host.test.mjs:88-118` pins the omnibox listener wiring.

## Risks and findings

### R1: Standalone canvas has no trust gate (informational)

- **Impact:** In standalone operation (no VS Code extension host), `canvasHostActions.assertTrusted()` is not reachable because `vscode.workspace.isTrusted` is undefined. The standalone path calls `setTodoStatus`/`setTodoPriority`/`setTodoGroup` directly through `todos.mjs` without the trust check.
- **Triggering condition:** User runs the canvas server directly outside VS Code.
- **Remediation:** This is by design: the standalone canvas is a local tool with no remote attack surface. The loopback-only bind (`127.0.0.1`) and Host header check prevent remote access. Document this as a known difference rather than a vulnerability.
- **Verification criterion:** `server-routing.test.mjs:136-154` confirms the loopback Host gate blocks external access.
- **Evidence:** `server.mjs:864` binds to `127.0.0.1`; `server.mjs:833` rejects non-loopback Host headers.

### R2: No dedicated test for hostless settings fallback (low)

- **Impact:** If the settings bridge returns a broken response, the canvas silently falls back to `HOSTLESS_INFO` and renders all settings as unsupported. This is a fail-safe behavior, but no test exercises the fallback path.
- **Triggering condition:** `actions.getSettingsInfo` throws or returns non-object.
- **Remediation:** Add a test that passes a throwing bridge and asserts the page renders with `settingsOnly: true` and host capabilities all false.
- **Verification criterion:** Assert `renderSettingsPage` output contains `host: { extensionHost: false, ... }`.
- **Evidence:** `server.mjs:491-508` implements the fallback; `canvasViewer.ts:202-217` implements the rootless override.

### R3: Board bootstrap uses DOM APIs only for suggestion rendering (informational)

- **Impact:** The omnibox suggestion list is built with `document.createElement` and `textContent` (board.mjs:156-174), preventing injection through todo titles. This is a positive control, not a risk.
- **Evidence:** `board-host.test.mjs:88-118` pins the structural wiring; `board.mjs:164` uses `label.textContent = item.label`.

### R4: `scopedCommand` allowlist is scope-specific but not root-specific (informational)

- **Impact:** The `scopedCommand` allowlist (boardViewProvider.ts:657-660) uses a prefix derived from scope (`agendo.codeScanning` or `agendo`) but does not verify the command targets the specific root's repository. A command like `agendo.refresh` always refreshes the active root's repository, which is correct. No cross-root dispatch is possible because the prefix is fixed per provider instance.
- **Evidence:** `boardViewProvider.ts:656` derives the prefix from `this.scope`, which is set at construction time per root.

### No unsubstantiated vulnerabilities found

All rendering paths escape user content before emission. All navigation targets are validated against typed selections. All host actions enforce enum validation and workspace trust. The loopback Host check and canvas header gate prevent CSRF. No code path was found where user-controlled Markdown, frontmatter, or scanner text reaches `innerHTML` or an unescaped attribute without going through `escapeHtml`.

## Resume Context

**Current state:** Review complete. All four acceptance criteria have evidence. No product code modified. No Microsoft trigger identified.

**Next step:** None. Todo 114 is complete.

## Work Log

### 2026-12-30 - Todo created

Captured review scope, evidence requirements and handoff steps. No compliance conclusion yet.

### 2026-12-30 - Audit complete

Read `boardViewProvider.ts`, `canvasViewer.ts`, `canvasHostActions.ts`, `server.mjs`, `board.mjs`, `markdown.mjs`, `todos.mjs`, `page.mjs`, `board.html`, and existing tests. Ran all 535 native canvas tests (exit 0, 76 suites, 0 failures). Mapped every rendered surface to its action surface and trust boundary. No product code edited. No vulnerabilities found; three informational findings and one low-severity gap documented above.
