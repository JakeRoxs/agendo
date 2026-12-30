import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInstanceServer, listen, navigate } from '../server.mjs';

function fixture(_t, actions = {}, options = {}) {
  const root = mkdtempSync(join(tmpdir(), 'agendo-routing-'));
  const dir = join(root, 'docs', 'todos');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'sq-001-pending-p1-finding.md'), '---\nstatus: pending\npriority: p1\n---\n\n# Scanner finding\n\n## Acceptance Criteria\n\n- [ ] First check\n');
  const entry = createInstanceServer(root, actions, options);
  navigate(entry, 'sq-001');
  return { entry, root, dir };
}

async function get(entry, path, headers = {}) {
  return fetch(new URL(path, entry.url), { headers });
}

async function post(entry, path, body, headers = {}) {
  return fetch(new URL(path, entry.url), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body)
  });
}

const CANVAS_HEADER = { 'X-Agendo-Canvas': '1' };

test('GET /version returns the poll fingerprint string', async t => {
  const { entry, root } = fixture(t);
  await listen(entry);
  t.after(async () => { await new Promise(resolve => entry.server.close(resolve)); rmSync(root, { recursive: true, force: true }); });
  const res = await get(entry, '/version');
  assert.equal(res.status, 200);
  const text = await res.text();
  const parts = text.split('|');
  assert.equal(parts.length, 5, `expected 5 fields: ${text}`);
  assert.equal(parts[0], '{"kind":"todo","todoId":"sq-001"}');
  assert.equal(parts[4], 'true');
});

test('unknown GET path 404s', async t => {
  const { entry, root } = fixture(t);
  await listen(entry);
  t.after(async () => { await new Promise(resolve => entry.server.close(resolve)); rmSync(root, { recursive: true, force: true }); });
  const res = await get(entry, '/nope');
  assert.equal(res.status, 404);
  assert.equal(await res.text(), 'Not found');
});

test('GET paths matching object prototype names still 404', async t => {
  const { entry, root } = fixture(t);
  await listen(entry);
  t.after(async () => { await new Promise(resolve => entry.server.close(resolve)); rmSync(root, { recursive: true, force: true }); });
  for (const path of ['/constructor', '/__proto__', '/toString']) {
    const res = await get(entry, path);
    assert.equal(res.status, 404, `${path} should be treated as an unknown route`);
    assert.equal(await res.text(), 'Not found');
  }
});

test('unknown POST path 404s', async t => {
  const { entry, root } = fixture(t);
  await listen(entry);
  t.after(async () => { await new Promise(resolve => entry.server.close(resolve)); rmSync(root, { recursive: true, force: true }); });
  const res = await post(entry, '/nope', {});
  assert.equal(res.status, 404);
});

test('write route without the canvas header is denied 403', async t => {
  const { entry, root } = fixture(t);
  await listen(entry);
  t.after(async () => { await new Promise(resolve => entry.server.close(resolve)); rmSync(root, { recursive: true, force: true }); });
  const res = await post(entry, '/toggle', { index: 0, met: true });
  assert.equal(res.status, 403);
  assert.equal(await res.text(), 'Forbidden');
});

test('non-object POST payload is rejected with 400', async t => {
  const { entry, root } = fixture(t);
  await listen(entry);
  t.after(async () => { await new Promise(resolve => entry.server.close(resolve)); rmSync(root, { recursive: true, force: true }); });
  const res = await post(entry, '/toggle', [1, 2, 3], CANVAS_HEADER);
  assert.equal(res.status, 400);
  assert.match(await res.text(), /Expected an object/);
});

test('/toggle applies a criterion change and reports success', async t => {
  const { entry, root, dir } = fixture(t);
  await listen(entry);
  t.after(async () => { await new Promise(resolve => entry.server.close(resolve)); rmSync(root, { recursive: true, force: true }); });
  const file = join(dir, 'sq-001-pending-p1-finding.md');
  const res = await post(entry, '/toggle', { todoId: 'sq-001', index: 0, met: true }, CANVAS_HEADER);
  assert.equal(res.status, 200);
  assert.equal(await res.text(), '{"success":true}');
  const body = (await import('node:fs')).readFileSync(file, 'utf8');
  assert.match(body, /- \[x\] First check/);
});

