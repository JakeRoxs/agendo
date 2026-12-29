import { escapeHtml } from './markdown.mjs';

const VIEW_MODES = [
  ['default', 'VS Code default'], ['editor', 'Source editor'], ['preview', 'Markdown preview'],
  ['previewEditor', 'Markdown editor preview'], ['canvas', 'Work-session canvas'],
];
const STATUSES = [
  ['backlogged', 'Backlogged'], ['pending', 'Pending'], ['ready', 'Ready'],
  ['in-progress', 'In progress'], ['completed', 'Completed'], ['cancelled', 'Cancelled'],
];

/**
 * Hand-mirrored scope metadata for the settings this page renders. The canvas
 * cannot import TypeScript, so `src/todos/settingsCatalog.ts` is the source of
 * truth; `src/test/settingsCatalogParity.test.ts` extracts this table and
 * asserts every key/scope pair still matches the catalog. `requirementsFor`
 * mirrors the catalog's scope-to-requirement derivation so availability
 * decisions agree on both surfaces.
 */
const SETTING_SCOPE_MIRROR = [
  { action: 'set-view-mode', key: 'agendo.viewMode', scope: 'window', label: 'Open todos using' },
  { action: 'set-group-by', key: 'agendo.groupBy', scope: 'window', label: 'Tree grouping' },
  { action: 'set-sort-by-date', key: 'agendo.sortByDate', scope: 'window', label: 'Sort Todos by last modified date' },
  { action: 'set-code-scanning-sort-by-date', key: 'agendo.codeScanning.sortByDate', scope: 'window', label: 'Sort Code Scanning by last modified date' },
  { action: 'set-show-dependency-nodes', key: 'agendo.showDependencyNodes', scope: 'window', label: 'Show dependency nodes in the tree' },
  { action: 'set-criteria-changes-enabled', key: 'agendo.criteriaChanges.enabled', scope: 'window', label: 'Enable criteria-change settings' },
  { action: 'set-sessions-enabled', key: 'agendo.sessions.enabled', scope: 'window', label: 'Enable session capture, recap, and archiving' },
  { action: 'set-mcp-problems-enabled', key: 'agendo.mcp.problems.enabled', scope: 'window', label: 'Enable MCP VS Code diagnostics tool' },
  { action: 'set-skill-update-check', key: 'agendo.skillUpdateCheck', scope: 'window', label: 'Notify about bundled Skill and Canvas updates' },
  { action: 'set-skill-update-source', key: 'agendo.skillUpdateSource', scope: 'window', label: 'Skill update source' },
  { action: 'set-canvas-update-source', key: 'agendo.canvasUpdateSource', scope: 'window', label: 'Canvas update source' },
  { action: 'set-section-order', key: 'agendo.canvas.sectionOrder', scope: 'window', label: 'Canvas section order' },
  { action: 'set-root', key: 'agendo.root', scope: 'window', label: 'Root folder' },
  { action: 'set-gitignored', key: 'agendo.gitignoreTodos', scope: 'window', label: 'Gitignore todo files' },
  { action: 'set-backlogged-folder', key: 'agendo.backloggedFolder', scope: 'window', label: 'Backlogged folder' },
  { action: 'set-cancelled-folder', key: 'agendo.cancelledFolder', scope: 'window', label: 'Cancelled folder' },
  { action: 'set-completed-folder', key: 'agendo.completedFolder', scope: 'window', label: 'Completed folder' },
  { action: 'set-sonarqube-url', key: 'agendo.codeScanning.sonarqube.url', scope: 'window', label: 'SonarQube URL' },
  { action: 'set-sonarqube-project-key', key: 'agendo.codeScanning.sonarqube.projectKey', scope: 'window', label: 'SonarQube project key' },
  { action: 'set-default-root', key: 'agendo.root', scope: 'application', label: 'Default root folder' },
  { action: 'set-default-priority', key: 'agendo.defaultPriority', scope: 'application', label: 'Default priority' },
  { action: 'set-default-preview', key: 'agendo.viewMode', scope: 'application', label: 'Default todo view' },
  { action: 'set-default-update-check', key: 'agendo.skillUpdateCheck', scope: 'application', label: 'Default: notify about bundled Skill and Canvas updates' },
  { action: 'set-show-ask-agent', key: 'agendo.canvas.showAskAgent', scope: 'application', label: 'Show Ask Agent panel' },
  { action: 'set-mcp-result-format', key: 'agendo.mcp.resultFormat', scope: 'application', label: 'MCP result format' },
];

