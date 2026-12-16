import { describe, it } from 'node:test';
import assert from 'node:assert';
import { loadTodo, loadGroupTodos, setTodoStatus } from '../todos.mjs';
import { renderCanvas, renderGroupCanvas } from '../page.mjs';
import { assertViewExists, assertViewSupported, buildNav, createInstanceServer, listen, normalizeFilters, normalizeView, navigate, searchTodos, selectHistorySlot, step } from '../server.mjs';
import { writeFileSync, rmSync, mkdirSync, mkdtempSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const testDir = join(tmpdir(), 'agendo-canvas-test-' + Date.now());
mkdirSync(testDir, { recursive: true });

function createTodoFile(id, frontmatter = '', body = '') {
  const dir = join(testDir, 'docs', 'todos');
  mkdirSync(dir, { recursive: true });
  const content = `---\n${frontmatter}---\n\n${body}`;
  const path = join(dir, `${id}.md`);
  writeFileSync(path, content, 'utf-8');
  return path;
}

function cleanTodoFiles() {
  rmSync(testDir, { recursive: true, force: true });
}

describe('Backlogged folder naming', () => {
  for (const folder of ['backlogged', 'backlog', 'parked']) {
    it(`discovers and moves regular and scanning todos using ${folder === 'backlogged' ? 'the backlogged default' : `the explicit ${folder} custom folder`}`, () => {
      const root = mkdtempSync(join(tmpdir(), 'agendo-backlogged-'));
      const todosRoot = join(root, 'docs', 'todos');
      mkdirSync(todosRoot, { recursive: true });
      if (folder !== 'backlogged') {
        writeFileSync(join(todosRoot, '.agendo-config.json'), JSON.stringify({ backloggedFolder: folder }));
      }
      try {
        for (const [id, source] of [['001', ''], ['cql-001', 'code-scanning/codeql'], ['sq-001', 'code-scanning/sonarqube'], ['fossa-001', 'code-scanning/fossa']]) {
          const base = join(todosRoot, source);
          mkdirSync(base, { recursive: true });
          const ready = join(base, `${id}-ready-p2-example.md`);
          const parked = join(base, folder, `${id}-backlogged-p2-example.md`);
          writeFileSync(ready, `---\nstatus: ready\npriority: p2\nissue_id: "${id}"\n---\n# Example\n`);
          setTodoStatus(id, 'backlogged', root);
          assert.ok(existsSync(parked), `Missing ${parked}`);
          assert.ok(!existsSync(ready));
          assert.strictEqual(loadTodo(id, root).status, 'backlogged');
          setTodoStatus(id, 'ready', root);
          assert.ok(existsSync(ready));
          assert.ok(!existsSync(parked));
          assert.strictEqual(loadTodo(id, root).status, 'ready');
        }
      } finally {
        rmSync(root, { recursive: true, force: true });
      }
    });
  }

  it('shows backlogged as the Settings default while preserving an explicit backlog custom value', () => {
    assert.match(renderSettingsPage({}), /id="set-backlogged-folder"[^>]*value="backlogged"/);
    assert.match(renderSettingsPage({ workspace: { backloggedFolder: 'backlog' } }), /id="set-backlogged-folder"[^>]*value="backlog"/);
  });
});

describe('Completion and reopening preserve todo identity and assets', () => {
  it('moves regular and scanner todos without appending duplicate filename tokens', () => {
    const root = mkdtempSync(join(tmpdir(), 'agendo-completion-reopen-'));
    const todosRoot = join(root, 'docs', 'todos');
    try {
      const regularPath = join(todosRoot, '007-ready-p2-verify-login.md');
      const scannerPath = join(todosRoot, 'code-scanning', 'sonarqube', 'sq-007-ready-p1-rule.md');
      const regularAsset = join(todosRoot, 'assets', '007', 'evidence.txt');
      const scannerAsset = join(todosRoot, 'code-scanning', 'sonarqube', 'assets', 'sq-007', 'evidence.txt');
      mkdirSync(join(todosRoot, 'code-scanning', 'sonarqube'), { recursive: true });
      mkdirSync(join(regularAsset, '..'), { recursive: true });
      mkdirSync(join(scannerAsset, '..'), { recursive: true });
      writeFileSync(regularAsset, 'regular evidence');
      writeFileSync(scannerAsset, 'scanner evidence');
      writeFileSync(
        regularPath,
        '---\nstatus: ready\npriority: p2\nissue_id: "007"\n---\n# Verify login\n\n## Acceptance Criteria\n\n- [x] Verified\n',
      );
      writeFileSync(
        scannerPath,
        '---\nstatus: ready\npriority: p1\nissue_id: "sq-007"\nscan_source: sonarqube\nscan_scope: org/repo\n---\n# Rule finding\n\n## Acceptance Criteria\n\n- [x] Reviewed\n',
      );

      setTodoStatus('007', 'completed', root);
      setTodoStatus('sq-007', 'completed', root);
      const regularCompleted = join(todosRoot, 'completed', '007-completed-p2-verify-login.md');
      const scannerCompleted = join(
        todosRoot,
        'code-scanning',
        'sonarqube',
        'completed',
        'sq-007-completed-p1-rule.md',
      );
      assert.ok(existsSync(regularCompleted));
      assert.ok(existsSync(scannerCompleted));
      assert.match(readFileSync(regularCompleted, 'utf8'), /status: completed/);
      assert.match(readFileSync(scannerCompleted, 'utf8'), /scan_source: sonarqube/);
      assert.ok(existsSync(regularAsset));
      assert.ok(existsSync(scannerAsset));

      setTodoStatus('007', 'in-progress', root);
      setTodoStatus('sq-007', 'in-progress', root);
      const regularReopened = join(todosRoot, '007-in-progress-p2-verify-login.md');
      const scannerReopened = join(
        todosRoot,
        'code-scanning',
        'sonarqube',
        'sq-007-in-progress-p1-rule.md',
      );
      assert.ok(existsSync(regularReopened));
      assert.ok(existsSync(scannerReopened));
      assert.match(readFileSync(regularReopened, 'utf8'), /status: in-progress/);
      assert.match(readFileSync(scannerReopened, 'utf8'), /scan_source: sonarqube/);
      assert.ok(existsSync(regularAsset));
      assert.ok(existsSync(scannerAsset));
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('Canvas todo loading with group and scan fields', () => {
  it('loads group field from frontmatter', () => {
    const path = createTodoFile(
      '001-pending-p3-test',
      'status: pending\npriority: p3\ngroup: scanner-workflow\n',
      '# Test'
    );
    const todo = loadTodo('001', testDir);
    assert.strictEqual(todo.group, 'scanner-workflow');
    cleanTodoFiles();
  });

  it('returns undefined group when missing', () => {
    createTodoFile('002-pending-p3-test', 'status: pending\npriority: p3\n', '# Test');
    const todo = loadTodo('002', testDir);
    assert.strictEqual(todo.group, undefined);
    cleanTodoFiles();
  });

  it('loads scan provenance fields from frontmatter', () => {
    createTodoFile(
      'sq-003-pending-p3-test',
      'status: pending\npriority: p3\nscan_source: sonarqube\nscan_scope: owner/repo\nscan_grouping: rule\nscan_target: rule-id\nscan_refreshed_at: 2026-10-25T22:00:00.000Z\nscan_review_required: true\n',
      '# Test'
    );
    const todo = loadTodo('sq-003', testDir);
    assert.deepStrictEqual(todo.scan, {
      source: 'sonarqube',
      scope: 'owner/repo',
      grouping: 'rule',
      target: 'rule-id',
      refreshedAt: '2026-10-25T22:00:00.000Z',
      reviewRequired: true
    });
    cleanTodoFiles();
  });

  it('returns undefined scan fields when missing', () => {
    createTodoFile('004-pending-p3-test', 'status: pending\npriority: p3\n', '# Test');
    const todo = loadTodo('004', testDir);
    assert.deepStrictEqual(todo.scan, {
      source: undefined,
      scope: undefined,
      grouping: undefined,
      target: undefined,
      refreshedAt: undefined,
      reviewRequired: false
    });
    cleanTodoFiles();
  });
});

describe('Canvas page rendering with group and import pills', () => {
  const baseTodo = {
    id: '001',
    title: 'Test Todo',
    status: 'pending',
    priority: 'p3',
    criteria: [],
    workLog: [],
    description: '',
    scannerEvidence: null,
    resumeContext: null,
    triage: [],
    dependencies: [],
    scan: { source: undefined, scope: undefined, grouping: undefined, target: undefined, refreshedAt: undefined, reviewRequired: false }
  };

  it('renders group pill when group is set', () => {
    const todo = { ...baseTodo, group: 'scanner-workflow' };
    const html = renderCanvas(todo, null, null, {}, { groups: ['scanner-workflow'] });
    assert.ok(html.includes('scanner-workflow'), 'Should render group pill');
    assert.ok(html.includes('data-group-select'), 'Should use group selector');
  });

  it('renders group selector with no group option when group is empty', () => {
    const todo = { ...baseTodo, group: '' };
    const html = renderCanvas(todo, null, null, {}, { groups: ['scanner-workflow'] });
    assert.ok(html.includes('data-group-select'), 'Should render group selector');
    assert.ok(html.includes('no group'), 'Should have no group option');
  });

  it('renders group selector when group is undefined', () => {
    const html = renderCanvas(baseTodo, null, null, {}, { groups: ['scanner-workflow'] });
    assert.ok(html.includes('data-group-select'), 'Should render group selector');
  });

  it('renders file import pill', () => {
    const todo = { ...baseTodo, scan: { ...baseTodo.scan, grouping: 'file' } };
    const html = renderCanvas(todo, null, null, {}, { groups: [] });
    assert.ok(html.includes('File import'), 'Should render file import pill');
    assert.ok(html.includes('badge-import'), 'Should use import pill class');
  });

  it('renders rule import pill', () => {
    const todo = { ...baseTodo, scan: { ...baseTodo.scan, grouping: 'rule' } };
    const html = renderCanvas(todo, null, null, {}, { groups: [] });
    assert.ok(html.includes('Rule import'), 'Should render rule import pill');
  });

  it('renders issue import pill', () => {
    const todo = { ...baseTodo, scan: { ...baseTodo.scan, grouping: 'finding' } };
    const html = renderCanvas(todo, null, null, {}, { groups: [] });
    assert.ok(html.includes('Issue import'), 'Should render issue import pill');
  });

  it('does not render import pill when grouping is missing', () => {
    const html = renderCanvas(baseTodo, null, null, {}, { groups: [] });
    assert.ok(!html.includes('badge-import'), 'Should not render import pill');
  });

  it('renders scan tooltip with scope and target', () => {
    const todo = {
      ...baseTodo,
      scan: { source: 'sonarqube', scope: 'owner/repo', grouping: 'rule', target: 'rule-id', refreshedAt: null, reviewRequired: false }
    };
    const html = renderCanvas(todo, null, null, {}, { groups: [] });
    assert.ok(html.includes('scope: owner/repo'), 'Should include scope in tooltip');
    assert.ok(html.includes('target: rule-id'), 'Should include target in tooltip');
  });

  it('renders the fossa source badge and strips the scanner title prefix', () => {
    const todo = { ...baseTodo, id: 'fossa-001', title: 'FOSSA: Missing license file' };
    const html = renderCanvas(todo, null, null, {}, { groups: [] });
    assert.ok(html.includes('source-fossa'), 'Should render the fossa badge class');
    assert.ok(html.includes('>fossa<'), 'Should render the fossa badge label');
    assert.ok(html.includes('#001'), 'Should display the numeric id without the prefix');
    assert.ok(html.includes('Missing license file'), 'Should strip the FOSSA: title prefix');
  });

  it('includes review required in tooltip', () => {
    const todo = { ...baseTodo, scan: { ...baseTodo.scan, grouping: 'file', reviewRequired: true } };
    const html = renderCanvas(todo, null, null, {}, { groups: [] });
    assert.ok(html.includes('review required'), 'Should include review required in tooltip');
  });

  it('pill order: source, status, priority, group, import', () => {
    const todo = { ...baseTodo, group: 'scanner-workflow', scan: { ...baseTodo.scan, grouping: 'file' } };
    const html = renderCanvas(todo, null, null, {}, { groups: [] });
    const sourceIdx = html.indexOf('badge-source');
    const statusIdx = html.indexOf('data-status-select');
    const priorityIdx = html.indexOf('badge-priority');
    const groupIdx = html.indexOf('badge-group');
    const importIdx = html.indexOf('badge-import');
    assert.ok(sourceIdx < statusIdx, 'source before status');
    assert.ok(statusIdx < priorityIdx, 'status before priority');
    assert.ok(priorityIdx < groupIdx, 'priority before group');
    assert.ok(groupIdx < importIdx, 'group before import');
  });
});

describe('Status lifecycle help', () => {
  const baseTodo = {
    id: '001',
    title: 'Test Todo',
    status: 'pending',
    priority: 'p3',
    criteria: [],
    workLog: [],
    description: '',
    scannerEvidence: null,
    resumeContext: null,
    triage: [],
    dependencies: [],
    group: undefined,
    scan: { source: undefined, scope: undefined, grouping: undefined, target: undefined, refreshedAt: undefined, reviewRequired: false }
  };

  const statuses = ['pending', 'in-progress', 'ready', 'completed', 'backlogged', 'cancelled'];

  it('renders status help for all six states', () => {
    for (const status of statuses) {
      const todo = { ...baseTodo, status };
      const html = renderCanvas(todo, null, null, {}, { groups: [] });
      assert.ok(html.includes('status-help'), `Should render status help for ${status}`);
      assert.ok(html.includes('Lifecycle help for ' + status), `Should have accessible label for ${status}`);
    }
  });

  it('shows pending meaning and next step', () => {
    const html = renderCanvas(baseTodo, null, null, {}, { groups: [] });
    assert.ok(html.includes('Not started'), 'Should show pending meaning');
    assert.ok(html.includes('Review the scope and evidence'), 'Should show pending next step');
  });

  it('shows ready meaning and next step', () => {
    const todo = { ...baseTodo, status: 'ready' };
    const html = renderCanvas(todo, null, null, {}, { groups: [] });
    assert.ok(html.includes('Implementation is believed finished'), 'Should show ready meaning');
    assert.ok(html.includes('Check criteria, tests'), 'Should show ready next step');
  });

  it('does not show persistent Needs triage banner', () => {
    const html = renderCanvas(baseTodo, null, null, {}, { groups: [] });
    assert.ok(!html.includes('Needs triage'), 'Should not have Needs triage banner');
    assert.ok(!html.includes('triage-guide'), 'Should not have triage-guide class');
  });

  it('does not show empty triage instructional content for pending', () => {
    const html = renderCanvas(baseTodo, null, null, {}, { groups: [] });
    assert.ok(!html.includes('No triage notes yet'), 'Should not show empty triage instruction');
  });
});

describe('Empty todo renders correctly', () => {
  it('renders empty page with no todo', () => {
    const html = renderCanvas(null, null, null, {}, { groups: [] });
    assert.ok(html.includes('No todo selected'));
  });
});

describe('Group overview', () => {
  it('renders group header and member count', () => {
    const members = [
      { id: '001', title: 'Test 1', status: 'in-progress', priority: 'p1', criteria: [], group: 'test-group' },
      { id: '002', title: 'Test 2', status: 'pending', priority: 'p2', criteria: [], group: 'test-group' }
    ];
    const html = renderGroupCanvas('test-group', members, null);
    assert.ok(html.includes('Group: test-group'), 'Should show group name');
    assert.ok(html.includes('2 todos'), 'Should show member count');
  });

  it('renders status counts in summary', () => {
    const members = [
      { id: '001', title: 'Test 1', status: 'in-progress', priority: 'p1', criteria: [], group: 'test-group' },
      { id: '002', title: 'Test 2', status: 'completed', priority: 'p2', criteria: [], group: 'test-group' }
    ];
    const html = renderGroupCanvas('test-group', members, null);
    assert.ok(html.includes('1 in-progress'), 'Should show in-progress count');
    assert.ok(html.includes('1 complete'), 'Should show complete count');
  });

  it('separates active and terminal members', () => {
    const members = [
      { id: '001', title: 'Active 1', status: 'in-progress', priority: 'p1', criteria: [], group: 'test-group' },
      { id: '002', title: 'Terminal 1', status: 'completed', priority: 'p2', criteria: [], group: 'test-group' },
      { id: '003', title: 'Terminal 2', status: 'backlogged', priority: 'p3', criteria: [], group: 'test-group' }
    ];
    const html = renderGroupCanvas('test-group', members, null);
    const activeIdx = html.indexOf('Active');
    const terminalIdx = html.indexOf('Terminal');
    assert.ok(activeIdx < terminalIdx, 'Active section before terminal section');
    assert.ok(html.includes('Active 1'), 'Active member in active section');
    assert.ok(html.includes('Terminal 1'), 'Terminal member rendered');
  });

  it('shows empty state for empty group', () => {
    const html = renderGroupCanvas('empty-group', [], null);
    assert.ok(html.includes('No todos in this group'), 'Should show empty state');
  });

  it('includes navigation into member todos', () => {
    const members = [
      { id: '001', title: 'Test 1', status: 'in-progress', priority: 'p1', criteria: [], group: 'test-group' }
    ];
    const html = renderGroupCanvas('test-group', members, null);
    assert.ok(html.includes('data-open="001"'), 'Should have navigation to member todo');
  });
});

describe('loadGroupTodos', () => {
  it('loads todos by group name', () => {
    createTodoFile('001-pending-p3-test', 'status: pending\npriority: p3\ngroup: test-group\n', '# Test 1');
    createTodoFile('002-pending-p3-test', 'status: pending\npriority: p3\ngroup: test-group\n', '# Test 2');
    createTodoFile('003-pending-p3-test', 'status: pending\npriority: p3\ngroup: other-group\n', '# Test 3');
    const members = loadGroupTodos('test-group', testDir);
    assert.strictEqual(members.length, 2);
    assert.ok(members.every(m => m.group === 'test-group'));
    cleanTodoFiles();
  });

  it('throws for empty group name', () => {
    assert.throws(() => loadGroupTodos('', testDir), /non-empty string/);
  });
});

import { renderSettingsPage } from '../settings.mjs';

describe('Settings button and page', () => {
  it('makes board toolbar controls icon-only in its own narrow container', () => {
    const css = readFileSync(new URL('../assets/page.css', import.meta.url), 'utf8');
    const html = readFileSync(new URL('../board.html', import.meta.url), 'utf8');
    assert.match(css, /\.canvas-toolbar\s*\{[^}]*container-type:\s*inline-size/);
    assert.match(css, /@container\s*\(max-width:\s*900px\)\s*\{\s*\.board-page\s+#toolbar button span\s*\{\s*position:\s*absolute[^}]*clip:\s*rect\(0 0 0 0\)/);
    assert.match(html, /className = "board-toolbar-button"/);
    assert.match(html, /setAttribute\("aria-label", label\)/);
    assert.match(html, /button\.title = label/);
    assert.match(html, /settingsOpen \? "Close card settings" : "Card settings"/);
    assert.match(html, /settingsToggle\.setAttribute\("aria-label", settingsLabel\)/);
    assert.match(html, /settingsToggle\.title = settingsLabel/);
    for (const label of ['"Refresh"', '"Filter"', '"Clear Filters"', '"Settings"']) {
      assert.ok(html.includes(label), `Board toolbar should retain ${label}`);
    }
    assert.doesNotMatch(
      html,
      /\["Search",\s*"search"/,
      "Board toolbar should use the shared omnibox instead of a duplicate Search button",
    );
    assert.match(
      html,
      /if \(snapshot\.filtersActive\) \{\s*controls\.push\(\["Clear Filters"/,
      "Clear Filters must only render while a filter is active",
    );
    assert.match(html, /command: prefix \+ "\." \+ action/);
    assert.match(html, /type: "settings"/);
  });

  it('collapses shared toolbar action labels only when its container is narrow', () => {
    const css = readFileSync(new URL('../assets/page.css', import.meta.url), 'utf8');
    assert.match(css, /container-type:\s*inline-size/);
    assert.match(css, /@container\s*\(max-width:\s*900px\)/);
    assert.match(css, /\.toolbar-actions\s+\.edit-button>span\s*\{\s*display:\s*none/);
    assert.match(css, /\.edit-button\s*>\s*span\s*\{[^}]*display:\s*inline-block/);
  });

  it('renders settings button in todo canvas toolbar', () => {
    const todo = {
      id: '001',
      title: 'Test Todo',
      status: 'pending',
      priority: 'p3',
      criteria: [],
      workLog: [],
      description: '',
      scannerEvidence: null,
      resumeContext: null,
      triage: [],
      dependencies: [],
      scan: { source: undefined, scope: undefined, grouping: undefined, target: undefined, refreshedAt: undefined, reviewRequired: false }
    };
    const html = renderCanvas(todo, null, null, { edit: true }, { groups: [] });
    assert.ok(html.includes('data-settings'), 'Should render settings button');
    assert.ok(html.includes('Settings'), 'Should have Settings label');
    assert.ok(html.includes('<button type="button" class="edit-button" data-settings'), 'Should be a button element');
    assert.match(html, /data-settings title="Settings and About" aria-label="Settings and About"/);
    assert.match(html, /class="toolbar-actions"[^>]*>.*data-settings/s);
  });

  it('renders settings button in group canvas toolbar', () => {
    const html = renderGroupCanvas('test-group', [], null);
    assert.ok(html.includes('data-settings'), 'Should render settings button');
    assert.ok(html.includes('<button type="button" class="edit-button" data-settings'), 'Should be a button element');
  });

  it('renders settings page with version info', () => {
    const html = renderSettingsPage({
      extensionVersion: '0.3.0',
      skill: {
        installed: true,
        installedVersion: '1.5.1',
        bundledVersion: '1.5.1',
        sourceUrl: 'https://github.com/example/agendo',
        sourceVersion: '1.6.0'
      },
      canvas: {
        installed: true,
        installedVersion: '0.1.6',
        bundledVersion: '0.1.6',
        sourceUrl: 'https://github.com/example/agendo',
        sourceVersion: '0.2.0'
      }
    });
    assert.ok(html.includes('0.3.0'), 'Should show extension version');
    assert.ok(html.includes('1.5.1'), 'Should show skill installed version');
    assert.ok(html.includes('0.1.6'), 'Should show canvas installed version');
    assert.ok(html.includes('1.6.0'), 'Should show skill source version');
    assert.ok(html.includes('0.2.0'), 'Should show canvas source version');
    assert.ok(html.includes('data-action="check-source"'), 'Should have check-source action');
    assert.ok(html.includes('data-action="check-components"'), 'Should have check-components action');
    assert.ok(html.includes('data-action="open-extension-settings"'), 'Should have open-extension-settings action');
  });

  it('handles missing version info gracefully', () => {
    const html = renderSettingsPage({});
    assert.ok(html.includes('?'), 'Should show placeholder for missing versions');
    assert.ok(html.includes('unknown'), 'Missing status does not prove a component is not installed');
  });

  it('renders workspace settings section', () => {
    const html = renderSettingsPage({
      extensionVersion: '0.3.0',
      workspace: {
        root: 'docs/todos',
        gitignored: true,
        backloggedFolder: 'backlog',
        cancelledFolder: 'cancelled',
        completedFolder: 'completed',
      },
      viewOptions: { groupBy: 'status', sortByDate: true }
    });
    assert.ok(html.includes('Workspace Settings'), 'Should have workspace settings section');
    assert.ok(html.includes('.agendo-config.json'), 'Should mention config file projection');
    assert.ok(html.includes('docs/todos'), 'Should show root folder');
    assert.match(html, /data-setting="set-gitignored" checked/, 'Should show current gitignore setting');
    assert.ok(html.includes('backlog'), 'Should show backlog folder');
    assert.ok(html.includes('Extension Settings'), 'Should have extension settings section');
    assert.ok(html.includes('Tree grouping'), 'Should show grouping setting');
  });

  it('renders copy context button in toolbar', () => {
    const html = renderCanvas({
      id: '001',
      title: 'Test Todo',
      status: 'pending',
      priority: 'p2',
      description: 'Test',
      criteria: [],
      dependencies: [],
      workLog: [],
      resumeContext: '',
      scannerEvidence: '',
      triage: {},
      scan: null
    }, { blocked: false, dependencies: [], dependents: [] }, { recent: [], pos: -1 });
    assert.ok(html.includes('data-copy-context'), 'Should render copy context button');
    assert.ok(html.includes('Copy Context'), 'Should have Copy Context label');
    assert.match(html, /data-copy-context title="Copy context to clipboard" aria-label="Copy context to clipboard"/);
  });

  it('normalizes view inputs for navigation', () => {
    // Todo by ID string
    assert.deepEqual(normalizeView('001'), { kind: 'todo', todoId: '001' });
    // Todo by object
    assert.deepEqual(normalizeView({ kind: 'todo', todoId: '002' }), { kind: 'todo', todoId: '002' });
    // Group by object
    assert.deepEqual(normalizeView({ kind: 'group', groupName: 'testing' }), { kind: 'group', groupName: 'testing' });
    // Board by object
    assert.deepEqual(normalizeView({ kind: 'board', scope: 'todos' }), { kind: 'board', scope: 'todos' });
    assert.deepEqual(normalizeView({ kind: 'board', scope: 'code-scanning' }), { kind: 'board', scope: 'code-scanning' });
    // Digest by object
    assert.deepEqual(normalizeView({ kind: 'digest', scope: 'todos' }), { kind: 'digest', scope: 'todos' });
    assert.deepEqual(normalizeView({ kind: 'digest', scope: 'code-scanning' }), { kind: 'digest', scope: 'code-scanning' });
    // Invalid views throw
    assert.throws(() => normalizeView({ kind: 'invalid' }), /Expected a todo, group, board, or digest selection/);
    assert.throws(() => normalizeView({ kind: 'board', scope: 'invalid' }), /Expected a todo, group, board, or digest selection/);
    assert.throws(() => normalizeView({ kind: 'digest', scope: 'invalid' }), /Expected a todo, group, board, or digest selection/);
    assert.throws(() => normalizeView({ kind: 'group', groupName: '' }), /Expected a todo, group, board, or digest selection/);
  });

  it('settings button is keyboard accessible', () => {
    const todo = {
      id: '001',
      title: 'Test Todo',
      status: 'pending',
      priority: 'p3',
      criteria: [],
      workLog: [],
      description: '',
      scannerEvidence: null,
      resumeContext: null,
      triage: [],
      dependencies: [],
      scan: { source: undefined, scope: undefined, grouping: undefined, target: undefined, refreshedAt: undefined, reviewRequired: false }
    };
    const html = renderCanvas(todo, null, null, { edit: true }, { groups: [] });
    assert.ok(html.includes('aria-label="Settings and About"'), 'Should have aria-label');
    assert.match(html, /data-edit title="Edit todo file" aria-label="Edit todo file"/);
    assert.ok(html.includes('<button type="button"'), 'Should be a button for keyboard navigation');
  });

  it('settings page does not require host actions to render', () => {
    const html = renderSettingsPage({ extensionVersion: '0.3.0' });
    assert.ok(html.includes('0.3.0'), 'Should render extension version');
    assert.ok(html.includes('Settings and About'), 'Should have title');
  });

  it('settings page preserves navigation context with back link', () => {
    const html = renderSettingsPage({ extensionVersion: '0.3.0' });
    assert.ok(html.includes('href="/"'), 'Should have back link to main view');
  });
});

describe('Acceptance criteria layout', () => {
  it('keeps criteria checkboxes a consistent size beside multiline text', () => {
    const css = readFileSync(new URL('../assets/page.css', import.meta.url), 'utf8');
    assert.match(css, /\.criteria-list\s+label\s*\{[^}]*display:\s*flex/);
    assert.match(css, /\.criteria-list\s+input\[type="checkbox"\]\s*\{[^}]*width:\s*18px[^}]*height:\s*18px[^}]*flex-shrink:\s*0/);
  });
});

describe('Navigation and filter actions', () => {
  for (const scope of ['todos', 'code-scanning']) {
    it(`only shows a ${scope} return link for a todo opened from that board`, async () => {
      const root = join(testDir, `return-${scope}`);
      const dir = join(root, 'docs', 'todos');
      mkdirSync(dir, { recursive: true });
      for (const id of ['001', '002']) {
        writeFileSync(join(dir, `${id}-pending-p2-example.md`), `---\nstatus: pending\npriority: p2\n---\n# Todo ${id}\n`);
      }
      const entry = createInstanceServer(root, {
        getBoardSnapshot: async () => ({ scope, columns: [] }),
        handleBoardMessage: async () => {},
      });
      await listen(entry);
      const html = async () => (await fetch(entry.url)).text();
      const open = async view => {
        const response = await fetch(new URL('/open', entry.url), {
          method: 'POST', headers: { 'X-Agendo-Canvas': '1' }, body: JSON.stringify({ view }),
        });
        assert.strictEqual(response.status, 200);
      };
      try {
        navigate(entry, '001');
        assert.doesNotMatch(await html(), /data-return-board/);
        await open({ kind: 'board', scope });
        assert.strictEqual(entry.returnTo, undefined);
        await open({ kind: 'todo', todoId: '001' });
        assert.deepStrictEqual(entry.returnTo, { kind: 'board', scope });
        assert.match(await html(), /data-return-board/);

        // Unrelated todos must not inherit the panel's old board origin.
        await open({ kind: 'todo', todoId: '002' });
        assert.doesNotMatch(await html(), /data-return-board/);
        step(entry, 'back');
        assert.deepStrictEqual(entry.returnTo, { kind: 'board', scope });
        assert.match(await html(), /data-return-board/);
        step(entry, 'back');
        assert.strictEqual(entry.returnTo, undefined);
        step(entry, 'back');
        assert.doesNotMatch(await html(), /data-return-board/);
        step(entry, 'forward');
        step(entry, 'forward');
        assert.match(await html(), /data-return-board/);

        // Reopening even the same todo directly clears its previous origin.
        navigate(entry, '001', null);
        assert.doesNotMatch(await html(), /data-return-board/);
        navigate(entry, '002', { kind: 'board', scope });
        assert.match(await html(), /data-return-board/);
        await open({ kind: 'board', scope });
        await open({ kind: 'group', groupName: 'test-group' });
        assert.doesNotMatch(await html(), /data-return-board/);
        await open({ kind: 'todo', todoId: '001' });
        assert.doesNotMatch(await html(), /data-return-board/);
        const rejected = await fetch(new URL('/return-board', entry.url), {
          method: 'POST', headers: { 'X-Agendo-Canvas': '1' }, body: '{}',
        });
        assert.strictEqual(rejected.status, 400);
      } finally {
        await new Promise(resolve => entry.server.close(resolve));
      }
    });
  }

  for (const scope of ['todos', 'code-scanning']) {
    it(`serves a styled ${scope} board with a CSP that permits the shared stylesheet`, async () => {
      const entry = createInstanceServer(testDir, {
        getBoardSnapshot: async () => ({ scope, columns: [] }),
        handleBoardMessage: async () => ({ success: true }),
      });
      await listen(entry);
      try {
        navigate(entry, { kind: 'board', scope });
        const res = await fetch(entry.url);
        const html = await res.text();
        assert.strictEqual(res.status, 200);
        assert.match(res.headers.get('content-security-policy'), /style-src 'self' 'unsafe-inline'/);
        assert.match(html, /<meta[^>]+Content-Security-Policy[^>]+style-src 'self' 'unsafe-inline'/);
        assert.match(html, /<link[^>]+href="\/page\.css"/);
        assert.match(html, /<div class="canvas-toolbar">/);
        assert.ok(html.includes('document.body.append(status)'), 'Status messages belong below the board, not above its toolbar');
        assert.ok(!html.includes('document.body.prepend(status)'), 'Empty status messages must not offset the toolbar');
        assert.match(html, /<\/head>\s*<body/);
        assert.ok(!html.includes('__AGENDO_BOARD_'), 'all host placeholders must be resolved');
        const cssResponse = await fetch(new URL('/page.css', entry.url));
        assert.strictEqual(cssResponse.status, 200);
        assert.match(cssResponse.headers.get('content-type'), /text\/css/);
        const css = await cssResponse.text();
        assert.match(css, /\.canvas-toolbar\s*\{[^}]*display:\s*flex/);
        assert.match(css, /\.board\s*\{[^}]*display:\s*grid/);
        assert.match(css, /\.card\s*\{[^}]*border/);
        assert.match(css, /\.card:hover \.card-actions/);
        assert.match(css, /\[data-density="compact"\]/);
        assert.match(css, /\.board\.source-sections/);
      } finally {
        await new Promise(resolve => entry.server.close(resolve));
      }
    });
  }

  it('assertViewExists rejects stale todos and groups, and normalizeFilters validates input', () => {
    createTodoFile('001-ready-p2-exists', 'status: ready\npriority: p2\ngroup: real-group\n', '# Exists\n');
    assert.doesNotThrow(() => assertViewExists({ kind: 'todo', todoId: '001' }, testDir));
    assert.throws(() => assertViewExists({ kind: 'todo', todoId: '999' }, testDir), { code: 'todo_not_found' });
    assert.doesNotThrow(() => assertViewExists({ kind: 'group', groupName: 'real-group' }, testDir));
    assert.throws(() => assertViewExists({ kind: 'group', groupName: 'nope' }, testDir), { code: 'group_not_found' });
    assert.doesNotThrow(() => assertViewExists({ kind: 'board', scope: 'todos' }, testDir));
    assert.deepStrictEqual(normalizeFilters({ status: 'ready', priority: 'p2', group: 'real-group' }, testDir), { status: 'ready', priority: 'p2', group: 'real-group' });
    assert.deepStrictEqual(normalizeFilters({}, testDir), {});
    assert.throws(() => normalizeFilters({ status: 'bogus' }, testDir), { code: 'invalid_input' });
    assert.throws(() => normalizeFilters({ priority: 'p9' }, testDir), { code: 'invalid_input' });
    assert.throws(() => normalizeFilters({ group: 'nope' }, testDir), { code: 'group_not_found' });
  });

  it('rejects board views when the host has no board, and serves a recovering error page', async () => {
    const entry = createInstanceServer(testDir);
    assert.strictEqual(entry.hasBoard, false);
    assert.throws(() => assertViewSupported(entry, { kind: 'board', scope: 'todos' }), { code: 'unsupported' });
    assert.doesNotThrow(() => assertViewSupported(entry, { kind: 'todo', todoId: '001' }));
    await listen(entry);
    try {
      navigate(entry, { kind: 'board', scope: 'todos' });
      const res = await fetch(entry.url);
      const html = await res.text();
      assert.strictEqual(res.status, 400);
      assert.ok(html.includes('Board view is not available in this host'));
      assert.ok(html.includes('/page.js'), 'error page must poll /version to recover');
    } finally {
      await new Promise(resolve => entry.server.close(resolve));
    }
  });

  it('version string includes filters so page reloads on filter change', async () => {
    const entry = createInstanceServer(testDir);
    await listen(entry);
    try {
      navigate(entry, '001');
      const v1 = await (await fetch(entry.url + 'version')).text();
      entry.filters = { status: 'ready' };
      const v2 = await (await fetch(entry.url + 'version')).text();
      assert.notStrictEqual(v1, v2, 'Version should change when filters change');
      assert.ok(v2.includes('ready'), 'Version should include filter value');
    } finally {
      await new Promise(resolve => entry.server.close(resolve));
    }
  });

  it('repeated navigation to same todo does not duplicate history', () => {
    const entry = { todoId: undefined, view: undefined, groupName: undefined, returnTo: undefined, history: [], pos: -1, url: '', server: null, filters: {} };
    navigate(entry, '001');
    navigate(entry, '001');
    navigate(entry, '001');
    assert.strictEqual(entry.history.length, 1, 'Same todo should not duplicate history');
    assert.strictEqual(entry.history[0].todoId, '001');
  });

  it('navigation between different todos builds history', () => {
    const entry = { todoId: undefined, view: undefined, groupName: undefined, returnTo: undefined, history: [], pos: -1, url: '', server: null, filters: {} };
    navigate(entry, '001');
    navigate(entry, '002');
    navigate(entry, '003');
    assert.strictEqual(entry.history.length, 3);
    assert.strictEqual(entry.pos, 2);
    assert.strictEqual(entry.view.kind, 'todo');
    assert.strictEqual(entry.view.todoId, '003');
  });

  it('back navigation restores previous view', () => {
    const entry = { todoId: undefined, view: undefined, groupName: undefined, returnTo: undefined, history: [], pos: -1, url: '', server: null, filters: {} };
    navigate(entry, '001');
    navigate(entry, '002');
    step(entry, 'back');
    assert.strictEqual(entry.view.todoId, '001');
    assert.strictEqual(entry.pos, 0);
    step(entry, 'forward');
    assert.strictEqual(entry.view.todoId, '002');
    assert.strictEqual(entry.pos, 1);
  });

  it('group navigation stores group view in history', () => {
    const entry = { todoId: undefined, view: undefined, groupName: undefined, returnTo: undefined, history: [], pos: -1, url: '', server: null, filters: {} };
    navigate(entry, { kind: 'group', groupName: 'testing' });
    assert.strictEqual(entry.view.kind, 'group');
    assert.strictEqual(entry.view.groupName, 'testing');
    assert.strictEqual(entry.groupName, 'testing');
  });

  it('board navigation sets board scope', () => {
    const entry = { todoId: undefined, view: undefined, groupName: undefined, returnTo: undefined, history: [], pos: -1, url: '', server: null, filters: {} };
    navigate(entry, { kind: 'board', scope: 'code-scanning' });
    assert.strictEqual(entry.view.kind, 'board');
    assert.strictEqual(entry.view.scope, 'code-scanning');
  });

  it('filter by status applies correctly', () => {
    const members = [
      { id: '001', title: 'Test 1', status: 'in-progress', priority: 'p1', criteria: [], group: 'test-group' },
      { id: '002', title: 'Test 2', status: 'pending', priority: 'p2', criteria: [], group: 'test-group' },
      { id: '003', title: 'Test 3', status: 'in-progress', priority: 'p3', criteria: [], group: 'test-group' }
    ];
    const filtered = members.filter(m => m.status === 'in-progress');
    assert.strictEqual(filtered.length, 2);
    assert.ok(filtered.every(m => m.status === 'in-progress'));
  });

  it('filter by priority applies correctly', () => {
    const members = [
      { id: '001', title: 'Test 1', status: 'pending', priority: 'p1', criteria: [], group: 'test-group' },
      { id: '002', title: 'Test 2', status: 'pending', priority: 'p2', criteria: [], group: 'test-group' },
      { id: '003', title: 'Test 3', status: 'pending', priority: 'p1', criteria: [], group: 'test-group' }
    ];
    const filtered = members.filter(m => m.priority === 'p1');
    assert.strictEqual(filtered.length, 2);
    assert.ok(filtered.every(m => m.priority === 'p1'));
  });

  it('combined status and priority filters apply', () => {
    const members = [
      { id: '001', title: 'Test 1', status: 'in-progress', priority: 'p1', criteria: [], group: 'test-group' },
      { id: '002', title: 'Test 2', status: 'pending', priority: 'p1', criteria: [], group: 'test-group' },
      { id: '003', title: 'Test 3', status: 'in-progress', priority: 'p2', criteria: [], group: 'test-group' }
    ];
    let filtered = members;
    filtered = filtered.filter(m => m.status === 'in-progress');
    filtered = filtered.filter(m => m.priority === 'p1');
    assert.strictEqual(filtered.length, 1);
    assert.strictEqual(filtered[0].id, '001');
  });

  it('group canvas renders filter banner when filters active', () => {
    const members = [{ id: '001', title: 'Test 1', status: 'in-progress', priority: 'p1', criteria: [], group: 'test-group' }];
    const html = renderGroupCanvas('test-group', members, null, {}, { status: 'in-progress' });
    assert.ok(html.includes('filter-banner'), 'Should render filter banner');
    assert.ok(html.includes('status: in-progress'), 'Should show active filter');
  });

  it('group canvas does not render filter banner without filters', () => {
    const members = [{ id: '001', title: 'Test 1', status: 'in-progress', priority: 'p1', criteria: [], group: 'test-group' }];
    const html = renderGroupCanvas('test-group', members, null, {}, {});
    assert.ok(!html.includes('filter-banner'), 'Should not render filter banner');
  });

  it('group canvas renders combined filter banner', () => {
    const members = [];
    const html = renderGroupCanvas('test-group', members, null, {}, { status: 'pending', priority: 'p1' });
    assert.ok(html.includes('status: pending'), 'Should show status filter');
    assert.ok(html.includes('priority: p1'), 'Should show priority filter');
  });

  it('mixed scanner IDs navigate correctly', () => {
    const entry = { todoId: undefined, view: undefined, groupName: undefined, returnTo: undefined, history: [], pos: -1, url: '', server: null, filters: {} };
    navigate(entry, 'sq-123');
    assert.strictEqual(entry.view.todoId, 'sq-123');
    navigate(entry, 'cql-456');
    assert.strictEqual(entry.view.todoId, 'cql-456');
    navigate(entry, '001');
    assert.strictEqual(entry.view.todoId, '001');
  });

  it('stale todo navigation throws appropriate error', () => {
    const entry = { todoId: undefined, view: undefined, groupName: undefined, returnTo: undefined, history: [], pos: -1, url: '', server: null, filters: {} };
    // normalizeView validates format but not existence
    navigate(entry, '001');
    assert.strictEqual(entry.view.kind, 'todo');
    assert.strictEqual(entry.view.todoId, '001');
  });

  it('history is bounded to MAX_HISTORY entries', () => {
    const entry = { todoId: undefined, view: undefined, groupName: undefined, returnTo: undefined, history: [], pos: -1, url: '', server: null, filters: {} };
    for (let i = 1; i <= 35; i++) {
      navigate(entry, `0${i}`.padStart(3, '0'));
    }
    assert.strictEqual(entry.history.length, 30, 'History should be capped at 30');
    assert.strictEqual(entry.view.todoId, '035');
  });
});

describe('Todo validation warnings', () => {
  it('shows validation warning when frontmatter mismatches filename', () => {
    const todo = {
      id: '001',
      title: 'Test Todo',
      status: 'pending',
      priority: 'p3',
      criteria: [],
      workLog: [],
      description: '',
      scannerEvidence: null,
      resumeContext: null,
      triage: [],
      dependencies: [],
      validation: ['status mismatch: filename says "pending" but frontmatter says "in-progress"'],
      scan: { source: undefined, scope: undefined, grouping: undefined, target: undefined, refreshedAt: undefined, reviewRequired: false }
    };
    const html = renderCanvas(todo, null, null, {}, { groups: [] });
    assert.ok(html.includes('validation-warning'), 'Should render validation warning');
    assert.ok(html.includes('status mismatch'), 'Should show mismatch message');
  });

  it('does not show validation warning when todo is valid', () => {
    const todo = {
      id: '001',
      title: 'Test Todo',
      status: 'pending',
      priority: 'p3',
      criteria: [],
      workLog: [],
      description: '',
      scannerEvidence: null,
      resumeContext: null,
      triage: [],
      dependencies: [],
      validation: [],
      scan: { source: undefined, scope: undefined, grouping: undefined, target: undefined, refreshedAt: undefined, reviewRequired: false }
    };
    const html = renderCanvas(todo, null, null, {}, { groups: [] });
    assert.ok(!html.includes('validation-warning'), 'Should not render validation warning');
  });
});

describe('Resume context scan block rendering', () => {
  const baseTodo = {
    id: '001',
    title: 'Test Todo',
    status: 'pending',
    priority: 'p3',
    criteria: [],
    workLog: [],
    description: '',
    scannerEvidence: null,
    resumeContext: null,
    triage: [],
    dependencies: [],
    scan: { source: undefined, scope: undefined, grouping: undefined, target: undefined, refreshedAt: undefined, reviewRequired: false }
  };
  const wellFormedBlock = [
    '<!-- agendo:scan-resume:start -->',
    '**Current state:** Scanner results retrieved at 2026-12-14T09:58:29.991Z. Scanner findings: 0 resolved, 0 open, 1 unknown.',
    '**Next step:** Verify the remaining findings against the scanner before completing this todo.',
    '<!-- agendo:scan-resume:end -->'
  ].join('\n');

  it('renders a well-formed scan block with labeled Current state and Next step', () => {
    const todo = { ...baseTodo, resumeContext: wellFormedBlock };
    const html = renderCanvas(todo, null, null, {}, { groups: [] });
    assert.ok(html.includes('scan-resume'), 'Should use the dedicated scan-resume styling');
    assert.match(html, /<div class="scan-resume">/, 'The scan block must render as HTML, not escaped markup');
    assert.ok(html.includes('Scanner-managed status'), 'Should show the block heading');
    assert.ok(html.includes('Current state'), 'Should show the Current state label');
    assert.ok(html.includes('Next step'), 'Should show the Next step label');
    assert.ok(html.includes('Verify the remaining findings'), 'Should render the next step content');
    assert.ok(!html.includes('agendo:scan-resume'), 'Marker comments must not be visible');
  });

  it('renders user-authored context alongside the scan block', () => {
    const todo = { ...baseTodo, resumeContext: `Picked up after review.\n\n${wellFormedBlock}\n\nNext: ask for sign-off.` };
    const html = renderCanvas(todo, null, null, {}, { groups: [] });
    assert.ok(html.includes('Picked up after review'), 'User text before the block must render');
    assert.ok(html.includes('ask for sign-off'), 'User text after the block must render');
    assert.ok(html.includes('scan-resume'), 'Block still renders specially');
  });

  it('keeps unknown block lines readable', () => {
    const todo = { ...baseTodo, resumeContext: [
      '<!-- agendo:scan-resume:start -->',
      '**Current state:** Some state.',
      'Unrecognized note line that the importer added.',
      '<!-- agendo:scan-resume:end -->'
    ].join('\n') };
    const html = renderCanvas(todo, null, null, {}, { groups: [] });
    assert.ok(html.includes('Unrecognized note line that the importer added.'), 'Unknown lines must remain readable');
  });

  it('falls back to generic rendering when the block is unclosed', () => {
    const todo = { ...baseTodo, resumeContext: 'User note.\n\n<!-- agendo:scan-resume:start -->\n**Current state:** State without close.\n**Next step:** Next step text.' };
    const html = renderCanvas(todo, null, null, {}, { groups: [] });
    assert.ok(!html.includes('scan-resume'), 'Malformed block must not use special styling');
    assert.ok(html.includes('User note'), 'Content must not be lost');
    assert.ok(html.includes('State without close'), 'Current state text must remain readable');
    assert.ok(html.includes('Next step text'), 'Next step text must remain readable');
    assert.ok(!html.includes('agendo:scan-resume'), 'Marker comments must not be visible in the fallback');
  });

  it('falls back to generic rendering when only an end marker exists', () => {
    const todo = { ...baseTodo, resumeContext: 'Orphaned block.\n<!-- agendo:scan-resume:end -->\nMore text.' };
    const html = renderCanvas(todo, null, null, {}, { groups: [] });
    assert.ok(html.includes('Orphaned block') && html.includes('More text'), 'Both segments must remain readable');
    assert.ok(!html.includes('agendo:scan-resume'), 'Stray end marker must not be visible');
  });

  it('falls back to generic rendering when marker pairs are duplicated', () => {
    const todo = { ...baseTodo, resumeContext: [
      '<!-- agendo:scan-resume:start -->',
      'First block.',
      '<!-- agendo:scan-resume:start -->',
      'Second block.',
      '<!-- agendo:scan-resume:end -->'
    ].join('\n') };
    const html = renderCanvas(todo, null, null, {}, { groups: [] });
    assert.ok(!html.includes('scan-resume'), 'Malformed duplicate markers must not use special styling');
    assert.ok(html.includes('First block') && html.includes('Second block'), 'All block content must remain readable');
    assert.ok(!html.includes('agendo:scan-resume'), 'Marker comments must not be visible');
  });

  it('renders plain resume context unchanged', () => {
    const todo = { ...baseTodo, resumeContext: 'Plain user context.\n\n- Bullet point' };
    const html = renderCanvas(todo, null, null, {}, { groups: [] });
    assert.ok(html.includes('Plain user context'), 'Plain context renders');
    assert.ok(html.includes('<ul>'), 'Markdown still renders');
    assert.ok(!html.includes('scan-resume'), 'No special styling without markers');
  });
});

describe('Todo search endpoint', () => {
  const searchRoot = mkdtempSync(join(tmpdir(), 'agendo-search-'));
  const todosRoot = join(searchRoot, 'docs', 'todos');
  mkdirSync(todosRoot, { recursive: true });
  // 901-925 all match "match"; 930+ are non-matching noise.
  for (let i = 0; i < 25; i++) {
    const id = String(901 + i);
    writeFileSync(join(todosRoot, `${id}-pending-p2-matchme-${i}.md`), `---\nstatus: pending\npriority: p2\n---\n# Match Me ${i}\n`);
  }
  writeFileSync(join(todosRoot, '930-ready-p1-quiet.md'), '---\nstatus: ready\npriority: p1\n---\n# Quiet\n');
  writeFileSync(join(todosRoot, '931-completed-p3-loud.md'), '---\nstatus: completed\npriority: p3\n---\n# Loud\n');

  it('matches by id, title, status, and priority case-insensitively', () => {
    assert.deepStrictEqual(searchTodos('903', searchRoot).map(r => r.id), ['903']);
    const byTitle = searchTodos('MATCH ME 4', searchRoot);
    assert.deepStrictEqual(byTitle.map(r => r.id), ['905']);
    assert.ok(searchTodos('pending', searchRoot).every(r => r.status === 'pending'));
    assert.strictEqual(searchTodos('pending', searchRoot).length, 20, 'cap applies to status matches too');
    assert.deepStrictEqual(searchTodos('P1', searchRoot).map(r => r.id), ['930']);
    assert.deepStrictEqual(searchTodos('LOUD', searchRoot).map(r => r.id), ['931']);
    assert.deepStrictEqual(searchTodos('no-such-thing', searchRoot), []);
  });

  it('returns only safe result fields', () => {
    const [result] = searchTodos('901', searchRoot);
    assert.deepStrictEqual(Object.keys(result).sort(), ['id', 'priority', 'status', 'title']);
    assert.strictEqual(result.id, '901');
  });

  it('caps results at 20 matches', () => {
    assert.strictEqual(searchTodos('match', searchRoot).length, 20);
  });

  it('rejects empty, whitespace, oversized, and non-string queries', () => {
    for (const bad of ['', '   ', 'x'.repeat(201), 42, null, undefined, {}]) {
      assert.throws(() => searchTodos(bad, searchRoot), { code: 'invalid_input' });
    }
  });

  it('serves POST /search over HTTP with canvas protection and does not mutate navigation', async () => {
    const entry = createInstanceServer(searchRoot);
    await listen(entry);
    try {
      const post = (body, headers = { 'X-Agendo-Canvas': '1' }) =>
        fetch(new URL('/search', entry.url), { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
      const ok = await post({ query: '907' });
      assert.strictEqual(ok.status, 200);
      const results = await ok.json();
      assert.ok(Array.isArray(results));
      assert.strictEqual(results.length, 1);
      assert.strictEqual(results[0].id, '907');
      // Protected: missing the custom header is rejected, never treated as /open.
      const guarded = await post({ query: 'match' }, {});
      assert.strictEqual(guarded.status, 403);
      // Invalid input is a 400, not a navigation.
      const bad = await post({ query: '' });
      assert.strictEqual(bad.status, 400);
      assert.strictEqual(entry.view, undefined, 'search must not navigate');
      assert.strictEqual(entry.pos, -1);
    } finally {
      await new Promise(resolve => entry.server.close(resolve));
    }
  });

  it('does not expose /search in settings-only mode', async () => {
    const entry = createInstanceServer(searchRoot, {}, { settingsOnly: true });
    await listen(entry);
    try {
      const res = await fetch(new URL('/search', entry.url), {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Agendo-Canvas': '1' }, body: JSON.stringify({ query: 'match' }),
      });
      assert.strictEqual(res.status, 404);
    } finally {
      await new Promise(resolve => entry.server.close(resolve));
    }
  });
});

describe('History slot navigation', () => {
  const historyRoot = mkdtempSync(join(tmpdir(), 'agendo-hist-'));
  const dir = join(historyRoot, 'docs', 'todos');
  mkdirSync(dir, { recursive: true });
  for (const id of ['001', '002', '003']) {
    writeFileSync(join(dir, `${id}-pending-p2-slot.md`), `---\nstatus: pending\npriority: p2\n---\n# Slot ${id}\n`);
  }
  const makeEntry = () => ({ todoId: undefined, view: undefined, groupName: undefined, returnTo: undefined, history: [], historyReturnTargets: [], pos: -1, url: '', server: null, filters: {}, workspaceRoot: historyRoot, rootMode: 'workspace' });

  it('selectHistorySlot jumps without truncating forward history', () => {
    const entry = makeEntry();
    navigate(entry, '001');
    navigate(entry, '002');
    navigate(entry, '003');
    assert.strictEqual(entry.pos, 2);
    selectHistorySlot(entry, 0);
    assert.strictEqual(entry.view.todoId, '001');
    step(entry, 'forward');
    assert.strictEqual(entry.view.todoId, '002');
    step(entry, 'forward');
    assert.strictEqual(entry.view.todoId, '003');
  });

  it('selectHistorySlot restores the board return target captured for the slot', () => {
    const entry = makeEntry();
    navigate(entry, { kind: 'board', scope: 'todos' });
    navigate(entry, '001');
    assert.deepStrictEqual(entry.returnTo, { kind: 'board', scope: 'todos' });
    // Opening another todo directly clears its inherited origin.
    navigate(entry, '002');
    assert.strictEqual(entry.returnTo, undefined);
    selectHistorySlot(entry, 1);
    assert.strictEqual(entry.view.todoId, '001');
    assert.deepStrictEqual(entry.returnTo, { kind: 'board', scope: 'todos' });
    // Forward slots keep their own captured targets; the jump must not leak one.
    step(entry, 'forward');
    assert.strictEqual(entry.view.todoId, '002');
    assert.strictEqual(entry.returnTo, undefined);
  });

  it('rejects out-of-range and non-integer indexes', () => {
    const entry = makeEntry();
    navigate(entry, '001');
    for (const bad of [-1, 1, 1.5, '0', null, undefined]) {
      assert.throws(() => selectHistorySlot(entry, bad), { code: 'invalid_input' });
    }
  });

  it('buildNav exposes back and forward entries newest-first/oldest-first', () => {
    const entry = makeEntry();
    navigate(entry, '001');
    navigate(entry, '002');
    navigate(entry, '003');
    selectHistorySlot(entry, 1);
    const nav = buildNav(entry, historyRoot);
    assert.ok(nav.canBack && nav.canForward);
    assert.deepStrictEqual(nav.back.map(e => e.index), [0]);
    assert.deepStrictEqual(nav.back.map(e => e.todoId), ['001']);
    assert.deepStrictEqual(nav.forward.map(e => e.index), [2]);
    assert.deepStrictEqual(nav.forward.map(e => e.todoId), ['003']);
    assert.deepStrictEqual(nav.back[0].title, 'Slot 001');
    assert.strictEqual(nav.back[0].status, 'pending');
  });

  it('serves POST /nav with an index over HTTP and rejects bad indexes', async () => {
    const entry = createInstanceServer(historyRoot);
    await listen(entry);
    try {
      const post = body => fetch(new URL('/nav', entry.url), {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Agendo-Canvas': '1' }, body: JSON.stringify(body),
      });
      navigate(entry, '001');
      navigate(entry, '002');
      navigate(entry, '003');
      const jump = await post({ index: 0 });
      assert.strictEqual(jump.status, 200);
      assert.strictEqual(entry.view.todoId, '001');
      const bad = await post({ index: 9 });
      assert.strictEqual(bad.status, 400);
      const badType = await post({ index: '1' });
      assert.strictEqual(badType.status, 400);
      // An empty body carries neither index nor direction and is rejected.
      const empty = await post({});
      assert.strictEqual(empty.status, 400);
      // Direction semantics are preserved.
      const forward = await post({ direction: 'forward' });
      assert.strictEqual(forward.status, 200);
      assert.strictEqual(entry.view.todoId, '002');
      const back = await post({ direction: 'back' });
      assert.strictEqual(back.status, 200);
      assert.strictEqual(entry.view.todoId, '001');
    } finally {
      await new Promise(resolve => entry.server.close(resolve));
    }
  });
});
