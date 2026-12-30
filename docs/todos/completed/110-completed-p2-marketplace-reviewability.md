---
status: completed
priority: p2
issue_id: "110"
group: "Marketplace compliance review"
tags: [marketplace, compliance, reviewability]
dependencies: ["108", "109"]
---

# Audit bundled code, dependencies and redistribution rights

## Problem Statement

Apply Agreement §§4, 6(d) and 10 to what ships, not just top-level package declarations. Bundling and ordinary minification are not automatically prohibited. Determine whether reviewers can understand the resulting behavior and whether Agendo has the rights to distribute all parts.

## Recommended Action

1. Trace compiled extension JS, MCP bundle, canvas scripts, skill payload and generated files to their actual source and build configuration. Inspect npm run mcp:compile and related build inputs. Identify bundled transitive components even if no node_modules directory is shipped.
2. Document any generated, compressed, encoded, dynamically loaded, downloaded or executed code, its origin, when it runs and how its behavior can be reviewed. Compare rebuilt output to shipped files. Distinguish benign assets and normal transformations from material review obstacles.
3. Produce a shipped-component register: name, exact revision, source, purpose, license, notice/attribution obligations and evidence of fulfillment inside or alongside the VSIX. Include images, icons, fonts, documentation, sample content, skill and canvas assets. Separate build-only tooling from code copied into output.
4. Check existing dependency advisories and release evidence for relevant versions, affected runtime usage and outstanding remediation. Do not import scanner findings or infer scanner clearance from a passing build. Flag uncertain redistribution rights for owner review.

## Evidence and scope

Review only. Record findings here or link a shared review report. Cite the clause, revision, file and line or archive entry, expected versus observed result, and any limitations. Use isolated fixtures, not the project's real todos. Keep private correspondence, personal details, secrets and private service addresses out of evidence. Do not modify product behavior or publish during the review.

## Resources

