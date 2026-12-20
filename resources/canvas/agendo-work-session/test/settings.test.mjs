import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { renderSettingsPage } from '../settings.mjs';
import { createInstanceServer, listen } from '../server.mjs';
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';

const VIEW_MODES = [
  ['default', 'VS Code default'], ['editor', 'Source editor'], ['preview', 'Markdown preview'],
  ['previewEditor', 'Markdown editor preview'], ['canvas', 'Work-session canvas'],
];

describe('renderSettingsPage', () => {
  it('renders workspace settings with current values including false/empty', () => {
    const html = renderSettingsPage({
      extensionVersion: '0.3.0',
      workspace: {
        root: 'docs/todos',
        gitignored: true,
        backloggedFolder: 'backlog',
        cancelledFolder: 'cancelled',
        completedFolder: 'completed',
        sonarQubeUrl: 'https://sonar.example.com',
        sonarQubeProjectKey: 'proj:key',
      },
      viewOptions: { viewMode: 'default', groupBy: 'status', sortByDate: true },
      defaults: { root: 'docs/todos', priority: 'p3', viewMode: 'default' },
      boards: [],
    });
    assert.ok(html.includes('Workspace Settings'));
    assert.ok(html.includes('docs/todos'));
    assert.ok(html.includes('Gitignore todo files'));
    assert.ok(html.includes('backlog'));
    assert.ok(html.includes('cancelled'));
    assert.ok(html.includes('completed'));
    const sonarQubeUrlInput = html.match(/<input id="set-sonarqube-url"[^>]*>/)?.[0];
    assert.ok(sonarQubeUrlInput, 'SonarQube URL input should be rendered');
    assert.strictEqual(sonarQubeUrlInput.match(/\bvalue="([^"]*)"/)?.[1], 'https://sonar.example.com');
    assert.ok(html.includes('proj:key'));
    assert.ok(html.includes('Extension Settings'));
    assert.ok(html.includes('Tree grouping'));
  });

  it('shows not-checked placeholders for missing skill/canvas source', () => {
    const html = renderSettingsPage({ extensionVersion: '0.3.0' });
    assert.ok(html.includes('not configured'));
    assert.ok(html.includes('not checked'));
  });

  it('renders extension version and skill/canvas info', () => {
    const html = renderSettingsPage({
      extensionVersion: '0.3.0',
      skill: {
        known: true,
        installed: true,
        installedVersion: '1.5.1',
        bundledVersion: '1.5.1',
        sourceUrl: 'https://github.com/example/agendo',
        sourceVersion: '1.6.0',
        sourceUpdateAvailable: true,
      },
      canvas: {
        known: true,
        installed: true,
        installedVersion: '0.1.6',
        bundledVersion: '0.1.6',
        sourceUrl: 'https://github.com/example/agendo',
        sourceVersion: '0.2.0',
        sourceUpdateAvailable: true,
      },
    });
    assert.ok(html.includes('0.3.0'));
    assert.ok(html.includes('1.5.1'));
    assert.ok(html.includes('0.1.6'));
    assert.ok(html.includes('1.6.0'));
    assert.ok(html.includes('0.2.0'));
    assert.ok(html.includes('data-action="check-source"'));
    assert.ok(html.includes('data-action="install-source"'));
    assert.ok(html.includes('data-action="open-extension-settings"'));
  });

  it('escapes workspace/user-provided strings to prevent HTML injection', () => {
    const html = renderSettingsPage({
      extensionVersion: '0.3.0',
      workspace: {
        root: '<script>alert("xss")</script>',
        sonarQubeUrl: 'https://example.com',
        sonarQubeProjectKey: 'key" onclick="alert(1)"',
      },
      viewOptions: {},
      defaults: { root: 'docs/todos', priority: 'p3', viewMode: 'default' },
      boards: [],
    });
    assert.ok(html.includes('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'));
    assert.ok(html.includes('key&quot; onclick=&quot;alert(1)&quot;'));
    // No raw unescaped executable tag or attribute may appear.
    assert.ok(!html.includes('<script>'));
    assert.ok(!html.includes('onclick="alert(1)"'));
    // The injected value is escaped so it cannot break out of the attribute or execute.
    assert.ok(html.includes('onclick=&quot;alert(1)&quot;'));
  });

  it('separates workspace settings from user defaults', () => {
    const html = renderSettingsPage({
      extensionVersion: '0.3.0',
      workspace: { root: 'docs/todos', gitignored: true },
      viewOptions: {},
      defaults: { root: 'global/todos', priority: 'p1', viewMode: 'preview' },
      boards: [],
    });
    assert.ok(html.includes('Workspace Settings'));
    assert.ok(html.includes('User Defaults'));
    assert.ok(html.includes('Default root folder'));
    assert.ok(html.includes('Default priority'));
    assert.ok(html.includes('Default todo view'));
    assert.ok(html.includes('global/todos'));
    assert.ok(html.includes('P1 — Critical'));
    assert.ok(html.includes('Markdown preview'));
  });

  it('renders view modes and grouping selectors with current values', () => {
    const html = renderSettingsPage({
      extensionVersion: '0.3.0',
      viewOptions: { viewMode: 'canvas', groupBy: 'priority' },
      defaults: { root: 'docs/todos', priority: 'p3', viewMode: 'default' },
      boards: [],
    });
    for (const [key, title] of VIEW_MODES) {
      assert.ok(html.includes(`value="${key}"`), `Should have view mode option ${key}`);
      assert.ok(html.includes(title), `Should show view mode label ${title}`);
    }
    assert.ok(html.includes('Tree grouping'));
    assert.ok(html.includes('Priority'));
    assert.ok(html.includes('set-view-mode'));
    assert.ok(html.includes('set-group-by'));
    assert.match(html, /data-setting="set-view-mode"[^>]*>[\s\S]*?<option value="canvas" selected>/);
    assert.match(html, /data-setting="set-group-by"[^>]*>[\s\S]*?<option value="priority" selected>/);
  });

  it('renders all checkbox settings with current boolean values', () => {
    const html = renderSettingsPage({
      extensionVersion: '0.3.0',
      viewOptions: {
        sortByDate: true,
        codeScanningSortByDate: false,
        showDependencyNodes: true,
        criteriaChangesEnabled: false,
        skillUpdateCheck: true,
      },
      defaults: { root: 'docs/todos', priority: 'p3', viewMode: 'default' },
      boards: [],
    });
    assert.ok(html.includes('set-sort-by-date'));
    assert.ok(html.includes('set-code-scanning-sort-by-date'));
    assert.ok(html.includes('set-show-dependency-nodes'));
    assert.ok(html.includes('set-criteria-changes-enabled'));
    assert.ok(html.includes('set-skill-update-check'));
    assert.ok(html.includes('set-skill-update-source'));
    assert.ok(html.includes('set-canvas-update-source'));
    assert.ok(html.includes('checked'));
    assert.match(html, /data-setting="set-sort-by-date" checked/);
    assert.match(html, /data-setting="set-code-scanning-sort-by-date">/);
    assert.match(html, /data-setting="set-criteria-changes-enabled">/);
  });

  it('renders board column visibility per scope with isolation labels/checked statuses', () => {
    const html = renderSettingsPage({
      extensionVersion: '0.3.0',
      viewOptions: {},
      defaults: { root: 'docs/todos', priority: 'p3', viewMode: 'default' },
      boards: [
        { scope: 'todos', hiddenStatuses: ['completed', 'cancelled'] },
        { scope: 'code-scanning', hiddenStatuses: ['backlogged'] },
      ],
    });
    assert.ok(html.includes('Board Column Visibility'));
    assert.ok(html.includes('Todos board'));
    assert.ok(html.includes('Code-scanning board'));
    assert.ok(html.includes('Backlog'));
    assert.ok(html.includes('Pending'));
    assert.ok(html.includes('Ready'));
    assert.ok(html.includes('In progress'));
    assert.ok(html.includes('Completed'));
    assert.ok(html.includes('Cancelled'));
    assert.ok(html.includes('data-scope="todos"'));
    assert.ok(html.includes('data-scope="code-scanning"'));
    assert.ok(html.includes('data-status="completed"'));
    assert.ok(html.includes('data-status="backlogged"'));
    const column = (scope, status) => html.match(new RegExp(`<input[^>]*data-scope="${scope}"[^>]*data-status="${status}"[^>]*>`))?.[0];
    assert.ok(!column('todos', 'completed').includes(' checked'));
    assert.ok(column('code-scanning', 'completed').includes(' checked'));
    assert.ok(column('todos', 'backlogged').includes(' checked'));
    assert.ok(!column('code-scanning', 'backlogged').includes(' checked'));
  });

  it('omits board section when boards are absent or empty', () => {
    const empty = renderSettingsPage({
      extensionVersion: '0.3.0',
      viewOptions: {},
      defaults: { root: 'docs/todos', priority: 'p3', viewMode: 'default' },
    });
    assert.ok(!empty.includes('Board Column Visibility'));
    assert.ok(!empty.includes('settings-board-columns'));
    const absent = renderSettingsPage({ extensionVersion: '0.3.0' });
    assert.ok(!absent.includes('Board Column Visibility'));
    assert.ok(!absent.includes('settings-board-columns'));
  });

  it('renders preserved skill and canvas update action sections', () => {
    const html = renderSettingsPage({
      extensionVersion: '0.3.0',
      skill: {
        known: true,
        installed: true,
        installedVersion: '1.5.1',
        bundledVersion: '1.5.1',
        sourceUrl: 'https://github.com/example/agendo',
        sourceVersion: '1.6.0',
        sourceUpdateAvailable: true,
      },
      canvas: {
        known: true,
        installed: false,
        bundledVersion: '0.1.6',
        bundledUpdateAvailable: false,
      },
      viewOptions: {},
      defaults: { root: 'docs/todos', priority: 'p3', viewMode: 'default' },
      boards: [],
    });
    assert.ok(html.includes('Skill'));
    assert.ok(html.includes('Canvas'));
    assert.ok(html.includes('data-component="skill"'));
    assert.ok(html.includes('data-component="canvas"'));
    assert.ok(html.includes('Check for updates'));
    assert.ok(html.includes('data-action="install-source"'));
    assert.ok(html.includes('data-action="install-bundled"'));
    assert.ok(html.includes('Update available from your configured source: v1.6.0'));
    assert.ok(html.includes('Install bundled v0.1.6'));
  });

  it('states the overall component status in human-readable form', () => {
    const current = renderSettingsPage({
      extensionVersion: '0.3.0',
      skill: {
        known: true, installed: true, installedVersion: '1.5.1', bundledVersion: '1.5.1',
        bundledUpdateAvailable: false, sourceUpdateAvailable: false,
        sourceUrl: 'https://github.com/example/agendo', sourceVersion: '1.5.1',
      },
    });
    assert.ok(current.includes('Bundled version is current — installed v1.5.1.'));
    assert.ok(current.includes('No newer checked source version is available.'));
    assert.ok(current.includes('Check for updates'));
    assert.ok(current.includes('Reinstall bundled v1.5.1'));
    assert.ok(current.includes('Reinstall from source'));
    assert.ok(!current.includes('Update available'));

    const bundledUpdate = renderSettingsPage({
      extensionVersion: '0.3.0',
      skill: {
        known: true, installed: true, installedVersion: '1.5.1', bundledVersion: '1.5.2',
        bundledUpdateAvailable: true, sourceUpdateAvailable: false,
      },
    });
    assert.ok(bundledUpdate.includes('Update available: bundled v1.5.2 is newer than installed v1.5.1.'));
    assert.ok(bundledUpdate.includes('Update to bundled v1.5.2'));
    assert.ok(!bundledUpdate.includes('Reinstall bundled v1.5.2'));

    const sourceUpdate = renderSettingsPage({
      extensionVersion: '0.3.0',
      skill: {
        known: true, installed: true, installedVersion: '1.5.1', bundledVersion: '1.5.1',
        bundledUpdateAvailable: false, sourceUpdateAvailable: true,
        sourceUrl: 'https://github.com/example/agendo', sourceVersion: '1.6.0',
      },
    });
    assert.ok(sourceUpdate.includes('Update available from your configured source: v1.6.0'));
    assert.ok(sourceUpdate.includes('Update from source v1.6.0'));
    assert.ok(!sourceUpdate.includes('Install from source'));
    assert.ok(!sourceUpdate.includes('Reinstall from source'));

    const notInstalled = renderSettingsPage({
      extensionVersion: '0.3.0',
      canvas: { known: true, installed: false, bundledVersion: '0.1.6', bundledUpdateAvailable: false },
    });
    assert.ok(notInstalled.includes('Not installed.'));
    assert.ok(notInstalled.includes('Install bundled v0.1.6'));
    assert.ok(!notInstalled.includes('Reinstall bundled'));
  });

  it('distinguishes an unconfigured update source from a checked source', () => {
    const html = renderSettingsPage({
      extensionVersion: '0.3.0',
      skill: {
        known: true, installed: true, installedVersion: '1.5.1', bundledVersion: '1.5.1',
        bundledUpdateAvailable: false, sourceUpdateAvailable: false,
      },
    });
    assert.ok(html.includes('Bundled version is current — installed v1.5.1. No update source is configured.'));
    assert.ok(html.includes('not configured'));
    assert.ok(html.includes('not checked'));
    assert.ok(!html.includes('data-action="install-source"'));

    const unchecked = renderSettingsPage({
      extensionVersion: '0.3.0',
      skill: {
        known: true, installed: true, installedVersion: '1.5.1', bundledVersion: '1.5.1',
        bundledUpdateAvailable: false, sourceUpdateAvailable: false,
        sourceUrl: 'https://github.com/example/agendo',
      },
    });
    assert.ok(unchecked.includes('The configured source has not been checked.'));
    assert.ok(!unchecked.includes('No newer checked source version is available.'));

    const failed = renderSettingsPage({
      extensionVersion: '0.3.0',
      skill: {
        known: true, installed: true, installedVersion: '1.5.1', bundledVersion: '1.5.1',
        bundledUpdateAvailable: false, sourceUpdateAvailable: false,
        sourceUrl: 'https://github.com/example/agendo',
        sourceError: 'Source version unavailable; check the URL and connection',
      },
    });
    assert.ok(failed.includes('Bundled version is current — installed v1.5.1.'));
    assert.ok(failed.includes('The configured source could not be checked.'));
    assert.ok(!failed.includes('No update source is configured.'));
    assert.ok(failed.includes('Source version unavailable; check the URL and connection'));
  });

  it('renders an explicit unknown status when component state is unavailable', () => {
    const html = renderSettingsPage({
      extensionVersion: '0.3.0',
      skill: { known: false, installed: false, bundledUpdateAvailable: false, sourceUpdateAvailable: false },
    });
    assert.ok(html.includes('unknown'));
    assert.ok(html.includes('Update status unknown. Check for updates to refresh.'));
    assert.ok(html.includes('Check for updates'));
    assert.ok(!html.includes('data-action="install-source"'));
    assert.ok(!html.includes('data-action="install-bundled"'));
  });

  it('adds a check-components action for the check-only refresh', () => {
    const html = renderSettingsPage({ extensionVersion: '0.3.0' });
    assert.ok(html.includes('data-action="check-components"'));
    assert.ok(html.includes('Check Skill and Canvas for updates'));
  });

  it('hides project-only sections in settingsOnly mode while keeping global controls', () => {
    const html = renderSettingsPage({
      extensionVersion: '0.3.0',
      settingsOnly: true,
      workspace: { root: 'docs/todos', gitignored: true },
      viewOptions: { viewMode: 'canvas', groupBy: 'priority', skillUpdateSource: 'https://example.com' },
      defaults: { root: 'docs/todos', priority: 'p3', viewMode: 'default', skillUpdateCheck: false },
      boards: [{ scope: 'todos', hiddenStatuses: ['cancelled'] }],
      skill: { known: true, installed: true, installedVersion: '1.5.1', bundledVersion: '1.5.1' },
    });
    assert.ok(!html.includes('Workspace Settings'));
    assert.ok(!html.includes('set-root'));
    assert.ok(!html.includes('set-sonarqube-url'));
    assert.ok(!html.includes('Board Column Visibility'));
    assert.ok(!html.includes('set-view-mode'));
    assert.ok(!html.includes('set-group-by'));
    assert.ok(!html.includes('set-skill-update-check'));
    assert.ok(!html.includes('set-skill-update-source'));
    assert.ok(!html.includes('set-sessions-enabled'));
    assert.ok(!html.includes('set-mcp-problems-enabled'));
    assert.ok(!html.includes('Open Todos board'));
    // Global controls and component status remain reachable.
    assert.ok(html.includes('User Defaults'));
    assert.ok(html.includes('Default root folder'));
    assert.ok(html.includes('data-setting="set-default-update-check"'));
    assert.match(html, /data-setting="set-default-update-check">/);
    assert.ok(html.includes('data-action="open-extension-settings"'));
    assert.ok(html.includes('data-action="check-components"'));
    assert.ok(html.includes('data-action="open-tree"'));
    assert.ok(html.includes('v1.5.1'));
  });

  it('shows the global update-check checkbox reflecting the configured default', () => {
    const off = renderSettingsPage({
      extensionVersion: '0.3.0',
      defaults: { skillUpdateCheck: false },
    });
    assert.match(off, /data-setting="set-default-update-check">/);
    const on = renderSettingsPage({
      extensionVersion: '0.3.0',
      defaults: { skillUpdateCheck: true },
    });
    assert.match(on, /data-setting="set-default-update-check" checked/);
  });

  it('renders the Show Ask Agent checkbox reflecting the configured default', () => {
    const on = renderSettingsPage({
      extensionVersion: '0.3.0',
      defaults: { showAskAgent: true },
    });
    assert.match(on, /data-setting="set-show-ask-agent" checked/);
    const fallback = renderSettingsPage({ extensionVersion: '0.3.0' });
    assert.match(fallback, /data-setting="set-show-ask-agent" checked/);
    const off = renderSettingsPage({
      extensionVersion: '0.3.0',
      defaults: { showAskAgent: false },
    });
    assert.match(off, /data-setting="set-show-ask-agent">/);
    assert.ok(!off.match(/data-setting="set-show-ask-agent" checked/));
  });

  it('keeps the Show Ask Agent control reachable in settings-only mode', () => {
    const html = renderSettingsPage({
      extensionVersion: '0.3.0',
      settingsOnly: true,
      defaults: { showAskAgent: false },
    });
    assert.ok(html.includes('User Defaults'));
    assert.match(html, /data-setting="set-show-ask-agent">/);
    assert.ok(html.includes('Show Ask Agent panel'));
  });

  it('shows the shared MCP format and restart guidance when the host exposes it', () => {
    for (const settingsOnly of [false, true]) {
      for (const format of ['toon', 'json']) {
        const html = renderSettingsPage({ settingsOnly, defaults: { mcpResultFormat: format } });
        const control = html.match(/<select data-setting="set-mcp-result-format">.*?<\/select>/)?.[0];
        assert.ok(control);
        assert.ok(control.includes(`<option value="${format}" selected>`));
        assert.ok(html.includes('Restart the Agendo MCP server'));
      }
    }
    assert.ok(!renderSettingsPage({}).includes('set-mcp-result-format'));
  });

  it('shows every extension-level setting with its configured values', () => {
    const html = renderSettingsPage({
      settingsOnly: false,
      viewOptions: {
        sessionsEnabled: false,
        mcpProblemsEnabled: false,
      },
    });
    assert.match(html, /data-setting="set-sessions-enabled">/);
    assert.match(html, /data-setting="set-mcp-problems-enabled">/);
    assert.ok(!html.match(/data-setting="set-sessions-enabled" checked/));
    assert.ok(!html.match(/data-setting="set-mcp-problems-enabled" checked/));
  });

  it('renders existing navigation links', () => {
    const html = renderSettingsPage({ extensionVersion: '0.3.0' });
    assert.ok(html.includes('href="/"'));
    assert.ok(html.includes('Open Todos board'));
    assert.ok(html.includes('Open Code-scanning board'));
    assert.ok(html.includes('Open Todos tree view'));
    assert.ok(html.includes('Open VS Code extension settings'));
  });

  it('scopes settings styling under a settings-page body class and section surfaces', () => {
    const html = renderSettingsPage({ extensionVersion: '0.3.0' });
    assert.match(html, /<body class="settings-page">/);
    assert.ok(html.includes('<meta name="viewport" content="width=device-width, initial-scale=1.0">'));
    assert.ok(html.includes('class="settings-section"'));
    assert.ok(html.includes('class="settings-jump-links"'));
    assert.ok(html.indexOf('id="status-message"') < html.indexOf('id="workspace-settings"'));
    const only = renderSettingsPage({ extensionVersion: '0.3.0', settingsOnly: true });
    assert.match(only, /<body class="settings-page">/);
    assert.ok(only.includes('<meta name="viewport" content="width=device-width, initial-scale=1.0">'));
    assert.ok(only.includes('class="settings-section"'));
  });

  it('distinguishes workspace update preferences from global defaults', () => {
    const html = renderSettingsPage({
      extensionVersion: '0.3.0',
      viewOptions: { skillUpdateCheck: true },
      defaults: { skillUpdateCheck: false },
    });
    assert.ok(html.includes('Notify about bundled Skill and Canvas updates in this workspace'));
    assert.ok(html.includes('Default: notify about bundled Skill and Canvas updates'));
  });

  it('marks component sections with a settings-component surface hook', () => {
    const html = renderSettingsPage({
      extensionVersion: '0.3.0',
      skill: { known: true, installed: true, installedVersion: '1.5.1', bundledVersion: '1.5.1' },
    });
    assert.match(html, /<section class="settings-component">/);
    assert.match(html, /<h3>Skill<\/h3>/);
    assert.ok(html.includes('v1.5.1'));
  });

  it('keeps settings CSS scoped so board panel hints are not restyled', () => {
    const css = readFileSync(new URL('../assets/page.css', import.meta.url), 'utf8');
    // Board page reuses .settings-hint; it must stay unscoped.
    assert.ok(css.includes('.settings-hint{'));
    assert.ok(css.includes('.settings-page{color-scheme:dark;}'));
    assert.ok(css.includes('.settings-page .settings-status.is-error{'));
    // Settings-only layout classes must not leak to other canvas views.
    const unscoped = (name) => new RegExp(`(?<!\\.settings-page )\\${name}\\{`).test(css);
    assert.ok(!unscoped('settings-section'), '.settings-section should be scoped to .settings-page');
    assert.ok(!unscoped('settings-link'), '.settings-link should be scoped to .settings-page');
    assert.ok(!unscoped('settings-jump-links'), '.settings-jump-links should be scoped to .settings-page');
    assert.match(css, /\.settings-page \.settings-section\{/);
    assert.match(css, /\.settings-page \.settings-component\{/);
    assert.ok(
      css.indexOf('.settings-page .settings-component h3{') >
        css.indexOf('.settings-page .settings-section h3{'),
      'component heading rule must follow the section heading rule so its compact margin wins',
    );
    assert.match(css, /\.settings-page \.settings-actions a\{[^}]*border:1px solid #737373/);
  });

  it('does not disclose tokens and omits hidden/show toolbar buttons', () => {
    const html = renderSettingsPage({
      extensionVersion: '0.3.0',
      workspace: { sonarQubeUrl: 'https://sonar.example.com' },
      viewOptions: {},
      defaults: { root: 'docs/todos', priority: 'p3', viewMode: 'default' },
      boards: [],
    });
    assert.ok(html.includes('Tokens remain in VS Code SecretStorage and are never shown here'));
    assert.ok(!html.includes('data-setting="set-hidden"'));
    assert.ok(!html.includes('data-setting="set-show"'));
    assert.ok(!html.includes('hidden-toggle'));
    assert.ok(!html.includes('show-toggle'));
  });
});

describe('settings HTTP server', () => {
  async function setup(actions) {
    const entry = createInstanceServer(undefined, actions);
    await listen(entry);
    return entry;
  }

  it('serves settings page from GET /settings with CSP', async () => {
    const entry = await setup({
      getSettingsInfo: async () => ({
        extensionVersion: '0.3.0',
        workspace: { root: 'docs/todos', gitignored: true },
        viewOptions: { viewMode: 'default' },
        defaults: { root: 'docs/todos', priority: 'p3', viewMode: 'default' },
        boards: [],
      }),
    });
    try {
      const res = await fetch(entry.url + 'settings');
      assert.strictEqual(res.status, 200);
      assert.ok(res.headers.get('content-security-policy'));
      const html = await res.text();
      assert.ok(html.includes('0.3.0'));
      assert.ok(html.includes('Workspace Settings'));
    } finally {
      await new Promise(resolve => entry.server.close(resolve));
    }
  });

  it('reports unsupported when handleSettingsAction is absent', async () => {
    const entry = await setup({});
    try {
      const res = await fetch(new URL('/settings/action', entry.url), {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Agendo-Canvas': '1' },
        body: JSON.stringify({ action: 'set-root', value: 'docs/todos' }),
      });
      assert.strictEqual(res.status, 400);
      assert.ok(await res.text());
    } finally {
      await new Promise(resolve => entry.server.close(resolve));
    }
  });

  it('requires the canvas protection header for settings actions', async () => {
    const entry = await setup({
      getSettingsInfo: async () => ({ extensionVersion: '0.3.0' }),
      handleSettingsAction: async () => ({ success: true }),
    });
    try {
      const res = await fetch(new URL('/settings/action', entry.url), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'set-root', value: 'docs/todos' }),
      });
      assert.strictEqual(res.status, 403);
    } finally {
      await new Promise(resolve => entry.server.close(resolve));
    }
  });

  it('routes settings actions through handleSettingsAction and reloads by default', async () => {
    let received;
    const entry = await setup({
      getSettingsInfo: async () => ({ extensionVersion: '0.3.0' }),
      handleSettingsAction: async payload => { received = payload; return { success: true, reload: true }; },
    });
    try {
      const res = await fetch(new URL('/settings/action', entry.url), {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Agendo-Canvas': '1' },
        body: JSON.stringify({ action: 'set-root', value: 'docs/todos' }),
      });
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.success, true);
      assert.deepStrictEqual(received, { action: 'set-root', value: 'docs/todos' });
    } finally {
      await new Promise(resolve => entry.server.close(resolve));
    }
  });

  it('handles checkbox payloads with scope and status', async () => {
    let received;
    const entry = await setup({
      getSettingsInfo: async () => ({ extensionVersion: '0.3.0' }),
      handleSettingsAction: async payload => { received = payload; return { success: true }; },
    });
    try {
      const res = await fetch(new URL('/settings/action', entry.url), {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Agendo-Canvas': '1' },
        body: JSON.stringify({ action: 'set-board-status-visibility', value: true, scope: 'todos', status: 'completed' }),
      });
      assert.strictEqual(res.status, 200);
      assert.deepStrictEqual(received, { action: 'set-board-status-visibility', value: true, scope: 'todos', status: 'completed' });
    } finally {
      await new Promise(resolve => entry.server.close(resolve));
    }
  });

  it('suppresses reload when reload is false', async () => {
    const entry = await setup({
      getSettingsInfo: async () => ({ extensionVersion: '0.3.0' }),
      handleSettingsAction: async () => ({ success: true, reload: false }),
    });
    try {
      const res = await fetch(new URL('/settings/action', entry.url), {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Agendo-Canvas': '1' },
        body: JSON.stringify({ action: 'set-root', value: 'docs/todos' }),
      });
      const data = await res.json();
      assert.strictEqual(data.reload, false);
    } finally {
      await new Promise(resolve => entry.server.close(resolve));
    }
  });

  it('returns error page on action failure without token disclosure', async () => {
    const entry = await setup({
      getSettingsInfo: async () => ({ extensionVersion: '0.3.0' }),
      handleSettingsAction: async () => { throw new Error('boom'); },
    });
    try {
      const res = await fetch(new URL('/settings/action', entry.url), {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Agendo-Canvas': '1' },
        body: JSON.stringify({ action: 'set-root', value: 'docs/todos' }),
      });
      assert.strictEqual(res.status, 500);
      const text = await res.text();
      assert.ok(text.includes('boom'));
    } finally {
      await new Promise(resolve => entry.server.close(resolve));
    }
  });

  it('rejects non-object and invalid payloads', async () => {
    const entry = await setup({
      getSettingsInfo: async () => ({ extensionVersion: '0.3.0' }),
      handleSettingsAction: async () => ({ success: true }),
    });
    try {
      const bad = async body => fetch(new URL('/settings/action', entry.url), {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Agendo-Canvas': '1' }, body,
      });
      assert.strictEqual((await bad('not json')).status, 400);
      // Non-object JSON values (null, numbers) are rejected.
      assert.strictEqual((await bad(JSON.stringify(null))).status, 400);
      assert.strictEqual((await bad(JSON.stringify(42))).status, 400);
      assert.strictEqual((await bad(JSON.stringify([1, 2]))).status, 400);
      // Setting/action allowlists belong to the native handler, not the HTTP transport.
      assert.strictEqual((await bad(JSON.stringify({}))).status, 200);
    } finally {
      await new Promise(resolve => entry.server.close(resolve));
    }
  });
});

