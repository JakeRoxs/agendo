import { escapeHtml } from './markdown.mjs';

const VIEW_MODES = [
  ['default', 'VS Code default'], ['editor', 'Source editor'], ['preview', 'Markdown preview'],
  ['previewEditor', 'Markdown editor preview'], ['canvas', 'Work-session canvas'],
];
const STATUSES = [
  ['backlogged', 'Backlogged'], ['pending', 'Pending'], ['ready', 'Ready'],
  ['in-progress', 'In progress'], ['completed', 'Completed'], ['cancelled', 'Cancelled'],
];

function selectSetting(label, action, value, options) {
  const optionMarkup = options.map(([key, title]) => {
    const selected = key === value ? ' selected' : '';
    return `<option value="${escapeHtml(key)}"${selected}>${escapeHtml(title)}</option>`;
  }).join('');
  return `<label class="settings-control"><span>${escapeHtml(label)}</span>
    <select data-setting="${action}">${optionMarkup}</select></label>`;
}

function checkboxSetting(label, action, value, attributes = '') {
  return `<label class="settings-checkbox"><input type="checkbox" data-setting="${action}"${value ? ' checked' : ''}${attributes}> <span>${escapeHtml(label)}</span></label>`;
}

function textSetting(label, action, value, hint = '') {
  return `<form class="settings-input-form" data-setting="${action}">
    <label for="${action}">${escapeHtml(label)}</label>
    <div class="settings-input-row"><input id="${action}" name="value" type="text" value="${escapeHtml(value ?? '')}"${hint ? ` aria-describedby="${action}-hint"` : ''}><button type="submit" aria-label="Save ${escapeHtml(label)}">Save</button></div>
    ${hint ? `<p class="settings-hint" id="${action}-hint">${escapeHtml(hint)}</p>` : ''}
  </form>`;
}

function boardSettings(boards) {
  if (!Array.isArray(boards) || !boards.length) return '';
  return `<section class="settings-section" aria-labelledby="board-columns-heading">
    <h2 id="board-columns-heading">Board Column Visibility</h2>
    <p class="settings-hint">Checked columns are visible. These preferences are saved separately for each board in this workspace. Other filters and “hide empty columns” still apply.</p>
    <div class="settings-board-columns">${boards.filter(board => ['todos', 'code-scanning'].includes(board.scope)).map(board => {
      const hidden = new Set(board.hiddenStatuses ?? []);
      return `<fieldset><legend>${board.scope === 'todos' ? 'Todos board' : 'Code-scanning board'}</legend>
        ${STATUSES.map(([status, label]) => checkboxSetting(label, 'set-board-status-visibility', !hidden.has(status), ` data-scope="${board.scope}" data-status="${status}"`)).join('')}
      </fieldset>`;
    }).join('')}</div>
  </section>`;
}

/**
 * One component (skill or canvas) in the settings page. Status comes from the
 * normalized server contract: `known` gates explicit unknown state, and the
 * availability flags drive the bundled/source update actions without any
 * client-side version comparison. The summary line states the overall status
 * in human-readable form; the list below keeps the version details.
 */
function componentSection(name, title, status) {
  const known = Boolean(status) && status.known !== false;
  const installed = status?.installed === true;
  let installedText = 'unknown';
  if (known && installed) installedText = `v${status.installedVersion ?? '?'}`;
  else if (known) installedText = 'not installed';
  const bundledText = status?.bundledVersion ? `v${status.bundledVersion}` : '?';
  const sourceText = status?.sourceVersion ? `v${status.sourceVersion}` : 'not checked';
  const sourceUrl = status?.sourceUrl || 'not configured';
  const sourceError = status?.sourceError || '';

  const actions = componentActions(name, status);

  return `<section class="settings-component">
    <h3>${escapeHtml(title)}</h3>
    <p class="settings-hint">${escapeHtml(componentStatusText(status))}</p>
    <dl>
      <dt>Installed</dt><dd>${escapeHtml(installedText)}</dd>
      <dt>Bundled (in extension)</dt><dd>${escapeHtml(bundledText)}</dd>
      <dt>Configured source</dt><dd>${escapeHtml(sourceUrl)}</dd>
      <dt>Source version</dt><dd>${escapeHtml(sourceText)}${sourceError ? ` — ${escapeHtml(sourceError)}` : ''}</dd>
    </dl>
    <div class="settings-actions">${actions.join('')}</div>
  </section>`;
}

/**
 * Human-readable status summary derived only from the server's normalized
 * flags — never a client-side version comparison. Distinguishes unknown,
 * bundled update available, source update available, up to date, and not
 * installed; the configured-source state is left to the detail list.
 */
