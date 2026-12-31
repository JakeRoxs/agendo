# Agendo privacy notice — draft for owner review

> **Not approved for publication.** The publisher must verify the facts below, choose an effective
> date before this can be linked from a release or
> Marketplace listing. This draft is not legal advice and does not determine whether a particular
> law applies.

## Scope and operator

Agendo does not send your todos, scanner findings, or diagnostics to its publisher (`jakeroxs`)
for collection or storage. The extension works with files in your workspace. Optional integrations
can send requests to other services or return data to an agent you configure.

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
opening. When the user explicitly imports or refreshes scanner data, or a configured local MCP
host calls the scanner-import tool, Agendo retrieves results from GitHub, a user-configured
SonarQube server, or FOSSA. Requests can include repository/project identifiers, branch or revision
identifiers, and affected paths as required by the selected operation. These code paths retrieve
scanner results; they do not submit workspace source files for scanning.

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

Users can avoid scanner and component requests by not invoking their commands. Users can keep the
MCP bridge disabled, remove their client configuration separately, and avoid invoking Ask Agent
commands. **Forget Saved Scanner Credential** deletes one confirmed Agendo SecretStorage entry; it
does not revoke a provider token, remove CLI/environment credentials, or erase imported findings.
To revoke a token, use the provider's controls. To remove local imported data, review and delete
the relevant Markdown and snapshots from each root, then separately address Git history, remotes,
other clones, and backups. Uninstalling Agendo is not a documented data-erasure mechanism.

Agendo does not claim that data is anonymized. No retention duration is promised for local files,
Git copies, clipboard contents, editor state, scanner services, agent hosts, or model providers.
The extension source reviewed for this draft contains no Agendo telemetry client, but this is a
source-review observation, not a guarantee about VS Code, dependencies, Marketplace rendering, or
third-party services.

## Owner review required

- Confirm publisher/operator identity
- Approve the effective date and this policy's scope and factual wording
- Obtain legal review of Marketplace Agreement §8(b)(ii) separately from §8(b)(iii)
- Confirm any Microsoft request for additional §8(b)(iii) item 6 details
- Use the approved repository location (`PRIVACY.md`) and verify its public link before listing it
- Recheck the policy after material changes to network requests, storage, defaults, or MCP behavior
