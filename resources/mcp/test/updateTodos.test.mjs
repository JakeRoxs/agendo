import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const SERVER = fileURLToPath(new URL('../server.mjs', import.meta.url));

async function startServer(registrations = []) {
  const discoveryDir = await mkdtemp(join(tmpdir(), 'agendo-mcp-update-registry-'));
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
  const client = new Client({ name: 'todo-update-test', version: '1.0.0' });
  await client.connect(transport);
  return { client, close: async () => { await client.close(); await rm(discoveryDir, { recursive: true, force: true }); } };
}

const DEFAULT_BODY = `# Sample

## Problem Statement

Broken.

## Acceptance Criteria

- [ ] One
- [ ] Two

## Resume Context

Pick up here.

## Work Log

### 2026-01-01

Old entry.
`;

async function writeTodo(root, relativeDir, name, { status = 'pending', priority = 'p2', frontmatter = '', body = DEFAULT_BODY } = {}) {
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

const revisionOf = (result) => result.revision;

function snapshotFixture({ resolvedIds = ['1'], openIds = [], unknownIds = [] } = {}) {
  const findings = [
    ...openIds.map((id) => ({ id, rule: 'r1', severity: 'high', message: 'm', path: 'src/a.ts', url: 'https://example.com/1', resolved: false, returned: true })),
    ...unknownIds.map((id) => ({ id, rule: 'r3', severity: 'low', message: 'm', path: 'src/a.ts', url: 'https://example.com/3', returned: true })),
    ...resolvedIds.map((id) => ({ id, rule: 'r2', severity: 'low', message: 'm', path: 'src/a.ts', url: 'https://example.com/2', resolved: true, returned: true })),
  ];
  return JSON.stringify({
    source: 'sonarqube', scope: 'org/repo', grouping: 'rule', target: 'src/a.ts', version: 1,
    retrievedAt: '2026-12-09T16:19:07.138Z', findings, rules: [],
  });
}

test('update_todos dry-run proposes changes and revisions without writing', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-mcp-update-'));
  const { call, close } = await makeClient([root]);
  try {
    await writeTodo(root, 'docs/todos', '001-pending-p2-sample.md');
    const before = await readFile(join(root, 'docs/todos', '001-pending-p2-sample.md'), 'utf8');

    const context = await call('get_todo_context', { todoId: '001' });
    const result = await call('update_todos', {
      dryRun: true,
      items: [{
        todoId: '001',
        expectedRevision: revisionOf(context),
        criteria: [{ criterionIndex: 0, met: true }],
        workLog: { key: 'key-aaaaaaaa', summary: 'Fixed the bug' },
        resumeContext: 'New context.',
      }],
    });

    assert.equal(result.dryRun, true);
    const item = result.items[0];
    assert.equal(item.outcome, 'proposed');
    assert.equal(item.todoId, '001');
    assert.deepEqual(item.proposed.criteria, [{ criterionIndex: 0, met: true }]);
    assert.equal(item.proposed.workLog.summary, 'Fixed the bug');
    assert.equal(item.proposed.resumeContext, 'New context.');
    assert.equal(item.proposed.statusChange, undefined);
    assert.equal(item.workLogSkipped, false);
    assert.ok(item.revision.content);

    const after = await readFile(join(root, 'docs/todos', '001-pending-p2-sample.md'), 'utf8');
    assert.equal(after, before, 'dry-run must not write');
  } finally {
    await close();
    await rm(root, { recursive: true, force: true });
  }
});