describe('settings-only server (rootless)', () => {
  async function setup(actions) {
    const entry = createInstanceServer(undefined, actions, { settingsOnly: true });
    await listen(entry);
    return entry;
  }

  it('serves the settings page and routes allowlisted actions', async () => {
    let received;
    const entry = await setup({
      getSettingsInfo: async () => ({ extensionVersion: '0.3.0', settingsOnly: true }),
      handleSettingsAction: async payload => { received = payload; return { success: true }; },
    });
    try {
      const res = await fetch(entry.url + 'settings');
      assert.strictEqual(res.status, 200);
      const html = await res.text();
      assert.ok(html.includes('0.3.0'));
      const post = await fetch(new URL('/settings/action', entry.url), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Agendo-Canvas': '1' },
        body: JSON.stringify({ action: 'set-default-root', value: 'docs/todos' }),
      });
      assert.strictEqual(post.status, 200);
      assert.deepStrictEqual(received, { action: 'set-default-root', value: 'docs/todos' });
    } finally {
      await new Promise(resolve => entry.server.close(resolve));
    }
  });

  it('404s version, root page, and todo routes in settings-only mode', async () => {
    const entry = await setup({
      getSettingsInfo: async () => ({ extensionVersion: '0.3.0' }),
      handleSettingsAction: async () => ({ success: true }),
    });
    try {
      assert.strictEqual((await fetch(entry.url + 'version')).status, 404);
      assert.strictEqual((await fetch(entry.url)).status, 404);
      const post = route => fetch(new URL(route, entry.url), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Agendo-Canvas': '1' },
        body: JSON.stringify({ todoId: '001' }),
      });
      assert.strictEqual((await post('/toggle')).status, 404);
      assert.strictEqual((await post('/open')).status, 404);
      assert.strictEqual((await post('/status')).status, 404);
      assert.strictEqual((await post('/proposals/create')).status, 404);
    } finally {
      await new Promise(resolve => entry.server.close(resolve));
    }
  });

  it('serves the settings client assets in settings-only mode', async () => {
    const entry = await setup({ getSettingsInfo: async () => ({}) });
    try {
      assert.strictEqual((await fetch(new URL('/settings.js', entry.url))).status, 200);
      assert.strictEqual((await fetch(new URL('/page.css', entry.url))).status, 200);
    } finally {
      await new Promise(resolve => entry.server.close(resolve));
    }
  });
});