function componentStatusText(status) {
  if (!status || status.known === false) {
    return 'Update status unknown. Check for updates to refresh.';
  }
  if (status.bundledUpdateAvailable) {
    return `Update available: bundled v${status.bundledVersion} is newer than installed v${status.installedVersion}.`;
  }
  if (status.sourceUpdateAvailable) {
    return `Update available from your configured source: v${status.sourceVersion ?? '?'}.`;
  }
  if (status.installed === true) {
    let sourceStatus = ' No update source is configured.';
    if (status.sourceUrl && status.sourceError) sourceStatus = ' The configured source could not be checked.';
    else if (status.sourceUrl && status.sourceVersion) sourceStatus = ' No newer checked source version is available.';
    else if (status.sourceUrl) sourceStatus = ' The configured source has not been checked.';
    return `Bundled version is current — installed v${status.installedVersion ?? '?'}.${sourceStatus}`;
  }
  return 'Not installed.';
}

function componentActions(name, status) {
  const actions = [`<a href="#" data-action="check-source" data-component="${name}">Check for updates</a>`];
  const installed = status?.installed === true;
  if (status?.bundledVersion) {
    const version = ` v${status.bundledVersion}`;
    let label;
    if (status.bundledUpdateAvailable) label = `Update to bundled${version}`;
    else if (installed) label = `Reinstall bundled${version}`;
    else label = `Install bundled${version}`;
    actions.push(`<a href="#" data-action="install-bundled" data-component="${name}">${label}</a>`);
  }
  if (status?.sourceUrl || status?.sourceUpdateAvailable) {
    let label;
    if (status.sourceUpdateAvailable) label = `Update from source v${status.sourceVersion ?? '?'}`;
    else if (installed) label = 'Reinstall from source';
    else label = 'Install from source';
    actions.push(`<a href="#" data-action="install-source" data-component="${name}">${label}</a>`);
  }
  return actions;
}

