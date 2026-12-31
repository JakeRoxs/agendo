## Where to make changes

- VS Code: keep command IDs in `src/commands.ts`, handlers in `src/commandRegistration.ts`, and contributions, menus, and settings in `package.json` consistent. Preserve existing IDs and setting keys unless a migration is planned.
- Todo lifecycle: the extension, canvas, and MCP server share `resources/canvas/agendo-work-session/statusLifecycle.js`. Keep its handwritten `.d.ts` in sync when changing the public API. Test both the VS Code and standalone paths.
- Canvas: when adding or removing runtime files, check `CANVAS_FILES` and `OBSOLETE_FILES` in `src/todos/canvasManager.ts`, the required assets in `scripts/validate-assets.mjs`, and `.vscodeignore`. The bundled skill under `resources/skill/` uses recursive discovery instead.
- MCP: edit `resources/mcp/server.mjs` and its source modules, not `resources/mcp/server.bundle.mjs` or `out/`. Run `npm run mcp:compile` before testing the installed server. Keep protocol data on stdout and diagnostics on stderr.

## Todo and scanner safety

- Resolve the owning workspace or manual root before looking up an ID. IDs can repeat across roots. Use isolated fixtures for tests, not the project's real `docs/todos/`.
- Keep scanner imports explicit. Preserve human notes and scanner-managed evidence. Local tests verify a fix, not scanner clearance: leave the todo `ready` until a successful same-scope result confirms clearance and all criteria are met.
- Keep credentials out of logs, fixtures, and todos. Resolve SonarQube finding links at runtime; don't persist the server URL in Markdown, frontmatter, or snapshots.

## Marketplace review

- Keep the bundled VS Code canvas independent of the user-level Copilot canvas. Require explicit confirmation before a bundled user-level canvas install or repair; activation must not install, update, or remove external canvas files. Deliver skill and canvas updates only through the extension bundle; do not add configured-source download paths.
- Keep the VS Code MCP bridge application-scoped and off by default. Workspace settings must not enable it. Showing MCP configuration may prepare the local bundle but must not enable the bridge or launch Node; the configured client launches the server.
- When a change affects file writes, executable installs, network requests, credentials, or agent access, review the packaged description, README, relevant guides, and privacy notice together. Distinguish publisher collection from local processing and optional third-party transfers. Document what triggers each transfer, including scanner imports initiated by a configured MCP client without a second Agendo prompt.

## Validation

Use the checks that cover the change. See [Development and packaging](README.md#development-and-packaging) for setup and [CI](.github/workflows/ci.yml) for the full gate.

| Change | Local check |
| --- | --- |
| Extension or TypeScript tests | `npm test` (compile, lint, VS Code tests) |
| Canvas only | `npm run test:canvas` |
| MCP or shared standalone logic | `node scripts/run-native-tests.mjs` (canvas and MCP) |
| Browser interactions or native TreeView | `npm run test:e2e` for the canvas; `AGENDO_UI_E2E=1 npm test` for the TreeView |
| Skill, canvas payload, or version references | `npm run validate:assets` |
| Notice generation or archive integrity checks | `npm run test:third-party-notices` or `npm run test:packaging-integrity`, as applicable |

- For CI parity use Node 24, `npm ci`, and Playwright Chromium. On headless Linux, CI runs `AGENDO_UI_E2E=1 xvfb-run -a npm run test:coverage` and then `npm run test:e2e`.
- Check `git diff --check` and review changed paths. Avoid repository-wide `npm run format` or `npm run lint:fix` for focused changes. Report skipped checks and distinguish pre-existing failures from regressions.

## Packaging and releases

- Version the extension, skill, and canvas independently. For an extension bump, sync `package.json`, `package-lock.json`, the README badge, and the changelog heading. Match skill `SKILL.md` frontmatter to `.skill-meta.json`. The integer in `copilot-extension.json` is a format version, not the canvas release version.
- Use `npm run package:vsix` to build without installing. The default VS Code build task **force-installs** into the local profile. Validate the actual archive with `npm run validate:assets -- .artifacts/agendo-<version>.vsix`, substituting the package version. Don't commit generated artifacts.
- Generate `THIRD-PARTY-NOTICES.txt` through the bundle step using the actual esbuild metafiles and installed license files. Fix missing or stale inputs rather than editing the generated notice. Validate the VSIX immediately after packaging, while matching build outputs are still present; `npm test` can replace them. Keep inventory and content checks ahead of the packaged MCP probe.
- Before releasing, verify CI passed on the intended commit. The [release workflow](.github/workflows/release.yml) runs `npm test`, not the full CI suite. A `v*` tag push or manual dispatch can move an existing tag and replace release assets. Never trigger a release without explicit approval.

## Documentation placement

- Don't update `README.md` by default for every change. Before adding prose, ask: **What task would a new user or contributor struggle to complete without this information?** If there isn't a clear answer, leave it out.
- Keep the README focused on what Agendo does today, getting started, common workflows, essential configuration, and basic development setup. Update existing instructions in place when behavior changes. Describe the current steps, not how they differ from an older release.
- Put release-specific changes, fixes, and upgrade history in `CHANGELOG.md`. Keep current component versions in README badges, not repeated in prose. Include version numbers in instructions only when they affect compatibility or a required action.
- Put detailed workflows, rare edge cases, and maintainer procedures in a relevant guide under `docs/`. Explain implementation decisions near the code. Keep agent-only instructions in `AGENTS.md` or the bundled skill. Prefer an existing section or a short link over duplicating details.
- Before submitting a README edit, check that it will still make sense after the next release. For example, write “Use Back and Forward to navigate the canvas,” not “In 0.3.9, Back and Forward replaced the return-to-board button.”
- README bullet lists should not end in trailing punctuation (no final commas or periods).

## Changelog

- Before proposing or editing release notes, identify the previous release tag from the release history. Review `git diff <previous-tag> --stat` and compare `resources/skill/.skill-meta.json` and `resources/canvas/agendo-work-session/.canvas-meta.json` against that tag. Include relevant untracked changes in the review.
- Start each release heading with `## [x.y.z]` matching the extension version. The release workflow extracts that section for GitHub release notes.
- The `Includes` line lists only components whose versions changed since that release. Omit the line if neither changed. README badges show current versions, not release changes.
- Describe user-visible changes and fixes. Skip internal refactors, lint cleanups, and test-only changes unless they affect users.
- Run `npm run validate:assets` after editing release notes. If validation conflicts with the release history, flag the mismatch rather than repeating an unchanged version.
