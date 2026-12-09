import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, mkdir, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { captureSession, listSessions } from '../sessions.mjs';

describe('MCP session storage roots', () => {
  let workspace;

  afterEach(async () => {
    if (workspace) await rm(workspace, { recursive: true, force: true });
    workspace = undefined;
  });

  it('uses the existing legacy todos root when docs/todos is absent', async () => {
    workspace = await mkdtemp(join(tmpdir(), 'agendo-session-root-'));
    await mkdir(join(workspace, 'todos'));

    const captured = await captureSession({
      title: 'Legacy root session',
      topic: 'review',
      summary: 'Captured from the legacy todo root.',
    }, workspace, 'workspace');

    const legacyNote = join(workspace, 'todos', 'sessions', `${captured.id}.md`);
    const modernNote = join(workspace, 'docs', 'todos', 'sessions', `${captured.id}.md`);
    assert.ok((await stat(legacyNote)).isFile());
    await assert.rejects(stat(modernNote), { code: 'ENOENT' });
    assert.match(await readFile(legacyNote, 'utf8'), /Captured from the legacy todo root/);
    assert.strictEqual((await listSessions({}, workspace, 'workspace')).total, 1);
  });
});
