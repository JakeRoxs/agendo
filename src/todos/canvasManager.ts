import * as os from "node:os";
import * as vscode from "vscode";
import { out } from "../output";
import { shouldInstallBundled } from "./componentVersions";
import { readText } from "./fileSystem";

const CANVAS_NAME = "agendo-work-session";
const META_FILE = ".canvas-meta.json";

/** Write metadata last so an incomplete write does not advertise the new version. */
const CANVAS_FILES = [
  "agent-requests.mjs",
  "proposals.mjs",
  "approval.mjs",
  "board.html",
  "board.mjs",
  "copilot-extension.json",
  "digest.mjs",
  "errors.mjs",
  "extension.mjs",
  "server.mjs",
  "settings.mjs",
  "sectionOrder.mjs",
  "statusLifecycle.js",
  "todos.mjs",
  "page.mjs",
  "markdown.mjs",
  "assets/page.css",
  "assets/page.js",
  "assets/settings.js",
  META_FILE,
];

/** Result of comparing the bundled canvas against the installed copy. */
export interface CanvasStatus {
  installed: boolean;
  installedVersion?: string;
  bundledVersion?: string;
  updateAvailable: boolean;
}

/**
 * Installs and updates the bundled `agendo-work-session` Copilot canvas at
 * user level (`<COPILOT_HOME or ~/.copilot>/extensions/`), which every Copilot
 * session loads regardless of workspace, like the skill in `~/.agents`.
 * Versioned independently of the extension and the skill through
 * `.canvas-meta.json`. Delivery is bundle-only: the bytes come from the
 * extension's own resources and never from a remote source. User-level
 * installation and updates happen only through explicit, confirmed commands;
 * opening Agendo's internal canvas viewer uses bundled files.
 */
export class CanvasManager {
  constructor(private readonly extensionUri: vscode.Uri) {}

  private get bundledDir(): vscode.Uri {
    return vscode.Uri.joinPath(this.extensionUri, "resources", "canvas", CANVAS_NAME);
  }

  private get installDir(): vscode.Uri {
    const home =
      process.env.COPILOT_HOME ||
      vscode.Uri.joinPath(vscode.Uri.file(os.homedir()), ".copilot").fsPath;
    return vscode.Uri.joinPath(vscode.Uri.file(home), "extensions", CANVAS_NAME);
  }

  private async readVersion(dir: vscode.Uri): Promise<string | undefined> {
    try {
      const meta = JSON.parse(await readText(vscode.Uri.joinPath(dir, META_FILE)));
      return typeof meta.version === "string" ? meta.version : undefined;
    } catch {
      return undefined;
    }
  }

  /**
   * True when every file the bundled canvas ships is present at the given
   * location. Obsolete files from earlier versions are not required, and the
   * content of existing files is not compared — only presence counts.
   */
  private async isCanvasComplete(dir: vscode.Uri): Promise<boolean> {
    for (const relative of CANVAS_FILES) {
      try {
        await vscode.workspace.fs.stat(vscode.Uri.joinPath(dir, ...relative.split("/")));
      } catch (error) {
        if (error instanceof vscode.FileSystemError && error.code === "FileNotFound") {
          return false;
        }
        throw error;
      }
    }
    return true;
  }

  /** Compare bundled vs installed versions. */
  async getStatus(): Promise<CanvasStatus> {
    const bundledVersion = await this.readVersion(this.bundledDir);
    const installedVersion = await this.readVersion(this.installDir);
    let installed = false;
    try {
      await vscode.workspace.fs.stat(vscode.Uri.joinPath(this.installDir, "extension.mjs"));
      installed = true;
    } catch {
      // Missing entry point is not an installed canvas.
    }
    const bundledPayloadComplete = await this.isCanvasComplete(this.bundledDir);
    return {
      installed,
      installedVersion,
      bundledVersion,
      updateAvailable:
        bundledPayloadComplete &&
        shouldInstallBundled({
          bundledVersion,
          installedVersion,
          hasCopy: installed,
          installMissing: false,
        }),
    };
  }

  /** Exact destination shown before a user confirms a bundled install. */
  getInstallPath(): string {
    return this.installDir.fsPath;
  }

  /**
   * Copy the bundled canvas to the user-level extensions folder. The command
   * caller must obtain confirmation before invoking this method. Payload
   * files are written first and `.canvas-meta.json` last so a partially
   * failed copy is never recorded as the installed version. Note: if the
   * previous metadata is replaced before the new metadata is written, the
   * copy becomes an unknown (preserved) install — there is no automatic
   * retry of a failed fresh install.
   */
  async install(): Promise<void> {
    const dir = this.installDir;
    await vscode.workspace.fs.createDirectory(vscode.Uri.joinPath(dir, "assets"));
    for (const relative of CANVAS_FILES) {
      const parts = relative.split("/");
      const bytes = await vscode.workspace.fs.readFile(
        vscode.Uri.joinPath(this.bundledDir, ...parts),
      );
      await vscode.workspace.fs.writeFile(vscode.Uri.joinPath(dir, ...parts), bytes);
    }
    out`Installed ${CANVAS_NAME} canvas to ${dir.fsPath}`;
  }
}
