import * as os from "node:os";
import * as vscode from "vscode";
import { out } from "../output";
import { shouldInstallBundled } from "./componentVersions";
import { readText } from "./fileSystem";

export { compareVersions } from "./componentVersions";

const SKILL_META_FILE = ".skill-meta.json";
const SKILL_PAYLOAD_MANIFEST = ".skill-payload.json";
const LEGACY_SKILL_FILES = [
  "SKILL.md",
  "reconcile.md",
  "subagent-workflow.md",
  "assets/todo-template.md",
];

/**
 * The skill entry point. A bundle without it is corrupt, not merely partial,
 * so the copy is refused rather than silently skipped.
 */
const SKILL_ENTRY_POINT = "SKILL.md";

/** Bounds so a damaged or hostile payload cannot loop or exhaust memory. */
const PAYLOAD_MAX_DEPTH = 6;
const PAYLOAD_MAX_FILES = 512;

/**
 * Discover the bundled payload recursively.
 *
 * A static allowlist silently drops reference files added after it was written
 * (for example a new `references/*.md`), leaving an installed skill whose
 * relative links point at nothing. Enumerating the bundle keeps the installer
 * in sync with whatever actually ships. Dotfiles are extension metadata, not
 * payload, and are written separately.
 */
async function listPayloadFiles(root: vscode.Uri): Promise<string[]> {
  const found: string[] = [];
  const walk = async (uri: vscode.Uri, prefix: string, depth: number): Promise<void> => {
    if (depth > PAYLOAD_MAX_DEPTH) {
      throw new Error(`Bundled skill payload exceeds maximum depth ${PAYLOAD_MAX_DEPTH}`);
    }
    const entries = await vscode.workspace.fs.readDirectory(uri);
    for (const [name, type] of entries) {
      if (name.startsWith(".")) continue;
      if (found.length >= PAYLOAD_MAX_FILES) {
        throw new Error(`Bundled skill payload exceeds maximum file count ${PAYLOAD_MAX_FILES}`);
      }
      const relative = prefix ? `${prefix}/${name}` : name;
      if (type === vscode.FileType.Directory) {
        await walk(vscode.Uri.joinPath(uri, name), relative, depth + 1);
      } else if (isFileOrFileSymlink(type)) {
        found.push(relative);
      }
    }
  };
  await walk(root, "", 0);
  return found;
}

/** Result of comparing the bundled skill against the installed one. */
export interface SkillStatus {
  installed: boolean;
  installedVersion?: string;
  bundledVersion?: string;
  updateAvailable: boolean;
}

/**
 * Installs and updates the bundled `agendo` skill into the user's agent
 * skills directory (`~/.agents/skills/agendo/`). Delivery is bundle-only: the
 * bytes come from the extension's own resources and never from a remote
 * source.
 */
export class SkillManager {
  constructor(private readonly extensionUri: vscode.Uri) {}

  /** URI of the skill assets bundled inside the extension. */
  private get bundledDir(): vscode.Uri {
    return vscode.Uri.joinPath(this.extensionUri, "resources", "skill");
  }

  /** URI of the on-disk install location for the skill. */
  private get installDir(): vscode.Uri {
    return vscode.Uri.joinPath(vscode.Uri.file(os.homedir()), ".agents", "skills", "agendo");
  }

  /** True when a skill is already installed on disk. */
  async isInstalled(): Promise<boolean> {
    try {
      await vscode.workspace.fs.stat(vscode.Uri.joinPath(this.installDir, "SKILL.md"));
      return true;
    } catch {
      return false;
    }
  }

