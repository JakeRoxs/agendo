# Developing Agendo

Use VS Code 1.103 or later, Node.js 22 or later, and npm. To match [CI](../.github/workflows/ci.yml), use Node.js 24.

## Run the extension from a checkout

```sh
npm ci
npm run compile
npm run mcp:compile
```

Choose **Run Extension** in VS Code and press **F5**. Open a disposable workspace in the Extension Development Host and create a todo there. The launch task watches TypeScript files. After a rebuild, run **Developer: Reload Window** in the development host. This tests the checkout without installing a VSIX into your regular profile.

## Find the right source

| Area | Start here |
| --- | --- |
| Commands and settings | [Extension manifest](../package.json), [command IDs](../src/commands.ts), [handlers](../src/commandRegistration.ts) and [settings](../src/configuration.ts) |
| Workspace and manual roots | [Root registry](../src/todos/rootRegistry.ts) and [todo repository](../src/todos/todoRepository.ts) |
| Status transitions and filenames | [Shared lifecycle](../resources/canvas/agendo-work-session/statusLifecycle.js) and its [TypeScript contract](../resources/canvas/agendo-work-session/statusLifecycle.d.ts) |
| Scanner imports | [Import service](../src/todos/codeScanningService.ts) and [snapshot reconciliation](../src/todos/scanningSnapshot.ts) |
| Canvas | [VS Code host](../src/todos/canvasViewer.ts) and [standalone canvas](../resources/canvas/agendo-work-session/) |
| Agent integrations | [Bundled skill](../resources/skill/), [MCP server](../resources/mcp/server.mjs) and [extension bridge](../src/mcp/) |

The extension, canvas, and MCP server share lifecycle logic. When changing how a todo is written, test the same operation through the extension and standalone paths. Use temporary roots, including two roots with the same todo ID for routing changes.

`npm run mcp` starts the server from source. The extension instead installs a copy of `resources/mcp/server.bundle.mjs`. After editing the server or a shared dependency, rerun `npm run mcp:compile`, reload the development host, and restart the MCP client connection.

## Choose the tests

| Command | Coverage |
| --- | --- |
| `npm run lint` | Biome lint checks, without formatting files |
| `npm test` | Compile, lint, then run the VS Code extension suite |
| `npm run test:canvas` | Standalone canvas tests |
| `node scripts/run-native-tests.mjs` | Standalone canvas and MCP tests |
| `npm run test:coverage` | Compile and collect coverage across standalone and extension tests |
| `npm run validate:assets` | Check bundled source files, skill links, metadata and release references |
| `npm run test:packaging-integrity` | Test VSIX byte-integrity checks with synthetic archives |

`npm run format` rewrites files across the repository. For a focused change, format only the files you intend to modify.

### Browser and native UI smoke tests

Install the browser once with `npx playwright install chromium`. The two smoke tests exercise different interfaces:

- **Canvas:** `npm run test:e2e` opens the board in Chromium, interacts with controls by pointer and keyboard, and checks that a criterion stays changed after reopening. See `reports/e2e/` for failure screenshots and logs.
- **Native TreeView:** `AGENDO_UI_E2E=1 npm test` adds a second VS Code launch with a fixture workspace. Playwright connects over the Chrome DevTools Protocol and clicks a real tree row. The UI test is normally skipped in the first phase. See `reports/ui-failures/` for screenshots and tree-row dumps.

On headless Linux, use a virtual display for VS Code. With dependencies and Chromium installed, reproduce the CI test steps with:

```sh
npm run lint
AGENDO_UI_E2E=1 xvfb-run -a npm run test:coverage
npm run test:e2e
```

CI collects `reports/test-results.xml` and `coverage/lcov.info`. If either is missing, check the earlier test steps first. SonarQube analysis runs separately on eligible events; passing local tests does not refresh scanner findings.

## Build and verify a VSIX

From the repository root in a POSIX shell:

```sh
npm run package:vsix
version=$(node -p "require('./package.json').version")
npm run validate:assets -- ".artifacts/agendo-${version}.vsix"
```

Packaging runs source validation, compilation, bundling, and notice generation. Passing the VSIX path
to `validate:assets` compares its complete entry inventory with the matching local build, checks
bundled resources and generated notices byte-for-byte, and permits only the known VSCE README and
changelog link rewrites. It validates package metadata and generated VSIX metadata before starting
the packaged MCP server to verify its reported version. If the matching build output is unavailable,
run `npm run compile`, `npm run bundle`, and `npm run mcp:compile` first. **Only validate trusted
archives.** If a file works in the checkout but is missing from a package, check
[`.vscodeignore`](../.vscodeignore) and the [asset validator](../scripts/validate-assets.mjs).

**Ctrl+Shift+B** runs **Package and Install VSIX** by default. It force-installs the package into the profile used by `code`. Use the npm command above for a build without installation.

## Prepare a release

Compare against the previous release tag. Keep the extension version in `package.json` and `package-lock.json` aligned with the README badge and `## [x.y.z]` changelog heading. The [release workflow](../.github/workflows/release.yml) expects `v` followed by that version and extracts the matching changelog section.

The skill and canvas have independent versions. Update their badges when they change and mention only changed components in the changelog summary. Keep the skill frontmatter aligned with its metadata. The integer in `copilot-extension.json` identifies the manifest format, not a canvas release.

Verify CI on the intended commit before publishing. The release workflow runs `npm test` rather than the full CI suite. A pushed `v*` tag or manual release run can move an existing tag and replace a GitHub release asset; neither is a dry run.
