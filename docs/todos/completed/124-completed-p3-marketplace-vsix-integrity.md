---
status: completed
priority: p3
issue_id: "124"
group: "Marketplace remediation"
tags: [marketplace, packaging, validation]
dependencies: ["119"]
---

# Detect stale or altered VSIX entries during asset validation

## Problem Statement

Completed 109 compared two 87-file archives with the same version. `page.js` and `todo-template.md` differed, yet both passed validation. Presence and a server probe do not verify content. Build an automated same-revision comparison that explains legitimate build transformations. This is optional hardening, not proof of a defective submission.

## Recommended Action

1. Read `scripts/validate-assets.mjs` (`validateSources`, `validateMcpArtifact` and archive entry point), `.vscodeignore`, `.gitattributes`, `package.json` packaging scripts and `.github/workflows/{ci,release}.yml`. Preserve source-only validation and the existing `npm run validate:assets -- <vsix>` interface. Identify where the matching clean build outputs exist; `npm test` can replace bundled outputs with compiled files.
2. Derive an expected inventory from trusted source/build inputs at the intended revision, independently of archive contents. Classify direct-copy canvas, skill, images and MCP sources; generated extension JS, MCP bundle and 119 notices; vsce-transformed Markdown/package fields and generated XML. Compare exact bytes for direct copies and matching build outputs. For checkout line endings specify a canonical rule and test it. Handle legitimate link rewriting and generated metadata with narrow semantic checks, not whole-file exemptions.
3. Fail on missing, extra, duplicate or unsafe archive paths and unexplained content changes. Check inputs **before** executing the packaged MCP probe. If matching trusted outputs are unavailable, report which build step is required instead of silently passing. Do not rebuild from archive contents, trust an embedded digest alone or execute a deliberately modified fixture.
4. Emit entry-specific, non-sensitive diagnostics and a nonzero exit. Keep validation offline and read-only for inputs. Document the order of build/validation, expected transformations and limitations in the development guide. Check the normal CI packaging path invokes the strengthened check on the correct file; do not dispatch a release.

## Verification

Use synthetic temporary archives and the existing script-test style. Include same-length edit to `page.js`, stale template, missing notice, altered generated bundle, duplicate entry, extra file, correct README link rewrite and invalid rewrite. Demonstrate the probe is skipped after mismatch. Do not depend on retained `/tmp` files or hardcode 87. Run focused tests, `npm run validate:assets`, `npm run package:vsix` and archive validation immediately against that build.

## Acceptance Criteria

- [x] Source-only usage and a clean matching archive pass with documented provenance
- [x] Each invalid fixture fails with its offending path before executable checks; valid transformations pass
- [x] The two discrepancy classes from 109 are detected or handled by an explicit tested line-ending rule
- [x] Work log records test commands, build ordering and any paths not compared byte-for-byte

## Resume Context

**Current state:** Completed. Archive inventory and byte checks run before the packaged MCP probe; synthetic tests cover direct copies, transformed Markdown, duplicates, missing/extra entries, and unsafe paths.

**Next step:** Keep validation in the normal CI/release package-validation steps; do not infer release approval from a local package pass.

## Work Log

### 2026-12-30 - Created

Captured the automation gap independently of manual full-archive verification.

### 2026-12-30 - Integrity validator implemented and run

- Added `scripts/validate-vsix-integrity.mjs` to derive the archive inventory from local package assets and matching `out/`/MCP build outputs. It rejects unsafe and duplicate (including case-colliding) central-directory paths, missing and unexplained entries, changed generated/bundled bytes, package-manifest mismatches, and unexpected generated VSIX metadata.
- Byte-checks all packaged compiled `out/**/*.js` and copied resources against the matching build/source files, excluding only `.vscodeignore`-excluded inputs (`out/test`, maps, `out/extension.bundle.js`, resource tests, TypeScript declarations/source, and `resources/mcp/server.mjs`). Package metadata is compared canonically. README/changelog allow only the observed VSCE relative-link rewrite to repository `blob/HEAD` or image `raw/HEAD`; unexpected content/URLs fail.
- `validateArchiveBeforeProbe` completes inventory/content checks before calling the packaged MCP initialize probe. Tests inject a probe callback and prove it is not invoked on a byte mismatch. Additional fixtures cover same-length page mutation, stale `todo-template.md`, altered MCP bundle, missing notice, extra file, valid and invalid Markdown link rewrites, duplicate ZIP entries and traversal paths.
- Build order is `npm run package:vsix` (runs `vscode:prepublish`: compile → bundle → MCP compile → notice generation → source validation) then `npm run validate:assets -- <archive>`. The source-only `npm run validate:assets` interface remains unchanged. CI and release workflows already call archive validation after package generation at `dist/...vsix` and the generated VSIX path respectively.
- Verification: `npm run test:packaging-integrity` passed (9 synthetic tests); `npm test` passed (1,057 VS Code/unit tests plus packaging fixtures); `node scripts/run-native-tests.mjs` passed (697); source validation passed; `npm run package:vsix` produced 88 archive entries; `npm run validate:assets -- .artifacts/agendo-0.4.1.vsix` passed. Final rebuilt local artifact SHA-256 after the changelog update: `4f88d8794bf03d277498d41d72587cecaf8fd0e7f5aac0337f4d3ebe5b81bbc6`.
- The digest is for a local validation artifact built from the current uncommitted working tree, not an authorized release candidate or Microsoft's uploaded archive. All files except the narrow VSCE Markdown URL transformation are byte-compared; generated `extension.vsixmanifest` and `[Content_Types].xml` receive narrow semantic checks because VSCE creates them.