/** Human-readable scope labels shown next to each control. */
const SCOPE_LABELS = {
  window: 'Workspace',
  application: 'User default',
  board: 'Board',
};

/** Mirrors `SETTING_REQUIREMENT_LABELS` in the settings catalog. */
const REQUIREMENT_LABELS = {
  'extension-host': 'the Agendo VS Code extension host',
  'workspace-root': 'an open Agendo todos root',
  'board-context': 'a board view provider',
  'secret-storage': 'VS Code SecretStorage',
};

/** Label for a board preference's owning scope. */
function boardScopeLabel(scope) {
  return scope === 'todos' ? 'Board: Todos' : 'Board: Code-scanning';
}

/** Mirrors the catalog's scope-to-requirement derivation. */
function requirementsFor(scope) {
  if (scope === 'application') return ['extension-host'];
  if (scope === 'board') return ['extension-host', 'workspace-root', 'board-context'];
  return ['extension-host', 'workspace-root'];
}

/** Maps a requirement token to the `hostContext` flag that satisfies it. */
const REQUIREMENT_FLAGS = {
  'extension-host': 'extensionHost',
  'workspace-root': 'workspaceRoot',
  'board-context': 'boardContext',
  'secret-storage': 'secretStorage',
};

/**
 * The environment this page is rendered against. `settingsOnly` is the explicit
 * rootless signal from the host. Hostless is signaled by the host reporting
 * `host.extensionHost === false`; an absent or unknown payload assumes full
 * capabilities so legacy callers keep rendering their controls.
 */
function hostContext(info) {
  const settingsOnly = info.settingsOnly === true;
  const extensionHost = info.host?.extensionHost !== false;
  return {
    extensionHost,
    workspaceRoot:
      typeof info.host?.workspaceRoot === 'boolean'
        ? info.host.workspaceRoot
        : extensionHost && !settingsOnly,
    boardContext:
      typeof info.host?.boardContext === 'boolean'
        ? info.host.boardContext
        : extensionHost && !settingsOnly && Array.isArray(info.boards) && info.boards.length > 0,
    secretStorage:
      typeof info.host?.secretStorage === 'boolean'
        ? info.host.secretStorage
        : extensionHost,
  };
}

/** Requirements a setting still needs in this context. */
function missingRequirements(scope, ctx) {
  if (!scope) return [];
  return requirementsFor(scope).filter(requirement => !ctx[REQUIREMENT_FLAGS[requirement]]);
}

/** Human-readable reason a setting cannot be edited here. */
function unavailableReason(scope, ctx) {
  const missing = missingRequirements(scope, ctx);
  if (!missing.length) return '';
  const labels = missing.map(requirement => REQUIREMENT_LABELS[requirement]).filter(Boolean);
  if (!labels.length) return 'Unavailable in this canvas.';
  return `Requires ${labels.join(' and ')}.`;
}

/**
 * Renders the effective scope a setting lives in. `label` overrides the
 * scope-to-label lookup for board-specific badges such as "Board: Todos".
 */
function scopeBadge(scope, label) {
  const text = label ?? SCOPE_LABELS[scope];
  if (!text) return '';
  return ` <small>${escapeHtml(text)}</small>`;
}

function selectSetting(label, action, value, options, scope) {
  const optionMarkup = options.map(([key, title]) => {
    const selected = key === value ? ' selected' : '';
    return `<option value="${escapeHtml(key)}"${selected}>${escapeHtml(title)}</option>`;
  }).join('');
  return `<label class="settings-control"><span>${escapeHtml(label)}${scopeBadge(scope)}</span>
    <select data-setting="${action}">${optionMarkup}</select></label>`;
}

function checkboxSetting(label, action, value, attributes = '', scope = null, scopeLabel = null) {
  return `<label class="settings-checkbox"><input type="checkbox" data-setting="${action}"${value ? ' checked' : ''}${attributes}> <span>${escapeHtml(label)}${scope ? scopeBadge(scope, scopeLabel) : ''}</span></label>`;
}

