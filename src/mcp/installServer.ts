import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { ExtensionContext } from "vscode";
import { get, Settings } from "../configuration";

type StorageContext = Pick<ExtensionContext, "globalStorageUri">;
let pendingFormatSync = Promise.resolve();

export function syncMcpResultFormat(context: StorageContext): Promise<void> {
  const directory = join(context.globalStorageUri.fsPath, "mcp");
  const sync = pendingFormatSync.then(() => {
    const format = get<string>(Settings.McpResultFormat) === "json" ? "json" : "toon";
    return writeInstalledFile(directory, "result-format", Buffer.from(format));
  });
  pendingFormatSync = sync.catch(() => {});
  return sync;
}

export async function installMcpServer(
  context: Pick<ExtensionContext, "extensionPath" | "globalStorageUri">,
): Promise<string> {
  const filename = "server.bundle.mjs";
  const bundle = await readFile(join(context.extensionPath, "resources", "mcp", filename));
  const directory = join(context.globalStorageUri.fsPath, "mcp");
  await syncMcpResultFormat(context);
  await writeInstalledFile(directory, filename, bundle);
  return join(directory, filename);
}

async function writeInstalledFile(directory: string, filename: string, contents: Buffer): Promise<void> {
  const target = join(directory, filename);
  try {
    if (contents.equals(await readFile(target))) return;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }

  await mkdir(directory, { recursive: true });
  // Replace the complete file so a client never reads a partial copy.
  const temporary = join(directory, `${randomUUID()}.tmp`);
  try {
    await writeFile(temporary, contents, { flag: "wx" });
    await rename(temporary, target);
  } finally {
    await rm(temporary, { force: true });
  }
}
