import { describe, it } from 'node:test';
import assert from 'node:assert';
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { renderMarkdown, inlineMarkdown, escapeHtml } from '../markdown.mjs';
import { renderDigestCanvas } from '../digest.mjs';
import { createInstanceServer, listen, navigate } from '../server.mjs';

function makeWorkspace() {
  const root = mkdtempSync(join(tmpdir(), 'agendo-image-'));
  const todosRoot = join(root, 'docs', 'todos');
  mkdirSync(todosRoot, { recursive: true });
  writeFileSync(join(todosRoot, '042-ready-p2-sample.md'), '---\nstatus: ready\npriority: p2\n---\n# Sample\n');
  const assetsDir = join(todosRoot, 'assets', '042');
  mkdirSync(assetsDir, { recursive: true });
  const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c6300010000050001', 'hex');
  writeFileSync(join(assetsDir, 'shot.png'), png);
  return { root, todosRoot, assetsDir, png };
}

describe('renderMarkdown image handling', () => {
  it('renders a validated asset reference as an img', () => {
    const html = renderMarkdown('![Alt text](/asset/042/shot.png)', dest => dest === '/asset/042/shot.png' ? dest : null);
    assert.match(html, /<img src="\/asset\/042\/shot\.png" alt="Alt text" loading="lazy">/);
  });

  it('falls back to literal escaped text when the resolver rejects the reference', () => {
    const html = renderMarkdown('![Alt](assets/042/shot.png)', () => null);
    assert.ok(!html.includes('<img'), 'no img tag');
    assert.ok(html.includes('&lt;') === false);
    assert.ok(html.includes('![Alt](assets/042/shot.png)'), 'literal text preserved');
  });

  it('renders no img when no resolver is provided', () => {
    const html = renderMarkdown('![Alt](assets/042/shot.png)');
    assert.ok(!html.includes('<img'));
  });

  it('leaves normal links and code spans unchanged', () => {
    const html = renderMarkdown('See [docs](https://example.com) and `code`.');
    assert.match(html, /<a href="https:\/\/example\.com"/);
    assert.match(html, /<code>code<\/code>/);
    assert.ok(!html.includes('<img'));
  });

  it('escapes img attributes from untrusted alt text', () => {
    const html = inlineMarkdown('!["><script>alert(1)</script>](/asset/042/shot.png)', () => '/asset/042/shot.png');
    assert.ok(!html.includes('<script>'), 'alt is escaped, not raw HTML');
    assert.match(html, /alt="&quot;&gt;&lt;script&gt;/);
  });
});

describe('canvas asset route', () => {
  const ws = makeWorkspace();

  it('serves a validated asset from the owning todo folder', async () => {
    const entry = createInstanceServer(ws.root, {});
    await listen(entry);
    try {
      navigate(entry, '042');
      const res = await fetch(new URL(`/asset/${entry.assetCap}/042/shot.png`, entry.url));
      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.headers.get('content-type'), 'image/png');
      const body = Buffer.from(await res.arrayBuffer());
      assert.ok(body.equals(ws.png));
      assert.strictEqual(res.headers.get('content-length'), String(ws.png.length));
    } finally {
      await new Promise(resolve => entry.server.close(resolve));
    }
  });

  it('400s when the capability segment is missing or wrong', async () => {
    const entry = createInstanceServer(ws.root, {});
    await listen(entry);
    try {
      for (const url of [
        '/asset/042/shot.png',
        `/asset/${'f'.repeat(32)}/042/shot.png`,
      ]) {
        const res = await fetch(new URL(url, entry.url));
        assert.strictEqual(res.status, 400, `${url} should be rejected`);
      }
    } finally {
      await new Promise(resolve => entry.server.close(resolve));
    }
  });

  it('accepts the canvas Origin and an absent Origin but denies a foreign Origin', async () => {
    const entry = createInstanceServer(ws.root, {});
    await listen(entry);
    try {
      const url = new URL(`/asset/${entry.assetCap}/042/shot.png`, entry.url);
      const foreign = await fetch(url, { headers: { Origin: 'http://evil.example' } });
      assert.strictEqual(foreign.status, 403, 'foreign Origin must be denied');
      const sameOrigin = await fetch(url, { headers: { Origin: new URL(entry.url).origin } });
      assert.strictEqual(sameOrigin.status, 200, 'canvas Origin must be accepted');
      const absent = await fetch(url);
      assert.strictEqual(absent.status, 200, '<img> loads without Origin must work');
    } finally {
      await new Promise(resolve => entry.server.close(resolve));
    }
  });

  it('400s on malformed percent encoding instead of throwing', async () => {
    const entry = createInstanceServer(ws.root, {});
    await listen(entry);
    try {
      const res = await fetch(new URL(`/asset/${entry.assetCap}/042/shot.png%ZZ`, entry.url));
      assert.strictEqual(res.status, 400);
      const res2 = await fetch(new URL(`/asset/${entry.assetCap}/%ZZ/shot.png`, entry.url));
      assert.strictEqual(res2.status, 400);
    } finally {
      await new Promise(resolve => entry.server.close(resolve));
    }
  });

  it('400s when the todo does not exist', async () => {
    const entry = createInstanceServer(ws.root, {});
    await listen(entry);
    try {
      const res = await fetch(new URL(`/asset/${entry.assetCap}/999/shot.png`, entry.url));
      assert.strictEqual(res.status, 400);
    } finally {
      await new Promise(resolve => entry.server.close(resolve));
    }
  });

  it('400s on path traversal in the filename', async () => {
    const entry = createInstanceServer(ws.root, {});
    await listen(entry);
    try {
      const res = await fetch(new URL(`/asset/${entry.assetCap}/042/..%2F..%2Fsecret.txt`, entry.url));
      assert.strictEqual(res.status, 400);
      // URL normalization collapses `/asset/<cap>/042/../../todos.mjs` to
      // `/asset/todos.mjs`, which still fails closed as an invalid asset URL.
      const res2 = await fetch(new URL(`/asset/${entry.assetCap}/042/../../todos.mjs`, entry.url));
      assert.strictEqual(res2.status, 400);
    } finally {
      await new Promise(resolve => entry.server.close(resolve));
    }
  });

  it('400s on unsupported extensions', async () => {
    const entry = createInstanceServer(ws.root, {});
    await listen(entry);
    try {
      writeFileSync(join(ws.assetsDir, 'vector.svg'), '<svg/>');
      writeFileSync(join(ws.assetsDir, 'notes.txt'), 'hi');
      for (const name of ['vector.svg', 'notes.txt', 'shot.SVG']) {
        const res = await fetch(new URL(`/asset/${entry.assetCap}/042/${name}`, entry.url));
        assert.strictEqual(res.status, 400, `${name} should be rejected`);
      }
    } finally {
      await new Promise(resolve => entry.server.close(resolve));
    }
  });

  it('400s when a symlink points outside the asset folder', async () => {
    const outside = mkdtempSync(join(tmpdir(), 'agendo-outside-'));
    writeFileSync(join(outside, 'leak.png'), Buffer.from('leak'));
    symlinkSync(join(outside, 'leak.png'), join(ws.assetsDir, 'leak.png'));
    const entry = createInstanceServer(ws.root, {});
    await listen(entry);
    try {
      const res = await fetch(new URL(`/asset/${entry.assetCap}/042/leak.png`, entry.url));
      assert.strictEqual(res.status, 400);
    } finally {
      rmSync(outside, { recursive: true, force: true });
      await new Promise(resolve => entry.server.close(resolve));
    }
  });

  it('400s when the todo asset directory itself is a symlink outside the workspace', async () => {
    // A symlinked `assets/<todoId>` directory would redefine the realpath
    // boundary; the symlink component walk must reject it even when the file
    // inside resolves under the symlink target's own realpath. Uses its own
    // workspace because sibling tests run concurrently against the shared one.
    const local = makeWorkspace();
    const outside = mkdtempSync(join(tmpdir(), 'agendo-dirlink-'));
    mkdirSync(join(outside, '042'), { recursive: true });
    writeFileSync(join(outside, '042', 'shot.png'), Buffer.from('leak'));
    const realDir = join(local.todosRoot, 'assets', '042');
    rmSync(realDir, { recursive: true, force: true });
    symlinkSync(join(outside, '042'), realDir);
    const entry = createInstanceServer(local.root, {});
    await listen(entry);
    try {
      const res = await fetch(new URL(`/asset/${entry.assetCap}/042/shot.png`, entry.url));
      assert.strictEqual(res.status, 400);
    } finally {
      rmSync(realDir, { force: true });
      rmSync(outside, { recursive: true, force: true });
      rmSync(local.root, { recursive: true, force: true });
      await new Promise(resolve => entry.server.close(resolve));
    }
  });

  it('400s when the assets directory itself is a symlink outside the workspace', async () => {
    const local = makeWorkspace();
    const outside = mkdtempSync(join(tmpdir(), 'agendo-assetslink-'));
    mkdirSync(join(outside, '042'), { recursive: true });
    writeFileSync(join(outside, '042', 'shot.png'), Buffer.from('leak'));
    const realAssets = join(local.todosRoot, 'assets');
    rmSync(realAssets, { recursive: true, force: true });
    symlinkSync(outside, realAssets);
    const entry = createInstanceServer(local.root, {});
    await listen(entry);
    try {
      const res = await fetch(new URL(`/asset/${entry.assetCap}/042/shot.png`, entry.url));
      assert.strictEqual(res.status, 400);
    } finally {
      rmSync(realAssets, { force: true });
      rmSync(outside, { recursive: true, force: true });
      rmSync(local.root, { recursive: true, force: true });
      await new Promise(resolve => entry.server.close(resolve));
    }
  });

  it('400s on a missing asset', async () => {
    const entry = createInstanceServer(ws.root, {});
    await listen(entry);
    try {
      const res = await fetch(new URL(`/asset/${entry.assetCap}/042/nope.png`, entry.url));
      assert.strictEqual(res.status, 400);
    } finally {
      await new Promise(resolve => entry.server.close(resolve));
    }
  });

  it('rejects an oversized asset via the descriptor stat', async () => {
    // The 5 MB cap is enforced from the fstat of the single open descriptor,
    // not from a separate statSync race.
    const entry = createInstanceServer(ws.root, {});
    await listen(entry);
    try {
      writeFileSync(join(ws.assetsDir, 'huge.png'), Buffer.alloc(5 * 1024 * 1024 + 1, 0x41));
      const res = await fetch(new URL(`/asset/${entry.assetCap}/042/huge.png`, entry.url));
      assert.strictEqual(res.status, 400);
    } finally {
      rmSync(join(ws.assetsDir, 'huge.png'), { force: true });
      await new Promise(resolve => entry.server.close(resolve));
    }
  });
});

