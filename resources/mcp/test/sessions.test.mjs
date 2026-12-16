import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, mkdir, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { archiveSessions, captureSession, getSession, listSessions } from '../sessions.mjs';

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

  it('archives sessions, supports archived listing, and treats a repeated archive as already archived', async () => {
    workspace = await mkdtemp(join(tmpdir(), 'agendo-session-archive-'));
    await mkdir(join(workspace, 'todos'));
    const captured = await captureSession({
      title: 'Archive this session',
      topic: 'review',
      summary: 'Session content.',
    }, workspace, 'workspace');

    const first = await archiveSessions({ ids: [captured.id, captured.id] }, workspace, 'workspace');
    assert.deepStrictEqual(first.results, [{ id: captured.id, status: 'archived' }]);
    assert.strictEqual((await getSession({ id: captured.id }, workspace, 'workspace')).archived, true);
    assert.strictEqual((await listSessions({}, workspace, 'workspace')).total, 0);

    const second = await archiveSessions({ ids: [captured.id] }, workspace, 'workspace');
    assert.deepStrictEqual(second.results, [{ id: captured.id, status: 'already-archived' }]);
    const archived = await listSessions({ includeArchived: true }, workspace, 'workspace');
    assert.strictEqual(archived.total, 1);
    assert.strictEqual(archived.sessions[0].id, captured.id);
    assert.strictEqual(archived.sessions[0].archived, true);
  });

  it('returns not-found for valid IDs when no session directory or matching note exists', async () => {
    workspace = await mkdtemp(join(tmpdir(), 'agendo-session-missing-'));
    const absentDirectory = await archiveSessions({ ids: ['2026-12-16-missing'] }, workspace, 'workspace');
    assert.deepStrictEqual(absentDirectory.results, [{ id: '2026-12-16-missing', status: 'not-found' }]);

    await mkdir(join(workspace, 'todos'));
    const missingNote = await archiveSessions({ ids: ['2026-12-16-missing'] }, workspace, 'workspace');
    assert.deepStrictEqual(missingNote.results, [{ id: '2026-12-16-missing', status: 'not-found' }]);
  });

  it('reports a conflict when the archive destination is a different file', async () => {
    workspace = await mkdtemp(join(tmpdir(), 'agendo-session-conflict-'));
    await mkdir(join(workspace, 'todos'));
    const captured = await captureSession({
      title: 'Conflicting session',
      topic: 'review',
      summary: 'Keep the original active note.',
    }, workspace, 'workspace');
    const archive = join(workspace, 'todos', 'sessions', 'archive');
    await mkdir(archive);
    await writeFile(join(archive, `${captured.id}.md`), 'A different archived note.');

    const result = await archiveSessions({ ids: [captured.id] }, workspace, 'workspace');
    assert.deepStrictEqual(result.results, [{ id: captured.id, status: 'conflict' }]);
    assert.strictEqual((await getSession({ id: captured.id }, workspace, 'workspace')).archived, false);
  });

  it('rejects invalid session IDs before accessing storage', async () => {
    workspace = await mkdtemp(join(tmpdir(), 'agendo-session-invalid-'));
    await assert.rejects(
      archiveSessions({ ids: ['../escape'] }, workspace, 'workspace'),
      { message: 'Invalid session ID.' },
    );
  });
});
