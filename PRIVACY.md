# Agendo privacy notice

**Effective:** On first publication.

## Scope and operator

This notice covers the Agendo VS Code extension and its bundled components. The extension has no
publisher-operated telemetry and does not send your workspace data to its publisher (`jakeroxs`).
It works with files on your machine. Optional integrations can send requests to other services or
return data to an agent you configure.

For privacy questions, email [privacy@jakesws.xyz](mailto:privacy@jakesws.xyz).
For general support, use [GitHub Issues](https://github.com/JakeRoxs/agendo/issues).
Issues are public. If you need to contact the developer privately, email
[dev@jakesws.xyz](mailto:dev@jakesws.xyz). The publisher receives the information you choose
to send. Do not include credentials, private project files, or unredacted logs.

## What the extension processes

Agendo reads and writes Markdown todos and related configuration in the todo root selected by the
user. Those files can contain names, task descriptions, code-related paths, scanner findings, and
other information the user enters or imports. Scanner findings and snapshots remain in that local
root until the user removes them; if tracked, copies can remain in Git history, remote repositories,
other clones, or backups.

VS Code workspace state can store scanner import choices such as source, project, branch, and
grouping. Direct SonarQube and FOSSA tokens are stored in VS Code SecretStorage under a server- or
project-scoped key. GitHub CLI and SonarQube CLI authentication is managed by those tools, not
Agendo. SonarQube credentials can also be supplied through supported environment variables when
configured; FOSSA credentials are supplied through the prompt or VS Code SecretStorage. The
extension does not provide a general credential inventory or infer a deletion date.

## Optional network requests

The extension does not run scanner imports during activation, ordinary todo refresh, or canvas
opening. When you import or refresh scanner data, Agendo retrieves results from GitHub, a
user-configured SonarQube server, or FOSSA. With the bridge enabled, a configured MCP client can
also trigger an import using saved configuration and credentials without a separate Agendo
confirmation prompt. Requests can include repository or project identifiers, branches or revisions,
and affected paths. These requests retrieve results without uploading workspace source files for
scanning.

Explicit component source checks or updates retrieve version metadata or component files from the
configured HTTPS source (the defaults are GitHub raw-content URLs). Installing a user-level skill
or canvas is a separate explicit action. The extension's bundled internal viewer does not depend on
installing those user-level copies.

The MCP bridge is off by default and is controlled by the application-scoped
`agendo.mcp.problems.enabled` User setting. When enabled, the extension exposes a local socket or
pipe for the configured agent host and publishes live workspace discovery and diagnostics. The
configured host launches the bundled Node server. Local MCP calls can return todo, session, or
diagnostic content to that host. The host or its model provider may process that content under
their own terms; Agendo does not make that downstream model request. Ask Agent commands can copy
selected context to the operating-system clipboard.

## Recipients, storage, and choices

Scanner services receive only requests made for the selected import or refresh. Component source
hosts receive the explicit metadata or payload requests described above. The local agent host
receives only MCP data requested through its configured connection. Destination and processing
location depend on the user's scanner server, editor, agent host, and providers; Agendo has not
verified their jurisdictions, retention periods, or downstream sharing practices.

To avoid scanner requests, skip manual imports and refreshes and leave the MCP bridge off.
Component source checks and downloads are optional. You can remove MCP client configuration to
stop the client from using local todo and session tools. **Forget Saved Scanner Credential** deletes
one confirmed Agendo SecretStorage entry; it
does not revoke a provider token, remove CLI/environment credentials, or erase imported findings.
To revoke a token, use the provider's controls. To remove local imported data, review and delete
the relevant Markdown and snapshots from each root, then separately address Git history, remotes,
other clones, and backups. Uninstalling Agendo is not a documented data-erasure mechanism.

Agendo does not anonymize todo or scanner content. Local files can remain until you remove them.
VS Code, the Marketplace, and third-party services have their own data handling and retention
practices.
