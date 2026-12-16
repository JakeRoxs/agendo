import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile, chmod, utimes } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const execFileAsync = promisify(execFile);
const SERVER = fileURLToPath(new URL('../server.mjs', import.meta.url));
const CORE = fileURLToPath(new URL('../../canvas/agendo-work-session/todos.mjs', import.meta.url));

async function startServer(registrations = []) {
  const discoveryDir = await mkdtemp(join(tmpdir(), 'agendo-mcp-create-registry-'));
  for (const workspace of registrations) {
    const endpoint = join(tmpdir(), `agendo-ipc-${randomUUID()}`, 'socket');
    await writeFile(join(discoveryDir, `${randomUUID()}.json`), JSON.stringify({ endpoint, workspace }));
  }
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [SERVER, '--workspace-discovery', discoveryDir],
    cwd: registrations[0] ?? undefined,
    stderr: 'inherit',
    env: { ...process.env, KILO_PARENT_PID: '' },
  });
  const client = new Client({ name: 'todo-create-test', version: '1.0.0' });
  await client.connect(transport);
  return { client, close: async () => { await client.close(); await rm(discoveryDir, { recursive: true, force: true }); } };
}

async function makeClient(roots) {
  const { client, close } = await startServer(roots);
  const call = async (name, args) => {
    const result = await client.callTool({ name, arguments: args });
    assert.ok(!result.isError, `${name}: ${JSON.stringify(result.content)}`);
    return result.structuredContent;
  };
  const raw = (name, args) => client.callTool({ name, arguments: args });
  return { call, raw, client, close };
}

const ERROR_TEXT = (result) => result.content.map((c) => c.text ?? '').join('\n');

const BASE_INPUT = {
  title: 'Fix the flaky login test',
  problemStatement: 'The login test fails intermittently in CI.',
  acceptanceCriteria: ['Login test passes 100 consecutive runs'],
  priority: 'p2',
  tags: ['mcp', 'testing'],
  dependencies: [],
  group: 'mcp',
};

async function writeTodo(root, relativeDir, name, { status = 'pending', priority = 'p2', frontmatter = '', body = '# Todo\n' } = {}) {
  const dir = join(root, relativeDir);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, name), `---\nstatus: ${status}\npriority: ${priority}\n${frontmatter}---\n\n${body}`);
}

// ---------------------------------------------------------------------------
// Core-level tests (direct import of the canvas module).
// ---------------------------------------------------------------------------