describe('digest image rewriting', () => {
  const ws = makeWorkspace();

  it('rewrites a validated digest reference to the served URL', async () => {
    const entry = createInstanceServer(ws.root, {
      getDigest: async () => ({ content: '![Shot](assets/042/shot.png)\n\n- Active: **1**' }),
    });
    await listen(entry);
    try {
      navigate(entry, { kind: 'digest', scope: 'todos' });
      const res = await fetch(new URL('/digest-snapshot', entry.url));
      const digest = await res.json();
      assert.ok(digest.content.includes(`![Shot](/asset/${entry.assetCap}/042/shot.png)`), `rewritten: ${digest.content}`);
    } finally {
      await new Promise(resolve => entry.server.close(resolve));
    }
  });

  it('leaves unvalidated digest references untouched', async () => {
    const entry = createInstanceServer(ws.root, {
      getDigest: async () => ({ content: '![Shot](assets/999/shot.png)' }),
    });
    await listen(entry);
    try {
      navigate(entry, { kind: 'digest', scope: 'todos' });
      const res = await fetch(new URL('/digest-snapshot', entry.url));
      const digest = await res.json();
      assert.ok(digest.content.includes('assets/999/shot.png'), 'unrewritten reference preserved');
      assert.ok(!digest.content.includes('/asset/'), 'no rewrite applied');
    } finally {
      await new Promise(resolve => entry.server.close(resolve));
    }
  });

  it('fails closed on noncanonical digest image paths', async () => {
    // Dot segments in non-leading positions are not canonicalized; the rewrite
    // must mirror resolveTodoAsset's leading-only stripping and reject these.
    const entry = createInstanceServer(ws.root, {
      getDigest: async () => ({ content: '![Shot](assets/999/./shot.png) ![Shot2](assets/042/shot.png/..)' }),
    });
    await listen(entry);
    try {
      navigate(entry, { kind: 'digest', scope: 'todos' });
      const res = await fetch(new URL('/digest-snapshot', entry.url));
      const digest = await res.json();
      assert.ok(!digest.content.includes('/asset/'), `no rewrite for noncanonical paths: ${digest.content}`);
    } finally {
      await new Promise(resolve => entry.server.close(resolve));
    }
  });
});