describe('settings client JS behavior', () => {
  function control(dataset, fields = {}) {
    return {
      dataset, disabled: false, listeners: {},
      matches: () => false,
      addEventListener(event, listener) { this.listeners[event] = listener; },
      ...fields,
    };
  }
  function client(fetchResponse = async () => ({ok: true, json: async () => ({success: true})})) {
    const select = control({setting: 'set-view-mode'}, {type: 'select-one', value: 'canvas'});
    const checkbox = control({setting: 'set-board-status-visibility', scope: 'code-scanning', status: 'completed'}, {type: 'checkbox', checked: false});
    const input = {value: 'planning/todos', disabled: false};
    const button = {disabled: false};
    const form = control({setting: 'set-root'}, {matches: () => true, elements: {value: input}, querySelectorAll: () => [input, button]});
    const message = {textContent: ''};
    const requests = [];
    let reloads = 0;
    new Script(readFileSync(new URL('../assets/settings.js', import.meta.url), 'utf8')).runInNewContext({
      document: {
        getElementById: () => message,
        querySelectorAll: selector => selector === '[data-action]' ? [] : selector === 'form[data-setting]' ? [form] : [select, checkbox],
      },
      fetch: async (path, options) => {
        assert.strictEqual(path, '/settings/action');
        assert.strictEqual(options.headers['X-Agendo-Canvas'], '1');
        requests.push(JSON.parse(options.body));
        return fetchResponse();
      },
      location: {reload: () => { reloads++; }},
    });
    return {select, checkbox, form, input, button, message, requests, reloads: () => reloads};
  }

  it('executes actual client handlers for typed select, visibility checkbox, and Save form payloads', async () => {
    const state = client();
    await state.select.listeners.change();
    await state.checkbox.listeners.change();
    let prevented = false;
    state.form.listeners.submit({preventDefault: () => { prevented = true; }});
    await new Promise(resolve => setImmediate(resolve));
    assert.ok(prevented);
    assert.deepStrictEqual(state.requests, [
      {action: 'set-view-mode', value: 'canvas'},
      {action: 'set-board-status-visibility', value: false, scope: 'code-scanning', status: 'completed'},
      {action: 'set-root', value: 'planning/todos'},
    ]);
    assert.strictEqual(state.reloads(), 3);
    assert.strictEqual(state.input.disabled, false);
    assert.strictEqual(state.button.disabled, false);
  });

  it('prevents duplicate submissions while saving and honors reload:false', async () => {
    let release;
    const response = new Promise(resolve => { release = resolve; });
    const state = client(() => response);
    const saving = state.checkbox.listeners.change();
    assert.strictEqual(state.checkbox.disabled, true);
    await state.checkbox.listeners.change();
    assert.strictEqual(state.requests.length, 1);
    release({ok: true, json: async () => ({success: true, reload: false})});
    await saving;
    assert.strictEqual(state.reloads(), 0);
    assert.strictEqual(state.checkbox.disabled, false);
    assert.strictEqual(state.message.textContent, 'Saved.');
    assert.strictEqual(state.message.className, 'settings-status is-success');
  });

  it('reports server failures safely and re-enables the failed control', async () => {
    const state = client(async () => ({ok: false, text: async () => 'Invalid setting <value>'}));
    await state.select.listeners.change();
    assert.strictEqual(state.reloads(), 0);
    assert.strictEqual(state.select.disabled, false);
    assert.strictEqual(state.message.textContent, 'Could not save setting: Invalid setting <value>');
    assert.strictEqual(state.message.className, 'settings-status is-error');
    assert.strictEqual(state.select.dataset.saving, undefined);
  });

  it('dispatches the Show Ask Agent checkbox as a boolean global action', async () => {
    const checkbox = control({setting: 'set-show-ask-agent'}, {type: 'checkbox', checked: true});
    const message = {textContent: ''};
    const requests = [];
    let reloads = 0;
    new Script(readFileSync(new URL('../assets/settings.js', import.meta.url), 'utf8')).runInNewContext({
      document: {
        getElementById: () => message,
        querySelectorAll: selector =>
          selector === '[data-action]' ? [] : selector === 'form[data-setting]' ? [] : [checkbox],
      },
      fetch: async (path, options) => {
        assert.strictEqual(path, '/settings/action');
        requests.push(JSON.parse(options.body));
        return {ok: true, json: async () => ({success: true})};
      },
      location: {reload: () => { reloads++; }},
    });
    checkbox.checked = false;
    await checkbox.listeners.change();
    assert.deepStrictEqual(requests, [{action: 'set-show-ask-agent', value: false}]);
    assert.strictEqual(reloads, 1);
    assert.strictEqual(checkbox.disabled, false);
  });
});
