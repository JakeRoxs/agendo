---
status: completed
priority: p1
issue_id: "119"
group: "Marketplace remediation"
tags: [marketplace, licensing, packaging]
dependencies: []
---

# Generate and ship complete third-party notices for both bundles

## Problem Statement

The 0.4.0 archive has Agendo's MIT license and a Google LLC comment in a domino-derived file, but no comprehensive third-party notices. Completed 110 §3/F1 and 116 §8-A identify 11 bundled packages. A retained comment is not proof that the parent package's license is covered.

## Recommended Action

1. Inspect `package.json` scripts (`bundle`, `mcp:compile`, prepublish, `package:vsix`), `package-lock.json`, `.vscodeignore`, `scripts/validate-assets.mjs` and CI/release packaging order. Inspect actual license/notice files from the locked install, not just SPDX labels. Keep Agendo's own `LICENSE` intact.
2. Obtain the actual shipped inputs for **both** esbuild builds, preferably via build metadata outside the VSIX. Map contributing third-party modules to package root, version and license files, including nested versions/scoped names. Exclude build-only dependencies and unused inputs. Check other copied runtime assets for attribution requirements. Explain deviations from the 0.4.0 baseline: extension `turndown`, `@mixmark-io/domino`; MCP SDK, toon, zod, ajv, ajv-formats, fast-deep-equal, fast-uri, json-schema-traverse and zod-to-json-schema.
3. Produce one deterministic UTF-8 notices asset sorted by package/version. Preserve actual copyright holders, permissions, conditions, disclaimers and required derived-file notices. Deduplicate only identical material while preserving attribution. Never fetch license text during packaging, invent missing terms or substitute Agendo's MIT license. Fail with package/version and escalate ambiguous or missing terms to the owner.
4. Wire generation into the normal packaging path after input discovery and before vsce collects files. Include the output via `.vscodeignore` as needed, exclude build metadata and absolute paths, and link notices from the License section using a destination readers can actually open. Follow repo conventions for generated files. Do not alter publication triggers.
5. Add a package-level check for absent/stale notices and missing versions, independent of a simple copyright grep. Coordinate validator edits with 124. If the standalone server is distributed separately, record what accompanies it and flag any additional notice requirement.

## Verification

Use Node 24 and locked dependencies. Run generation twice and compare digests; use disposable fixtures for missing license, duplicate version, stale entry and omitted archive file. Run `npm run package:vsix` then `npm run validate:assets -- .artifacts/agendo-<version>.vsix` with the actual version. Inspect extracted text against each installed license. Do not commit the VSIX, install it into a personal profile or publish.

## Acceptance Criteria

- [x] Every shipped third-party input maps to a version and reviewed notice/license source; unresolved cases block completion
- [x] Normal packaging includes Agendo's license and readable full third-party material with stable output and no build paths
- [x] An intentionally incomplete fixture fails; a clean candidate passes, including the packaged README reference
- [x] Work log records inventory, deviations, archive path/digest, commands and outcomes without asserting legal clearance

## Resume Context

**Current state:** Completed as an engineering packaging task. Both esbuild bundles produce a checked-in input inventory and deterministic `THIRD-PARTY-NOTICES.txt`; archive validation confirms the exact notice bytes ship. Publisher/legal review of sufficiency remains separate and is not claimed here.

**Next step:** Todo 123 should verify the final listing link and disclosures; owner review remains in todo 125.

## Work Log

### 2026-12-30 - Created

Recorded the confirmed packaging gap separately from any Marketplace decision.

### 2026-12-30 - Started implementation

- Built temporary esbuild metafiles without changing tracked bundle files. Extension inputs: `@mixmark-io/domino`, `turndown`; MCP inputs: `@modelcontextprotocol/sdk`, `@toon-format/toon`, `ajv`, `ajv-formats`, `fast-deep-equal`, `fast-uri`, `json-schema-traverse`, `zod`, `zod-to-json-schema`.
- Matched all 11 to installed package roots and inspected actual package metadata/license files. No missing license files found; review of the license terms and any ambiguous derived-file notice remains required.

### 2026-12-30 - Completed

- Added `scripts/third-party-notices.mjs`, generated from both esbuild metafiles. The actual bundle inventory is 11 packages: `@mixmark-io/domino` 2.2.0 (BSD-2-Clause), `@modelcontextprotocol/sdk` 1.32.3 (MIT), `@toon-format/toon` 4.4.0 (MIT), `ajv` 8.20.0 (MIT), `ajv-formats` 3.0.1 (MIT), `fast-deep-equal` 3.1.3 (MIT), `fast-uri` 3.1.9 (BSD-3-Clause), `json-schema-traverse` 1.0.0 (MIT), `turndown` 7.2.5 (MIT), `zod` 4.6.7 (MIT), and `zod-to-json-schema` 3.25.2 (ISC).
- Generator copies complete package-provided LICENSE and NOTICE materials, fails for missing/stale package files, and records only relative package paths in a source-only manifest. No absolute build paths or network fetches are used.
- Packaging now builds both bundles with esbuild metafiles, regenerates notices, validates source notices, and requires byte-identical notices in the VSIX. Added a README License-section link. The standalone MCP server is distributed as source in this repository; no separate release archive was found.
- Fixture tests cover scoped and nested inputs, deterministic output, missing licenses, and stale/incomplete notice output.
- `npm run bundle`, `npm run validate:assets`, `npm run test:third-party-notices`, `npm test` (1,051 VS Code tests plus the notice fixtures), and `git diff --check` passed. Regenerating twice produced matching notice SHA-256 `3ac6a54cf02308ebf18b408e5333a7323c6d246d372b3e9a1a081e12ece35396` and manifest SHA-256 `7d2b44ec8a762942c22ea2f47fadd9412be1e9a6d64d9aaf5e0bb99f6abf4a39`.
- Packaged isolated `.artifacts/agendo-0.4.0-notices-review.vsix` (88 files, 947339 bytes, SHA-256 `3b50005aa8f4d9a012e56bb1aea4a54aa080b3f9318091af6a2ce42ea6e93dd6`). `npm run validate:assets -- .artifacts/agendo-0.4.0-notices-review.vsix` passed; extracted archive contained all 11 unique package sections and the rewritten README notice link. The existing `.artifacts/agendo-0.4.0.vsix` was not overwritten.
- This is not legal clearance and no listing publication or release was performed.