describe('digest client renderer alt escaping', () => {
  const nav = { back: [], forward: [], canBack: false, canForward: false, returnTo: undefined };

  function extractFunctionSource(html, name) {
    const start = html.indexOf(`function ${name}(`);
    assert.notStrictEqual(start, -1, `${name} should be embedded in the digest bootstrap`);
    let depth = 0;
    for (let i = start; i < html.length; i++) {
      if (html[i] === '{') depth++;
      else if (html[i] === '}') {
        depth--;
        if (depth === 0) return html.slice(start, i + 1);
      }
    }
    throw new Error(`unbalanced braces in ${name}`);
  }

  it('escapes untrusted alt text before interpolating it into img attributes', () => {
    const html = renderDigestCanvas('todos', nav, 'nonce', 'csp');
    assert.ok(html.includes('escapeHtml(alt)'), 'client replacement must escape alt text');
    const clientInlineMarkdown = new Function('escapeHtml', `return ${extractFunctionSource(html, 'inlineMarkdown')}`)(escapeHtml);
    const out = clientInlineMarkdown('!["><img src=x onerror=alert(1)>](/asset/' + 'a'.repeat(32) + '/042/shot.png)');
    assert.ok(!out.includes('<img src=x'), `malicious alt must not become live markup: ${out}`);
    assert.ok(out.includes('alt="&quot;&gt;&lt;img src=x onerror=alert(1)&gt;"'), `escaped alt expected: ${out}`);
  });
});

