import { randomUUID } from 'node:crypto';
import { link, lstat, mkdir, open, readFile, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { primaryTodoRoot } from '../canvas/agendo-work-session/todos.mjs';

const sessionIdPattern = /^\d{4}-\d{2}-\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const maxNoteBytes = 128 * 1024;

async function checkedDirectory(directory, create = false) {
  if (create) await mkdir(directory, { recursive: true });
  const info = await lstat(directory).catch(error => {
    if (error.code === 'ENOENT' && !create) return null;
    throw error;
  });
  if (info && !info.isDirectory()) throw new Error('Session storage must be a directory, not a symbolic link.');
  return info ? directory : null;
}

async function sessionDirectory(workspaceRoot, rootMode, create = false) {
  const base = primaryTodoRoot(workspaceRoot, rootMode);
  await checkedDirectory(base);
  const settings = await readFile(join(base, '.agendo-config.json'), 'utf8').catch(error => {
    if (error.code === 'ENOENT') return '{}';
    throw error;
  });
  if (JSON.parse(settings)?.sessionsEnabled === false) {
    throw new Error('sessions_disabled: Enable Agendo sessions to access session notes.');
  }
  return checkedDirectory(join(base, 'sessions'), create);
}

export async function captureSession({ title, topic, todoIds = [], summary }, workspaceRoot, rootMode) {
  const directory = await sessionDirectory(workspaceRoot, rootMode, true);
  const capturedAt = new Date().toISOString();
  const id = `${capturedAt.slice(0, 10)}-${topic}-${randomUUID()}`;
  const metadata = { id, title, topic, todoIds: [...new Set(todoIds)], capturedAt };
  const header = JSON.stringify(metadata).replaceAll('<', String.raw`\u003c`).replaceAll('>', String.raw`\u003e`);
  const markdown = `<!-- agendo-session ${header} -->\n# ${title}\n\nCaptured: ${capturedAt}\n\n${summary.trim()}\n`;
  const temporary = join(directory, `.${id}.tmp`);
  const handle = await open(temporary, 'wx', 0o600);
  try {
    try {
      await handle.writeFile(markdown);
    } finally {
      await handle.close();
    }
    // Publish a complete file atomically and fail if the destination exists.
    await link(temporary, join(directory, `${id}.md`));
  } finally {
    await rm(temporary, { force: true });
  }
  return metadata;
}

async function readSession(directory, id) {
  if (!sessionIdPattern.test(id)) throw new Error('Invalid session ID.');
  if (!directory) return null;
  const file = join(directory, `${id}.md`);
  let handle;
  try {
    // Open once and validate the opened handle so metadata and content come from the same inode.
    handle = await open(file, 'r');
    const info = await handle.stat();
    const pathInfo = await lstat(file);
    if (
      !info.isFile() ||
      !pathInfo.isFile() ||
      pathInfo.dev !== info.dev ||
      pathInfo.ino !== info.ino ||
      info.size > maxNoteBytes
    ) return null;
    const markdown = await handle.readFile('utf8');
    const header = /^<!-- agendo-session (.+) -->\r?\n/.exec(markdown);
    const parsed = header ? JSON.parse(header[1]) : null;
    const metadata = {
      id,
      title: parsed?.title ?? /^# (.+)$/m.exec(markdown)?.[1] ?? id,
      topic: parsed?.topic ?? id.slice(11),
      todoIds: Array.isArray(parsed?.todoIds) ? parsed.todoIds : [],
      capturedAt: parsed?.capturedAt ?? id.slice(0, 10),
    };
    return { ...metadata, markdown };
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  } finally {
    if (handle) await handle.close();
  }
}

export async function getSession({ id }, workspaceRoot, rootMode) {
  const directory = await sessionDirectory(workspaceRoot, rootMode);
  const active = await readSession(directory, id);
  if (active) return { ...active, archived: false };

  const archive = directory && await checkedDirectory(join(directory, 'archive'));
  const archived = await readSession(archive, id);
  if (!archived) throw new Error(`Session not found: ${id}`);
  return { ...archived, archived: true };
}

async function appendSessions(sessions, directory, { topic, todoId }, archived) {
  if (!directory) return;
  const entries = await readdir(directory, { withFileTypes: true });
  const ids = entries
    .filter(entry => entry.isFile() && entry.name.endsWith('.md'))
    .map(entry => entry.name.slice(0, -3))
    .filter(id => sessionIdPattern.test(id));

  async function readBatch(offset) {
    const batch = ids.slice(offset, offset + 16);
    if (!batch.length) return;
    const notes = await Promise.all(batch.map(id => readSession(directory, id)));
    for (const session of notes) {
      if (!session || (topic && session.topic !== topic) || (todoId && !session.todoIds.includes(todoId))) continue;
      const { id, title, topic: sessionTopic, todoIds, capturedAt } = session;
      sessions.set(id, { id, title, topic: sessionTopic, todoIds, capturedAt, archived });
    }
    await readBatch(offset + batch.length);
  }

  await readBatch(0);
}

export async function listSessions(args, workspaceRoot, rootMode) {
  const { includeArchived = false, offset = 0, limit = 20 } = args;
  const directory = await sessionDirectory(workspaceRoot, rootMode);
  const byId = new Map();
  await appendSessions(byId, directory, args, false);
  if (directory && includeArchived) {
    await appendSessions(byId, await checkedDirectory(join(directory, 'archive')), args, true);
  }
  const sessions = [...byId.values()];
  sessions.sort((a, b) => b.capturedAt.localeCompare(a.capturedAt) || a.id.localeCompare(b.id));
  return { sessions: sessions.slice(offset, offset + limit), total: sessions.length };
}

async function archiveSession(directory, archive, id) {
  const source = join(directory, `${id}.md`);
  const destination = join(archive, `${id}.md`);
  try {
    const info = await lstat(source);
    if (!info.isFile()) return { id, status: 'not-found' };
    try {
      await link(source, destination);
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      const existing = await lstat(destination);
      // Another request may have linked the same file before removing the original.
      if (info.dev !== existing.dev || info.ino !== existing.ino) return { id, status: 'conflict' };
    }
    await rm(source, { force: true });
    return { id, status: 'archived' };
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return { id, status: await readSession(archive, id) ? 'already-archived' : 'not-found' };
  }
}

export async function archiveSessions({ ids }, workspaceRoot, rootMode) {
  const uniqueIds = [...new Set(ids)];
  if (uniqueIds.some(id => !sessionIdPattern.test(id))) throw new Error('Invalid session ID.');
  const directory = await sessionDirectory(workspaceRoot, rootMode);
  if (!directory) return { results: uniqueIds.map(id => ({ id, status: 'not-found' })) };
  const archive = await checkedDirectory(join(directory, 'archive'), true);
  const results = await Promise.all(uniqueIds.map(id => archiveSession(directory, archive, id)));
  return { results };
}