test('update_todos applies desired-state criteria, appends the work log once, and retries are idempotent', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-mcp-update-'));
  const { call, close } = await makeClient([root]);
  try {
    await writeTodo(root, 'docs/todos', '001-pending-p2-sample.md');
    const key = 'key-bbbbbbbb';
    const context = await call('get_todo_context', { todoId: '001' });

    const applied = await call('update_todos', {
      items: [{
        todoId: '001',
        expectedRevision: revisionOf(context),
        criteria: [{ criterionIndex: 0, met: true }, { criterionIndex: 1, met: true }],
        workLog: { key, summary: 'Fixed the bug' },
        resumeContext: 'Updated.',
      }],
    });
    assert.equal(applied.items[0].outcome, 'applied');
    assert.equal(applied.items[0].workLogSkipped, false);
    assert.deepEqual(applied.items[0].completion, undefined);

    const file = await readFile(join(root, 'docs/todos', '001-pending-p2-sample.md'), 'utf8');
    assert.match(file, /- \[x\] One/);
    assert.match(file, /- \[x\] Two/);
    assert.match(file, /Updated\./);
    assert.ok(!file.includes('Pick up here.'));
    const tokenCount = file.split(`req:${key}`).length - 1;
    assert.equal(tokenCount, 1, 'work log entry appended exactly once');

    // Retry with the same key and the fresh revision: exactly-once append.
    const retry = await call('update_todos', {
      items: [{
        todoId: '001',
        expectedRevision: revisionOf(applied.items[0]),
        criteria: [{ criterionIndex: 0, met: true }, { criterionIndex: 1, met: true }],
        workLog: { key, summary: 'Fixed the bug' },
      }],
    });
    assert.equal(retry.items[0].outcome, 'applied');
    assert.equal(retry.items[0].workLogSkipped, true);
    const afterRetry = await readFile(join(root, 'docs/todos', '001-pending-p2-sample.md'), 'utf8');
    assert.equal(afterRetry.split(`req:${key}`).length - 1, 1, 'retry must not duplicate the work log entry');
  } finally {
    await close();
    await rm(root, { recursive: true, force: true });
  }
});

test('update_todos isolates per-item failures in a mixed batch', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-mcp-update-'));
  const { call, close } = await makeClient([root]);
  try {
    const simulateUpdateFailure = process.platform === 'linux';
    for (const n of ['001', '002', '003']) {
      await writeTodo(root, 'docs/todos', `${n}-pending-p2-sample.md`);
    }
    if (simulateUpdateFailure) {
      await writeTodo(root, 'docs/todos', '004-ready-p2-completion.md', {
        status: 'ready',
        body: '# Ready\n\n## Acceptance Criteria\n\n- [x] Verified\n',
      });
    }
    await writeFile(
      join(root, 'docs/todos', '.agendo-config.json'),
      JSON.stringify({ completedFolder: simulateUpdateFailure ? 'closed' : 'completed' }),
    );
    // On Linux, /proc is readable for inventory but rejects writes, exercising
    // the per-item update_failed response without relying on chmod under root.
    if (simulateUpdateFailure) {
      await symlink('/proc', join(root, 'docs/todos', 'closed'), 'dir');
    }
    const [c1, c2, c3, c4] = await Promise.all([
      call('get_todo_context', { todoId: '001' }),
      call('get_todo_context', { todoId: '002' }),
      call('get_todo_context', { todoId: '003' }),
      ...(simulateUpdateFailure ? [call('get_todo_context', { todoId: '004' })] : []),
    ]);

    const result = await call('update_todos', {
      items: [
        { todoId: '001', expectedRevision: revisionOf(c1), criteria: [{ criterionIndex: 0, met: true }], workLog: { key: 'key-cccccccc', summary: 'Shared entry' } },
        { todoId: '002', expectedRevision: { content: 'f'.repeat(64), path: c2.revision.path }, criteria: [{ criterionIndex: 0, met: true }] },
        { todoId: '003', expectedRevision: revisionOf(c3), criteria: [{ criterionIndex: 99, met: true }] },
        ...(simulateUpdateFailure ? [{ todoId: '004', expectedRevision: revisionOf(c4), complete: true }] : []),
      ],
    });

    const byId = Object.fromEntries(result.items.map((i) => [i.todoId, i]));
    assert.equal(byId['001'].outcome, 'applied');
    assert.equal(byId['002'].outcome, 'failed');
    assert.equal(byId['002'].code, 'stale_revision');
    assert.equal(byId['003'].outcome, 'failed');
    assert.equal(byId['003'].code, 'invalid_index');
    if (simulateUpdateFailure) {
      assert.equal(byId['004'].outcome, 'failed');
      assert.equal(byId['004'].code, 'update_failed');
    }

    const [f1, f2, f3, f4] = await Promise.all([
      readFile(join(root, 'docs/todos', '001-pending-p2-sample.md'), 'utf8'),
      readFile(join(root, 'docs/todos', '002-pending-p2-sample.md'), 'utf8'),
      readFile(join(root, 'docs/todos', '003-pending-p2-sample.md'), 'utf8'),
      ...(simulateUpdateFailure ? [readFile(join(root, 'docs/todos', '004-ready-p2-completion.md'), 'utf8')] : []),
    ]);
    assert.match(f1, /- \[x\] One/);
    assert.ok(f1.includes('req:key-cccccccc'));
    assert.match(f2, /- \[ \] One/);
    assert.ok(!f2.includes('req:'));
    assert.match(f3, /- \[ \] One/);
    if (simulateUpdateFailure) {
      assert.match(f4, /status: ready/);
      assert.match(f4, /- \[x\] Verified/);
    }
  } finally {
    await close();
    await rm(root, { recursive: true, force: true });
  }
});