test('createTodo rejects invalid payloads with invalid_input', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-create-core-'));
  const { createTodo } = await import(CORE);
  try {
    await assert.rejects(
      async () => createTodo({ ...BASE_INPUT, title: '' }, root),
      (err) => err.code === 'invalid_input' && /title/.test(err.message),
    );
    await assert.rejects(
      async () => createTodo({ ...BASE_INPUT, title: 'x'.repeat(201) }, root),
      (err) => err.code === 'invalid_input',
    );
    await assert.rejects(
      async () => createTodo({ ...BASE_INPUT, title: 'two\nlines' }, root),
      (err) => err.code === 'invalid_input',
    );
    await assert.rejects(
      async () => createTodo({ ...BASE_INPUT, problemStatement: '' }, root),
      (err) => err.code === 'invalid_input',
    );
    await assert.rejects(
      async () => createTodo({ ...BASE_INPUT, problemStatement: 'x'.repeat(8001) }, root),
      (err) => err.code === 'invalid_input',
    );
    await assert.rejects(
      async () => createTodo({ ...BASE_INPUT, acceptanceCriteria: [] }, root),
      (err) => err.code === 'invalid_input',
    );
    await assert.rejects(
      async () => createTodo({ ...BASE_INPUT, acceptanceCriteria: ['a'.repeat(501)] }, root),
      (err) => err.code === 'invalid_input',
    );
    await assert.rejects(
      async () => createTodo({ ...BASE_INPUT, priority: 'p9' }, root),
      (err) => err.code === 'invalid_input',
    );
    await assert.rejects(
      async () => createTodo({ ...BASE_INPUT, tags: ['UPPER'] }, root),
      (err) => err.code === 'invalid_input',
    );
    await assert.rejects(
      async () => createTodo({ ...BASE_INPUT, tags: Array.from({ length: 21 }, (_, i) => `tag-${i}`) }, root),
      (err) => err.code === 'invalid_input',
    );
    await assert.rejects(
      async () => createTodo({ ...BASE_INPUT, idempotencyKey: 'short' }, root),
      (err) => err.code === 'invalid_input',
    );
    await assert.rejects(
      async () => createTodo({ ...BASE_INPUT, group: 'g'.repeat(201) }, root),
      (err) => err.code === 'invalid_input',
    );
    await assert.rejects(
      async () => createTodo({ ...BASE_INPUT, key: 'k'.repeat(101) }, root),
      (err) => err.code === 'invalid_input',
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('createTodo resolves dependencies uniquely in the selected root', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-create-dep-'));
  const { createTodo } = await import(CORE);
  try {
    await writeTodo(root, 'docs/todos', '001-pending-p2-dep.md');
    // Unknown dependency fails closed.
    await assert.rejects(
      async () => createTodo({ ...BASE_INPUT, dependencies: ['999'] }, root),
      (err) => err.code === 'invalid_dependency' && /999/.test(err.message),
    );
    // Ambiguous dependency (two files for the same id) fails closed.
    await writeTodo(root, 'docs/todos', '002-pending-p2-a.md');
    await writeTodo(root, 'docs/todos', '002-pending-p2-b.md');
    await assert.rejects(
      async () => createTodo({ ...BASE_INPUT, dependencies: ['002'] }, root),
      (err) => err.code === 'invalid_dependency' && /ambiguous/i.test(err.message),
    );
    // Valid dependency resolves.
    const result = await createTodo({ ...BASE_INPUT, dependencies: ['001'] }, root);
    assert.equal(result.created, true);
    assert.equal(result.status, 'pending');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('createTodo persists only SHA-256 hashes of key and payload, never raw values', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-create-hash-'));
  const { createTodo } = await import(CORE);
  try {
    const key = 'secret-idempotency-key-value';
    const result = await createTodo({ ...BASE_INPUT, idempotencyKey: key }, root);
    const content = await readFile(result.filePath, 'utf8');
    assert.ok(content.includes('create_payload_hash:'));
    assert.ok(content.includes('create_key_hash:'));
    assert.ok(!content.includes(key), 'raw idempotency key must not appear in the file');
    assert.ok(content.match(/create_key_hash: ([0-9a-f]{64})/), 'create_key_hash must be a 64-char hex digest');
    assert.ok(content.match(/create_payload_hash: ([0-9a-f]{64})/), 'create_payload_hash must be a 64-char hex digest');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('createTodo reports sanitized create_failed on operational write failure', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-create-eacces-'));
  const todosDir = join(root, 'docs', 'todos');
  await mkdir(todosDir, { recursive: true });
  await chmod(todosDir, 0o555);
  try {
    const { createTodo } = await import(CORE);
    await assert.rejects(
      async () => createTodo(BASE_INPUT, root),
      (err) => {
        assert.equal(err.code, 'create_failed');
        assert.ok(!err.message.includes(root), 'path must not leak into the sanitized message');
        assert.ok(/EACCES/.test(err.message), 'strict node error code is echoed');
        return true;
      },
    );
  } finally {
    await chmod(todosDir, 0o755);
    await rm(root, { recursive: true, force: true });
  }
});

test('createTodo converges on one winner for identical payloads', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-create-race-'));
  const todosDir = join(root, 'docs', 'todos');
  await mkdir(todosDir, { recursive: true });

  // Two independent processes race to create the same todo. The atomic ID
  // claim lets exactly one win; the loser either gets EEXIST on the claim or
  // finds the winner on its idempotency re-scan, and must converge on the
  // same file rather than duplicating or overwriting it.
  const script = `
    import { createTodo } from ${JSON.stringify(CORE)};
    const result = createTodo(${JSON.stringify(BASE_INPUT)}, process.argv[2]);
    process.stdout.write(JSON.stringify(result));
  `;
  const scriptPath = join(root, 'race-worker.mjs');
  await writeFile(scriptPath, script);

  const [first, second] = await Promise.all([
    execFileAsync(process.execPath, [scriptPath, root]),
    execFileAsync(process.execPath, [scriptPath, root]),
  ]);
  const r1 = JSON.parse(first.stdout);
  const r2 = JSON.parse(second.stdout);

  const winners = [r1, r2].filter((r) => r.created);
  assert.equal(winners.length, 1, 'exactly one concurrent create wins');
  assert.equal(r1.id, r2.id, 'both processes converge on the same id');
  assert.equal(r1.filePath, r2.filePath, 'both processes converge on the same file');

  const files = await readdir(todosDir);
  const todoFiles = files.filter((f) => f.endsWith('.md'));
  assert.equal(todoFiles.length, 1, 'exactly one todo file after the race');
  assert.deepEqual(await readdir(join(todosDir, '.agendo-create-locks')), []);
  assert.ok(!files.some((f) => f.includes('.tmp')), 'no temp file remnants');
});

test('createTodo concurrent distinct payloads get distinct ids without livelock', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-create-race2-'));
  const todosDir = join(root, 'docs', 'todos');
  await mkdir(todosDir, { recursive: true });

  // The defect this guards against: two processes scan the same max ID,
  // link distinct filenames (same ID, different title), both detect the
  // duplicate, both roll back and retry the same ID forever. The claim
  // reservation must let each process advance to the next free ID.
  const script = `
    import { createTodo } from ${JSON.stringify(CORE)};
    const input = ${JSON.stringify(BASE_INPUT)};
    const result = createTodo({ ...input, title: input.title + '-' + process.argv[3] }, process.argv[2]);
    process.stdout.write(JSON.stringify(result));
  `;
  const scriptPath = join(root, 'race-worker.mjs');
  await writeFile(scriptPath, script);

  const [first, second] = await Promise.all([
    execFileAsync(process.execPath, [scriptPath, root, 'a']),
    execFileAsync(process.execPath, [scriptPath, root, 'b']),
  ]);
  const r1 = JSON.parse(first.stdout);
  const r2 = JSON.parse(second.stdout);

  assert.equal(r1.created, true);
  assert.equal(r2.created, true);
  assert.notEqual(r1.id, r2.id, 'concurrent creates must not collide');
  assert.deepEqual([r1.id, r2.id].sort(), ['001', '002'], 'ids must be the first two free IDs');

  const files = await readdir(todosDir);
  const todoFiles = files.filter((f) => f.endsWith('.md'));
  assert.equal(todoFiles.length, 2, 'exactly two todos after the race');
  assert.deepEqual(await readdir(join(todosDir, '.agendo-create-locks')), []);
  assert.ok(!files.some((f) => f.includes('.tmp')), 'no temp file remnants');
});

test('createTodo skips ids in backlogged, cancelled, and scanner folders', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-create-dirs-'));
  const { createTodo } = await import(CORE);
  try {
    await writeTodo(root, 'docs/todos/backlogged', '010-backlogged-p2-old.md', { status: 'backlogged' });
    await writeTodo(root, 'docs/todos/cancelled', '011-cancelled-p2-old.md', { status: 'cancelled' });
    await writeTodo(root, 'docs/todos/code-scanning/codeql', '012-pending-p2-codeql.md');
    await writeTodo(root, 'docs/todos/code-scanning/sonarqube', 'sq-013-pending-p1-scan.md', {
      frontmatter: 'scan_source: sonarqube\n',
    });

    const result = await createTodo(BASE_INPUT, root);
    // Highest bare numeric id anywhere in the root is 012; sq-013 is a
    // scanner id and does not participate in bare allocation.
    assert.equal(result.id, '013');
    const files = await readdir(join(root, 'docs', 'todos'));
    assert.ok(!files.some((f) => f.startsWith('012-')), 'allocated file must not land in a scanned folder');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('createTodo works in manual rootMode', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-create-manual-'));
  const { createTodo } = await import(CORE);
  try {
    const result = await createTodo(BASE_INPUT, root, 'manual');
    assert.equal(result.id, '001');
    assert.equal(result.filePath, join(root, '001-pending-p2-fix-the-flaky-login-test.md'));
    const content = await readFile(result.filePath, 'utf8');
    assert.match(content, /^status: pending$/m);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

/** Replicate the core's canonical payload hash for claim seeding. */
function payloadHashOf(input) {
  const canonical = {
    title: input.title,
    problemStatement: input.problemStatement,
    acceptanceCriteria: input.acceptanceCriteria,
    priority: input.priority,
    tags: input.tags,
    dependencies: input.dependencies,
    group: input.group ?? null,
    key: input.key ?? null,
  };
  return createHash('sha256').update(JSON.stringify(canonical, Object.keys(canonical).sort()), 'utf-8').digest('hex');
}

test('createTodo fails closed on a stale same-identity claim', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-create-inprog-'));
  const { createTodo } = await import(CORE);
  try {
    // Pre-seed a stale claim for ID 001 with the same idempotency identity
    // as BASE_INPUT. No todo file exists: the winner crashed. The claim is a
    // permanent reservation — it must NOT be stolen or replaced; the creator
    // fails closed rather than allocating a duplicate.
    const claimDir = join(root, 'docs', 'todos', '.agendo-create-locks');
    await mkdir(claimDir, { recursive: true });
    const claimPath = join(claimDir, '001.claim');
    await writeFile(claimPath, JSON.stringify({
      v: 1,
      payload_hash: payloadHashOf(BASE_INPUT),
      key_hash: null,
      claimed_at: Date.now() - 60_000,
    }));
    const past = new Date(Date.now() - 60_000);
    await utimes(claimPath, past, past);

    let error;
    try {
      createTodo(BASE_INPUT, root);
    } catch (e) {
      error = e;
    }

    assert.ok(error, 'must throw when the winner has not published');
    assert.equal(error.code, 'create_in_progress');
    assert.ok(!error.message.includes(root), 'message must be path-free');
    assert.ok(!error.message.includes(payloadHashOf(BASE_INPUT)), 'message must not leak the payload hash');

    // No todo file should have been created; no duplicate published.
    const files = await readdir(join(root, 'docs', 'todos'));
    const todoFiles = files.filter((f) => f.endsWith('.md'));
    assert.equal(todoFiles.length, 0, 'no todo may be created while the claim exists');
    // No temp file remnants.
    assert.ok(!files.some((f) => f.includes('.tmp')), 'no temp file remnants');
    // The stale claim must persist as a permanent reservation.
    const lockFiles = await readdir(claimDir);
    assert.ok(lockFiles.includes('001.claim'), 'stale claim must not be stolen or removed');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('createTodo fails closed on a corrupt claim record', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-create-corrupt-'));
  const { createTodo } = await import(CORE);
  try {
    const claimDir = join(root, 'docs', 'todos', '.agendo-create-locks');
    await mkdir(claimDir, { recursive: true });
    // Garbage content: cannot be parsed as an identity record.
    await writeFile(join(claimDir, '001.claim'), 'not-json{{{');

    let error;
    try {
      createTodo(BASE_INPUT, root);
    } catch (e) {
      error = e;
    }

    assert.ok(error, 'must throw on a corrupt claim');
    assert.equal(error.code, 'create_in_progress', 'corrupt claim must fail closed, not advance');
    assert.ok(!error.message.includes(root), 'message must be path-free');

    const files = await readdir(join(root, 'docs', 'todos'));
    assert.equal(files.filter((f) => f.endsWith('.md')).length, 0, 'no todo may be created');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('createTodo pre-scans accumulated stale claims and allocates the next free ID in one call', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-create-prescan-'));
  const { createTodo } = await import(CORE);
  try {
    // Seed six consecutive stale claims with distinct identities (crashed
    // creators left reservations behind). The pre-scan must exclude all six
    // in one pass so the new creator allocates 007 without consuming retries.
    const claimDir = join(root, 'docs', 'todos', '.agendo-create-locks');
    await mkdir(claimDir, { recursive: true });
    for (let i = 1; i <= 6; i++) {
      const id = String(i).padStart(3, '0');
      await writeFile(join(claimDir, `${id}.claim`), JSON.stringify({
        v: 1,
        payload_hash: String(i).repeat(64),
        key_hash: null,
        claimed_at: Date.now() - 60_000,
      }));
    }

    const result = createTodo(BASE_INPUT, root);
    assert.equal(result.id, '007', 'creator must skip all six blocked IDs in one call');
    assert.equal(result.created, true);

    // All six stale claims must persist as permanent reservations.
    const lockFiles = await readdir(claimDir);
    for (let i = 1; i <= 6; i++) {
      const id = String(i).padStart(3, '0');
      assert.ok(lockFiles.includes(`${id}.claim`), `claim ${id} must persist`);
    }
    assert.ok(!lockFiles.some((f) => f.includes('.tmp')), 'no claim temp file remnants');

    // No todo files at any blocked ID; the new todo is at 007.
    const files = await readdir(join(root, 'docs', 'todos'));
    for (let i = 1; i <= 6; i++) {
      const id = String(i).padStart(3, '0');
      assert.ok(!files.some((f) => f.startsWith(`${id}-`)), `no todo at blocked ID ${id}`);
    }
    assert.ok(files.some((f) => f.startsWith('007-')), 'todo allocated at 007');
    assert.ok(!files.some((f) => f.includes('.tmp')), 'no temp file remnants');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('createTodo excludes a stale claim and allocates the next free ID', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-create-stale-block-'));
  const { createTodo } = await import(CORE);
  try {
    // Seed a stale claim for ID 001 with a distinct identity. The creator
    // must NOT steal or remove it; it excludes 001 and allocates 002.
    const claimDir = join(root, 'docs', 'todos', '.agendo-create-locks');
    await mkdir(claimDir, { recursive: true });
    const claimPath = join(claimDir, '001.claim');
    await writeFile(claimPath, JSON.stringify({
      v: 1,
      payload_hash: 'a'.repeat(64),
      key_hash: null,
      claimed_at: Date.now() - 60_000,
    }));
    const past = new Date(Date.now() - 60_000);
    await utimes(claimPath, past, past);

    const result = await createTodo(BASE_INPUT, root);
    assert.equal(result.id, '002', 'creator must skip the blocked ID and allocate the next');
    assert.equal(result.created, true);

    // The stale claim must persist as a permanent reservation.
    const lockFiles = await readdir(claimDir);
    assert.ok(lockFiles.includes('001.claim'), 'stale claim must not be stolen or removed');
    assert.ok(!lockFiles.some((f) => f.includes('.tmp')), 'no claim temp file remnants');

    // No todo file at the blocked ID.
    const files = await readdir(join(root, 'docs', 'todos'));
    assert.ok(!files.some((f) => f.startsWith('001-')), 'no todo at the blocked ID');
    assert.ok(!files.some((f) => f.includes('.tmp')), 'no temp file remnants');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('createTodo concurrent creation does not duplicate ids when a stale claim blocks the first ID', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-create-stale-race-'));
  const todosDir = join(root, 'docs', 'todos');
  await mkdir(todosDir, { recursive: true });

  // Seed a stale claim for ID 001 with a distinct identity.
  // No other creator may steal or remove it. All six
  // concurrent creators exclude 001 and allocate subsequent IDs.
  const claimDir = join(todosDir, '.agendo-create-locks');
  await mkdir(claimDir, { recursive: true });
  const claimPath = join(claimDir, '001.claim');
  await writeFile(claimPath, JSON.stringify({
    v: 1,
    payload_hash: 'a'.repeat(64),
    key_hash: null,
    claimed_at: Date.now() - 60_000,
  }));
  const past = new Date(Date.now() - 60_000);
  await utimes(claimPath, past, past);

  // Six concurrent processes with distinct payloads all race. The stale
  // claim blocks 001; each creator excludes it and allocates the next
  // free ID. No two processes may publish the same numeric ID.
  const N = 6;
  const script = `
    import { createTodo } from ${JSON.stringify(CORE)};
    const input = ${JSON.stringify(BASE_INPUT)};
    const result = createTodo({ ...input, title: input.title + '-' + process.argv[3] }, process.argv[2]);
    process.stdout.write(JSON.stringify(result));
  `;
  const scriptPath = join(root, 'race-worker.mjs');
  await writeFile(scriptPath, script);

  const results = await Promise.all(
    Array.from({ length: N }, (_, i) => execFileAsync(process.execPath, [scriptPath, root, String(i)]))
  );
  const parsed = results.map((r) => JSON.parse(r.stdout));

  const ids = parsed.map((p) => p.id);
  assert.equal(new Set(ids).size, N, 'every process must get a distinct id');
  assert.equal(parsed.filter((p) => p.created).length, N, 'every process must create successfully');

  const files = await readdir(todosDir);
  const todoFiles = files.filter((f) => f.endsWith('.md'));
  assert.equal(todoFiles.length, N, 'exactly N todos after the race');
  assert.ok(!files.some((f) => f.includes('.tmp')), 'no temp file remnants');

  const lockFiles = await readdir(claimDir);
  assert.deepEqual(lockFiles, ['001.claim'], 'only the pre-existing claim should remain');
});

// ---------------------------------------------------------------------------
// MCP-level tests (stdio client against the running server).
// ---------------------------------------------------------------------------

test('create_todo avoids ids used in the completed folder', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-mcp-create-'));
  const { call, close } = await makeClient([root]);
  try {
    await writeTodo(root, 'docs/todos/completed', '091-completed-p2-old.md', { status: 'completed' });
    await writeTodo(root, 'docs/todos/completed', '092-completed-p2-old.md', { status: 'completed' });

    const result = await call('create_todo', BASE_INPUT);
    assert.equal(result.id, '093');
    assert.equal(result.status, 'pending');
    assert.equal(result.created, true);
    assert.equal(result.priority, 'p2');
    assert.ok(result.revision.content);
    assert.ok(result.filePath.endsWith(join('docs', 'todos', '093-pending-p2-fix-the-flaky-login-test.md')));

    const listing = await call('list_todos', {});
    assert.deepEqual(listing.items.map((i) => i.id), ['091', '092', '093']);
  } finally {
    await close();
    await rm(root, { recursive: true, force: true });
  }
});

test('create_todo does not allocate scanner-prefixed ids', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-mcp-create-scan-'));
  const { call, close } = await makeClient([root]);
  try {
    await writeTodo(root, 'docs/todos/code-scanning/sonarqube', 'sq-001-pending-p1-scan.md', {
      frontmatter: 'scan_source: sonarqube\n',
    });

    const result = await call('create_todo', BASE_INPUT);
    // Scanner ids are excluded from bare-id allocation; the first bare id is 001.
    assert.equal(result.id, '001');
    const listing = await call('list_todos', {});
    assert.deepEqual(listing.items.map((i) => i.id).sort(), ['001', 'sq-001']);
  } finally {
    await close();
    await rm(root, { recursive: true, force: true });
  }
});

test('create_todo allocates distinct ids for sequential and concurrent creates', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-mcp-create-seq-'));
  const { call, close } = await makeClient([root]);
  try {
    const first = await call('create_todo', BASE_INPUT);
    assert.equal(first.id, '001');
    const second = await call('create_todo', { ...BASE_INPUT, title: 'Second todo' });
    assert.equal(second.id, '002');
    assert.notEqual(second.filePath, first.filePath);

    // Concurrent creates with different payloads get distinct ids.
    const [a, b] = await Promise.all([
      call('create_todo', { ...BASE_INPUT, title: 'Concurrent A' }),
      call('create_todo', { ...BASE_INPUT, title: 'Concurrent B' }),
    ]);
    assert.notEqual(a.id, b.id);
    assert.ok(['003', '004'].includes(a.id));
    assert.ok(['003', '004'].includes(b.id));
  } finally {
    await close();
    await rm(root, { recursive: true, force: true });
  }
});

test('create_todo is idempotent: identical payload without key returns the existing todo', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-mcp-create-retry-'));
  const { call, close } = await makeClient([root]);
  try {
    const first = await call('create_todo', BASE_INPUT);
    assert.equal(first.created, true);
    const retry = await call('create_todo', BASE_INPUT);
    assert.equal(retry.id, first.id);
    assert.equal(retry.created, false);
    assert.equal(retry.filePath, first.filePath);

    const listing = await call('list_todos', {});
    assert.equal(listing.total, 1, 'retry must not duplicate the todo');
  } finally {
    await close();
    await rm(root, { recursive: true, force: true });
  }
});

test('create_todo key conflict: same key with different payload fails closed', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-mcp-create-key-'));
  const { raw, call, close } = await makeClient([root]);
  try {
    const key = 'shared-idempotency-key';
    const first = await call('create_todo', { ...BASE_INPUT, idempotencyKey: key });
    assert.equal(first.created, true);

    // Same key, same payload: idempotent retry.
    const retry = await call('create_todo', { ...BASE_INPUT, idempotencyKey: key });
    assert.equal(retry.created, false);
    assert.equal(retry.id, first.id);

    // Same key, different payload: conflict.
    const conflict = await raw('create_todo', { ...BASE_INPUT, title: 'Different title', idempotencyKey: key });
    assert.ok(conflict.isError);
    assert.match(ERROR_TEXT(conflict), /idempotency_conflict:/);

    // Distinct key, same payload: intentionally creates a second todo.
    const second = await call('create_todo', { ...BASE_INPUT, idempotencyKey: 'other-idempotency-key' });
    assert.equal(second.created, true);
    assert.notEqual(second.id, first.id);
  } finally {
    await close();
    await rm(root, { recursive: true, force: true });
  }
});

test('create_todo matches idempotency records by key mode without crossing explicit keys', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-mcp-create-key-scope-'));
  const { call, close } = await makeClient([root]);
  try {
    const keyedA = await call('create_todo', { ...BASE_INPUT, idempotencyKey: 'explicit-key-one' });
    const unkeyed = await call('create_todo', BASE_INPUT);
    assert.notEqual(unkeyed.id, keyedA.id, 'unkeyed create must not adopt an explicitly keyed record');

    const keyedB = await call('create_todo', { ...BASE_INPUT, idempotencyKey: 'explicit-key-two' });
    assert.notEqual(keyedB.id, keyedA.id);
    assert.notEqual(keyedB.id, unkeyed.id);
    const retryB = await call('create_todo', { ...BASE_INPUT, idempotencyKey: 'explicit-key-two' });
    assert.equal(retryB.id, keyedB.id, 'retry must find the matching key after other same-payload records');
    assert.equal(retryB.created, false);
    const retryUnkeyed = await call('create_todo', BASE_INPUT);
    assert.equal(retryUnkeyed.id, unkeyed.id);
    assert.equal(retryUnkeyed.created, false);
  } finally {
    await close();
    await rm(root, { recursive: true, force: true });
  }
});

test('create_todo rejects unknown and ambiguous dependencies via the MCP surface', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-mcp-create-dep-'));
  const { raw, call, close } = await makeClient([root]);
  try {
    await writeTodo(root, 'docs/todos', '001-pending-p2-dep.md');
    await writeTodo(root, 'docs/todos', '002-pending-p2-a.md');
    await writeTodo(root, 'docs/todos', '002-pending-p2-b.md');

    const unknown = await raw('create_todo', { ...BASE_INPUT, dependencies: ['999'] });
    assert.ok(unknown.isError);
    assert.match(ERROR_TEXT(unknown), /invalid_dependency:/);

    const ambiguous = await raw('create_todo', { ...BASE_INPUT, dependencies: ['002'] });
    assert.ok(ambiguous.isError);
    assert.match(ERROR_TEXT(ambiguous), /invalid_dependency:/);

    const valid = await call('create_todo', { ...BASE_INPUT, dependencies: ['001'] });
    assert.equal(valid.created, true);
  } finally {
    await close();
    await rm(root, { recursive: true, force: true });
  }
});

test('create_todo is root-scoped: allocation ignores ids in other registered roots', async () => {
  const rootA = await mkdtemp(join(tmpdir(), 'agendo-mcp-create-a-'));
  const rootB = await mkdtemp(join(tmpdir(), 'agendo-mcp-create-b-'));
  const { call, close } = await makeClient([rootA, rootB]);
  try {
    await writeTodo(rootB, 'docs/todos', '005-pending-p2-other.md');
    const result = await call('create_todo', { ...BASE_INPUT, workspaceFolder: rootA });
    assert.equal(result.id, '001');
    assert.ok(result.filePath.startsWith(rootA));
  } finally {
    await close();
    await rm(rootA, { recursive: true, force: true });
    await rm(rootB, { recursive: true, force: true });
  }
});

test('create_todo returns a revision immediately usable by update_todos', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-mcp-create-rev-'));
  const { call, close } = await makeClient([root]);
  try {
    const created = await call('create_todo', BASE_INPUT);
    const updated = await call('update_todos', {
      items: [{
        todoId: created.id,
        expectedRevision: created.revision,
        criteria: [{ criterionIndex: 0, met: true }],
      }],
    });
    assert.equal(updated.items[0].outcome, 'applied');
    const file = await readFile(created.filePath, 'utf8');
    assert.match(file, /- \[x\] Login test passes 100 consecutive runs/);
  } finally {
    await close();
    await rm(root, { recursive: true, force: true });
  }
});

test('create_todo writes canonical frontmatter and body structure', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-mcp-create-canon-'));
  const { call, close } = await makeClient([root]);
  try {
    const created = await call('create_todo', {
      ...BASE_INPUT,
      tags: ['mcp', 'testing', 'safety'],
      dependencies: [],
      group: 'mcp',
      key: 'JIRA-123',
      priority: 'p1',
    });
    const content = await readFile(created.filePath, 'utf8');
    assert.match(content, /^---\nstatus: pending\npriority: p1\n/m);
    assert.match(content, /issue_id: "001"/);
    assert.match(content, /tags: \[mcp, testing, safety\]/);
    assert.match(content, /dependencies: \[\]/);
    assert.match(content, /group: mcp/);
    assert.match(content, /key: JIRA-123/);
    assert.match(content, /^# Fix the flaky login test$/m);
    assert.match(content, /## Problem Statement/);
    assert.match(content, /## Acceptance Criteria/);
    assert.match(content, /- \[ \] Login test passes 100 consecutive runs/);
    assert.match(content, /## Resume Context/);
    assert.match(content, /## Work Log/);
    assert.equal(created.status, 'pending');
    assert.equal(created.priority, 'p1');
  } finally {
    await close();
    await rm(root, { recursive: true, force: true });
  }
});