test('/nav with an invalid direction is rejected', async t => {
  const { entry, root } = fixture(t);
  await listen(entry);
  t.after(async () => { await new Promise(resolve => entry.server.close(resolve)); rmSync(root, { recursive: true, force: true }); });
  const res = await post(entry, '/nav', { direction: 'sideways' }, CANVAS_HEADER);
  assert.equal(res.status, 400);
  assert.match(await res.text(), /direction must be "back" or "forward"/);
});

test('/status updates the todo status in the file', async t => {
  const { entry, root, dir } = fixture(t);
  await listen(entry);
  t.after(async () => { await new Promise(resolve => entry.server.close(resolve)); rmSync(root, { recursive: true, force: true }); });
  const res = await post(entry, '/status', { todoId: 'sq-001', status: 'in-progress' }, CANVAS_HEADER);
  assert.equal(res.status, 200);
  // The status change renames the todo file; find it by id prefix.
  const file = (await import('node:fs')).readdirSync(dir).find(name => name.startsWith('sq-001-'));
  const body = (await import('node:fs')).readFileSync(join(dir, file), 'utf8');
  assert.match(body, /status: in-progress/);
});

test('GET / renders the todo page with the standard CSP', async t => {
  const { entry, root } = fixture(t);
  await listen(entry);
  t.after(async () => { await new Promise(resolve => entry.server.close(resolve)); rmSync(root, { recursive: true, force: true }); });
  await post(entry, '/nav', { todoId: 'sq-001' }, CANVAS_HEADER);
  const res = await get(entry, '/');
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /sq-001/);
  assert.match(res.headers.get('content-security-policy'), /default-src 'none'/);
});

test('non-loopback Host header is denied before routing', async t => {
  const { entry, root } = fixture(t);
  await listen(entry);
  t.after(async () => { await new Promise(resolve => entry.server.close(resolve)); rmSync(root, { recursive: true, force: true }); });
  // fetch normalizes the Host header, so use a raw socket request.
  const { createConnection } = await import('node:net');
  const port = new URL(entry.url).port;
  const raw = await new Promise((resolve, reject) => {
    const socket = createConnection({ host: '127.0.0.1', port }, () => {
      socket.write('GET /version HTTP/1.1\r\nHost: evil.example:9999\r\nConnection: close\r\n\r\n');
    });
    let data = '';
    socket.on('data', chunk => { data += chunk; });
    socket.on('end', () => resolve(data));
    socket.on('error', reject);
  });
  assert.match(raw, /^HTTP\/1\.1 403/);
  assert.match(raw, /Forbidden/);
});

test('settings-only mode 404s todo routes but serves the settings page', async t => {
  const { entry, root } = fixture(t, {}, { settingsOnly: true });
  await listen(entry);
  t.after(async () => { await new Promise(resolve => entry.server.close(resolve)); rmSync(root, { recursive: true, force: true }); });
  assert.equal((await get(entry, '/version')).status, 404);
  assert.equal((await get(entry, '/')).status, 404);
  const res = await get(entry, '/settings');
  assert.equal(res.status, 200);
  assert.match(await res.text(), /Settings/);
});

test('GET error on / renders the HTML error page; POST errors render text', async t => {
  const { entry, root } = fixture(t);
  await listen(entry);
  t.after(async () => { await new Promise(resolve => entry.server.close(resolve)); rmSync(root, { recursive: true, force: true }); });
  // Board view on a host without board actions: renderIndex's boardScope()
  // throws CanvasError, which must surface as the HTML error page.
  entry.view = { kind: 'board', scope: 'todos' };
  const res = await get(entry, '/');
  assert.equal(res.status, 400);
  const html = await res.text();
  assert.match(html, /role="alert"/);
  assert.match(html, /Board view is not available/);
  // POST errors stay plain text.
  const postRes = await post(entry, '/search', { query: 'x'.repeat(500) }, CANVAS_HEADER);
  assert.equal(postRes.status, 400);
  assert.equal(postRes.headers.get('content-type'), 'text/plain');
});
