import * as assert from "node:assert";
import * as crypto from "node:crypto";
import * as fs from "node:fs/promises";
import * as net from "node:net";
import * as os from "node:os";
import * as path from "node:path";
import { pathToFileURL } from "node:url";

/**
 * Regression coverage for PR 49 finding 4931848499: bridge routing must select
 * the bridge that owns the requested workspace root, not the MCP process
 * working directory. The host-PID restriction stays absolute — a root owned by
 * another window fails closed rather than silently reaching the caller's
 * unrelated bridge.
 */

type Registration = {
  endpoint: string;
  hostPid: number;
  workspace: string;
  rootMode: string;
  label?: string;
};

const loadModule = new Function("url", "return import(url)") as (url: string) => Promise<any>;

/** Loaded once in suiteSetup; used by every test in this suite. */
let discovery: any;

function identityFor(root: string): string {
  return discovery.workspaceIdentity(root);
}

/** Build a registration tree and a live unix socket for each endpoint. */
async function makeRegistry(
  entries: Array<{ workspace: string; hostPid: number; label?: string; directoryRoot?: string }>,
): Promise<{ directory: string; endpoints: Map<string, string>; sockets: net.Server[] }> {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "agendo-routing-"));
  const endpoints = new Map<string, string>();
  const sockets: net.Server[] = [];
  for (const entry of entries) {
    // The registration directory is normally keyed by the workspace identity,
    // but the extension keys it by the todo-root hash. `directoryRoot` models
    // that production split: the directory hash diverges from the published
    // workspace path.
    const identity = identityFor(entry.directoryRoot ?? entry.workspace);
    const id = crypto.randomUUID();
    const socketPath = path.join(directory, `agendo-ipc-${id}`, "socket");
    await fs.mkdir(path.dirname(socketPath), { recursive: true });
    const server = net.createServer();
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(socketPath, () => {
        server.removeListener("error", reject);
        resolve();
      });
    });
    sockets.push(server);
    endpoints.set(entry.workspace, socketPath);
    await fs.mkdir(path.join(directory, identity), { recursive: true });
    const record: Registration = {
      endpoint: socketPath,
      hostPid: entry.hostPid,
      workspace: entry.workspace,
      rootMode: "workspace",
      ...(entry.label ? { label: entry.label } : {}),
    };
    await fs.writeFile(path.join(directory, identity, `${id}.json`), JSON.stringify(record), "utf8");
  }
  return { directory, endpoints, sockets };
}

async function closeRegistry(registry: { sockets: net.Server[]; directory: string } | undefined) {
  for (const socket of registry?.sockets ?? []) {
    await new Promise<void>((resolve) => socket.close(() => resolve()));
  }
  await fs.rm(registry?.directory ?? "", { recursive: true, force: true });
}

