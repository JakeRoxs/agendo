import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { decode } from '@toon-format/toon';
import { createResultFormatter, resolveResultFormat } from '../result-format.mjs';

test('TOON is the default and encodes uniform records as a table', () => {
  const rows = [
    { id: '001', title: 'A, B' },
    { id: '002', title: '# Heading\nSecond line' },
  ];
  const result = createResultFormatter()(rows);
  assert.match(result.content[0].text, /^\[2\]\{id,title\}:/);
  assert.deepEqual(decode(result.content[0].text), rows);
  assert.deepEqual(result.structuredContent, { result: rows });
});

test('TOON preserves the JSON wire value for nested and optional fields', () => {
  const data = {
    entries: [null, [], { 'with: punctuation': true, missing: undefined }],
    omitted: undefined,
    empty: [],
  };
  const result = createResultFormatter('toon')(data);
  assert.deepEqual(decode(result.content[0].text), JSON.parse(JSON.stringify(data)));
  assert.equal(result.structuredContent, data);
});

test('JSON restores the original text and keeps explicit array wrappers', () => {
  const rows = [{ id: '001' }];
  const result = createResultFormatter('json')(rows, 'bridges');
  assert.deepEqual(result, {
    content: [{ type: 'text', text: JSON.stringify(rows, null, 2) }],
    structuredContent: { bridges: rows },
  });
});

test('unsupported format names fail at setup', () => {
  assert.throws(() => createResultFormatter('yaml'), /--result-format/);
});

test('the persisted setting is used unless a command-line override is provided', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'agendo-mcp-format-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  assert.equal(await resolveResultFormat(directory), 'toon');

  const settingsPath = join(directory, 'result-format');
  await writeFile(settingsPath, 'json');
  assert.equal(await resolveResultFormat(directory), 'json');
  assert.equal(await resolveResultFormat(directory, 'toon'), 'toon');

  await writeFile(settingsPath, 'unexpected');
  assert.equal(await resolveResultFormat(directory), 'toon');
  assert.equal(await resolveResultFormat(directory, 'json'), 'json');
});