function textSetting(label, action, value, hint = '', scope = null) {
  return `<form class="settings-input-form" data-setting="${action}">
    <label for="${action}">${escapeHtml(label)}${scope ? scopeBadge(scope) : ''}</label>
    <div class="settings-input-row"><input id="${action}" name="value" type="text" value="${escapeHtml(value ?? '')}"${hint ? ` aria-describedby="${action}-hint"` : ''}><button type="submit" aria-label="Save ${escapeHtml(label)}">Save</button></div>
    ${hint ? `<p class="settings-hint" id="${action}-hint">${escapeHtml(hint)}</p>` : ''}
  </form>`;
}

/**
 * Read-only presentation of a preference the canvas does not edit. Pass a
 * `reason` to explain why it cannot be edited in this context; the value is
 * still shown so the user sees what is in effect.
 */
function readOnlySetting(label, value, scope, badge, reason = '') {
  const detail = reason ? `${escapeHtml(value)} — ${escapeHtml(reason)}` : escapeHtml(value);
  const scopeText = badge ?? (scope ? SCOPE_LABELS[scope] : '');
  const scopeMarkup = scopeText ? ` <small>${escapeHtml(scopeText)}</small>` : '';
  return `<label class="settings-control"><span>${escapeHtml(label)}${scopeMarkup}</span>
    <output class="settings-readonly">${detail}</output></label>`;
}

/**
 * Renders one setting as an editable control when the context satisfies its
 * requirements, or as a read-only row stating why it cannot be edited here.
 * `build` is only called for the editable path, so an unavailable setting
 * never produces a fake control.
 */
function settingRow(spec, ctx, build) {
  const missing = missingRequirements(spec.scope, ctx);
  if (!missing.length) return build();
  return readOnlySetting(spec.label, spec.value, spec.scope, spec.badge, unavailableReason(spec.scope, ctx));
}

/**
 * Board presentation preferences mirrored from the shared settings catalog
 * (`src/todos/settingsCatalog.ts`). The canvas cannot import TypeScript, so
 * these tables are hand-mirrored; the catalog parity test guards drift on the
 * extension side. `read-only` entries are surfaced for transparency but edited
 * on the board itself.
 */
const BOARD_ENUM_PREFS = [
  { key: 'cardDensity', label: 'Card density', action: 'set-board-card-density', options: [['compact', 'Compact'], ['comfortable', 'Comfortable'], ['spacious', 'Spacious']] },
  { key: 'sort', label: 'Card sort order', action: 'set-board-sort', options: [['default', 'Default'], ['priority', 'Priority'], ['id', 'Agendo ID'], ['title', 'Title'], ['createdAt', 'Created time'], ['updatedAt', 'Modified time']] },
  { key: 'descriptionPreview', label: 'Description preview', action: 'set-board-description-preview', options: [['hidden', 'Hidden'], ['oneLine', 'One line'], ['twoLines', 'Two lines']] },
  { key: 'dateFormat', label: 'Date format', action: 'set-board-date-format', options: [['relative', 'Relative'], ['short', 'Short'], ['full', 'Full']] },
  { key: 'tagLimit', label: 'Tags per card', action: 'set-board-tag-limit', options: [['all', 'All'], ['1', '1'], ['2', '2'], ['3', '3'], ['5', '5']] },
  { key: 'titleWrapping', label: 'Title wrapping', action: 'set-board-title-wrapping', options: [['oneLine', 'One line'], ['twoLines', 'Two lines'], ['unlimited', 'Unlimited']] },
  { key: 'missingValueBehavior', label: 'Missing fields', action: 'set-board-missing-value-behavior', options: [['omit', 'Omit'], ['placeholder', 'Show placeholder']] },
  { key: 'cardAccent', label: 'Card accent color', action: 'set-board-card-accent', options: [['priority', 'Priority'], ['status', 'Status'], ['blocked', 'Blocked state'], ['none', 'None']] },
  { key: 'columnWidth', label: 'Column width', action: 'set-board-column-width', options: [['narrow', 'Narrow'], ['standard', 'Standard'], ['wide', 'Wide']] },
  { key: 'terminalCardLimit', label: 'Cards in completed columns', action: 'set-board-terminal-card-limit', options: [['all', 'All'], ['10', '10'], ['25', '25'], ['50', '50'], ['100', '100']] },
  { key: 'grouping', label: 'Card grouping', action: 'set-board-grouping', options: [['none', 'None (flat)'], ['priority', 'Priority'], ['group', 'Group'], ['epic', 'Epic']] },
];

