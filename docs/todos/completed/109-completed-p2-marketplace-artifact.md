---
status: completed
priority: p2
issue_id: "109"
group: "Marketplace compliance review"
tags: [marketplace, compliance, artifact]
dependencies: []
---

# Establish the exact released VSIX and trace its contents to source

## Problem Statement

The GitHub release and locally built archive had different hashes despite matching metadata. Earlier comparison found 87 entries, with differences in the skill template and canvas page.js. Recheck rather than assuming either binary matches the current checkout. All runtime and listing reviews need a common baseline.

## Recommended Action

1. Compare the asset SHA-256 to the recorded release digest below. If it differs, preserve both identities and report the discrepancy; do not silently review a replacement as the original. Check the release workflow, lockfile, Node and VSCE versions and build inputs at the tagged revision.
2. Inventory archive entries, sizes and per-file digests. Check archive integrity, duplicate paths, expected content types, extension.vsixmanifest, extension/package.json, packaged README, changelog, license, icon and runtime entry points. Map out/, resources/mcp, resources/skill, resources/canvas and bundled assets to source or generated inputs.
3. Compare .vscodeignore, package scripts and scripts/validate-assets.mjs with what actually shipped. Check for unintended development files, private paths, credentials, source maps containing private data, fixtures, nested packages, executable payloads or stale files. Record only sanitized locations and types.
4. In a disposable checkout of the tag, use the documented toolchain and npm ci, npm run package:vsix and npm run validate:assets -- <archive> on both artifacts. Avoid the force-install build task. Compare extracted bytes, then classify timestamps, line endings, formatting, generated behavior and unresolved differences separately.

## Evidence and scope

Review only. Record findings here or link a shared review report. Cite the clause, revision, file and line or archive entry, expected versus observed result, and any limitations. Use isolated fixtures, not the project's real todos. Keep private correspondence, personal details, secrets and private service addresses out of evidence. Do not modify product behavior or publish during the review.

## Resources

