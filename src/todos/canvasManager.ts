import * as os from "node:os";
import * as vscode from "vscode";
import { get, Settings } from "../configuration";
import { out } from "../output";
import {
  checkSourceVersion,
  compareVersions,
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

/** Files shipped by earlier canvas versions that must not linger after an update. */
const OBSOLETE_FILES = ["package.json"];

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
 * `.canvas-meta.json`. An older project-level copy in the workspace's
 * `.github/extensions/` is migrated away so the canvas is not registered twice.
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

  private get legacyDir(): vscode.Uri | undefined {
    const folder = vscode.workspace.workspaceFolders?.[0];
    return folder
      ? vscode.Uri.joinPath(folder.uri, ".github", "extensions", CANVAS_NAME)
      : undefined;
  }

  private async readVersion(dir: vscode.Uri): Promise<string | undefined> {
    try {
      const meta = JSON.parse(await readText(vscode.Uri.joinPath(dir, META_FILE)));
      return typeof meta.version === "string" ? meta.version : undefined;
    } catch {
      return undefined;
    }
  }

  /** Include metadata-only partial installs so automatic repair cannot downgrade them. */
  private async hasCanvasCopy(dir: vscode.Uri): Promise<boolean> {
    for (const file of [META_FILE, "extension.mjs"]) {
      try {
        await vscode.workspace.fs.stat(vscode.Uri.joinPath(dir, file));
        return true;
      } catch (error) {
        if (!(error instanceof vscode.FileSystemError) || error.code !== "FileNotFound") {
          throw error;
        }
      }
    }
    return false;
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

  /**
   * Provision the bundled canvas at the user level on first activation and
   * when the installed copy is the same version but incomplete, or an older
   * version. Never contacts the configured source, never overwrites a newer,
   * equal-complete, or unknown installed copy, and never downgrades a newer
   * legacy workspace copy. Returns whether a copy was made.
   */
  async ensureBundledInstalled(): Promise<boolean> {
    const bundledVersion = await this.readVersion(this.bundledDir);
    const installedVersion = await this.readVersion(this.installDir);
    const hasCopy = await this.hasCanvasCopy(this.installDir);
    // An equal-version install is only rewritten when required files are
    // missing; a complete equal copy (even with modified content) is left
    // untouched so local edits survive.
    const equalVersion =
      hasCopy &&
      isValidComponentVersion(installedVersion) &&
      isValidComponentVersion(bundledVersion) &&
      compareVersions(bundledVersion, installedVersion) === 0;
    const repairEqual = equalVersion && !(await this.isCanvasComplete(this.installDir));
    if (
      !shouldInstallBundled({
        bundledVersion,
        installedVersion,
        hasCopy,
        installMissing: true,
        repairEqual,
      })
    ) {
      // Keep the prior migration behavior without rewriting a complete equal copy.
      // A preserved newer or unknown user install may be partial: it is not proof
      // that retiring the workspace copy is safe.
      if (equalVersion && !repairEqual) await this.removeLegacyCopy();
      return false;
    }
    const legacy = this.legacyDir;
    if (legacy && (await this.hasCanvasCopy(legacy))) {
      const legacyVersion = await this.readVersion(legacy);
      if (
        !isValidComponentVersion(legacyVersion) ||
        compareVersions(bundledVersion, legacyVersion) < 0
      ) {
        return false;
      }
    }
    await this.install();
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

  /**
   * Copy the bundled canvas to the user-level extensions folder. Payload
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
    for (const obsolete of OBSOLETE_FILES) {
      try {
        await vscode.workspace.fs.delete(vscode.Uri.joinPath(dir, obsolete));
      } catch {
        // Already absent
      }
    }
    out`Installed ${CANVAS_NAME} canvas to ${dir.fsPath}`;
    await this.removeLegacyCopy();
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
    const files = await Promise.all(
      CANVAS_FILES.filter((relative) => relative !== META_FILE).map(async (relative) => ({
        relative,
        body: await this.fetchSourceText(`${baseUrl}/${relative}`),
      })),
    );
    const dir = this.installDir;
    await vscode.workspace.fs.createDirectory(vscode.Uri.joinPath(dir, "assets"));
    for (const { relative, body } of files) {
      const parts = relative.split("/");
      const target = vscode.Uri.joinPath(dir, ...parts);
      await vscode.workspace.fs.writeFile(target, Buffer.from(body, "utf8"));
    }
    for (const obsolete of OBSOLETE_FILES) {
      try {
        await vscode.workspace.fs.delete(vscode.Uri.joinPath(dir, obsolete));
      } catch {
        // Already absent
      }
    }
    // Always retain the bundled metadata bytes after verifying the source
    // version. A mirror may reformat metadata, but must not stamp a partial
    // source payload as a distinct bundled release.
    await vscode.workspace.fs.writeFile(
      vscode.Uri.joinPath(dir, META_FILE),
      Buffer.from(bundledMetaText, "utf8"),
    );
    out`Updated ${CANVAS_NAME} canvas from ${baseUrl}`;
    await this.removeLegacyCopy();
  }

  /**
   * Remove the workspace copy if it is one of ours and not newer than the
   * installed copy. Retiring a newer or unknown legacy copy would downgrade an
   * independently-versioned canvas, so it is preserved.
   */
  private async removeLegacyCopy(): Promise<void> {
    const legacy = this.legacyDir;
    if (!legacy) return;
    const legacyVersion = await this.readVersion(legacy);
    if (!isValidComponentVersion(legacyVersion)) {
      // Unknown/malformed legacy copy: preserve, do not guess it is older.
      return;
    }
    const installedVersion = await this.readVersion(this.installDir);
    if (!isValidComponentVersion(installedVersion)) return;
    // Only retire the legacy copy when it is not newer than the installed copy,
    // so migration never downgrades an independently-versioned newer canvas.
    if (compareVersions(installedVersion, legacyVersion) >= 0) {
      await vscode.workspace.fs.delete(legacy, { recursive: true, useTrash: false });
      out`Removed project-level ${CANVAS_NAME} canvas at ${legacy.fsPath}; the user-level copy replaces it`;
    }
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