const BOARD_BOOL_PREFS = [
  { key: 'hideEmptyColumns', label: 'Hide empty status columns', action: 'set-board-hide-empty-columns' },
  { key: 'showMetadataLabels', label: 'Show metadata labels on cards', action: 'set-board-metadata-labels' },
];

const BOARD_CARD_FIELD_LABELS = [
  ['id', 'Agendo ID'], ['key', 'External key'], ['priority', 'Priority'], ['group', 'Group'],
  ['blocked', 'Blocked state'], ['tags', 'Tags'], ['createdAt', 'Created time'], ['updatedAt', 'Modified time'],
];

/** Statuses that accept a WIP limit on the board. */
const WIP_STATUSES = [['pending', 'Pending'], ['in-progress', 'In progress'], ['ready', 'Ready']];

function boardSelect(label, action, value, options, scope, status) {
  const known = options.some(([key]) => key === value);
  const optionMarkup = [
    ...(known ? options : [[value, String(value ?? 'unset')], ...options]),
  ].map(([key, title]) => {
    const selected = key === value ? ' selected' : '';
    return `<option value="${escapeHtml(key)}"${selected}>${escapeHtml(title)}</option>`;
  }).join('');
  const statusAttribute = status ? ` data-status="${escapeHtml(status)}"` : '';
  const sortAttribute = action === 'set-board-column-sort'
    ? ` data-column-sort="${escapeHtml(value)}"`
    : '';
  return `<label class="settings-control"><span>${escapeHtml(label)}${scopeBadge(scope, boardScopeLabel(scope))}</span>
    <select data-setting="${action}" data-scope="${scope}"${statusAttribute}${sortAttribute}>${optionMarkup}</select></label>`;
}

/** Read-only presentation of a preference the canvas does not edit. */
function boardNumberSetting(label, action, value, scope, status) {
  return `<label class="settings-control"><span>${escapeHtml(label)}${scopeBadge(scope, boardScopeLabel(scope))}</span>
    <input type="number" min="0" max="999" step="1" data-setting="${action}" data-scope="${scope}" data-status="${status}" data-limit="${escapeHtml(value)}" value="${escapeHtml(value)}"></label>`;
}

/**
 * Editable status column order for one board scope. The client swaps two
 * adjacent entries and posts the complete ordered array, so the server never
 * has to reconstruct a partial order. Boundary buttons are rendered disabled.
 */
function statusOrderSetting(scope, order) {
  const ids = order.length ? order : STATUSES.map(([id]) => id);
  const rows = ids.map((id, index) => {
    const label = STATUSES.find(([status]) => status === id)?.[1] ?? id;
    const upDisabled = index === 0 ? ' disabled' : '';
    const downDisabled = index === ids.length - 1 ? ' disabled' : '';
    return `<li><span>${escapeHtml(label)}</span>
      <span class="settings-order-buttons">
        <button type="button" data-move="up" data-scope="${scope}" data-status="${escapeHtml(id)}" aria-label="Move ${escapeHtml(label)} earlier"${upDisabled}>↑</button>
        <button type="button" data-move="down" data-scope="${scope}" data-status="${escapeHtml(id)}" aria-label="Move ${escapeHtml(label)} later"${downDisabled}>↓</button>
      </span></li>`;
  }).join('');
  return `<div class="settings-order-list" data-setting="set-board-status-order" data-scope="${scope}" data-order="${escapeHtml(ids.join(','))}">
    <h4>Column order</h4>
    <p class="settings-hint">Use the arrows to change the column order. Only this board is affected.</p>
    <ol class="settings-order">${rows}</ol>
  </div>`;
}

/**
 * Editable card field order for one board scope. Like status order, the client
 * swaps two adjacent entries and posts the complete ordered array, so the
 * server never reconstructs a partial order. `order` is the canonical
 * effective order from the host snapshot (normalized to every known field);
 * when unset the default field order is rendered. Boundary buttons are
 * rendered disabled.
 */
