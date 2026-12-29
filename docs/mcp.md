# Connect your agent to Agendo with MCP

MCP lets your agent work with the todos and session notes in Agendo and read diagnostics already
published by VS Code. Keep using [the Agendo skill](skill.md) or ask in plain language. The agent
chooses and calls the MCP tools for you.

## Setup

1. Install the Agendo extension and open a VS Code workspace with a todo root.
2. Run **Agendo: Show MCP Configuration** from the Command Palette. For Kilo, run
   **Agendo: Show Kilo MCP Configuration** instead.
3. Add the generated entry to your agent host's MCP settings, keeping any existing entries.
   For Kilo, use the user-level configuration.
4. Make sure the host can run `node`, then restart the MCP connection.
5. Ask your agent: “Use the Agendo MCP connection to summarize the todos in this workspace.”
   Check that it confirms the connection worked and reports on the intended todo root.

If your host doesn't support MCP, the skill can still work with the todo files directly.
See the [skill guide](skill.md) for example requests.

## Result format

Agendo sends compact [TOON](https://toonformat.dev/) text to the agent by default. To switch to
JSON, use **Settings and About → User Defaults → MCP result format**, or search VS Code Settings
for `agendo.mcp.resultFormat`. Restart the MCP connection after changing the setting.

For maintainers, see the [MCP integration reference](mcp-reference.md).
