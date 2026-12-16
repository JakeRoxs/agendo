import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const SERVER = fileURLToPath(new URL('../server.mjs', import.meta.url));

async function startServer(registrations = []) {
  const discoveryDir = await mkdtemp(join(tmpdir(), 'agendo-mcp-query-registry-'));
  for (const workspace of registrations) {
    // Format-only endpoint: root resolution never dials it.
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
  const client = new Client({ name: 'todo-query-test', version: '1.0.0' });
  await client.connect(transport);
  return { client, close: async () => { await client.close(); await rm(discoveryDir, { recursive: true, force: true }); } };
}

async function writeTodo(root, relativeDir, name, { status = 'pending', priority = 'p2', frontmatter = '', body = '# Todo\n' } = {}) {
  const dir = join(root, relativeDir);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, name), `---\nstatus: ${status}\npriority: ${priority}\n${frontmatter}---\n\n${body}`);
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

test('list_todos paginates deterministically and separates filtered total from page count', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-mcp-query-'));
  const { call, close } = await makeClient([root]);
  try {
    for (const n of ['001', '002', '003', '004', '005']) {
      await writeTodo(root, 'docs/todos', `${n}-pending-p2-sample.md`, { body: '# Sample\n\n## Acceptance Criteria\n\n- [ ] One\n' });
    }

    const page1 = await call('list_todos', { limit: 2 });
    assert.equal(page1.total, 5);
    assert.equal(page1.count, 2);
    assert.equal(page1.countScope, 'filtered');
    assert.deepEqual(page1.items.map((i) => i.id), ['001', '002']);
    assert.equal(page1.items[0].filePath, join(root, 'docs', 'todos', '001-pending-p2-sample.md'));
    assert.ok(page1.nextCursor);

    const page2 = await call('list_todos', { limit: 2, cursor: page1.nextCursor });
    assert.deepEqual(page2.items.map((i) => i.id), ['003', '004']);
    assert.equal(page2.total, 5);

    const page3 = await call('list_todos', { limit: 2, cursor: page2.nextCursor });
    assert.deepEqual(page3.items.map((i) => i.id), ['005']);
    assert.equal(page3.nextCursor, undefined);
    assert.equal(page3.count, 1);
  } finally {
    await close();
    await rm(root, { recursive: true, force: true });
  }
});

test('list_todos applies source, group, and status filters deterministically', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-mcp-query-'));
  const { call, close } = await makeClient([root]);
  try {
    await writeTodo(root, 'docs/todos', '001-pending-p2-sample.md', { frontmatter: 'group: Scanning\n' });
    await writeTodo(root, 'docs/todos', '002-completed-p2-sample.md');
    await writeTodo(root, 'docs/todos/code-scanning/codeql', 'cql-001-pending-p1-codeql.md', {
      frontmatter: 'scan_source: codeql\n',
    });
    await writeTodo(root, 'docs/todos/code-scanning/sonarqube', 'sq-001-pending-p1-sonarqube.md', {
      frontmatter: 'scan_source: sonarqube\n',
    });

    const bySource = await call('list_todos', { source: 'codeql' });
    assert.equal(bySource.total, 1);
    assert.deepEqual(bySource.items.map((i) => i.id), ['cql-001']);
    assert.equal(bySource.items[0].scanSource, 'codeql');

    const byGroup = await call('list_todos', { group: 'Scanning' });
    assert.equal(byGroup.total, 1);
    assert.deepEqual(byGroup.items.map((i) => i.id), ['001']);

    const byStatus = await call('list_todos', { status: 'completed' });
    assert.equal(byStatus.total, 1);
    assert.deepEqual(byStatus.items.map((i) => i.id), ['002']);

    const unfiltered = await call('list_todos', {});
    assert.equal(unfiltered.total, 4);
    assert.deepEqual(unfiltered.items.map((i) => i.id), ['001', '002', 'cql-001', 'sq-001']);
  } finally {
    await close();
    await rm(root, { recursive: true, force: true });
  }
});