function cardFieldOrderSetting(scope, order) {
  const labels = new Map(BOARD_CARD_FIELD_LABELS);
  const ids = order.length ? order : BOARD_CARD_FIELD_LABELS.map(([field]) => field);
  const rows = ids.map((id, index) => {
    const label = labels.get(id) ?? id;
    const upDisabled = index === 0 ? ' disabled' : '';
    const downDisabled = index === ids.length - 1 ? ' disabled' : '';
    return `<li><span>${escapeHtml(label)}</span>
      <span class="settings-order-buttons">
        <button type="button" data-move="up" data-scope="${scope}" data-field="${escapeHtml(id)}" aria-label="Move ${escapeHtml(label)} earlier"${upDisabled}>↑</button>
        <button type="button" data-move="down" data-scope="${scope}" data-field="${escapeHtml(id)}" aria-label="Move ${escapeHtml(label)} later"${downDisabled}>↓</button>
      </span></li>`;
  }).join('');
  return `<div class="settings-order-list" data-setting="set-board-card-field-order" data-scope="${scope}" data-order="${escapeHtml(ids.join(','))}">
    <h4>Field order</h4>
    <p class="settings-hint">Use the arrows to change the order of fields shown on cards. Only this board is affected.</p>
    <ol class="settings-order">${rows}</ol>
  </div>`;
}

/**
 * Board presentation preferences for one scope. Each preference shows its
 * effective value and the board it belongs to; when the board context is
 * missing the controls degrade to read-only rows explaining why.
 */
function boardSettings(boards, ctx) {
  if (!Array.isArray(boards) || !boards.length) return '';
  const scopeLabel = scope => (scope === 'todos' ? 'Todos board' : 'Code-scanning board');
  const boardBadge = scope => (scope === 'todos' ? 'Board: Todos' : 'Board: Code-scanning');
  return `<section class="settings-section" aria-labelledby="board-settings-heading">
    <h2 id="board-settings-heading">Board Preferences</h2>
    <p class="settings-hint">Every preference below is saved separately for each board in this workspace. Changing one board does not change the other.</p>
    <div class="settings-board-columns">${boards.filter(board => ['todos', 'code-scanning'].includes(board.scope)).map(board => {
      const scope = board.scope;
      const hidden = new Set(board.hiddenStatuses ?? []);
      const hiddenFields = new Set(board.hiddenCardFields ?? []);
      const columnSorts = board.columnSorts ?? {};
      const wipLimits = board.wipLimits ?? {};
      const badge = boardBadge(scope);
      /** Degrades a board preference to a read-only row when the board is missing. */
      const row = (spec, build) => settingRow({ ...spec, scope: 'board' }, ctx, build);
      const column = (label, value, action, options, status) =>
        row({ label, value, action }, () => boardSelect(label, action, value, options, scope, status));
      const toggle = (label, action, value, attributes) =>
        row({ label, value, action, badge }, () => checkboxSetting(label, action, value, attributes, 'board', badge));
      const statusOrder = order =>
        row({ label: 'Column order', value: order.join(' → ') || 'Default order', action: 'set-board-status-order', badge },
          () => statusOrderSetting(scope, order));
      const fieldOrder = order =>
        row({ label: 'Field order', value: order.join(' → ') || 'Default order', badge },
          () => cardFieldOrderSetting(scope, order));
      return `<fieldset><legend>${scopeLabel(scope)}</legend>
        <h3>Status columns</h3>
        ${STATUSES.map(([status, label]) => toggle(label, 'set-board-status-visibility', !hidden.has(status), ` data-scope="${scope}" data-status="${status}"`)).join('')}
        ${statusOrder(board.statusOrder ?? [])}
        <h3>Card fields</h3>
        ${BOARD_CARD_FIELD_LABELS.map(([field, label]) => toggle(label, 'set-board-card-field-visibility', !hiddenFields.has(field), ` data-scope="${scope}" data-field="${field}"`)).join('')}
        ${fieldOrder(board.cardFieldOrder ?? [])}
        <h3>Card display</h3>
        ${BOARD_ENUM_PREFS.map(pref => column(pref.label, board[pref.key], pref.action, pref.options)).join('')}
        ${BOARD_BOOL_PREFS.map(pref => toggle(pref.label, pref.action, Boolean(board[pref.key]), ` data-scope="${scope}"`)).join('')}
        <h3>Per-column overrides</h3>
        ${STATUSES.map(([status, label]) => column(`${label} column sort`, columnSorts[status] ?? 'global', 'set-board-column-sort', [['global', 'Use board default'], ...BOARD_ENUM_PREFS.find(p => p.key === 'sort').options], status)).join('')}
        ${WIP_STATUSES.map(([status, label]) => row({ label: `${label} WIP limit`, value: wipLimits[status] ?? 0, action: 'set-board-wip-limit' },
          () => boardNumberSetting(`${label} WIP limit`, 'set-board-wip-limit', wipLimits[status] ?? 0, scope, status))).join('')}
      </fieldset>`;
    }).join('')}</div>
  </section>`;
}