  /**
   * True when any evidence of a skill install exists — metadata or the
   * entry point — so automatic updates never downgrade partial or foreign
   * copies.
   */
  private async hasSkillCopy(dir: vscode.Uri): Promise<boolean> {
    for (const file of [SKILL_META_FILE, "SKILL.md"]) {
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
   * Refresh an already-installed skill from the bundled copy: installs only
   * when the bundled version is valid and strictly newer. Never provisions a
   * first-time install (that stays user opt-in) and never contacts the remote
   * source. Returns whether the installed copy was replaced.
   */
  async ensureBundledInstalled(): Promise<boolean> {
    const bundledVersion = await this.readVersion(this.bundledDir);
    const installedVersion = await this.readVersion(this.installDir);
    const hasCopy = await this.hasSkillCopy(this.installDir);
    if (
      !shouldInstallBundled({
        bundledVersion,
        installedVersion,
        hasCopy,
        installMissing: false,
      })
    ) {
      return false;
    }
    await this.install();
    return true;
  }

  private async readVersion(dir: vscode.Uri): Promise<string | undefined> {
    try {
      const meta = JSON.parse(await readText(vscode.Uri.joinPath(dir, SKILL_META_FILE)));
      return typeof meta.version === "string" ? meta.version : undefined;
    } catch {
      return undefined;
    }
  }

  /** Compare bundled vs installed versions. */
  async getStatus(): Promise<SkillStatus> {
    const installed = await this.isInstalled();
    const bundledVersion = await this.readVersion(this.bundledDir);
    const installedVersion = installed ? await this.readVersion(this.installDir) : undefined;
    // A bundle missing its entry point cannot be installed, so it must not be
    // advertised as an available update even when its metadata looks newer.
    const bundledEntryPointPresent = await this.hasBundledEntryPoint();
    return {
      installed,
      installedVersion,
      bundledVersion,
      updateAvailable:
        bundledEntryPointPresent &&
        shouldInstallBundled({
          bundledVersion,
          installedVersion,
          hasCopy: installed,
          installMissing: false,
        }),
    };
  }

  /**
   * True when the bundle still carries its entry point. `install` refuses a
   * bundle without it, so `getStatus` must not advertise such a bundle as an
   * available update.
   */
  private async hasBundledEntryPoint(): Promise<boolean> {
    try {
      await vscode.workspace.fs.stat(vscode.Uri.joinPath(this.bundledDir, SKILL_ENTRY_POINT));
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Copy the bundled skill files into the install directory. The payload is
   * discovered recursively from the bundle so newly added reference files are
   * never silently omitted. `.skill-meta.json` is written last so a partially
   * failed update is never recorded as a successful version.
   */
  async install(): Promise<void> {
    const payload = await this.payload();
    await vscode.workspace.fs.createDirectory(this.installDir);
    for (const relative of payload) {
      await this.copyInto(this.installDir, relative);
    }
    await this.pruneObsoletePayload(this.installDir, payload);
    await vscode.workspace.fs.writeFile(
      vscode.Uri.joinPath(this.installDir, SKILL_PAYLOAD_MANIFEST),
      Buffer.from(JSON.stringify(payload, null, 2), "utf8"),
    );
    await this.copyInto(this.installDir, SKILL_META_FILE);
    out`Installed agendo skill to ${this.installDir.fsPath}`;
  }

  /**
   * Relative payload paths shipped by the bundle, excluding the metadata file.
   * Rejects a bundle missing its entry point so a corrupt copy is never
   * advertised as a successful install.
   */
  private async payload(): Promise<string[]> {
    const files = await listPayloadFiles(this.bundledDir);
    if (!files.includes(SKILL_ENTRY_POINT)) {
      throw new Error(`Bundled skill payload is missing ${SKILL_ENTRY_POINT}`);
    }
    return files;
  }

  private async copyInto(dir: vscode.Uri, relative: string): Promise<void> {
    const parts = relative.split("/");
    if (parts.length > 1) {
      await vscode.workspace.fs.createDirectory(vscode.Uri.joinPath(dir, ...parts.slice(0, -1)));
    }
    const bytes = await vscode.workspace.fs.readFile(
      vscode.Uri.joinPath(this.bundledDir, ...parts),
    );
    await vscode.workspace.fs.writeFile(vscode.Uri.joinPath(dir, ...parts), bytes);
  }

  /**
   * Remove only files recorded as previously managed by this installer. A
   * missing manifest falls back to the legacy file list, as before. A corrupt
   * or invalid manifest records nothing trustworthy, so nothing is pruned;
   * it is rewritten on the next successful install, so one damaged file can
   * never permanently block updates.
   */
  private async pruneObsoletePayload(dir: vscode.Uri, currentPayload: string[]): Promise<void> {
    const previousPayload = await this.readPreviousPayload(dir);
    if (!previousPayload) return;

    const current = new Set(currentPayload);
    for (const relative of previousPayload) {
      if (current.has(relative)) continue;
      await this.deleteObsoletePayloadFile(dir, relative);
    }
  }

  /**
   * Returns undefined when the manifest exists but cannot be trusted.
   * Missing manifests retain the legacy pruning behavior.
   */
  private async readPreviousPayload(dir: vscode.Uri): Promise<string[] | undefined> {
    try {
      const parsed: unknown = JSON.parse(
        Buffer.from(
          await vscode.workspace.fs.readFile(vscode.Uri.joinPath(dir, SKILL_PAYLOAD_MANIFEST)),
        ).toString("utf8"),
      );
      return Array.isArray(parsed) && parsed.every(isSafePayloadPath) ? parsed : undefined;
    } catch (error) {
      if (error instanceof vscode.FileSystemError && error.code === "FileNotFound") {
        return LEGACY_SKILL_FILES;
      }
      // Corrupt or unreadable manifest: treat it as unknown.
      return undefined;
    }
  }

  private async deleteObsoletePayloadFile(dir: vscode.Uri, relative: string): Promise<void> {
    try {
      await vscode.workspace.fs.delete(
        vscode.Uri.joinPath(dir, ...relative.split("/")),
        { useTrash: false },
      );
    } catch (error) {
      if (!(error instanceof vscode.FileSystemError) || error.code !== "FileNotFound") {
        throw error;
      }
    }
  }
}

/**
 * FileType values may include the SymbolicLink flag. Compare both documented
 * file values explicitly instead of using a bitwise test that looks accidental.
 */
function isFileOrFileSymlink(type: vscode.FileType): boolean {
  return (
    type === vscode.FileType.File ||
    type === (vscode.FileType.File | vscode.FileType.SymbolicLink)
  );
}

function isSafePayloadPath(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    !value.startsWith("/") &&
    value.split("/").every((part) => part.length > 0 && part !== "." && part !== ".." && !part.startsWith("."))
  );
}
