---
status: completed
priority: p2
issue_id: "093"
tags: [canvas, security, assets, markdown]
dependencies: []
group: canvas
---

# Canvas Todo-Local Image Rendering and Hardening

## Problem Statement

Todo authors and agents need to include local screenshots and other raster evidence in Markdown and have those images render in the work-session canvas and digest. Assets must stay scoped to their owning todo and source root, including scanner-imported todos, without exposing arbitrary workspace files or enabling Markdown-based injection. The board remains text-only.

## Findings

- The image feature uses `assets/<TODOID>/<filename>` references and must work with the regular todo root and scanner-specific roots.
- Markdown image rendering must use server-validated URLs; unsupported formats, unknown todos, traversal, and files outside the owning todo's asset directory must fail closed.
- Images are rendered in todo pages and digest, while board cards remain text-only.
- An independent review found a digest alt-text injection issue and disagreement in digest path normalization. Both have been fixed and regression-tested.
- The asset endpoint uses an unguessable per-server capability path, checks any supplied Origin, accepts absent Origin for `<img>` requests, rejects symlinked path components, handles malformed percent-encoding as a client error, and reads through one bounded file descriptor.
- Independent security review found no material defects. Remaining low-severity observations require filesystem write access to the trusted workspace root or concern untested defensive branches; the same-origin and absent-Origin cases are now both covered.

## Recommended Action

Implemented and hardened end-to-end Markdown image support. The documented convention is preserved: regular todo assets live under `docs/todos/assets/[TODOID]/`; scanner assets are resolved relative to their todo root (for example, `root/assets/[TODOID]/`). Only validated raster images render in the todo canvas and digest; image references are bound to the owning todo and source-specific asset root; board cards remain text-only. Remaining local-filesystem race observations were reviewed as low risk because they require write access to the trusted todo root.

## Acceptance Criteria

- [x] Document the per-todo asset convention in the agent skill and user-facing skill documentation
- [x] Render validated raster images in todo details and the digest; leave invalid references as safe text
- [x] Bind each image URL to an existing owning todo and its source-specific asset root
- [x] Keep board cards text-only and permit same-origin images through the canvas CSP
- [x] Digest image alt text cannot create markup or attributes, with a regression test for hostile input
- [x] Digest rewriting and asset resolution agree on canonical paths; embedded dot segments fail closed
- [x] Symlinked asset directories cannot serve files outside the intended todo asset boundary, with regression coverage
- [x] Asset GET uses a per-instance capability; supplied foreign Origin is rejected and absent Origin remains valid for image loads
- [x] Malformed percent-encoding returns HTTP 400 rather than an internal server error
- [x] Asset size and response metadata are derived from a single opened descriptor, with bounded reads
- [x] Canvas and extension test suites, asset validation, and diff checks pass

## Technical Details

- `resources/canvas/agendo-work-session/server.mjs` — path resolution, containment, asset route
- `resources/canvas/agendo-work-session/digest.mjs` — client-side digest Markdown rendering
- `resources/canvas/agendo-work-session/markdown.mjs` — server-side Markdown rendering
- `resources/canvas/agendo-work-session/test/image-assets.test.mjs` — image rendering and route tests
- Independent review completed 2026-12-16; findings recorded in the session handoff

## Resume Context

**Current state:** Complete. Rendering and reviewed hardening are implemented. Digest alt text is escaped; noncanonical paths fail closed; per-instance capability URLs gate asset GETs; supplied foreign Origins are rejected; symlinked asset components are rejected; malformed encodings return 400; and responses are read from a bounded descriptor. Independent review found no material defects. Symlink swaps by a process already able to write the trusted todo root remain within the local-filesystem trust model and cannot be eliminated portably with the current Node path APIs.

**Validation:** `npm test` — 818 passing, 1 pending; `npm run test:canvas` — 414 passing; focused image/digest tests — 32 passing; `npm run validate:assets`, `node --check` on changed canvas modules, and `git diff --check` — passed.

## Work Log

### 2026-12-16 - Todo Created

**By:** Kilo

**Actions:**

- Recorded independent review findings for todo-local canvas image rendering
- Expanded the todo to cover the complete image-rendering feature and its security hardening
- Implemented digest alt-text escaping and consistent path validation with regression tests
- Rejected symlinked asset path components, added per-instance capability URLs and supplied-Origin validation, returned 400 for malformed encoding, and switched to a bounded descriptor read
- Independently reviewed the integrated asset route, capability exposure, digest handling, and host serialization; no material defects found
- Added same-origin acceptance coverage alongside absent-Origin and foreign-Origin route tests
- Validated `npm test` (818 passing, 1 pending), `npm run test:canvas` (414 passing), focused image/digest tests (32 passing), asset validation, syntax checks, and `git diff --check`