/**
 * The rootless settings-only canvas has no workspace, so board preferences
 * cannot be edited here. Say so explicitly instead of silently omitting the
 * section; legacy payloads that simply omit `boards` get the same note.
 */
function boardSettingsNote() {
  return `<section class="settings-section" id="board-settings-note">
    <h2>Board Preferences</h2>
    <p class="settings-hint">Board display preferences are stored per board in this workspace. Open the workspace-aware canvas from a folder that contains Agendo todos to change them.</p>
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

/**
 * Settings the canvas cannot edit in this context, listed with the capability
 * each one still needs. Used by the rootless page so unavailable settings are
 * visibly read-only rather than silently omitted.
 */
function unavailableSettings(ctx) {
  const rows = SETTING_SCOPE_MIRROR
    .map(entry => ({ entry, reason: unavailableReason(entry.scope, ctx) }))
    .filter(row => row.reason);
  if (!rows.length) return '';
  return `<section class="settings-section" id="unavailable-settings">
    <h2>Not available in this canvas</h2>
    <p class="settings-hint">These settings are stored in VS Code workspace settings or board preferences. Open the workspace-aware canvas from a folder that contains Agendo todos to edit them.</p>
    <div class="settings-board-columns">${rows.map(({ entry, reason }) =>
      `<label class="settings-control"><span>${escapeHtml(entry.label)}</span>
        <output class="settings-readonly">${escapeHtml(reason)}</output></label>`).join('')}</div>
  </section>`;
}

export function renderSettingsPage(info) {
  const extVersion = info.extensionVersion || '?';
  const settingsOnly = info.settingsOnly === true;
  const ctx = hostContext(info);

  const preferences = info.viewOptions ?? {};
  const defaults = info.defaults ?? {};
  const ws = info.workspace || {};
  /**
   * Renders one extension-setting control, degrading to a read-only row when
   * the current context cannot satisfy the setting's requirements.
   */
  const row = (spec, build) => settingRow(spec, ctx, build);
  const select = (label, action, value, options, scope) =>
    row({ label, value, scope }, () => selectSetting(label, action, value, options, scope));
  const checkbox = (label, action, value, scope) =>
    row({ label, value, scope }, () => checkboxSetting(label, action, value, '', scope));
  const text = (label, action, value, hint, scope) =>
    row({ label, value, scope }, () => textSetting(label, action, value, hint, scope));

  const mcpResultFormatControl = defaults.mcpResultFormat === 'toon' || defaults.mcpResultFormat === 'json' ? `
    ${select('MCP result format', 'set-mcp-result-format', defaults.mcpResultFormat, [['toon', 'TOON'], ['json', 'JSON']], 'application')}
    <p class="settings-hint">Restart the Agendo MCP server in your client to apply changes. This does not change Ask Agent evidence packets.</p>` : '';

  const viewOptionControls = settingsOnly ? '' : `
    ${select('Open todos using', 'set-view-mode', preferences.viewMode ?? 'default', VIEW_MODES, 'window')}
    ${select('Tree grouping', 'set-group-by', preferences.groupBy ?? 'status', [['status', 'Status'], ['priority', 'Priority'], ['group', 'Group'], ['none', 'None (flat)']], 'window')}
    ${checkbox('Sort Todos by last modified date', 'set-sort-by-date', preferences.sortByDate, 'window')}
    ${checkbox('Sort Code Scanning by last modified date', 'set-code-scanning-sort-by-date', preferences.codeScanningSortByDate, 'window')}
    ${checkbox('Show dependency nodes in the tree', 'set-show-dependency-nodes', preferences.showDependencyNodes, 'window')}
    ${checkbox('Enable criteria-change settings', 'set-criteria-changes-enabled', preferences.criteriaChangesEnabled, 'window')}
    ${checkbox('Enable session capture, recap, and archiving', 'set-sessions-enabled', preferences.sessionsEnabled ?? true, 'window')}
    ${checkbox('Enable MCP VS Code diagnostics tool', 'set-mcp-problems-enabled', preferences.mcpProblemsEnabled ?? true, 'window')}
    ${checkbox('Notify about bundled Skill and Canvas updates in this workspace', 'set-skill-update-check', preferences.skillUpdateCheck ?? true, 'window')}
    ${text('Skill update source', 'set-skill-update-source', preferences.skillUpdateSource ?? info.skill?.sourceUrl ?? '', 'HTTPS base URL; changing it does not check or install updates', 'window')}
    ${text('Canvas update source', 'set-canvas-update-source', preferences.canvasUpdateSource ?? info.canvas?.sourceUrl ?? '', 'HTTPS base URL; changing it does not check or install updates', 'window')}
    <p class="settings-hint">Canvas section order is edited from the todo page's section reorder controls, not here.</p>`;

  const workspaceSection = settingsOnly ? '' : `
      <section class="settings-section" id="workspace-settings">
        <h2>Workspace Settings</h2>
        <p class="settings-hint">Project configuration is projected to <code>.agendo-config.json</code> for agent visibility. Changing folder paths selects a location; it does not move existing todo files.</p>
        ${text('Root folder', 'set-root', ws.root ?? 'docs/todos', 'Path relative to the workspace, for example docs/todos', 'window')}
        ${checkbox('Gitignore todo files', 'set-gitignored', ws.gitignored ?? true, 'window')}
        ${text('Backlogged folder', 'set-backlogged-folder', ws.backloggedFolder ?? 'backlogged', 'Single subfolder name under the todos root', 'window')}
        ${text('Cancelled folder', 'set-cancelled-folder', ws.cancelledFolder ?? 'cancelled', 'Single subfolder name under the todos root', 'window')}
        ${text('Completed folder', 'set-completed-folder', ws.completedFolder ?? 'completed', 'Single subfolder name under the todos root', 'window')}
        <h3>Code-scanning connection</h3>
        <p class="settings-hint">Stored in VS Code workspace settings, not the agent config projection. Tokens remain in VS Code SecretStorage and are never shown here.</p>
        ${text('SonarQube URL', 'set-sonarqube-url', ws.sonarQubeUrl, 'HTTPS server URL; leave empty when not configured', 'window')}
        ${text('SonarQube project key', 'set-sonarqube-project-key', ws.sonarQubeProjectKey, '', 'window')}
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
        ${settingsOnly ? '<a href="#unavailable-settings">Not available</a>' : ''}
        <a href="#components">Components</a>
        ${!settingsOnly && Array.isArray(info.boards) && info.boards.length ? '<a href="#board-settings-heading">Board preferences</a>' : ''}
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
        ${text('Default root folder', 'set-default-root', defaults.root ?? 'docs/todos', '', 'application')}
        ${select('Default priority', 'set-default-priority', defaults.priority ?? 'p3', [['p1', 'P1 — Critical'], ['p2', 'P2 — Important'], ['p3', 'P3 — Nice-to-have']], 'application')}
        ${select('Default todo view', 'set-default-preview', defaults.viewMode ?? 'default', VIEW_MODES, 'application')}
        ${checkbox('Default: notify about bundled Skill and Canvas updates', 'set-default-update-check', defaults.skillUpdateCheck ?? true, 'application')}
        ${checkbox('Show Ask Agent panel', 'set-show-ask-agent', defaults.showAskAgent ?? true, 'application')}
        ${mcpResultFormatControl}
      </section>

      ${settingsOnly ? boardSettingsNote() : boardSettings(info.boards, ctx)}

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

      ${settingsOnly || !ctx.extensionHost ? unavailableSettings(ctx) : ''}
    </main>
    <script src="/settings.js"></script>
  </body></html>`;
}
