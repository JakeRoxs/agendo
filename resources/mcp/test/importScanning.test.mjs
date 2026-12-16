import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import {
  SCANNING_IMPORT_ERROR_CODES,
  SCANNING_IMPORT_SOURCES,
  SCANNING_IMPORT_TIMEOUT_MS,
  REQUEST_TIMEOUT_MS,
  EDITOR_UNAVAILABLE_CODE,
  buildImportScanningParams,
  importScanningHandler,
  importScanningInputSchema,
  sendImportScanningRequest,
  setCreateConnection,
} from '../ipc.mjs';

/** Fake socket driven by the test: captures written bytes and emits 'data' when the test wants a response. */
class FakeSocket {
  constructor() {
    this.listeners = {};
    this.destroyed = false;
    this.written = [];
  }
  on(event, listener) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(listener);
    return this;
  }
  once(event, listener) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(listener);
    return this;
  }
  emit(event, ...args) {
    for (const listener of (this.listeners[event] ?? [])) listener(...args);
  }
  write(data) {
    this.written.push(Buffer.isBuffer(data) ? data : Buffer.from(data));
    return false;
  }
  destroy() {
    this.destroyed = true;
    this.emit('close');
  }
}

function mockCreateConnection(socket) {
  setCreateConnection(() => socket);
}

/** Parse the request bytes written to the fake socket. */
function captureRequest(socket) {
  const frame = Buffer.concat(socket.written).toString('utf8');
  assert.ok(frame.endsWith('\n'), 'IPC requests must end with a newline');
  return JSON.parse(frame);
}

/**
 * Clamp every timer so the 120 s import timeout can be exercised without
 * waiting. The reported timeout value is unchanged; only the delay is shortened.
 */
async function withClampedTimers(fn) {
  const original = globalThis.setTimeout;
  globalThis.setTimeout = (callback, delay, ...args) => original(callback, Math.min(delay ?? 0, 20), ...args);
  try {
    return await fn();
  } finally {
    globalThis.setTimeout = original;
  }
}

describe('import_scanning schema', () => {
  it('accepts a valid source with an optional root selector', () => {
    const schema = z.object(importScanningInputSchema());
    assert.ok(schema.safeParse({ source: 'codeql' }).success);
    assert.ok(schema.safeParse({ source: 'sonarqube', workspaceFolder: 'docs/todos' }).success);
  });

  it('requires source', () => {
    const schema = z.object(importScanningInputSchema());
    assert.ok(!schema.safeParse({}).success);
    assert.ok(!schema.safeParse({ workspaceFolder: 'x' }).success);
  });

  it('rejects sources outside the enum', () => {
    const schema = z.object(importScanningInputSchema());
    assert.ok(!schema.safeParse({ source: 'github' }).success);
    assert.ok(!schema.safeParse({ source: 'CODEQL' }).success);
    assert.ok(!schema.safeParse({ source: 1 }).success);
  });

  it('exposes only source and workspaceFolder (no config or secret fields)', () => {
    const keys = Object.keys(importScanningInputSchema());
    assert.deepStrictEqual(keys.sort(), ['source', 'workspaceFolder']);
  });

  it('lists the three contract sources', () => {
    assert.deepStrictEqual([...SCANNING_IMPORT_SOURCES], ['codeql', 'sonarqube', 'fossa']);
  });

  it('lists the stable bridge error codes', () => {
    assert.deepStrictEqual([...SCANNING_IMPORT_ERROR_CODES].sort(), [
      'auth_required',
      'config_missing',
      'editor_unavailable',
      'invalid_source',
      'invalid_workspace',
      'manual_root_not_supported',
      'root_not_found',
      'scanner_failed',
      'untrusted_workspace',
    ]);
  });
});

describe('buildImportScanningParams', () => {
  it('serializes exactly the three contract fields', () => {
    const params = buildImportScanningParams({
      source: 'codeql',
      workspaceRoot: '/home/jake/repos/agendo',
      rootMode: 'workspace',
    });
    assert.deepStrictEqual(params, {
      source: 'codeql',
      workspaceRoot: '/home/jake/repos/agendo',
      rootMode: 'workspace',
    });
  });

  it('drops unknown keys so caller configuration cannot cross the wire', () => {
    const params = buildImportScanningParams({
      source: 'fossa',
      workspaceRoot: '/r',
      rootMode: 'workspace',
      token: 'super-secret',
      url: 'https://fossa.example.com',
      project: 'acme',
      branch: 'main',
      groupBy: 'status',
    });
    assert.deepStrictEqual(Object.keys(params).sort(), ['rootMode', 'source', 'workspaceRoot']);
    assert.strictEqual(params.token, undefined);
    assert.strictEqual(params.url, undefined);
  });

  it('rejects an invalid source', () => {
    assert.throws(
      () => buildImportScanningParams({ source: 'github', workspaceRoot: '/r', rootMode: 'workspace' }),
      (err) => {
        assert.ok(err instanceof TypeError);
        assert.ok(err.message.startsWith('invalid_input:'));
        return true;
      }
    );
  });

  it('rejects an empty workspace root', () => {
    assert.throws(
      () => buildImportScanningParams({ source: 'codeql', workspaceRoot: '', rootMode: 'workspace' }),
      (err) => err.message.startsWith('invalid_input:')
    );
  });

  it('rejects an invalid root mode', () => {
    assert.throws(
      () => buildImportScanningParams({ source: 'codeql', workspaceRoot: '/r', rootMode: 'anything' }),
      (err) => err.message.startsWith('invalid_input:')
    );
  });
});