suite("mcp workspace-root bridge routing", () => {
  let server: any;
  let registry: { directory: string; endpoints: Map<string, string>; sockets: net.Server[] };
  let workspaceA: string;
  let workspaceB: string;
  let originalPid: string | undefined;

  suiteSetup(async () => {
    const canvasRoot = path.resolve(__dirname, "../../resources/mcp");
    discovery = await loadModule(pathToFileURL(path.join(canvasRoot, "discovery.mjs")).href);
    server = await loadModule(pathToFileURL(path.join(canvasRoot, "server.mjs")).href);
    originalPid = process.env.KILO_PARENT_PID;
  });

  suiteTeardown(async () => {
    await closeRegistry(registry);
    if (originalPid === undefined) delete process.env.KILO_PARENT_PID;
    else process.env.KILO_PARENT_PID = originalPid;
  });

  setup(async () => {
    workspaceA = path.join(os.tmpdir(), `agendo-root-a-${crypto.randomUUID()}`);
    workspaceB = path.join(os.tmpdir(), `agendo-root-b-${crypto.randomUUID()}`);
    registry = await makeRegistry([
      { workspace: workspaceA, hostPid: 111, label: "root-a" },
      { workspace: workspaceB, hostPid: 222, label: "root-b" },
    ]);
    process.env.KILO_PARENT_PID = "111";
  });

  teardown(async () => {
    await closeRegistry(registry);
    if (originalPid === undefined) delete process.env.KILO_PARENT_PID;
    else process.env.KILO_PARENT_PID = originalPid;
  });

  test("registrationsForRoot scopes by workspace identity and host PID", () => {
    const records = [
      { identity: identityFor(workspaceA), hostPid: 111 },
      { identity: identityFor(workspaceB), hostPid: 222 },
      { identity: identityFor(workspaceA), hostPid: 222 },
    ];
    // The requested root is not registered with the caller's window.
    assert.deepStrictEqual(discovery.registrationsForRoot(records, workspaceB, 111), []);
    // It is registered with its own window.
    assert.deepStrictEqual(discovery.registrationsForRoot(records, workspaceB, 222), [
      { identity: identityFor(workspaceB), hostPid: 222 },
    ]);
    // Generic client (no host PID) matches every registration for the root.
    assert.deepStrictEqual(
      discovery.registrationsForRoot(records, workspaceA, undefined).map((r: any) => r.hostPid),
      [111, 222],
    );
  });

  test("a registration keyed by the todo-root hash still routes by the published workspace path", async () => {
    // Production split: the extension keys the discovery directory by the
    // todo-root hash (`/repo/docs/todos`) while the record's `workspace` field
    // carries the workspace folder (`/repo`) that clients route by. Scoping must
    // bind on the published workspace path, not the directory-name hash.
    const todoRoot = `${workspaceA}/docs/todos`;
    await closeRegistry(registry);
    registry = await makeRegistry([
      { workspace: workspaceA, hostPid: 111, label: "root-a", directoryRoot: todoRoot },
    ]);
    process.env.KILO_PARENT_PID = "111";

    const records = await discovery.collectRegistrations(registry.directory);
    // The directory hash is the todo-root hash, not the folder hash.
    assert.strictEqual(records[0].identity, identityFor(todoRoot));
    // But the published workspace path is the folder clients route by.
    assert.strictEqual(records[0].workspace, workspaceA);

    // Ownership gate recognizes the folder for its own window.
    assert.strictEqual(discovery.registrationsForRoot(records, workspaceA, 111).length, 1);
    // Host-PID isolation still holds for another window.
    assert.strictEqual(discovery.registrationsForRoot(records, workspaceA, 222).length, 0);

    // Automatic import routing resolves the live bridge despite the hash split.
    const endpoint = await server.resolveImportEndpoint(
      { source: "fossa" },
      workspaceA,
      registry.directory,
    );
    assert.strictEqual(endpoint, registry.endpoints.get(workspaceA));
  });

  test("a root owned by another window fails closed instead of routing to the caller's bridge", async () => {
    // Caller launched from window 111; the requested root belongs to window 222.
    process.env.KILO_PARENT_PID = "111";
    await assert.rejects(
      () => server.resolveImportEndpoint({ source: "fossa" }, workspaceB, registry.directory),
      (error: Error) => {
        assert.strictEqual(
          error.message,
          "editor_unavailable: the selected workspace root is not registered with the originating VS Code window.",
        );
        return true;
      },
    );
  });

  test("an unregistered root is refused before any bridge is contacted", async () => {
    process.env.KILO_PARENT_PID = "111";
    const unknownRoot = path.join(os.tmpdir(), `agendo-root-unknown-${crypto.randomUUID()}`);
    await assert.rejects(
      () => server.resolveImportEndpoint({ source: "fossa" }, unknownRoot, registry.directory),
      (error: Error) => {
        assert.match(
          error.message,
          /^editor_unavailable: the selected workspace root is not registered with the originating/,
        );
        return true;
      },
    );
  });

  test("a multi-root window routes to the selected root's own bridge", async () => {
    // Both roots are registered under the caller's host PID.
    await closeRegistry(registry);
    registry = await makeRegistry([
      { workspace: workspaceA, hostPid: 111, label: "root-a" },
      { workspace: workspaceB, hostPid: 111, label: "root-b" },
    ]);
    process.env.KILO_PARENT_PID = "111";
    const endpoint = await server.resolveImportEndpoint(
      { source: "fossa" },
      workspaceB,
      registry.directory,
    );
    assert.strictEqual(endpoint, registry.endpoints.get(workspaceB));
    assert.notStrictEqual(endpoint, registry.endpoints.get(workspaceA));
  });

  test("generic clients route by the selected root, not the process CWD", async () => {
    delete process.env.KILO_PARENT_PID;
    const endpoint = await server.resolveImportEndpoint(
      { source: "fossa" },
      workspaceB,
      registry.directory,
    );
    assert.strictEqual(endpoint, registry.endpoints.get(workspaceB));
    assert.notStrictEqual(endpoint, registry.endpoints.get(workspaceA));
  });

  test("explicit bridgeId validation is unchanged by the ownership gate", async () => {
    process.env.KILO_PARENT_PID = "111";
    await assert.rejects(
      () => server.resolveProblemsEndpoint({ bridgeId: "stale-id" }, workspaceB, registry.directory),
      (error: Error) => {
        assert.strictEqual(error.message, "invalid_input: bridgeId not found or stale");
        return true;
      },
    );
  });

  test("an explicit endpoint override bypasses workspace and host discovery", async () => {
    const originalArgv = process.argv;
    process.argv = [...originalArgv, "--endpoint", "explicit-test-endpoint"];
    process.env.KILO_PARENT_PID = "not-a-valid-pid";
    try {
      const moduleUrl = pathToFileURL(
        path.resolve(__dirname, "../../resources/mcp/server.mjs"),
      );
      moduleUrl.searchParams.set("explicit-endpoint-test", crypto.randomUUID());
      const explicitServer = await loadModule(moduleUrl.href);
      assert.strictEqual(
        await explicitServer.resolveImportEndpoint({ source: "fossa" }, workspaceB, registry.directory),
        "explicit-test-endpoint",
      );
    } finally {
      process.argv = originalArgv;
    }
  });
});
