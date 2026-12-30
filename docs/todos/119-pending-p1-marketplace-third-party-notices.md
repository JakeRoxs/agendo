---
status: pending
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

- [ ] Every shipped third-party input maps to a version and reviewed notice/license source; unresolved cases block completion
- [ ] Normal packaging includes Agendo's license and readable full third-party material with stable output and no build paths
- [ ] An intentionally incomplete fixture fails; a clean candidate passes, including the packaged README reference
- [ ] Work log records inventory, deviations, archive path/digest, commands and outcomes without asserting legal clearance

## Resume Context

**Current state:** Pending. Independent of UI changes.

**Next step:** Compare both esbuild input sets to 110's register and locate each package's actual license files.

## Work Log

### 2026-12-30 - Created

Recorded the confirmed packaging gap separately from any Marketplace decision.
