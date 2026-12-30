# Connect your agent to Agendo with MCP

MCP lets your agent work with the todos and session notes in Agendo and read diagnostics already
published by VS Code. Keep using [the Agendo skill](skill.md) or ask in plain language. The agent
chooses and calls the MCP tools for you.

## Setup

1. Install the Agendo extension and open a VS Code workspace with a todo root.
2. Deliberately enable `agendo.mcp.problems.enabled` in **User Settings** if you want live
   workspace discovery, diagnostics, and scanner refresh. This application-scoped setting is off
   by default; project/workspace settings cannot enable it. Turn it off there to stop the listener
   and remove discovery registrations.
3. Run **Agendo: Show MCP Configuration** from the Command Palette. For Kilo, run
   **Agendo: Show Kilo MCP Configuration** instead.
4. Add the generated entry to your agent host's MCP settings, keeping any existing entries.
   For Kilo, use the user-level configuration.
5. Make sure the host can run `node` from `PATH` (or replace `node` with an absolute
   interpreter path in its MCP config), then restart the MCP connection.
6. Ask your agent: “Use the Agendo MCP connection to summarize the todos in this workspace.”
   Check that it confirms the connection worked and reports on the intended todo root.

Showing a configuration prepares or refreshes the server bundle at its stable extension-storage
path, then displays text. It does not change client settings, enable the bridge, or launch a
process. The agent host launches the stdio server when its own MCP configuration enables Agendo.
The server can use local todo/session tools without the bridge; live diagnostics and `import_scanning`
require the bridge to be enabled. Existing generated configs still point to the stable path. Run the
matching **Show MCP Configuration** command after updating Agendo to refresh that bundle.

The MCP client/agent host owns whether it launches Agendo and what confirmation or approval is
required for each tool call. Agendo does not add a second per-call approval prompt. The extension
bridge is separate: it remains unavailable unless its application-scoped setting is enabled. In
untrusted workspaces, scanner imports fail closed; imports also require saved source configuration
and any required credential in VS Code SecretStorage.

If your host doesn't support MCP, the skill can still work with the todo files directly.
See the [skill guide](skill.md) for example requests.

## Result format

Agendo sends compact [TOON](https://toonformat.dev/) text to the agent by default. To switch to
JSON, use **Settings and About → User Defaults → MCP result format**, or search VS Code Settings
for `agendo.mcp.resultFormat`. Restart the MCP connection after changing the setting.

For maintainers, see the [MCP integration reference](mcp-reference.md).