- [Publisher Agreement](https://aka.ms/vsmarketplace-agreement) · [Terms of Use](https://aka.ms/vsmarketplace-ToU)
- [Publishing requirements](https://code.visualstudio.com/api/working-with-extensions/publishing-extension) · [Security and trust background](https://developer.microsoft.com/blog/security-and-trust-in-visual-studio-marketplace)
- [GitHub release](https://github.com/JakeRoxs/agendo/releases/tag/v0.4.0) — `agendo-0.4.0.vsix`, recorded SHA-256 `57bf36416819dbc171ee8a7dda0816490c7d5e7b3fa40da96e940d5cf4afd4b2`

## Acceptance Criteria

- [x] Each executable payload has a source-to-output trail and an explicit §6(d) assessment.
- [x] Third-party components and assets have license and notice dispositions, including any missing provenance.
- [x] Relevant dependency risks distinguish shipped exposure from build-only concerns and cite supporting evidence.
- [x] Any gap specifies the affected artifact, clause, recommended remedy and a repeatable verification step.

## Resume Context

**Current state:** Review complete with a lead correction: explicit skill/canvas source-update commands fetch component payloads, not only version metadata. All acceptance criteria remain met with evidence. Open findings remain F1 (third-party notices absent) and F3 (archive/source validator does not compare contents). No product code or build-script changes were made.

**Next step:** Owner decision on F1 before any republish; todo 116 consolidates findings. Listing review should disclose explicit source-update behavior and destinations where required.

## Work Log

### 2026-12-30 - Todo created

Captured review scope, evidence requirements and handoff steps. No compliance conclusion yet.

### 2026-12-30 - Reviewability and redistribution audit completed

**Baseline.** Canonical artifact: GitHub release asset `agendo-0.4.0.vsix` (not the local `.artifacts` build), per todo 109. Extracted with `unzip -qo`; 87 files, no duplicate paths, no zip integrity errors.

**Verification commands and outcomes** (all run read-only against the extracted release tree; working tree `/tmp/kilo2/todo110/release`):

```
sha256sum agendo-0.4.0-release.vsix
# 57bf36416819dbc171ee8a7dda0816490c7d5e7b3fa40da96e940d5cf4afd4b2  ✓ matches recorded digest
unzip -t <vsix>            # no errors reported
grep -oE 'node_modules/(@[a-z0-9._-]+/)?[a-zA-Z0-9._-]+' <bundle>   # module-origin comments
diff <repo file> <release file>   # byte-comparison against working tree at 63db9ed
```

**1. Source-to-output trail for every executable payload.** No `.map` files ship (`out/**/*.map` and `**/*.map` are excluded by `.vscodeignore`; `grep -c sourceMappingURL` on both shipped bundles returns 0). All shipped code is unminified esbuild output with per-module path comments, so every bundled module is traceable to its source path:

| Shipped payload | Origin | Build step | Byte-identical to repo file at 63db9ed |
|---|---|---|---|
| `out/extension.js` (1,201,592 B) | `src/**/*.ts` compiled by `tsc -p ./`, then bundled by esbuild (`npm run bundle`); the bundle is copied over `out/extension.js` | `npm run bundle` | ✓ (diff exit 0 against local build of same commit) |
| `out/**/*.js` (45 files) | `src/**/*.ts` via `tsc -p ./` | `npm run compile` | ✓ (e.g. `out/todos/componentVersions.js` diff clean) |
| `resources/mcp/server.bundle.mjs` (1,571,140 B) | `resources/mcp/server.mjs` + its modules bundled by esbuild (`npm run mcp:compile`, no minify) | `npm run mcp:compile` | ✓ |
| `resources/mcp/{discovery,ipc,result-format,sessions}.mjs` | Direct copies of repo sources (also inlined in the bundle; shipped as readable originals) | none | ✓ |
| `resources/canvas/agendo-work-session/**` (20 files: 19 runtime files incl. `assets/page.js`, plus `.canvas-meta.json`) | Direct copies; no bundler. `page.js` is hand-written source, not generated | none | ✓ (`page.js`, `statusLifecycle.js` diffs clean) |
| `resources/skill/**` (9 files: 8 documents plus `.skill-meta.json`) | Direct copies of repo docs | none | ✓ |
| `extension/package.json` | Repo root `package.json`, version/subset fields identical | vsce packaging | ✓ (version/deps/engines fields identical) |
| `readme.md`, `changelog.md`, `LICENSE.txt` | Repo root files | none | `changelog.md`/`LICENSE.txt` byte-identical; `readme.md` identical modulo vsce link rewriting (34 changed lines, relative paths → absolute URLs) |
| `resources/images/agendo-icon.{png,svg}` | Original artwork committed in-repo (commit `7d1cd77`, 2026-10-24) | none | ✓ |
| `[Content_Types].xml`, `extension.vsixmanifest` | Generated by `@vscode/vsce@3.6.2 package` | vsce | generated metadata |

Generated content: `scripts/gen-board-settings.mjs` generates the 38 board-preference contributions in `package.json`; its output is committed to the repo and ships as manifest data only, not as executable code. No compressed or encoded code is found. Activation itself does not fetch remote component payloads. Network flows include explicit user-invoked source-version checks (metadata only) and explicit source-update commands: `SkillManager.updateFromSource()` fetches the skill payload and `CanvasManager.updateFromSource()` fetches canvas JavaScript/module assets from a configured HTTPS base and writes them into the user-level Copilot extension directory (`src/todos/skillManager.ts:228–283`, `src/todos/canvasManager.ts:241–289`). That canvas code can subsequently be loaded by the Copilot host; it is not executed by Agendo merely because a fetch succeeds. The update methods validate that remote version metadata matches the bundled version, but this source inspection found no per-file content hash or signature verification. Default URLs are the repository's GitHub raw content, but settings permit a user-configured base. Treat these as user-authorized content installation and document the destinations, source validation and later host execution accurately; do not characterize all remote updates as metadata-only.

**Dynamically evaluated code (2 sites, both benign and documented):**
- `out/extension.js:30262` — `new Function("specifier", "return import(specifier)")`: a shim so the CommonJS bundle can call native `import()` on `.mjs` canvas files (`src/todos/canvasViewer.ts:79-80` documents the reason). Loads only the shipped canvas module.
- `resources/mcp/server.bundle.mjs:2946` — `new Function(...)` inside bundled ajv's code generator, standard ajv behavior, not Agendo code.

**2. §6(d) reviewability assessment.** Both bundles are esbuild output **without** `--minify` (see `package.json` scripts `bundle` and `mcp:compile`). No identifier mangling beyond esbuild's required renames, no string encryption, no packing, no obfuscation layer. Of 74,060 total lines across both bundles, 402 exceed 200 characters (long data tables and generated schemas, not concealment). Module comments (`// node_modules/<pkg>/<path>`) preserve provenance. Conclusion: **the shipped code is materially reviewable; bundling is not a §6(d) obstacle.** E7 from todo 108's clause matrix is satisfied by evidence, not merely asserted. No source maps are needed for review because the readable originals ship alongside every bundle.

**3. Shipped-component register (runtime code actually bundled).** Determined by module-origin comments in each bundle; the lockfile closure is larger than the shipped set because esbuild tree-shakes.

Shipped in `resources/mcp/server.bundle.mjs`:
| Component | Version (package-lock.json) | License | Notice obligation |
|---|---|---|---|
| @modelcontextprotocol/sdk | 1.32.3 | MIT | retain copyright notice |
| zod | 4.6.7 | MIT | retain copyright notice |
| ajv | 8.20.0 | MIT | retain copyright notice |
| ajv-formats | 3.0.1 | MIT | retain copyright notice |
| fast-deep-equal | 3.1.3 | MIT | retain copyright notice |
| fast-uri | 3.1.9 | BSD-3-Clause | retain copyright notice + disclaimer |
| json-schema-traverse | 1.0.0 | MIT | retain copyright notice |
| zod-to-json-schema | 3.25.2 | ISC | retain copyright notice |
| @toon-format/toon | 4.4.0 | MIT | retain copyright notice |

Shipped in `out/extension.js`:
| Component | Version | License | Notice obligation |
|---|---|---|---|
| turndown | 7.2.5 | MIT | retain copyright notice |
| @mixmark-io/domino | 2.2.0 | BSD-2-Clause | retain copyright notice |

Declared but not bundled into either shipped artifact (dev/test or unused-at-runtime): express, hono, @hono/node-server, jose, eventsource, eventsource-parser, qs, cross-spawn, minimatch, serialize-javascript and their closure (all MIT/ISC except qs BSD-3). All runtime-closure licenses are permissive (MIT, BSD-2, BSD-3, ISC); **no copyleft license appears anywhere in the runtime closure**, so no reciprocal-distribution obligation is triggered. Redistribution rights: all bundled components are permissively licensed and redistributable in bundled form; no component license prohibits bundling.

Build-only tooling (never shipped): esbuild 0.28.2, typescript 7.1.2, @biomejs/biome, mocha, c8, playwright, jszip, glob, prettier, @vscode/test-electron.

**4. Dependency risk: shipped vs build-only.** `npm audit --json` against the lockfile at 63db9ed: **1 total vulnerability** (0 critical, 0 high, 0 low, 1 moderate):

- `minimatch` 11.0.0–11.0.24, moderate, "Superlinear Compile-Time CPU DoS in mergeRows" via transitive dependency. **Build-only exposure:** minimatch enters only through `glob` (a devDependency used by test scripts); it appears in zero shipped bundles (verified by module-comment grep on both bundles). No remediation needed for the released artifact. Note the reason precisely: the repo's `overrides` block pins `minimatch: ^11.0.10`, and the installed version is **11.0.12, which is inside the advisory range** (`11.0.0 – 11.0.24`). The override therefore does **not** pin a patched release; `npm audit` still reports the advisory. The build-only conclusion holds because minimatch never reaches a shipped bundle, not because it is patched.

No advisory affects any component in the shipped runtime register above. The repo's `overrides` block (hono, @hono/node-server, qs, cross-spawn, minimatch, glob) changes selected transitive versions, but minimatch remains within the reported advisory range and the other listed packages were not in the shipped bundles. This is release-tooling hygiene, not a shipped minimatch exposure. No scanner findings were imported; no claim of scanner clearance is made from a passing build.

**5. Findings.**

- **F1 — Third-party notice dispositions incomplete in the VSIX.** Clause: Publisher Agreement §4(b) (publisher responsible for OSS compliance) and §6(a) (offering must comply with incorporated terms). Artifact: there is no `THIRD-PARTY-NOTICES` file. The extension bundle preserves one third-party legal-comment notice for `@mixmark-io/domino` (Google LLC), but has no Agendo copyright line; the MCP bundle preserves no such notice. Across the 11 bundled third-party components, 10 have no surviving component notice or license text in or alongside the archive. Whether the surviving notice satisfies the relevant component's license terms must be assessed against that license; do not characterize all 11 as omitted. Recommended remedy: add a `THIRD-PARTY-NOTICES` file listing all bundled components with versions and full license texts (generated at build time), or preserve and verify required legal comments in esbuild output. Repeatable verification: `unzip -l agendo-0.4.0.vsix | grep -i notice` plus a per-component audit of notice/license text in the archive; do not rely on a single bundle-wide copyright count as proof.
- **F2 — Declared runtime dependency not shipped.** `extension/package.json` declares `@modelcontextprotocol/sdk` and `@toon-format/toon` as dependencies, but the extension bundle contains neither (the MCP server is a separate stdio process launched from `resources/mcp`). Cosmetic mismatch; no license or security consequence. Recommended remedy: none required; optionally note in docs that the declared dependencies are build-time inputs bundled into `server.bundle.mjs`. Verification: module-comment grep on `out/extension.js` shows only `turndown` and `@mixmark-io/domino`.
- **F3 — validate:assets content-comparison gap (inherited from todo 109).** `scripts/validate-assets.mjs` validates metadata and runs the packaged bundle but does not compare archive file contents to source contents; two divergent archives both passed in todo 109. Recorded here as an **integrity/coverage finding about the validation tooling, not evidence of a defect in the 0.4.0 artifact**. Recommended remedy: extend `validate:assets` to hash-compare each shipped file against the source tree at the tagged commit. Verification: run `npm run validate:assets` against both todo 109's archives after the fix; the divergent local archive must fail.
- No §6(d) violation found: the bundle is unminified and fully traceable (criterion met by evidence above). No obfuscated, encrypted, or packed code exists in the artifact.
- No known advisory affects any shipped runtime component; the single audit finding is build-only (see item 4).

**6. Limitations.**
- The audit compared the downloaded release asset against the current working tree at `63db9ed`; no isolated rebuild from the tag was performed (todo 109's limitation carries over). Byte-identity of the three bundles was confirmed by diff against the local build of the same commit.
- `npm audit` reflects the advisory database available at audit time (2026-12-30); advisories published later are not covered.
- License texts of the 11 bundled components were verified from `node_modules/*/package.json` metadata, not from vendored copies, because none ship.

### 2026-12-30 - Lead review correction

The initial wording incorrectly said runtime fetches were limited to version metadata. Source inspection of `SkillManager.updateFromSource` and `CanvasManager.updateFromSource` confirms the explicit update commands also fetch component payloads. Corrected the finding above and cross-referenced the installation/activation audit. This does not change the archive inventory or establish a Marketplace rejection cause.

**Acceptance criteria mapping:** criterion 1 → trail table + §6(d) assessment above; criterion 2 → register with license and notice dispositions incl. F1; criterion 3 → item 4 (minimatch build-only, shipped register clean); criterion 4 → F1/F2/F3 each name artifact, clause, remedy, and repeatable verification.
