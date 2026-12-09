import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const script = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'page.js'), 'utf8');

// Runs the page script in a VM with a fake DOM and drives the /version poll
// directly. `marker` is the rendered data-agent-visible value (undefined when
// the view does not render the marker).
function harness({ marker, versions }) {
  const reloads = [];
  let interval = null;
  const dataset = { todoId: '001', status: 'pending', percent: '0' };
  if (marker !== undefined) dataset.agentVisible = marker;
  const message = { textContent: '' };
  const send = { disabled: false, addEventListener: () => {} };
  const dialog = { open: false, close: () => {} };
  const context = {
    document: {
      body: { dataset },
      addEventListener: () => {},
      removeEventListener: () => {},
      getElementById: id => (id === 'status-message' ? message : null),
      querySelector: selector => {
        if (selector === '[data-agent-dialog]') return dialog;
        if (selector === '[data-agent-message]') return message;
        if (selector === '[data-agent-send]') return send;
        return null;
      },
      querySelectorAll: () => [],
    },
    sessionStorage: { getItem: () => null, setItem: () => {} },
    setInterval: callback => { interval = callback; },
    location: { reload: () => reloads.push(true), href: 'http://localhost:1234/' },
    fetch: async () => ({ text: async () => versions.shift() ?? '' }),
  };
  runInNewContext(script, context);
  assert.ok(interval, 'the version poll should be registered');
  return {
    poll: () => interval(),
    reloads,
    message,
    send,
    dialog,
  };
}

const version = visible => `todo|{}|fingerprint|1|${visible}`;

test('a visibility flip reloads before the first baseline', async () => {
  const page = harness({ marker: 'true', versions: [version('false')] });
  await page.poll();
  assert.deepEqual(page.reloads, [true], 'the rendered marker must be honored on the first poll');
});

test('a matching marker does not reload and stays quiet on unchanged versions', async () => {
  const page = harness({ marker: 'true', versions: [version('true'), version('true')] });
  await page.poll();
  await page.poll();
  assert.deepEqual(page.reloads, []);
});

test('a flipped marker in the other direction reloads', async () => {
  const page = harness({ marker: 'false', versions: [version('true')] });
  await page.poll();
  assert.deepEqual(page.reloads, [true]);
});

test('views without the marker skip the visibility check and reload once on change', async () => {
  const page = harness({ marker: undefined, versions: [version('true'), version('false'), version('false')] });
  await page.poll();
  assert.deepEqual(page.reloads, [], 'the first poll only sets the baseline');
  await page.poll();
  assert.deepEqual(page.reloads, [true], 'a changed version reloads exactly once');
  await page.poll();
  assert.deepEqual(page.reloads, [true], 'unchanged versions never reload again');
});

test('a visibility change with the dialog open reloads instead of only marking stale', async () => {
  const page = harness({ marker: 'true', versions: [version('true'), version('false')] });
  await page.poll();
  page.dialog.open = true;
  await page.poll();
  assert.deepEqual(page.reloads, [true], 'the preference change outranks the stale-preview path');
  assert.equal(page.message.textContent, '');
});

test('a non-visibility version change with the dialog open marks stale without reloading', async () => {
  const page = harness({ marker: 'true', versions: [version('true'), 'todo|{}|other-fingerprint|1|true'] });
  await page.poll();
  page.dialog.open = true;
  await page.poll();
  assert.deepEqual(page.reloads, []);
  assert.equal(page.send.disabled, true);
  assert.match(page.message.textContent, /preview again before sending or copying/);
});

test('an uninterpretable version suffix is ignored rather than looping', async () => {
  const page = harness({ marker: 'true', versions: ['todo|{}|fingerprint|1', 'todo|{}|fingerprint|1'] });
  await page.poll();
  await page.poll();
  assert.deepEqual(page.reloads, [], 'a version without a boolean suffix skips the visibility check');
});