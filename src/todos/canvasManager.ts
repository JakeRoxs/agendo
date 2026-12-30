import * as os from "node:os";
import * as vscode from "vscode";
import { get, Settings } from "../configuration";
import { out } from "../output";
import {
  checkSourceVersion,
  isValidComponentVersion,
  type SourceVersion,
  shouldInstallBundled,
} from "./componentVersions";
import { readText } from "./fileSystem";
import { fetchText } from "./skillManager";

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
export interface CanvasStatus extends SourceVersion {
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
 * `.canvas-meta.json`. User-level installation and updates happen only through
 * explicit commands; opening Agendo's internal canvas viewer uses bundled files.
 */
export class CanvasManager {
  private sourceStatus?: SourceVersion;
  constructor(
    private readonly extensionUri: vscode.Uri,
    private readonly fetchSourceText: typeof fetchText = fetchText,
  ) {}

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
  async getStatus(checkSource = false): Promise<CanvasStatus> {
    const bundledVersion = await this.readVersion(this.bundledDir);
    const installedVersion = await this.readVersion(this.installDir);
    let installed = false;
    try {
      await vscode.workspace.fs.stat(vscode.Uri.joinPath(this.installDir, "extension.mjs"));
      installed = true;
    } catch {
      // Missing entry point is not an installed canvas.
    }
    const sourceUrl = (get<string>(Settings.CanvasUpdateSource) || "").trim();
    if (checkSource) this.sourceStatus = await checkSourceVersion(sourceUrl, META_FILE, fetchText);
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
      ...(this.sourceStatus?.sourceUrl === sourceUrl ? this.sourceStatus : { sourceUrl }),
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

  /**
   * Refresh the installed canvas from the configured GitHub raw source. The
   * source is expected to be a raw base URL under which the canvas files live.
   */
  async updateFromSource(): Promise<void> {
    const base = (get<string>(Settings.CanvasUpdateSource) || "").trim();
    if (!base) {
      throw new Error("No canvas update source configured (agendo.canvasUpdateSource).");
    }
    const baseUrl = stripTrailingSlashes(base);
    const bundledMetaText = await readText(vscode.Uri.joinPath(this.bundledDir, META_FILE));
    const bundledMeta = JSON.parse(bundledMetaText);
    const sourceMetaText = await this.fetchSourceText(`${baseUrl}/${META_FILE}`);
    const sourceMeta = JSON.parse(sourceMetaText);
    if (
      !isValidComponentVersion(bundledMeta.version) ||
      !isValidComponentVersion(sourceMeta.version) ||
      sourceMeta.version !== bundledMeta.version
    ) {
      throw new Error(
        `Canvas source version ${String(sourceMeta.version)} does not match bundled version ${String(bundledMeta.version)}; refusing a partial or mismatched update.`,
      );
    }
    if (sourceMetaText !== bundledMetaText) {
      throw new Error("Canvas source metadata differs from the bundled file; refusing update.");
    }
    const files = await Promise.all(
      CANVAS_FILES.filter((relative) => relative !== META_FILE).map(async (relative) => {
        const [body, bundledBytes] = await Promise.all([
          this.fetchSourceText(`${baseUrl}/${relative}`),
          vscode.workspace.fs.readFile(vscode.Uri.joinPath(this.bundledDir, ...relative.split("/"))),
        ]);
        if (!Buffer.from(body, "utf8").equals(bundledBytes)) {
          throw new Error(`Canvas source payload differs from bundled file ${relative}; refusing update.`);
        }
        return { relative, bundledBytes };
      }),
    );
    const dir = this.installDir;
    await vscode.workspace.fs.createDirectory(vscode.Uri.joinPath(dir, "assets"));
    for (const { relative, bundledBytes } of files) {
      const parts = relative.split("/");
      const target = vscode.Uri.joinPath(dir, ...parts);
      await vscode.workspace.fs.writeFile(target, bundledBytes);
    }
    // Always retain the bundled metadata bytes after requiring an exact source
    // match, so the installed copy remains byte-identical to the extension.
    await vscode.workspace.fs.writeFile(
      vscode.Uri.joinPath(dir, META_FILE),
      Buffer.from(bundledMetaText, "utf8"),
    );
    out`Updated ${CANVAS_NAME} canvas after verifying the configured source against the bundled files`;
  }
}

/** Remove any trailing '/' characters without regex backtracking. */
function stripTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value.charAt(end - 1) === "/") {
    end--;
  }
  return value.slice(0, end);
}
