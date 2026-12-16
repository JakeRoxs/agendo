import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { renderBoardCanvas } from '../board.mjs';

/**
 * The board bootstrap is a client script generated into board.html. It must
 * finish wiring every listener before it hands the host object back to the page;
 * an early `return` silently disables search, commands, and the history menus
 * because every statement after it becomes unreachable.
 */

class FakeElement {
  constructor() {
    this.listeners = {};
    this.attributes = {};
    this.children = [];
    this.hidden = false;
    this.textContent = '';
    this.className = '';
    this.value = '';
    this.id = '';
    this.dataset = {};
  }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  removeAttribute(name) { delete this.attributes[name]; }
  getAttribute(name) { return this.attributes[name] ?? null; }
  addEventListener(type, handler) {
    if (!this.listeners[type]) this.listeners[type] = [];
    this.listeners[type].push(handler);
  }
  fire(type, event = {}) {
    event.target ??= this;
    event.currentTarget ??= this;
    for (const handler of this.listeners[type] ?? []) handler(event);
  }
  append(...nodes) { this.children.push(...nodes); }
  querySelectorAll() { return []; }
  querySelector() { return null; }
  closest() { return null; }
  classList = { toggle() {}, add() {}, remove() {} };
  scrollIntoView() {}
  focus() {}
}

const navFixture = { canBack: false, canForward: false, recent: [] };

function bootstrapScript() {
  const html = renderBoardCanvas('todos', navFixture, 'nonce', 'csp');
  const match = /<script nonce="nonce">([\s\S]*?)<\/script>/.exec(html);
  assert.ok(match, 'board.html embeds a nonce-tagged bootstrap script');
  // The nonce script also carries the page's own toolbar logic; keep only the
  // generated host bootstrap (the IIFE) that this finding is about.
  const end = match[1].indexOf('\n    })();');
  assert.ok(end > 0, 'the bootstrap IIFE closes inside the nonce script');
  return match[1].slice(0, end + '\n    })();'.length);
}

function runBootstrap() {
  const omniboxInput = new FakeElement();
  const omniboxList = new FakeElement();
  const documentListeners = [];
  const context = {
    Element: FakeElement,
    document: {
      body: { append() {} },
      createElement: () => new FakeElement(),
      querySelector: (selector) => {
        if (selector === '[data-omnibox-input]') return omniboxInput;
        if (selector === '[data-omnibox-list]') return omniboxList;
        return null;
      },
      querySelectorAll: () => [],
      addEventListener: (type) => { documentListeners.push(type); },
    },
    sessionStorage: { getItem: () => null, setItem() {} },
    setInterval: () => {},
    setTimeout: () => {},
    clearTimeout: () => {},
    AbortController,
    location: { href: '' },
    fetch: async () => ({ ok: true, text: async () => '', json: async () => ({}) }),
  };
  runInNewContext(bootstrapScript(), context);
  return { omniboxInput, omniboxList, documentListeners };
}

test('board bootstrap installs the omnibox listeners before returning the host', () => {
  const { omniboxInput } = runBootstrap();
  for (const type of ['input', 'focus', 'keydown']) {
    assert.ok(
      (omniboxInput.listeners[type] ?? []).length > 0,
      `omnibox input must register a "${type}" listener`,
    );
  }
});

test('board bootstrap installs the document-level history and outside-click listeners', () => {
  const { documentListeners } = runBootstrap();
  assert.ok(documentListeners.includes('keydown'), 'history menus close on Escape');
  assert.ok(documentListeners.includes('click'), 'menus close on an outside click');
});

test('board bootstrap does not return before the listener wiring runs', () => {
  // Structural pin: the host object is assigned to a local and returned at the
  // very end of the factory, after every listener registration.
  const script = bootstrapScript();
  const returnIndex = script.lastIndexOf('return host;');
  assert.ok(returnIndex > 0, 'the factory returns the assigned host object');
  assert.ok(
    script.indexOf('omniboxInput?.addEventListener') < returnIndex,
    'omnibox wiring precedes the return',
  );
  assert.ok(
    script.indexOf("document.addEventListener('keydown'") < returnIndex,
    'history-menu wiring precedes the return',
  );
});
