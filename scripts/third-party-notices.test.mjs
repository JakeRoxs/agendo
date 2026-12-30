import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { buildArtifacts, validateArtifacts } from './third-party-notices.mjs';

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'agendo-notices-'));
  const addPackage = ({ packagePath, name, version, license, text, notice }) => {
    const directory = join(root, packagePath);
    mkdirSync(directory, { recursive: true });
    writeFileSync(
      join(directory, 'package.json'),
      JSON.stringify({ name, version, license }),
    );
    if (text) writeFileSync(join(directory, 'LICENSE'), text);
    if (notice) writeFileSync(join(directory, 'NOTICE'), notice);
    return { name, version };
  };
  return { root, addPackage };
}

test('notice generation discovers nested scoped inputs and is deterministic', () => {
  const { root, addPackage } = fixture();
  try {
    const first = addPackage({
      packagePath: 'node_modules/@scope/first',
      name: '@scope/first',
      version: '1.2.3',
      license: 'MIT',
      text: 'Copyright First\nPermission is hereby granted.',
      notice: 'Attribution First',
    });
    const nested = addPackage({
      packagePath: 'node_modules/@scope/first/node_modules/second',
      name: 'second',
      version: '2.0.0',
      license: 'BSD-2-Clause',
      text: 'Copyright Second\nRedistribution and use are permitted.',
    });
    writeFileSync(
      join(root, 'package-lock.json'),
      JSON.stringify({
        packages: {
          [first.name === '@scope/first' ? 'node_modules/@scope/first' : '']: {
            version: first.version,
          },
          'node_modules/@scope/first/node_modules/second': { version: nested.version },
        },
      }),
    );
    const metafiles = [
      { inputs: { 'node_modules/@scope/first/index.js': {}, 'src/local.js': {} } },
      {
        inputs: {
          'node_modules/@scope/first/node_modules/second/index.js': {},
          'node_modules/@scope/first/index.js': {},
        },
      },
    ];
    const generated = buildArtifacts(metafiles, root);
    assert.equal(generated.manifest, buildArtifacts(metafiles, root).manifest);
    assert.match(generated.notices, /Package: @scope\/first/);
    assert.match(generated.notices, /Attribution First/);
    assert.match(generated.notices, /Package: second/);
    assert.doesNotMatch(generated.notices, /\/tmp\/agendo-notices-/);
    assert.equal(validateArtifacts(generated.manifest, generated.notices, root).length, 2);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a bundled package with no license file fails with package and version', () => {
  const { root, addPackage } = fixture();
  try {
    addPackage({
      packagePath: 'node_modules/no-license',
      name: 'no-license',
      version: '1.0.0',
      license: 'MIT',
      text: '',
    });
    writeFileSync(
      join(root, 'package-lock.json'),
      JSON.stringify({ packages: { 'node_modules/no-license': { version: '1.0.0' } } }),
    );
    assert.throws(
      () => buildArtifacts([{ inputs: { 'node_modules/no-license/index.js': {} } }], root),
      /no-license@1\.0\.0: no bundled license file/,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a stale or incomplete notice document fails validation', () => {
  const { root, addPackage } = fixture();
  try {
    const pkg = addPackage({
      packagePath: 'node_modules/example',
      name: 'example',
      version: '1.0.0',
      license: 'MIT',
      text: 'Example license text',
    });
    writeFileSync(
      join(root, 'package-lock.json'),
      JSON.stringify({ packages: { 'node_modules/example': { version: pkg.version } } }),
    );
    const generated = buildArtifacts(
      [{ inputs: { 'node_modules/example/index.js': {} } }],
      root,
    );
    assert.throws(
      () => validateArtifacts(generated.manifest, `${generated.notices}omitted package`, root),
      /THIRD-PARTY-NOTICES\.txt is stale or incomplete/,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