test('update_todos completion requires resolved findings, met criteria, and ready status', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-mcp-update-'));
  const { call, close } = await makeClient([root]);
  try {
    // sq-001: ready, all criteria met, but one open finding -> blocked.
    await writeTodo(root, 'docs/todos/code-scanning/sonarqube', 'sq-001-ready-p1-scan.md', {
      status: 'ready',
      priority: 'p1',
      frontmatter: 'scan_source: sonarqube\n',
      body: `# Finding

## Acceptance Criteria

- [x] Review each finding
- [x] Verify changes with tests and a new scan

<!-- agendo:scan-evidence:start -->

## Scanner Evidence

<!-- agendo:scan-snapshot
${snapshotFixture({ resolvedIds: ['1'], openIds: ['2'] })}
-->

<!-- agendo:scan-evidence:end -->
`,
    });
    // sq-002: ready, criteria met, no snapshot -> unknown findings block.
    await writeTodo(root, 'docs/todos/code-scanning/sonarqube', 'sq-002-ready-p1-scan.md', {
      status: 'ready',
      priority: 'p1',
      frontmatter: 'scan_source: sonarqube\n',
      body: `# Finding

## Acceptance Criteria

- [x] Review each finding
`,
    });
    // sq-003: ready, criteria met, all findings resolved -> completes.
    await writeTodo(root, 'docs/todos/code-scanning/sonarqube', 'sq-003-ready-p1-scan.md', {
      status: 'ready',
      priority: 'p1',
      frontmatter: 'scan_source: sonarqube\n',
      body: `# Finding

## Acceptance Criteria

- [ ] Review each finding
- [ ] Verify changes with tests and a new scan

<!-- agendo:scan-evidence:start -->

## Scanner Evidence

<!-- agendo:scan-snapshot
${snapshotFixture({ resolvedIds: ['1', '2'], openIds: [] })}
-->

<!-- agendo:scan-evidence:end -->
`,
    });
    // 001: pending with complete -> not_ready.
    await writeTodo(root, 'docs/todos', '001-pending-p2-sample.md');

    const [c1, c2, c3, c001] = await Promise.all([
      call('get_todo_context', { todoId: 'sq-001' }),
      call('get_todo_context', { todoId: 'sq-002' }),
      call('get_todo_context', { todoId: 'sq-003' }),
      call('get_todo_context', { todoId: '001' }),
    ]);

    const result = await call('update_todos', {
      items: [
        { todoId: 'sq-001', expectedRevision: revisionOf(c1), complete: true },
        { todoId: 'sq-002', expectedRevision: revisionOf(c2), complete: true },
        {
          todoId: 'sq-003',
          expectedRevision: revisionOf(c3),
          criteria: [{ criterionIndex: 0, met: true }, { criterionIndex: 1, met: true }],
          complete: true,
        },
        { todoId: '001', expectedRevision: revisionOf(c001), complete: true },
      ],
    });

    const byId = Object.fromEntries(result.items.map((i) => [i.todoId, i]));
    assert.equal(byId['sq-001'].outcome, 'blocked');
    assert.equal(byId['sq-001'].code, 'unverified_scanner_findings');
    assert.equal(byId['sq-002'].outcome, 'blocked');
    assert.equal(byId['sq-002'].code, 'unverified_scanner_findings');
    assert.equal(byId['001'].outcome, 'blocked');
    assert.equal(byId['001'].code, 'not_ready');
    assert.equal(byId['sq-003'].outcome, 'applied');
    assert.deepEqual(byId['sq-003'].completion, { from: 'ready', to: 'completed' });

    // Blocked items were not written; the completed todo moved folders.
    const sq001 = await readFile(join(root, 'docs/todos/code-scanning/sonarqube', 'sq-001-ready-p1-scan.md'), 'utf8');
    assert.ok(!sq001.includes('status: completed'));
    const completedDir = join(root, 'docs/todos/code-scanning/sonarqube/completed');
    const completedFile = await readFile(join(completedDir, 'sq-003-completed-p1-scan.md'), 'utf8');
    assert.match(completedFile, /^status: completed$/m);
  } finally {
    await close();
    await rm(root, { recursive: true, force: true });
  }
});

