# Troubleshooting

Common issues and fixes. For settings and component update behavior see
[Configuration](configuration.md); for the bundled skill see the [skill guide](skill.md).

## ID collisions

Regular todos and each scanner source use independent ID sequences. `003`, `cql-003`, `sq-003`, and
`fossa-003` are distinct todos; collisions only occur within a single source or root.

- **Duplicate within a root or scanner source**: Agendo warns and blocks ambiguous ID-based actions
  until resolved. Use **Show Conflicting Files** on the warning to compare the files and check
  dependencies before changing either ID
- **Across roots**: ID-based MCP calls may match multiple roots. Pass the exact absolute root path in
  `workspaceFolder`, or disambiguate in the UI with **Agendo: Choose Todo Root...**
- **Reconciliation**: **Agendo: Copy ID Collision Reconciliation Context** prepares an evidence-backed
  prompt you can paste into your agent host. It does not modify files or invoke an agent
- **Scanner todos**: keep `scan_identity` and the managed evidence markers intact when hand-editing
  todo files; the importer relies on them to reconcile findings by stable ID

## Todo root not found or wrong todos shown

- Verify the active root with **Agendo: Choose Todo Root...**; in multi tree mode each root has its
  own tree node
- `agendo.root` is workspace-relative, not absolute. In a multi-root workspace, check which folder is
  active with **Agendo: Choose Workspace Folder...**
- A manual root registered from a stale path shows nothing; re-register with **Agendo: Add Manual
  Todo Root...**

## Skill or canvas not working in my agent host

- The skill installs to `~/.agents/skills/agendo`, independent of the agent host. Run
  **Agendo: Open Settings and About**, then **Install bundled** under Skill in **Components**. The
  skill is never installed automatically; component management works in a window without a workspace
- The bundled canvas is available inside Agendo without a Copilot installation. To install it for
  Copilot, run **Agendo: Install Bundled Work Session Canvas** and confirm the destination shown.
  An already-running Copilot session may need to reload its extensions to discover the user-level
  copy
- If your host reports a missing skill file, the installed copy may be corrupt; reinstall from the
  panel rather than editing files by hand
- Version mismatch: the panel shows installed and bundled versions. Install the bundled version to
  align with the extension; a newer bundled version arrives with a later Agendo extension update

## MCP server issues

- **Client cannot start the server**: run **Agendo: Show MCP Configuration** (or **Agendo: Show Kilo
  MCP Configuration**). The command copies the bundle into the extension's global storage area and
  shows the resulting path; copy the entry verbatim
- **No token savings with `toon`**: some clients send only `structuredContent` to the model. The
  setting affects the text field; transport and structured results are always JSON
- **Changed format not applying**: restart the Agendo MCP server in your client after changing
  `agendo.mcp.resultFormat`
- **Ambiguous root errors**: the server rejects ambiguous calls on purpose. Pass the exact absolute
  path of the intended root

## Scanner imports

- **`config_missing` during an MCP import**: run **Agendo: Import Code-Scanning Todos...** in
  VS Code first to save the configuration for that source and workspace
- **`untrusted_workspace` error**: the workspace must be trusted before importing scanner findings
- **`manual_root_not_supported` error**: scanner imports operate on registered source-code workspaces,
  not manual todo roots. Switch the active root to a workspace folder with **Agendo: Choose
  Workspace Folder...**
- **SonarQube connection failure**: the server must be HTTPS except loopback. Use the active `sonar`
  CLI connection or paste a user token directly; tokens are stored in VS Code SecretStorage, never in
  todo files or settings
- **Branch missing from the list**: your SonarQube edition or plan may not support branch analysis
- **Refresh clears nothing**: a refresh that finds nothing to update leaves the todo file unchanged,
  including retrieval date and work log. The date in Scanner Evidence belongs to the saved evidence,
  not the most recent check
- **Failed duplication request**: a failed request leaves the todo flagged for review rather than
  clearing it. Retry the refresh
- **Todo not completing**: an import can complete a todo only when every finding is cleared and the
  remaining acceptance criteria are checked
- **Server URL visible in an old todo**: legacy snapshots retain URLs until the first canonical
  refresh rewrites them

## Git and file visibility

- **Todo files missing from Git**: `agendo.gitignoreTodos` defaults to `true` and writes a
  `.gitignore` into the root. Toggle it with **Agendo: Toggle Gitignore Todos Folder** to commit todos
- **Config not found by tools**: check the root directly for `.agendo-config.json`. Agendo's
  ignore rules allow it, but parent ignore rules and tool filters can still hide it
- **Assets not tracked**: todo-local images under `assets/<todo-id>/` follow your Git ignore rules;
  add local-only artifacts to `.gitignore` explicitly

## Update notifications

`agendo.skillUpdateCheck` controls notifications, not installation. See
[Skill and canvas updates](configuration.md#skill-and-canvas-updates) for when each component
updates automatically and how to install a newer bundled version.