describe('importScanningHandler', () => {
  it('forwards a fixed three-field request and returns the result', async () => {
    const socket = new FakeSocket();
    mockCreateConnection(socket);
    const promise = importScanningHandler('endpoint', {
      source: 'sonarqube',
      workspaceRoot: '/home/jake/repos/agendo',
      rootMode: 'workspace',
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    const request = captureRequest(socket);
    assert.strictEqual(request.method, 'import_scanning');
    assert.deepStrictEqual(request.params, {
      source: 'sonarqube',
      workspaceRoot: '/home/jake/repos/agendo',
      rootMode: 'workspace',
    });
    const result = {
      source: 'sonarqube',
      created: 2,
      updated: 1,
      refreshed: 0,
      autoCompleted: 1,
      reopened: 0,
      reviewRequiredCount: 0,
      todoCount: 3,
      outcomes: [],
      outcomesTruncated: false,
    };
    socket.emit('data', Buffer.from(JSON.stringify({ id: request.id, ok: true, result }) + '\n'));
    assert.deepStrictEqual(await promise, result);
  });

  it('refuses a manual root before any IPC attempt', async () => {
    // 'endpoint' is not a real socket, so a pass-through would surface as
    // editor_unavailable rather than the manual-root code.
    await assert.rejects(
      importScanningHandler('endpoint', {
        source: 'codeql',
        workspaceRoot: '/somewhere',
        rootMode: 'manual',
      }),
      (err) => {
        assert.strictEqual(err.code, 'manual_root_not_supported');
        assert.ok(err.message.startsWith('manual_root_not_supported:'));
        return true;
      }
    );
  });

  it('validates source, workspaceRoot and rootMode without touching the socket', async () => {
    await assert.rejects(
      importScanningHandler('endpoint', { source: 'bogus', workspaceRoot: '/r', rootMode: 'workspace' }),
      (err) => err.message.startsWith('invalid_input:')
    );
    await assert.rejects(
      importScanningHandler('endpoint', { source: 'codeql', workspaceRoot: '', rootMode: 'workspace' }),
      (err) => err.message.startsWith('invalid_input:')
    );
    await assert.rejects(
      importScanningHandler('endpoint', { source: 'codeql', workspaceRoot: '/r', rootMode: undefined }),
      (err) => err.message.startsWith('invalid_input:')
    );
  });

  it('propagates a stable bridge error code instead of flattening it', async () => {
    const socket = new FakeSocket();
    mockCreateConnection(socket);
    const promise = importScanningHandler('endpoint', {
      source: 'fossa',
      workspaceRoot: '/r',
      rootMode: 'workspace',
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    const request = captureRequest(socket);
    socket.emit(
      'data',
      Buffer.from(
        JSON.stringify({
          id: request.id,
          ok: false,
          error: { code: 'auth_required', message: 'FOSSA token is not stored for this workspace.' },
        }) + '\n'
      )
    );
    await assert.rejects(promise, (err) => {
      assert.strictEqual(err.code, 'auth_required');
      assert.ok(err.message.startsWith('auth_required:'));
      assert.ok(err.message.includes('FOSSA token'));
      return true;
    });
  });

  it('flattens a non-scanning wire code to editor_unavailable', async () => {
    const socket = new FakeSocket();
    mockCreateConnection(socket);
    const promise = sendImportScanningRequest('endpoint', {
      source: 'codeql',
      workspaceRoot: '/r',
      rootMode: 'workspace',
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    const request = captureRequest(socket);
    socket.emit(
      'data',
      Buffer.from(
        JSON.stringify({ id: request.id, ok: false, error: { code: 'INVALID_PARAMS', message: 'bad params' } }) + '\n'
      )
    );
    await assert.rejects(promise, (err) => {
      assert.strictEqual(err.code, undefined);
      assert.ok(err.message.startsWith(`${EDITOR_UNAVAILABLE_CODE}:`));
      assert.ok(err.message.includes('bad params'));
      return true;
    });
  });

  it('uses the import-specific timeout, not the diagnostics budget', async () => {
    assert.strictEqual(SCANNING_IMPORT_TIMEOUT_MS, 120_000);
    assert.notStrictEqual(SCANNING_IMPORT_TIMEOUT_MS, REQUEST_TIMEOUT_MS);
    const socket = new FakeSocket();
    mockCreateConnection(socket);
    await withClampedTimers(async () => {
      const started = Date.now();
      await assert.rejects(
        sendImportScanningRequest('endpoint', { source: 'codeql', workspaceRoot: '/r', rootMode: 'workspace' }),
        (err) => {
          // The reported budget must be the import timeout, even though the
          // clamp made the wait short.
          assert.ok(err.message.includes('timed out after 120000ms'));
          return true;
        }
      );
      assert.ok(Date.now() - started < 5_000, 'clamped timeout should fire quickly');
    });
  });

  it('keeps the 5 s diagnostics budget for read-only methods', async () => {
    const { sendGetProblemsRequest } = await import('../ipc.mjs');
    const socket = new FakeSocket();
    mockCreateConnection(socket);
    await withClampedTimers(async () => {
      await assert.rejects(
        sendGetProblemsRequest('endpoint', { path: 'x', workspaceFolder: 'x', severity: [], limit: 1 }),
        (err) => {
          assert.ok(err.message.includes('timed out after 5000ms'));
          return true;
        }
      );
    });
  });
});