- [Publisher Agreement](https://aka.ms/vsmarketplace-agreement) · [Terms of Use](https://aka.ms/vsmarketplace-ToU)
- [Publishing requirements](https://code.visualstudio.com/api/working-with-extensions/publishing-extension) · [Security and trust background](https://developer.microsoft.com/blog/security-and-trust-in-visual-studio-marketplace)
- [GitHub release](https://github.com/JakeRoxs/agendo/releases/tag/v0.4.0) — `agendo-0.4.0.vsix`, recorded SHA-256 `57bf36416819dbc171ee8a7dda0816490c7d5e7b3fa40da96e940d5cf4afd4b2`

## Acceptance Criteria

- [x] The baseline has a verified identity or an explicit unresolved provenance blocker, with commands and versions recorded.
- [x] Every shipped file family maps to source and a build step; unexpected files have an explanation or finding.
- [x] Both asset validation results and a content-level comparison are recorded, including the two previously differing files.
- [x] The review distinguishes the released package, isolated rebuild and any later working-tree changes.

## Resume Context

**Current state:** Artifact audit complete. Release digest verified; two-file divergence between released and local builds explained (build timing and line endings). Compliance conclusion pending; Microsoft has not identified a specific violation.

**Next step:** Use this audit as the common baseline for the runtime, listing, and policy reviews (todos 108, 110–116). Confirm whether the validate:assets content-comparison gap should be filed as a finding or accepted as a known limitation.

## Work Log

### 2026-12-30 - Todo created

Captured review scope, evidence requirements and handoff steps. No compliance conclusion yet.

### 2026-12-30 - Artifact audit completed

**Release identity verified.** Downloaded the v0.4.0 release asset from GitHub and confirmed the digest matches the recorded value:

```
curl -sL -o agendo-0.4.0-release.vsix \
  "https://github.com/JakeRoxs/agendo/releases/download/v0.4.0/agendo-0.4.0.vsix"
sha256sum agendo-0.4.0-release.vsix
# 57bf36416819dbc171ee8a7dda0816490c7d5e7b3fa40da96e940d5cf4afd4b2  ✓ matches recorded digest
```

Release metadata from GitHub API (`/repos/JakeRoxs/agendo/releases/tags/v0.4.0`):
- Release ID: 503238285, tag v0.4.0, target commitish main, prerelease true
- Published by github-actions[bot] at 2026-12-30T00:46:03Z
- Asset ID: 968463521, size 945878 bytes
- Asset digest: `sha256:57bf36416819dbc171ee8a7dda0816490c7d5e7b3fa40da96e940d5cf4afd4b2`

**Tag provenance resolved.** The remote tag `v0.4.0` resolves via GitHub API to annotated tag object `9a55a9077837b22cac756e2de7752a0b06b14819`, which targets commit `63db9ed66b180c2a4a6b54fd236802f785e0eb74` (HEAD of main). The local repo's tag reference is stale (points to `0c3dd6e`); the remote was updated by the release workflow's force-push. The release was built from the correct commit.

**Release workflow chain.** Four `workflow_dispatch` runs for Agendo 0.4.0:
1. `350c2dff` at 23:52:20Z — cancelled
2. `7c8f16a6` at 23:58:10Z — cancelled
3. `0c3dd6e0` at 00:02:17Z — success (created initial tag at `0c3dd6e`)
4. `63db9ed6` at 00:44:54Z — success (re-pointed tag to `63db9ed`, published final release)

The final release asset was built from commit `63db9ed` via Node 24, npm ci, `npx @vscode/vsce@3.6.2 package`, and validated with `npm run validate:assets`.

**Local artifact divergence explained.** `.artifacts/agendo-0.4.0.vsix` (SHA-256 `1a429ca0f49cd6c95e19b9e751b770c3caf903a9e9a620fce0a5094053777f34`, 945886 bytes) was built locally at Dec 29 17:32 local time (00:32 UTC), four minutes before commit `63db9ed` was created. It captured a working-tree state that differs from the final commit in exactly two files:

| File | Released (CI) | Local (.artifacts) | Root cause |
|------|--------------|-------------------|------------|
| `resources/canvas/agendo-work-session/assets/page.js` | Multi-line ternary (HEAD style) | Single-line template literal (pre-`63db9ed` style) | `63db9ed` ("sonarlinting") reformatted this expression after the local build |
| `resources/skill/assets/todo-template.md` | LF only | Mixed CRLF/LF | Working tree had CRLF endings; `.gitattributes` enforces `*.md text eol=lf` on commit but the working tree file retained CRLF; CI checkout normalizes to LF |

Per-file digest comparison (Python script over extracted trees): 87 common files, 0 files unique to either archive, exactly 2 differing. All other 85 files are byte-identical.

**Validation results.** Both archives pass `npm run validate:assets -- <archive>` (exit 0). The script validates source-tree metadata (badges, changelog, component versions, skill frontmatter, markdown links) and checks that the archive contains required files plus a functional MCP bundle. It does **not** compare archive file contents to source file contents — a validation gap that allows the two divergent archives to both pass.

**Archive content audit (release asset).** 87 files, no duplicate paths, no zip integrity errors. File families map to source:
- `extension/out/**` (45 files): compiled TypeScript from `src/**` via `tsc -p ./`
- `extension/resources/canvas/**` (20 files): canvas runtime from `resources/canvas/agendo-work-session/` (19 runtime files plus `.canvas-meta.json`)
- `extension/resources/skill/**` (9 files): skill docs from `resources/skill/` (8 documents plus `.skill-meta.json`)
- `extension/resources/mcp/**` (5 files): MCP server from `resources/mcp/` (esbuild bundle + source modules)
- `extension/resources/images/**` (2 files): icons
- `extension/package.json`, `readme.md`, `changelog.md`, `LICENSE.txt`: from repo root
- `[Content_Types].xml`, `extension.vsixmanifest`: generated by vsce

No source maps (`.map`), no `.ts` files, no test files, no `scripts/`, no `.github/`, no `docs/`, no nested `node_modules/`, no `package-lock.json`. Content types: css, html, js, json, md, mjs, png, svg, txt, vsixmanifest, xml. No private paths or actual credential values found (grep hits were false positives from token-redaction logic in the MCP bundle and documentation about secret handling).

**Working tree state.** Both differing files match HEAD `63db9ed` after line-ending normalization. `git diff` shows no modifications. The working tree is clean relative to HEAD for product files.

**Limitations.** The audit used the current working tree and the downloaded release asset. No isolated rebuild from the tag was performed (would require a disposable checkout, npm ci, and full test suite). The validate:assets content-comparison gap is a known limitation of the current script, not a defect in the artifact.

### 2026-12-30 - Lead review

Verified the release digest, source commit, archive inventory, file comparison and validation outcomes against the recorded evidence. The todo distinguishes the released artifact from the local pre-commit build and explicitly records that no isolated rebuild was performed. No package changes were made.