test('one scanner listing replaces repeated context reads when 14 results fit', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-mcp-query-'));
  const { call, close } = await makeClient([root]);
  try {
    for (const source of ['codeql', 'sonarqube']) {
      const prefix = source === 'codeql' ? 'cql' : 'sq';
      for (let index = 1; index <= 7; index++) {
        const status = index <= 5 ? 'in-progress' : 'completed';
        const folder = `docs/todos/code-scanning/${source}${status === 'completed' ? '/completed' : ''}`;
        const body = `# Finding ${index}\n\n## Acceptance Criteria\n\n- [x] Reproduced\n- [ ] Fixed\n`;
        await writeTodo(root, folder, `${prefix}-${String(index).padStart(3, '0')}-${status}-p2-finding.md`, {
          status,
          frontmatter: `scan_source: ${source}\n`,
          body,
        });
      }
    }

    const result = await call('list_todos', { limit: 20 });
    assert.equal(result.count, 14);
    assert.equal(result.total, 14);
    assert.equal(result.items.filter((item) => item.scanSource === 'codeql').length, 7);
    assert.equal(result.items.filter((item) => item.scanSource === 'sonarqube').length, 7);
    assert.ok(result.items.some((item) => item.status === 'completed'));
    assert.ok(result.items.some((item) => item.status === 'in-progress'));
    assert.ok(result.items.every((item) => item.criteriaProgress.total === 2));
  } finally {
    await close();
    await rm(root, { recursive: true, force: true });
  }
});

test('a cursor is bound to its root and filter set', async () => {
  const rootA = await mkdtemp(join(tmpdir(), 'agendo-mcp-query-a-'));
  const rootB = await mkdtemp(join(tmpdir(), 'agendo-mcp-query-b-'));
  const { raw, close } = await makeClient([rootA, rootB]);
  try {
    await writeTodo(rootA, 'docs/todos', '001-pending-p2-sample.md');
    await writeTodo(rootA, 'docs/todos', '002-pending-p2-sample.md');
    await writeTodo(rootB, 'docs/todos', '001-pending-p2-sample.md');

    const pageA = await raw('list_todos', { workspaceFolder: rootA, limit: 1 });
    assert.ok(!pageA.isError);
    const cursor = pageA.structuredContent.nextCursor;
    assert.ok(cursor);

    // Same filters, different root: rejected.
    const wrongRoot = await raw('list_todos', { workspaceFolder: rootB, cursor });
    assert.ok(wrongRoot.isError);
    assert.match(ERROR_TEXT(wrongRoot), /invalid_cursor:/);

    // Same root, different filter set: rejected.
    const wrongFilters = await raw('list_todos', { workspaceFolder: rootA, group: 'Scanning', cursor });
    assert.ok(wrongFilters.isError);
    assert.match(ERROR_TEXT(wrongFilters), /invalid_cursor:/);

    // Same root and filters: accepted.
    const ok = await raw('list_todos', { workspaceFolder: rootA, cursor });
    assert.ok(!ok.isError);
    assert.equal(ok.structuredContent.total, 2);
  } finally {
    await close();
    await rm(rootA, { recursive: true, force: true });
    await rm(rootB, { recursive: true, force: true });
  }
});

test('a cursor is bound to its pagination domain and is rejected across tools', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-mcp-query-'));
  const { raw, close } = await makeClient([root]);
  try {
    await writeTodo(root, 'docs/todos', '001-pending-p2-sample.md');
    await writeTodo(root, 'docs/todos', '002-pending-p2-sample.md');
    await writeTodo(root, 'docs/todos', '003-pending-p2-sample.md');

    // list_todos cursor...
    const listPage = await raw('list_todos', { limit: 1 });
    assert.ok(!listPage.isError);
    const listCursor = listPage.structuredContent.nextCursor;
    assert.ok(listCursor);

    // ...must be rejected by get_work_queue (active-subset domain).
    const crossQueue = await raw('get_work_queue', { cursor: listCursor });
    assert.ok(crossQueue.isError);
    assert.match(ERROR_TEXT(crossQueue), /invalid_cursor:/);

    // get_work_queue cursor...
    const queuePage = await raw('get_work_queue', { limit: 1 });
    assert.ok(!queuePage.isError);
    const queueCursor = queuePage.structuredContent.nextCursor;
    assert.ok(queueCursor);

    // ...must be rejected by list_todos (filtered-set domain).
    const crossList = await raw('list_todos', { cursor: queueCursor });
    assert.ok(crossList.isError);
    assert.match(ERROR_TEXT(crossList), /invalid_cursor:/);

    // Same tool, same domain: still accepted.
    const okList = await raw('list_todos', { cursor: listCursor });
    assert.ok(!okList.isError);
  } finally {
    await close();
    await rm(root, { recursive: true, force: true });
  }
});