test('update_todos blocks completion on an unmet user criterion even when findings are resolved', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-mcp-update-'));
  const { call, close } = await makeClient([root]);
  try {
    await writeTodo(root, 'docs/todos/code-scanning/sonarqube', 'sq-001-ready-p1-scan.md', {
      status: 'ready',
      priority: 'p1',
      frontmatter: 'scan_source: sonarqube\n',
      body: `# Finding

## Acceptance Criteria

- [x] Review each finding
- [ ] Update dependent documentation

<!-- agendo:scan-evidence:start -->

## Scanner Evidence

<!-- agendo:scan-snapshot
${snapshotFixture({ resolvedIds: ['1'], openIds: [] })}
-->

<!-- agendo:scan-evidence:end -->
`,
    });
    const context = await call('get_todo_context', { todoId: 'sq-001' });
    const result = await call('update_todos', {
      items: [{ todoId: 'sq-001', expectedRevision: revisionOf(context), complete: true }],
    });
    assert.equal(result.items[0].outcome, 'blocked');
    assert.equal(result.items[0].code, 'unmet_criterion');
    assert.match(result.items[0].message, /Criterion 2 unmet/);
  } finally {
    await close();
    await rm(root, { recursive: true, force: true });
  }
});

test('update_todos does not block on the importer-generated verification criteria', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-mcp-update-'));
  const { call, close } = await makeClient([root]);
  try {
    // All findings resolved, but the generated verification criteria remain
    // unchecked. Scanner clearance satisfies them; completion must apply.
    await writeTodo(root, 'docs/todos/code-scanning/sonarqube', 'sq-001-ready-p1-scan.md', {
      status: 'ready',
      priority: 'p1',
      frontmatter: 'scan_source: sonarqube\n',
      body: `# Finding

## Acceptance Criteria

- [ ] Review each finding and address or document its disposition
- [ ] Verify changes with local tests

<!-- agendo:scan-evidence:start -->

## Scanner Evidence

<!-- agendo:scan-snapshot
${snapshotFixture({ resolvedIds: ['1'], openIds: [] })}
-->

<!-- agendo:scan-evidence:end -->
`,
    });
    const context = await call('get_todo_context', { todoId: 'sq-001' });
    const result = await call('update_todos', {
      items: [{ todoId: 'sq-001', expectedRevision: revisionOf(context), complete: true }],
    });
    assert.equal(result.items[0].outcome, 'applied');
    assert.deepEqual(result.items[0].completion, { from: 'ready', to: 'completed' });
  } finally {
    await close();
    await rm(root, { recursive: true, force: true });
  }
});

test('update_todos blocks completion when scanner finding resolution is unknown', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-mcp-update-'));
  const { call, close } = await makeClient([root]);
  try {
    await writeTodo(root, 'docs/todos/code-scanning/sonarqube', 'sq-001-ready-p1-scan.md', {
      status: 'ready',
      priority: 'p1',
      frontmatter: 'scan_source: sonarqube\n',
      body: `# Finding

## Acceptance Criteria

- [x] Review the finding

<!-- agendo:scan-evidence:start -->

## Scanner Evidence

<!-- agendo:scan-snapshot
${snapshotFixture({ resolvedIds: [], unknownIds: ['unknown-1'] })}
-->

<!-- agendo:scan-evidence:end -->
`,
    });
    const context = await call('get_todo_context', { todoId: 'sq-001' });
    const result = await call('update_todos', {
      items: [{ todoId: 'sq-001', expectedRevision: revisionOf(context), complete: true }],
    });
    assert.equal(result.items[0].outcome, 'blocked');
    assert.equal(result.items[0].code, 'unverified_scanner_findings');
    assert.match(result.items[0].message, /open or unknown finding/i);
  } finally {
    await close();
    await rm(root, { recursive: true, force: true });
  }
});

