import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

test('todo tools expose context, history, and related file paths over MCP', async () => {
  const workspace = await mkdtemp(join(tmpdir(), 'agendo-mcp-context-'));
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [
      fileURLToPath(new URL('../server.mjs', import.meta.url)),
      '--workspace-discovery', join(workspace, 'registrations'),
    ],
    cwd: workspace,
    stderr: 'inherit',
  });
  const client = new Client({ name: 'todo-context-test', version: '1.0.0' });

  try {
    const root = join(workspace, 'docs', 'todos');
    const scannerRoot = join(root, 'code-scanning', 'sonarqube');
    await mkdir(scannerRoot, { recursive: true });
    const todoPath = join(scannerRoot, 'sq-001-pending-p2-example.md');
    const dependencyPath = join(root, '002-pending-p2-dependency.md');
    const fossaRoot = join(root, 'code-scanning', 'fossa');
    await mkdir(fossaRoot, { recursive: true });
    const fossaPath = join(fossaRoot, 'fossa-001-pending-p2-example.md');
    const history = Array.from({ length: 6 }, (_, index) =>
      `### 2026-01-0${index + 1}\n\nEntry ${index + 1}`,
    ).join('\n\n');
    const markdown = `---
group: Scanning
tags: [cleanup, test]
dependencies: [002, 003]
scan_source: sonarqube
scan_identity: sonar-identity
scan_branch: main
---

# Scanner finding

## Acceptance Criteria

- [x] Reproduced
- [ ] Fixed

## Technical Details

Implementation details.

## Work Log

${history}

## Custom Section

Extra context.
`;
    await writeFile(todoPath, markdown);
    await writeFile(fossaPath, `---
group: Licensing
scan_source: fossa
scan_branch: main
---

# FOSSA finding

## Acceptance Criteria

- [x] Reproduced
- [ ] Fixed
`);
    await writeFile(dependencyPath, '---\ngroup: Scanning\n---\n\n# Dependency\n');
    // Ambiguous IDs must not expose an arbitrary path.
    await writeFile(join(root, '003-pending-p2-first.md'), '# First\n');
    await writeFile(join(root, '003-pending-p2-second.md'), '# Second\n');

    await client.connect(transport);
    const manifest = JSON.parse(await readFile(new URL('../../../package.json', import.meta.url)));
    assert.equal(client.getServerVersion()?.version, manifest.version);
    async function call(name, args) {
      const result = await client.callTool({ name, arguments: args });
      assert.ok(!result.isError, JSON.stringify(result.content));
      return result.structuredContent;
    }

    const context = await call('get_todo_context', { todoId: 'sq-001' });
    assert.equal(context.filePath, todoPath);
    assert.equal(context.workspaceRoot, workspace);
    assert.equal(context.technicalDetails, 'Implementation details.');
    assert.deepEqual(context.tags, ['cleanup', 'test']);
    assert.deepEqual(context.criteriaProgress, { met: 1, total: 2 });
    assert.equal(context.scan.identity, 'sonar-identity');
    assert.equal(context.scan.branch, 'main');
    assert.equal(context.workLogTotal, 6);
    assert.equal(context.workLogTruncated, true);
    assert.equal(context.workLog.length, 5);
    assert.equal(context.workLog[0].date, '2026-01-06');
    assert.equal(context.markdown, undefined);

    const expanded = await call('get_todo_context', {
      todoId: 'sq-001', includeMarkdown: true, workLogLimit: 6,
    });
    assert.equal(expanded.markdown, markdown);
    assert.equal(expanded.workLog.length, 6);
    assert.equal(expanded.workLogTruncated, false);

    const relations = await call('get_dependencies', { todoId: 'sq-001' });
    assert.equal(relations.filePath, todoPath);
    assert.equal(relations.dependencies[0].filePath, dependencyPath);
    assert.equal(relations.dependencies[1].ambiguous, true);
    assert.equal(relations.dependencies[1].filePath, undefined);
    const reverse = await call('get_dependencies', { todoId: '002' });
    assert.equal(reverse.dependents[0].filePath, todoPath);

    const fossaContext = await call('get_todo_context', { todoId: 'fossa-001' });
    assert.equal(fossaContext.filePath, fossaPath);
    assert.equal(fossaContext.scan.source, 'fossa');

    const { result: groups } = await call('list_groups', {});
    const scanning = groups.find(group => group.name === 'Scanning');
    assert.equal(scanning.memberCount, 2);
    assert.equal(scanning.statusCounts.pending, 2);
    const { result: members } = await call('list_group_members', { groupName: 'Scanning' });
    const scanner = members.find(member => member.id === 'sq-001');
    assert.equal(scanner.filePath, todoPath);
    assert.equal(scanner.scanSource, 'sonarqube');
    assert.deepEqual(scanner.dependencies, ['002', '003']);
    const { result: licensing } = await call('list_group_members', { groupName: 'Licensing' });
    const fossaMember = licensing.find(member => member.id === 'fossa-001');
    assert.equal(fossaMember.filePath, fossaPath);
    assert.equal(fossaMember.scanSource, 'fossa');
  } finally {
    await client.close();
    await rm(workspace, { recursive: true, force: true });
  }
});