test('scanner summaries honor persisted absence clearance and count ignored findings separately', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-mcp-query-'));
  const { call, close } = await makeClient([root]);
  try {
    const snapshotTodo = (id, snapshot) => writeTodo(
      root,
      'docs/todos/code-scanning/sonarqube',
      `${id}-ready-p1-scan.md`,
      {
        status: 'ready',
        priority: 'p1',
        frontmatter: 'scan_source: sonarqube\n',
        body: `# Scan ${id}\n\n<!-- agendo:scan-snapshot\n${JSON.stringify(snapshot)}\n-->\n`,
      },
    );
    const snapshot = (findings, extra = {}) => ({
      version: 1,
      source: 'sonarqube',
      retrievedAt: '2026-12-15T00:00:00.000Z',
      findings,
      ...extra,
    });
    await snapshotTodo('sq-001', snapshot([{ id: 'closed-gate', returned: false }]));
    await snapshotTodo('sq-002', snapshot(
      [{ id: 'previously-cleared', returned: false }],
      { clearedIds: ['previously-cleared'] },
    ));
    await snapshotTodo('sq-003', snapshot([
      { id: 'ignored', returned: true, resolved: false, ignored: true },
    ]));

    const list = await call('list_todos', { source: 'sonarqube' });
    const queue = await call('get_work_queue', { source: 'sonarqube' });
    for (const items of [list.items, queue.items]) {
      const byId = Object.fromEntries(items.map((item) => [item.id, item]));
      assert.deepEqual(byId['sq-001'].scanner.findings, {
        total: 1, returned: 0, resolved: 0, ignored: 0, open: 0, unknown: 1, clearedByAbsence: 0,
      });
      assert.deepEqual(byId['sq-002'].scanner.findings, {
        total: 1, returned: 0, resolved: 0, ignored: 0, open: 0, unknown: 0, clearedByAbsence: 1,
      });
      assert.deepEqual(byId['sq-003'].scanner.findings, {
        total: 1, returned: 1, resolved: 0, ignored: 1, open: 0, unknown: 0, clearedByAbsence: 0,
      });
    }
  } finally {
    await close();
    await rm(root, { recursive: true, force: true });
  }
});

test('get_work_queue summarizes active todos with blockers and scoped status counts', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-mcp-query-'));
  const { raw, call, close } = await makeClient([root]);
  try {
    await writeTodo(root, 'docs/todos', '001-pending-p2-sample.md', { body: '# One\n\n## Acceptance Criteria\n\n- [x] Done\n- [ ] First unmet\n' });
    await writeTodo(root, 'docs/todos', '002-in-progress-p2-sample.md', { frontmatter: 'dependencies: [001]\n' });
    await writeTodo(root, 'docs/todos', '003-ready-p2-sample.md');
    await writeTodo(root, 'docs/todos/completed', '004-completed-p2-sample.md', { status: 'completed' });
    await writeTodo(root, 'docs/todos/cancelled', '005-cancelled-p2-sample.md', { status: 'cancelled' });

    const queue = await call('get_work_queue', {});
    assert.equal(queue.filteredTotal, 5);
    assert.equal(queue.activeTotal, 3);
    assert.deepEqual(queue.items.map((i) => i.id), ['001', '002', '003']);
    assert.equal(queue.count, 3);
    assert.equal(queue.countScope, 'filtered');
    assert.deepEqual(queue.statusCounts, { pending: 1, 'in-progress': 1, ready: 1, backlogged: 0, completed: 1, cancelled: 1 });
    assert.deepEqual(queue.items[1].blockers, [{ id: '001', reason: 'not-terminal' }]);
    assert.equal(queue.items[0].nextStep, 'First unmet');

    // A completed-status filter is not an active status: stable invalid_input.
    const rejected = await raw('get_work_queue', { status: 'completed' });
    assert.ok(rejected.isError);
    assert.match(ERROR_TEXT(rejected), /invalid_input:/);
  } finally {
    await close();
    await rm(root, { recursive: true, force: true });
  }
});

