import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import JSZip from 'jszip';
import { validateArchiveBeforeProbe, validateVsixIntegrity } from './validate-vsix-integrity.mjs';

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'agendo-vsix-integrity-'));
  const manifest = { name: 'agendo', publisher: 'jakeroxs', version: '0.4.1' };
  const write = (path, content) => {
    const destination = join(root, path);
    mkdirSync(join(destination, '..'), { recursive: true });
    writeFileSync(destination, content);
  };
  write('package.json', JSON.stringify(manifest));
  write('README.md',
    'Read [guide](docs/guide.md) and ![image](docs/image.png)\n\n' +
    '[*] --> pending\n[Issue and Pull Requests](docs/issues.md)\n' +
    '[Multiline label\nleft untouched](docs/multiline.md)\n');
  write('CHANGELOG.md', '# Changes\n');
  write('LICENSE', 'license bytes\n');
  write('THIRD-PARTY-NOTICES.txt', 'notice bytes\n');
  write('out/extension.js', 'compiled extension\n');
  write('out/todos/page.js', 'page-source\n');
  write('resources/mcp/server.bundle.mjs', 'built mcp bundle\n');
  write('resources/canvas/page.js', 'canvas-source\n');
  write('resources/skill/assets/todo-template.md', 'template source\n');

  const zip = new JSZip();
  zip.file('extension/package.json', JSON.stringify(manifest));
  zip.file('extension/readme.md',
    'Read [guide](https://github.com/JakeRoxs/agendo/blob/HEAD/docs/guide.md) and ' +
    '![image](https://github.com/JakeRoxs/agendo/raw/HEAD/docs/image.png)\n\n' +
    '[*] --> pending\n[Issue and Pull Requests](https://github.com/JakeRoxs/agendo/blob/HEAD/docs/issues.md)\n' +
    '[Multiline label\nleft untouched](docs/multiline.md)\n');
  zip.file('extension/changelog.md', '# Changes\n');
  zip.file('extension/LICENSE.txt', 'license bytes\n');
  zip.file('extension/THIRD-PARTY-NOTICES.txt', 'notice bytes\n');
  zip.file('extension/out/extension.js', 'compiled extension\n');
  zip.file('extension/out/todos/page.js', 'page-source\n');
  zip.file('extension/resources/mcp/server.bundle.mjs', 'built mcp bundle\n');
  zip.file('extension/resources/canvas/page.js', 'canvas-source\n');
  zip.file('extension/resources/skill/assets/todo-template.md', 'template source\n');
  zip.file('extension.vsixmanifest',
    '<PackageManifest><Identity Id="agendo" Version="0.4.1" Publisher="jakeroxs" />' +
    '<Asset Path="extension/package.json" /></PackageManifest>');
  zip.file('[Content_Types].xml', '<Types></Types>');
  return { root, zip, manifest, write };
}

async function archive(fixture) {
  return fixture.zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

async function validate(fixture, buffer) {
  const archiveBytes = buffer ?? await archive(fixture);
  const loaded = await JSZip.loadAsync(archiveBytes);
  return validateVsixIntegrity('fixture.vsix', loaded, archiveBytes, fixture.root);
}

test('matching archive passes byte and narrow Markdown transformation checks', async () => {
  const f = fixture();
  try {
    await validate(f);
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test('same-length resource edit fails with its exact archive path', async () => {
  const f = fixture();
  try {
    f.zip.file('extension/resources/canvas/page.js', 'canvas-sourcc\n');
    await assert.rejects(validate(f), /packaged bytes differ.*extension\/resources\/canvas\/page\.js/);
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test('direct-copy line-ending changes are rejected rather than normalized', async () => {
  const f = fixture();
  try {
    f.zip.file('extension/resources/canvas/page.js', 'canvas-source\r\n');
    await assert.rejects(validate(f), /packaged bytes differ.*extension\/resources\/canvas\/page\.js/);
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test('integrity mismatch prevents the executable probe from running', async () => {
  const f = fixture();
  try {
    f.zip.file('extension/resources/canvas/page.js', 'canvas-sourcc\n');
    let probeCalled = false;
    const buffer = await archive(f);
    const loaded = await JSZip.loadAsync(buffer);
    await assert.rejects(
      validateArchiveBeforeProbe('fixture.vsix', loaded, buffer, f.root, () => {
        probeCalled = true;
      }),
      /packaged bytes differ/,
    );
    assert.equal(probeCalled, false);
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test('stale skill template and altered generated MCP bundle fail byte checks', async () => {
  const f = fixture();
  try {
    f.zip.file('extension/resources/skill/assets/todo-template.md', 'template sourcc\n');
    await assert.rejects(validate(f), /packaged bytes differ.*todo-template\.md/);
    f.zip.file('extension/resources/skill/assets/todo-template.md', 'template source\n');
    f.zip.file('extension/resources/mcp/server.bundle.mjs', 'built mcp bundlz\n');
    await assert.rejects(validate(f), /packaged bytes differ.*server\.bundle\.mjs/);
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test('stale generated notice and unexplained extra file fail', async () => {
  const f = fixture();
  try {
    f.zip.remove('extension/THIRD-PARTY-NOTICES.txt');
    await assert.rejects(validate(f), /missing expected entry "extension\/THIRD-PARTY-NOTICES\.txt"/);
    f.zip.file('extension/THIRD-PARTY-NOTICES.txt', 'notice bytes\n');
    f.zip.file('extension/out/stale.js', 'extra\n');
    await assert.rejects(validate(f), /unexplained extra entry "extension\/out\/stale\.js"/);
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test('unexpected README rewrite fails instead of receiving a broad exemption', async () => {
  const f = fixture();
  try {
    f.zip.file('extension/readme.md', 'Read [guide](https://attacker.invalid/docs/guide.md)\n');
    await assert.rejects(validate(f), /supported link rewriting "extension\/readme\.md"/);
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test('duplicate central-directory entries fail before any probe stage', async () => {
  const f = fixture();
  try {
    const original = await archive(f);
    let eocd = original.length - 22;
    while (eocd >= 0 && original.readUInt32LE(eocd) !== 0x06054b50) eocd--;
    const count = original.readUInt16LE(eocd + 10);
    const centralSize = original.readUInt32LE(eocd + 12);
    const centralOffset = original.readUInt32LE(eocd + 16);
    const firstLength = 46 + original.readUInt16LE(centralOffset + 28) +
      original.readUInt16LE(centralOffset + 30) + original.readUInt16LE(centralOffset + 32);
    const duplicated = Buffer.concat([
      original.subarray(0, centralOffset + centralSize),
      original.subarray(centralOffset, centralOffset + firstLength),
      original.subarray(eocd),
    ]);
    const newEocd = duplicated.length - 22;
    duplicated.writeUInt16LE(count + 1, newEocd + 8);
    duplicated.writeUInt16LE(count + 1, newEocd + 10);
    duplicated.writeUInt32LE(centralSize + firstLength, newEocd + 12);
    await assert.rejects(validate(f, duplicated), /duplicate VSIX entry/);
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test('unsafe archive paths are rejected', async () => {
  const f = fixture();
  try {
    f.zip.file('../outside.txt', 'unsafe\n');
    await assert.rejects(validate(f), /unsafe VSIX entry path/);
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});