test('scanner-generated finding rows are excluded from listing totals and completion criteria', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-mcp-update-'));
  const { call, close } = await makeClient([root]);
  try {
    // Human criteria met, one generated finding row unchecked, one open finding.
    // If generated rows were counted as human criteria, the completion blocker
    // would be `unmet_criterion` instead of the snapshot blocker.
    await writeTodo(root, 'docs/todos/code-scanning/sonarqube', 'sq-001-ready-p1-scan.md', {
      status: 'ready',
      priority: 'p1',
      frontmatter: 'scan_source: sonarqube\n',
      body: `# Finding

## Acceptance Criteria

- [x] Review each finding
- [x] Verify changes with tests and a new scan

### Findings

- [ ] [12] \`js/incomplete-hostname-regexp\` — unescaped dot (src/a.ts:142)

### End Findings

<!-- agendo:scan-evidence:start -->

## Scanner Evidence

<!-- agendo:scan-snapshot
${snapshotFixture({ resolvedIds: [], openIds: ['12'] })}
-->

<!-- agendo:scan-evidence:end -->
`,
    });

    const listing = await call('list_todos', {});
    const item = listing.items.find((i) => i.id === 'sq-001');
    assert.deepEqual(item.criteriaProgress, { met: 2, total: 2 });
    assert.equal(item.firstUnmetCriterion, undefined);

    const context = await call('get_todo_context', { todoId: 'sq-001' });
    const result = await call('update_todos', {
      items: [{ todoId: 'sq-001', expectedRevision: revisionOf(context), complete: true }],
    });
    assert.equal(result.items[0].outcome, 'blocked');
    assert.equal(result.items[0].code, 'unverified_scanner_findings');
    assert.match(result.items[0].message, /open or unknown finding/i);
    assert.doesNotMatch(result.items[0].message, /Criterion \d+ unmet/);
  } finally {
    await close();
    await rm(root, { recursive: true, force: true });
  }
});

test('update_todos rejects a direct edit of a scanner-managed finding row', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-mcp-update-'));
  const { call, close } = await makeClient([root]);
  try {
    await writeTodo(root, 'docs/todos/code-scanning/sonarqube', 'sq-001-ready-p1-scan.md', {
      status: 'ready',
      priority: 'p1',
      frontmatter: 'scan_source: sonarqube\n',
      body: `# Finding

## Acceptance Criteria

- [x] Review each finding

### Findings

- [ ] [12] \`js/rule\` — message (src/a.ts:142)

### End Findings

<!-- agendo:scan-evidence:start -->

## Scanner Evidence

<!-- agendo:scan-snapshot
${snapshotFixture({ resolvedIds: [], openIds: ['12'] })}
-->

<!-- agendo:scan-evidence:end -->
`,
    });
    const context = await call('get_todo_context', { todoId: 'sq-001' });
    const result = await call('update_todos', {
      items: [{ todoId: 'sq-001', expectedRevision: revisionOf(context), criteria: [{ criterionIndex: 1, met: true }] }],
    });
    assert.equal(result.items[0].outcome, 'failed');
    assert.equal(result.items[0].code, 'invalid_index');
    assert.match(result.items[0].message, /scanner-managed/);
  } finally {
    await close();
    await rm(root, { recursive: true, force: true });
  }
});

test('update_todos reports todo_not_found for unknown ids and applies shared work logs', async () => {
  const root = await mkdtemp(join(tmpdir(), 'agendo-mcp-update-'));
  const { call, close } = await makeClient([root]);
  try {
    await writeTodo(root, 'docs/todos', '001-pending-p2-sample.md');
    await writeTodo(root, 'docs/todos', '002-pending-p2-sample.md');
    const [c1, c2] = await Promise.all([
      call('get_todo_context', { todoId: '001' }),
      call('get_todo_context', { todoId: '002' }),
    ]);

    const result = await call('update_todos', {
      items: [
        { todoId: '001', expectedRevision: revisionOf(c1) },
        { todoId: '999', expectedRevision: { content: 'e'.repeat(64), path: '/nonexistent' } },
        { todoId: '002', expectedRevision: revisionOf(c2) },
      ],
      sharedWorkLog: { key: 'key-dddddddd', summary: 'Shared entry' },
    });

    const byId = Object.fromEntries(result.items.map((i) => [i.todoId, i]));
    assert.equal(byId['001'].outcome, 'applied');
    assert.equal(byId['999'].outcome, 'failed');
    assert.equal(byId['999'].code, 'todo_not_found');
    assert.equal(byId['002'].outcome, 'applied');

    const [f1, f2] = await Promise.all([
      readFile(join(root, 'docs/todos', '001-pending-p2-sample.md'), 'utf8'),
      readFile(join(root, 'docs/todos', '002-pending-p2-sample.md'), 'utf8'),
    ]);
    assert.equal(f1.split('req:key-dddddddd').length - 1, 1);
    assert.equal(f2.split('req:key-dddddddd').length - 1, 1);
  } finally {
    await close();
    await rm(root, { recursive: true, force: true });
  }
});