test('mixed scanner and regular inventory paginates with custom state folders and complete queue counts', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-mcp-mixed-query-'));
  const { call, close } = await makeClient([root]);
  try {
    const todos = join(root, 'docs', 'todos');
    await mkdir(todos, { recursive: true });
    await writeFile(
      join(todos, '.agendo-config.json'),
      JSON.stringify({
        gitignored: false,
        backloggedFolder: 'parked',
        completedFolder: 'closed',
        cancelledFolder: 'stopped',
      }),
    );
    await writeTodo(root, 'docs/todos', '001-pending-p2-regular.md');
    await writeTodo(root, 'docs/todos', '002-in-progress-p2-regular.md', { status: 'in-progress' });
    await writeTodo(root, 'docs/todos', '003-ready-p2-regular.md', { status: 'ready' });
    await writeTodo(root, 'docs/todos/parked', '004-backlogged-p3-regular.md', { status: 'backlogged' });
    await writeTodo(root, 'docs/todos/closed', '005-completed-p2-regular.md', { status: 'completed' });
    await writeTodo(root, 'docs/todos/stopped', '006-cancelled-p2-regular.md', { status: 'cancelled' });
    await writeTodo(root, 'docs/todos/code-scanning/codeql', 'cql-001-pending-p1-rule.md', {
      frontmatter: 'scan_source: codeql\n',
    });
    await writeTodo(root, 'docs/todos/code-scanning/sonarqube', 'sq-001-in-progress-p1-issue.md', {
      status: 'in-progress',
      frontmatter: 'scan_source: sonarqube\n',
    });
    await writeTodo(root, 'docs/todos/code-scanning/fossa', 'fossa-001-ready-p1-license.md', {
      status: 'ready',
      frontmatter: 'scan_source: fossa\n',
    });

    const listed = [];
    let listCursor;
    do {
      const page = await call('list_todos', { limit: 2, ...(listCursor ? { cursor: listCursor } : {}) });
      listed.push(...page.items);
      assert.equal(page.total, 9);
      assert.equal(page.count, page.items.length);
      listCursor = page.nextCursor;
    } while (listCursor);
    assert.equal(listed.length, 9);
    assert.deepEqual(
      listed.map((item) => item.id),
      ['001', '002', '003', '004', '005', '006', 'cql-001', 'fossa-001', 'sq-001'],
    );

    const queued = [];
    let queueCursor;
    do {
      const page = await call('get_work_queue', { limit: 2, ...(queueCursor ? { cursor: queueCursor } : {}) });
      queued.push(...page.items);
      assert.equal(page.filteredTotal, 9);
      assert.equal(page.activeTotal, 6);
      assert.equal(page.statusCounts.pending, 2);
      assert.equal(page.statusCounts['in-progress'], 2);
      assert.equal(page.statusCounts.ready, 2);
      assert.equal(page.statusCounts.backlogged, 1);
      assert.equal(page.statusCounts.completed, 1);
      assert.equal(page.statusCounts.cancelled, 1);
      queueCursor = page.nextCursor;
    } while (queueCursor);
    assert.equal(queued.length, 6);
    assert.ok(queued.every((item) => ['pending', 'in-progress', 'ready'].includes(item.status)));
  } finally {
    await close();
    await rm(root, { recursive: true, force: true });
  }
});