export function renderSettingsPage(info) {
  const extVersion = info.extensionVersion || '?';
  const settingsOnly = info.settingsOnly === true;

  const preferences = info.viewOptions ?? {};
  const defaults = info.defaults ?? {};
  const ws = info.workspace || {};
  const mcpResultFormatControl = defaults.mcpResultFormat === 'toon' || defaults.mcpResultFormat === 'json' ? `
    ${selectSetting('MCP result format', 'set-mcp-result-format', defaults.mcpResultFormat, [['toon', 'TOON'], ['json', 'JSON']])}
    <p class="settings-hint">Restart the Agendo MCP server in your client to apply changes. This does not change Ask Agent evidence packets.</p>` : '';

  const viewOptionControls = settingsOnly ? '' : `
    ${selectSetting('Open todos using', 'set-view-mode', preferences.viewMode ?? 'default', VIEW_MODES)}
    ${selectSetting('Tree grouping', 'set-group-by', preferences.groupBy ?? 'status', [['status', 'Status'], ['priority', 'Priority'], ['group', 'Group'], ['none', 'None (flat)']])}
    ${checkboxSetting('Sort Todos by last modified date', 'set-sort-by-date', preferences.sortByDate)}
    ${checkboxSetting('Sort Code Scanning by last modified date', 'set-code-scanning-sort-by-date', preferences.codeScanningSortByDate)}
    ${checkboxSetting('Show dependency nodes in the tree', 'set-show-dependency-nodes', preferences.showDependencyNodes)}
    ${checkboxSetting('Enable criteria-change settings', 'set-criteria-changes-enabled', preferences.criteriaChangesEnabled)}
    ${checkboxSetting('Enable session capture, recap, and archiving', 'set-sessions-enabled', preferences.sessionsEnabled ?? true)}
    ${checkboxSetting('Enable MCP VS Code diagnostics tool', 'set-mcp-problems-enabled', preferences.mcpProblemsEnabled ?? true)}
    ${checkboxSetting('Notify about bundled Skill and Canvas updates in this workspace', 'set-skill-update-check', preferences.skillUpdateCheck ?? true)}
    ${textSetting('Skill update source', 'set-skill-update-source', preferences.skillUpdateSource ?? info.skill?.sourceUrl ?? '', 'HTTPS base URL; changing it does not check or install updates')}
    ${textSetting('Canvas update source', 'set-canvas-update-source', preferences.canvasUpdateSource ?? info.canvas?.sourceUrl ?? '', 'HTTPS base URL; changing it does not check or install updates')}`;

  const workspaceSection = settingsOnly ? '' : `
      <section class="settings-section" id="workspace-settings">
        <h2>Workspace Settings</h2>
        <p class="settings-hint">Project configuration is projected to <code>.agendo-config.json</code> for agent visibility. Changing folder paths selects a location; it does not move existing todo files.</p>
        ${textSetting('Root folder', 'set-root', ws.root ?? 'docs/todos', 'Path relative to the workspace, for example docs/todos')}
        ${checkboxSetting('Gitignore todo files', 'set-gitignored', ws.gitignored ?? true)}
        ${textSetting('Backlogged folder', 'set-backlogged-folder', ws.backloggedFolder ?? 'backlogged', 'Single subfolder name under the todos root')}
        ${textSetting('Cancelled folder', 'set-cancelled-folder', ws.cancelledFolder ?? 'cancelled', 'Single subfolder name under the todos root')}
        ${textSetting('Completed folder', 'set-completed-folder', ws.completedFolder ?? 'completed', 'Single subfolder name under the todos root')}
        <h3>Code-scanning connection</h3>
        <p class="settings-hint">Stored in VS Code workspace settings, not the agent config projection. Tokens remain in VS Code SecretStorage and are never shown here.</p>
        ${textSetting('SonarQube URL', 'set-sonarqube-url', ws.sonarQubeUrl, 'HTTPS server URL; leave empty when not configured')}
        ${textSetting('SonarQube project key', 'set-sonarqube-project-key', ws.sonarQubeProjectKey)}
      </section>`;

  const workspaceLinks = settingsOnly
    ? '<li><a href="#" data-action="open-tree">Open Todos tree view</a></li>'
    : `<li><a href="#" data-action="open-board" data-scope="todos">Open Todos board</a></li>
           <li><a href="#" data-action="open-board" data-scope="code-scanning">Open Code-scanning board</a></li>
           <li><a href="#" data-action="open-tree">Open Todos tree view</a></li>`;

  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Settings</title>
  <link rel="stylesheet" href="/page.css"></head>
  <body class="settings-page">
    <main>
      ${settingsOnly ? '' : '<div class="canvas-toolbar"><a href="/" class="edit-button" data-back title="Back" aria-label="Back">← Back</a></div>'}
      <h1>Settings and About</h1>
      <nav class="settings-jump-links" aria-label="Settings sections">
        ${settingsOnly ? '' : '<a href="#workspace-settings">Workspace</a>'}
        <a href="#extension-preferences">Extension preferences</a>
        <a href="#user-defaults">User defaults</a>
        <a href="#components">Components</a>
        ${!settingsOnly && Array.isArray(info.boards) && info.boards.length ? '<a href="#board-columns-heading">Board columns</a>' : ''}
      </nav>
      <p class="settings-status" id="status-message" role="status" aria-live="polite"></p>

      ${workspaceSection}

      <section class="settings-section" id="extension-preferences">
        <h2>Extension Settings</h2>
        <p class="settings-hint">${settingsOnly
          ? 'Personal display and workflow preferences, separate from the agent-visible project configuration.'
          : 'Personal display and workflow preferences, separate from the agent-visible project configuration. Workspace-scoped values below apply to this workspace.'}</p>
        <dl>
          <dt>Agendo version</dt><dd>${escapeHtml(extVersion)}</dd>
        </dl>
        ${viewOptionControls}
        <a href="#" data-action="open-extension-settings" class="settings-link">Open VS Code extension settings</a>
      </section>

      <section class="settings-section" id="user-defaults">
        <h2>User Defaults</h2>
        <p class="settings-hint">Saved to your global VS Code user settings. Existing workspace overrides take precedence, so changing a default may not change the current workspace.</p>
        ${textSetting('Default root folder', 'set-default-root', defaults.root ?? 'docs/todos')}
        ${selectSetting('Default priority', 'set-default-priority', defaults.priority ?? 'p3', [['p1', 'P1 — Critical'], ['p2', 'P2 — Important'], ['p3', 'P3 — Nice-to-have']])}
        ${selectSetting('Default todo view', 'set-default-preview', defaults.viewMode ?? 'default', VIEW_MODES)}
        ${checkboxSetting('Default: notify about bundled Skill and Canvas updates', 'set-default-update-check', defaults.skillUpdateCheck ?? true)}
        ${checkboxSetting('Show Ask Agent panel', 'set-show-ask-agent', defaults.showAskAgent ?? true)}
        ${mcpResultFormatControl}
      </section>

      ${settingsOnly ? '' : boardSettings(info.boards)}

      <section class="settings-section">
        <h2>Views</h2>
        <ul>
          ${workspaceLinks}
        </ul>
      </section>

      <section class="settings-section" id="components">
        <h2>Components</h2>
        <a href="#" data-action="check-components" class="settings-link">Check Skill and Canvas for updates</a>
        ${componentSection('skill', 'Skill', info.skill)}
        ${componentSection('canvas', 'Canvas', info.canvas)}
      </section>
    </main>
    <script src="/settings.js"></script>
  </body></html>`;
}
