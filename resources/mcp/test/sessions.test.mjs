import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, mkdir, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { captureSession, getSession, listSessions } from '../sessions.mjs';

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

  it('keeps an explicit configured root authoritative before it exists', async () => {
    workspace = await mkdtemp(join(tmpdir(), 'agendo-session-custom-root-'));
    await mkdir(join(workspace, '.vscode'));
    await mkdir(join(workspace, 'docs', 'todos'), { recursive: true });
    await writeFile(join(workspace, '.vscode', 'settings.json'), '"agendo.root": "custom/todos"\n');

    const captured = await captureSession({
      title: 'Configured root session',
      topic: 'review',
      summary: 'Must stay in the configured root.',
    }, workspace, 'workspace');

    const configuredNote = join(workspace, 'custom', 'todos', 'sessions', `${captured.id}.md`);
    const fallbackNote = join(workspace, 'docs', 'todos', 'sessions', `${captured.id}.md`);
    assert.ok((await stat(configuredNote)).isFile());
    await assert.rejects(stat(fallbackNote), { code: 'ENOENT' });
    assert.strictEqual((await getSession({ id: captured.id }, workspace, 'workspace')).id, captured.id);
    assert.strictEqual((await listSessions({}, workspace, 'workspace')).total, 1);
  });
});