describe('CSP', () => {
  const ws = makeWorkspace();

  for (const [label, kind] of [['todo', { kind: 'todo', todoId: '042' }], ['digest', { kind: 'digest', scope: 'todos' }]]) {
    it(`${label} page CSP includes img-src 'self'`, async () => {
      const entry = createInstanceServer(ws.root, { getDigest: async () => ({ content: '' }) });
      await listen(entry);
      try {
        navigate(entry, kind);
        const res = await fetch(entry.url);
        const csp = res.headers.get('content-security-policy');
        assert.ok(csp.includes("img-src 'self'"), `missing img-src in ${label} CSP: ${csp}`);
      } finally {
        await new Promise(resolve => entry.server.close(resolve));
      }
    });
  }
});

describe('board cards stay text-only', () => {
  const ws = makeWorkspace();

  it('board HTML contains no markdown image rendering', async () => {
    const entry = createInstanceServer(ws.root, {
      getBoardSnapshot: async () => ({ todos: [{ id: '042', title: 'Shot ![x](assets/042/shot.png)', status: 'ready' }] }),
    });
    await listen(entry);
    try {
      navigate(entry, { kind: 'board', scope: 'todos' });
      const html = await (await fetch(entry.url)).text();
      assert.ok(!html.includes('<img'), 'board cards render titles as text, not markdown');
    } finally {
      await new Promise(resolve => entry.server.close(resolve));
    }
  });
});
