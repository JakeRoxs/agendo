# SonarQube IDE diagnostics

Read this when checking editor-published SonarQube/SonarLint diagnostics. This is not a server scan and does not trigger analysis. For scanner imports and findings, see [scanner workflows](./scanner-workflows.md).

1. Resolve file, workspace folder and VS Code window. If bridge routing is ambiguous, list diagnostic bridges and compare workspace name/available folders; ask if multiple windows remain plausible. Relist stale bridge IDs.
2. Open the file in the correct window. Confirm analysis for current contents if the host exposes analysis status/action; a filesystem read or open editor alone does not prove analysis finished.
3. Query `get_problems` on that bridge/window and file. `bridgeId` selects a diagnostic bridge; `workspaceFolder` selects an open folder inside that bridge; `path` is relative to it. Verify resolved folder when returned and narrow truncated results.
4. If current-file analysis is unconfirmed or still running, an empty result is inconclusive. After confirmed analysis, say only that no matching diagnostics were published at capture time. Folder-level results do not prove every file was analyzed.

Only diagnostics with a SonarQube/SonarLint `source` or `code` belong in SonarQube scanner evidence. Keep IDE snapshot source/time separate from server-scanner evidence. If no stable issue identity exists, do not fabricate an `sq-*` identity; track it as a regular todo.
