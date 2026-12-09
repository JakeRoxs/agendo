import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { once } from 'node:events';
import * as net from 'node:net';
import * as os from 'node:os';
import * as path from 'node:path';
import { getProblemsHandler } from '../ipc.mjs';

async function createIpcServer(handler) {
  const directory = process.platform === 'win32'
    ? undefined
    : await mkdtemp(path.join(os.tmpdir(), 'agendo-handler-ipc-'));
  const socketPath = directory
    ? path.join(directory, 'socket')
    : String.raw`\\.\pipe\agendo-${randomUUID()}`;
  const sockets = new Set();
  const server = net.createServer((socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    socket.setEncoding('utf8');
    let buffer = '';
    function readRequest(chunk) {
      buffer += chunk;
      const idx = buffer.indexOf('\n');
      if (idx === -1) return;
      socket.off('data', readRequest);
      handler(JSON.parse(buffer.slice(0, idx)), socket);
    }
    socket.on('data', readRequest);
  });
  try {
    const listening = once(server, 'listening');
    server.listen(socketPath);
    await listening;
  } catch (error) {
    if (directory) await rm(directory, { recursive: true, force: true });
    throw error;
  }
  const close = async () => {
    try {
      const closed = new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      });
      for (const socket of sockets) socket.destroy();
      await closed;
    } finally {
      if (directory) await rm(directory, { recursive: true, force: true });
    }
  };
  return { socketPath, close };
}

describe('getProblemsHandler', () => {
  it('forwards a valid request to the endpoint and returns the result', async () => {
    let received;
    const { socketPath, close } = await createIpcServer((request, socket) => {
      received = request;
      // The client verifies the echoed request id (ipc.mjs), so the fixture
      // must answer with the id it was given, not a hardcoded one.
      socket.end(JSON.stringify({ id: request.id, ok: true, result: { ok: true } }) + '\n');
    });
    try {
      const result = await getProblemsHandler(socketPath, {
        path: 'docs/todos',
        workspaceFolder: 'docs/todos',
        severity: ['error'],
        limit: 3,
      });
      assert.deepStrictEqual(result, { ok: true });
      assert.strictEqual(received.method, 'get_problems');
      assert.strictEqual(received.params.limit, 3);
      assert.strictEqual(received.params.path, 'docs/todos');
    } finally {
      await close();
    }
  });

  it('rejects invalid limit values with invalid_input errors (no socket needed)', async () => {
    // The handler validates limit itself. path/workspaceFolder/severity
    // shape validation is schema-level (getProblemsInputSchema), covered in
    // ipc.test.mjs. Each rejection below must happen before any IPC attempt:
    // 'endpoint' is not a real socket, so a pass-through would surface as
    // editor_unavailable, not invalid_input.
    await assert.rejects(getProblemsHandler('endpoint', { limit: 1.5 }), (err) => {
      assert.ok(err instanceof TypeError);
      assert.ok(err.message.startsWith('invalid_input:'));
      return true;
    });
    await assert.rejects(getProblemsHandler('endpoint', { limit: 0 }), (err) => {
      assert.ok(err.message.startsWith('invalid_input:'));
      return true;
    });
    await assert.rejects(getProblemsHandler('endpoint', { limit: -1 }), (err) => {
      assert.ok(err.message.startsWith('invalid_input:'));
      return true;
    });
  });

  it('turns an IPC timeout into an editor_unavailable rejection', async () => {
    // Handler never responds; the client must time out after
    // REQUEST_TIMEOUT_MS and reject with editor_unavailable.
    const { socketPath, close } = await createIpcServer(() => {});
    try {
      await assert.rejects(getProblemsHandler(socketPath, { path: 'x', workspaceFolder: 'x', severity: [], limit: 1 }), (err) => {
        assert.ok(err.message.includes('editor_unavailable:'));
        assert.ok(err.message.includes('timed out'));
        return true;
      });
    } finally {
      await close();
    }
  });
});