test('get_todo_context returns only requested sections and keeps the legacy response when omitted', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-mcp-query-'));
  const { raw, call, close } = await makeClient([root]);
  try {
    await writeTodo(root, 'docs/todos', 'sq-001-pending-p2-sample.md', {
      frontmatter: 'scan_source: sonarqube\ndependencies: [002]\n',
      body: `# Scanner finding

## Acceptance Criteria

- [x] Reproduced
- [ ] Fixed

## Resume Context

Pick up here.

## Work Log

### 2026-01-01

Entry one.
`,
    });
    await writeTodo(root, 'docs/todos', '002-pending-p2-blocker.md');

    const legacy = await call('get_todo_context', { todoId: 'sq-001' });
    // Missing sections surface as null, matching the legacy payload.
    assert.equal(legacy.technicalDetails, null);
    assert.equal(legacy.resumeContext, 'Pick up here.');
    assert.equal(legacy.scannerEvidence, null);
    assert.equal(legacy.workLogTotal, 1);
    assert.ok(legacy.revision.content);

    const selected = await call('get_todo_context', {
      todoId: 'sq-001',
      sections: ['criteria', 'workLogs', 'dependencies'],
    });
    assert.equal(selected.id, 'sq-001');
    assert.equal(selected.filePath, join(root, 'docs', 'todos', 'sq-001-pending-p2-sample.md'));
    assert.equal(selected.workspaceRoot, root);
    assert.ok(selected.revision.content);
    assert.deepEqual(selected.criteriaProgress, { met: 1, total: 2 });
    assert.equal(selected.workLogTotal, 1);
    assert.equal(selected.resumeContext, undefined);
    assert.equal('resumeContext' in selected, false);
    assert.equal('scannerEvidence' in selected, false);
    assert.equal('scan' in selected, false);
    assert.equal('criteria' in selected, true);
    assert.equal('workLog' in selected, true);
    assert.equal(selected.blockedBy, true);
    assert.deepEqual(selected.dependencies.map(({ id }) => id), ['002']);
    assert.deepEqual(selected.dependents, []);

    const invalid = await raw('get_todo_context', { todoId: 'sq-001', sections: ['bogus'] });
    assert.ok(invalid.isError);
  } finally {
    await close();
    await rm(root, { recursive: true, force: true });
  }
});

test('list_todos derives scanner summaries from persisted snapshots and omits them when absent', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-mcp-query-'));
  const { call, close } = await makeClient([root]);
  try {
    const snapshot = JSON.stringify({
      source: 'sonarqube', scope: 'org/repo', grouping: 'rule', target: 'src/a.ts', version: 1,
      retrievedAt: '2026-12-09T16:19:07.138Z',
      revision: 'scan-123',
      clearedIds: ['4'],
      findings: [
        { id: '1', rule: 'r1', severity: 'high', message: 'm', path: 'src/a.ts', url: 'https://example.com/1', resolved: false, returned: true },
        { id: '2', rule: 'r2', severity: 'low', message: 'm', path: 'src/a.ts', url: 'https://example.com/2', resolved: true, returned: true },
        { id: '3', rule: 'r3', severity: 'low', message: 'm', path: 'src/a.ts', url: 'https://example.com/3', returned: true },
        { id: '4', rule: 'r4', severity: 'low', message: 'm', path: 'src/a.ts', url: 'https://example.com/4', returned: false },
        { id: '5', rule: 'sonarqube:duplicated_lines', severity: 'low', message: 'm', path: 'src/a.ts', url: 'https://example.com/5', returned: false },
      ],
      rules: [],
    });
    await writeTodo(root, 'docs/todos/code-scanning/sonarqube', 'sq-001-completed-p1-scan.md', {
      status: 'completed',
      frontmatter: 'scan_source: sonarqube\n',
      body: `# Finding\n\n<!-- agendo:scan-evidence:start -->\n\n## Scanner Evidence\n\n<!-- agendo:scan-snapshot\n${snapshot}\n-->\n\n<!-- agendo:scan-evidence:end -->\n`,
    });
    await writeTodo(root, 'docs/todos/code-scanning/codeql', 'cql-001-pending-p1-noscan.md', {
      frontmatter: 'scan_source: codeql\n',
      body: '# Finding\n',
    });

    const listing = await call('list_todos', {});
    const sq = listing.items.find((i) => i.id === 'sq-001');
    const cql = listing.items.find((i) => i.id === 'cql-001');
    assert.deepEqual(sq.scanner, {
      source: 'sonarqube',
      retrievedAt: '2026-12-09T16:19:07.138Z',
      revision: 'scan-123',
      findings: {
        total: 5,
        returned: 3,
        resolved: 1,
        ignored: 0,
        open: 1,
        unknown: 2,
        clearedByAbsence: 1,
      },
    });
    assert.equal(sq.scanner.analyzedAt, undefined);
    assert.equal(cql.scanner, undefined);
    assert.equal(sq.status, 'completed');
  } finally {
    await close();
    await rm(root, { recursive: true, force: true });
  }
});
