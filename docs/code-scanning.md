# Code scanning

Agendo can import findings from CodeQL, SonarQube, and FOSSA as ordinary Markdown todos in your
configured root. Importing is always explicit: activation, normal refresh, and opening the canvas never
contact scanner services on their own.

## Importing

Open a trusted source-code workspace, not a manual todo root. Run **Agendo: Import Code-Scanning
Todos…** from the Command Palette or the **Code Scanning** view. This retrieves existing results
rather than running an analysis.
Pick a source, then either **Use last configuration** (repeats that scanner's last successful import
for the active todo root, including branch, grouping, and the SonarQube project when applicable) or
configure the import fresh.

### Authentication per source

| Source | Auth | Notes |
| --- | --- | --- |
| CodeQL | GitHub CLI (`gh auth login`) | Your account must be able to read code-scanning alerts for the repository |
| SonarQube | Active `sonar` CLI connection (`sonar auth login`) or a direct user token | The CLI path reuses the login without reading its stored token. Direct tokens are stored in VS Code SecretStorage, never in todo files or settings. The server must use HTTPS except for loopback |
| FOSSA | API token per project locator | Stored in VS Code SecretStorage |

SonarQube imports issues and checks for duplicated code, not Security Hotspots. For FOSSA,
confirm the project Agendo finds from your Git remote or enter its locator manually.

## Forgetting saved credentials and removing data

Run **Agendo: Forget Saved Scanner Credential…** and enter the exact SonarQube server URL or
FOSSA project locator. Agendo asks for confirmation before deleting only that key from VS Code
SecretStorage. Because a key is shared by workspaces using the same server or project, those
workspaces may need to authenticate again. The command does not enumerate SecretStorage, remove
workspace import preferences, sign out of `gh` or `sonar`, revoke provider access, or delete
findings.

After forgetting a direct token, a later interactive import or refresh can ask for credentials
again; a noninteractive MCP import fails when its saved credential is unavailable. Environment
tokens and GitHub/Sonar CLI sessions are separate authentication sources and are not removed by
this command. To invalidate a token, revoke it with its provider; forgetting it locally is not
revocation.

Imported todos and scanner snapshots remain in the configured todo root. Review and deliberately
remove local copies there, including any human notes you need to preserve. Deletion from a working
tree does not remove copies from Git history, other clones, backups, clipboard contents, host logs,
or provider systems. The extension does not promise deletion on uninstall. Provider retention and
processing are controlled by the provider and account configuration.

### Branches and revisions

CodeQL lists repository branches from GitHub. SonarQube lists analyzed project branches where
the server supports them. Use **Agendo: Refresh Imported Todo** to check one todo against
its original scanner project and grouping. If the todo tracks multiple branches, choose which
branch to refresh. That refresh does not clear or replace evidence from the other branches.

FOSSA pins findings to an exact project revision. Agendo reads the last analyzed revision from project
metadata and never guesses it; a revision change alone is not proof of freshness, so a refresh still
verifies findings against the pinned revision.

### Grouping

| Choice | Creates | Available for |
| --- | --- | --- |
| **By file** (default) | One todo per affected file, with all findings for that file | CodeQL, SonarQube |
| **By rule/type** | One todo per rule across affected files | CodeQL, SonarQube |
| **By issue type** | One todo per issue type across packages | FOSSA |
| **By individual issue** | One todo per scanner finding | All sources |
| **By package** (default) | One todo per affected dependency package | FOSSA only |

File-grouped imports use one todo per file in the CodeQL repository or SonarQube server and
project. FOSSA imports grouped by package use one todo per package in the project, with affected
versions recorded in the findings. Each todo keeps separate evidence for each imported branch.
Other grouping modes remain branch-scoped.

If one existing todo matches, Agendo keeps its ID and adds the new branch's evidence to it.
If multiple existing todos already represent the same file or package, Agendo stops the import
and lists their IDs instead of picking a file and discarding the others. Reconcile those records
before re-importing.

## Files and IDs

Each scanner source has an independent ID sequence under the configured todo root:

```text
docs/todos/
  001-pending-p2-regular-todo.md
  code-scanning/
    codeql/cql-001-pending-p1-src-example-ts.md
    sonarqube/sq-001-pending-p2-src-example-ts.md
    fossa/fossa-001-pending-p2-package-example.md
```

The full prefixed ID is the identity and dependency key; it never consumes a regular numeric ID. The
**Code Scanning** view and board have their own search, filters, digest, date sorting, and layout.
Scanner todos still share dependencies with regular todos and can open in the work-session canvas.

## Refresh and reconciliation

- A successful CodeQL or SonarQube refresh clears ordinary findings absent from that scope.
  Findings explicitly reported as resolved are cleared; open or unknown findings require review
- FOSSA requires evidence of a completed project scan for the selected revision before absence
  can clear a finding. Repeating the same scan preserves prior clearance but doesn't establish
  new clearance. Incomplete results don't clear missing findings
- Ignored FOSSA findings remain visible. If only ignored findings remain after a complete
  import, the todo goes to the backlog rather than being marked complete. Cancelled todos stay cancelled
- For tracked SonarQube duplications, Agendo queries the file's duplication details on the selected
  branch. A successful response with no blocks clears the finding, including when the duplication list
  is omitted. Failed or inconclusive requests leave it flagged, and clearance does not carry over
  to other branches
- A refresh that finds nothing to update leaves the todo file unchanged, including its retrieval date
  and work log. The date in Scanner Evidence belongs to the saved evidence, not the most recent check
- An import can complete a todo once all findings are cleared and the remaining acceptance criteria are
  checked. A completed todo that no longer meets those conditions moves back to **In Progress**
- The import updates Resume Context and records observed results in the Work Log. Review and test
  verification still require their own checks

Scanner findings and human verification are separate criteria. Importer-generated finding rows are
scanner state: they are not human acceptance criteria and are not toggled by test runs or code changes.

## Scanner Evidence

The managed **Scanner Evidence** section includes affected locations,
source links, and rule context. Preserve `scan_identity`, `scan_grouping`, and `scan_target` frontmatter
and the importer-managed evidence blocks when editing scanner todos by hand. Human verification notes
belong in the Work Log, outside the managed block.

## URL privacy

Agendo omits the SonarQube server URL from generated issue references and uses
`sonarqube:<server fingerprint>:<project key>` in frontmatter and snapshots. The SHA-256
fingerprint distinguishes servers that reuse a project key. A refresh that rewrites legacy
evidence migrates the old `<server>#<project>` scope. Review imported text and human notes
before sharing; this is not a general-purpose redaction tool.

Clickable finding links are resolved at runtime:

1. The `agendo.codeScanning.sonarqube.url` setting resolved for the active root
2. The saved import record for the root, when the setting is unset or invalid
3. If both fail, the diagnostic message names no URL

Direct tokens stay in VS Code SecretStorage. CLI authentication remains with the respective CLI.
