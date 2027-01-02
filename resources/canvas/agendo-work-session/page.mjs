import { escapeHtml, inlineMarkdown, renderMarkdown } from './markdown.mjs';
import { PRESET_LABELS, selectionContext } from './agent-requests.mjs';
import { normalizeSectionOrder } from './sectionOrder.mjs';

const VISIBLE_LOG_ENTRIES = 3;

// What matters depends on where the todo is in its lifecycle: a todo being triaged is about
// understanding the problem, active work is about the next step, and a finished todo is a record.
// Only the sections in `open` start expanded; the render order comes from the per-status
// defaults in sectionOrder.mjs merged with any saved layout for that status.
const PROFILES = {
  pending: { open: ['scanner', 'description', 'triage', 'deps'] },
  'in-progress': { open: ['resume', 'criteria', 'work-log'] },
  ready: { open: ['criteria', 'resume', 'work-log'] },
  backlogged: { open: ['scanner', 'description', 'triage'] },
  completed: { open: ['description', 'work-log'] },
  cancelled: { open: ['description', 'work-log'] }
};
export const STATUS_OPTIONS = ['pending', 'in-progress', 'ready', 'backlogged', 'completed', 'cancelled'];

function todoSource(id) {
  if (id.startsWith('cql-')) return { key: 'codeql', label: 'cql' };
  if (id.startsWith('sq-')) return { key: 'sonarqube', label: 'sq' };
  if (id.startsWith('fossa-')) return { key: 'fossa', label: 'fossa' };
  return { key: 'todo', label: 'todo' };
}

function sourceBadge(id) {
  const source = todoSource(id);
  return `<span class="badge badge-source source-${source.key}" aria-label="Source: ${source.label}">${source.label}</span>`;
}

function displayId(id) {
  return id.replace(/^(?:sq|cql|fossa)-/, '');
}

function scannerText(text) {
  return text.replace(/\\([\\`*_{}[\]<>#|!])/g, '$1');
}

function displayTitle(todo) {
  return todoSource(todo.id).key === 'todo'
    ? todo.title
    : scannerText(todo.title.replace(/^(?:SonarQube|CodeQL|FOSSA):\s*/i, ''));
}

function scanTooltip(todo) {
  const scan = todo.scan;
  const parts = [];
  if (scan?.scope) parts.push(`scope: ${scan.scope}`);
  if (scan?.target) parts.push(`target: ${scan.target}`);
  if (scan?.refreshedAt) parts.push(`refreshed: ${scan.refreshedAt}`);
  if (scan?.reviewRequired) parts.push('review required');
  return parts.length ? parts.join(' · ') : 'Scanner import';
}

const LIFECYCLE_HELP = {
  pending: { meaning: 'Not started', next: 'Review the scope and evidence; move to in-progress when beginning investigation or implementation.' },
  'in-progress': { meaning: 'Investigation or implementation is underway', next: 'Work through findings and additional criteria; record relevant decisions and verification needs.' },
  ready: { meaning: 'Implementation is believed finished and needs verification', next: 'Check criteria, tests, and a fresh analysis where applicable; complete only when verified.' },
  completed: { meaning: 'Work is recorded as finished and verified', next: 'Review its evidence; explicitly reopen if further work is needed.' },
  backlogged: { meaning: 'Work is deferred', next: 'Revisit priority and scope before returning it to active work.' },
  cancelled: { meaning: 'Work is no longer being pursued', next: 'Review the reason and effects on related work before explicitly reopening.' }
};

function statusHelp(status) {
  const help = LIFECYCLE_HELP[status];
  if (!help) return '';
  return `<details class="status-help" id="status-help"><summary aria-label="Lifecycle help for ${escapeHtml(status)}" tabindex="0">?</summary><div class="box"><p><strong>${escapeHtml(status)}:</strong> ${escapeHtml(help.meaning)}</p><p>${escapeHtml(help.next)}</p></div></details>`;
}

// Every section is collapsible; the page script remembers the choice per todo.
// `reorder` marks the top-level todo sections: each gets a grab handle the page
// script can drag or move with arrow keys, and the order it produces is saved
// per status in workspace settings.
function collapsible(id, title, content, { open = true, hint = '', auto = false, level = 2, reorder = false } = {}) {
  const openAttribute = open ? ' open' : '';
  const hintHtml = hint ? ` <span class="hint">${escapeHtml(hint)}</span>` : '';
  const handle = reorder
    ? `<button type="button" class="section-handle" data-section-handle="${id}" draggable="true" aria-label="Reorder ${escapeHtml(title)} section" title="Drag to reorder, or focus and press arrow up or arrow down.">⠿</button>`
    : '';
  const sectionClass = reorder ? ' class="reorderable-section"' : '';
  return `<section${sectionClass} aria-labelledby="${id}-heading"><details class="collapsible" id="${id}" data-section="${id}"${openAttribute} data-auto-open="${auto}"><summary><h${level} id="${id}-heading">${title}${hintHtml}</h${level}></summary>${content}</details>${handle}</section>`;
}

// Only structural headings split the evidence; headings inside examples stay in the example.
function scannerFenceMarker(line) {
  const trimmed = line.trim();
  const markerChar = trimmed[0];
  if ((markerChar !== '`' && markerChar !== '~') || trimmed[1] !== markerChar || trimmed[2] !== markerChar) return null;
  let markerLength = 3;
  while (trimmed[markerLength] === markerChar) markerLength++;
  return trimmed.slice(0, markerLength);
}

function scannerHeading(line) {
  let level = 0;
  if (line.startsWith('####') && line[4] !== '#') level = 4;
  else if (line.startsWith('###') && line[3] !== '#') level = 3;
  if (!level) return null;
  const textOffset = line.slice(level).search(/\S/);
  if (textOffset < 0) return null;
  return { title: line.slice(level + textOffset), level };
}

function scannerSections(markdown) {
  const sections = [];
  let section = { title: '', level: 0, lines: [] };
  let fence = null;
  for (const line of markdown.split(/\r?\n/)) {
    const marker = scannerFenceMarker(line);
    if (marker) {
      if (!fence) fence = marker;
      else if (marker[0] === fence[0] && marker.length >= fence.length) fence = null;
      section.lines.push(line);
      continue;
    }
    const heading = !fence && scannerHeading(line);
    if (heading) {
      sections.push(section);
      section = { ...heading, lines: [] };
    } else section.lines.push(line);
  }
  sections.push(section);
  return sections.map(({ title, level, lines }) => ({ title, level, body: lines.join('\n').trim() }));
}

function createScannerEvidenceState() {
  return { files: new Map(), context: [], rules: [], ruleIds: new Set(), severities: new Set(), activeRule: null, count: 0 };
}

function scannerRule(section) {
  if (section.level !== 3 || !section.title.startsWith('Rule: ')) return null;
  const key = /^\*\*Rule ID:\*\*[ \t]*([^\r\n]*)/m.exec(section.body)?.[1];
  const body = section.body.replace(/^\*\*Rule ID:\*\*[^\r\n]*(?:\r\n|\n|$)/m, '').trim();
  const rule = { title: scannerText(section.title.slice(6)), key: key ? scannerText(key) : '', sections: [] };
  if (body) rule.sections.push({ title: 'Rule Overview', body });
  return rule;
}

function scannerLocation(title, activeRule) {
  if (activeRule || !title.startsWith('File: ')) return null;
  const separator = title.lastIndexOf(' | Line: ');
  if (separator <= 5) return null;
  return { path: title.slice(6, separator), line: title.slice(separator + 9) };
}

function addScannerSection(state, section) {
  const rule = scannerRule(section);
  if (rule) {
    state.activeRule = rule;
    state.rules.push(rule);
    return;
  }
  const location = scannerLocation(section.title, state.activeRule);
  if (location) {
    const path = scannerText(location.path);
    const findings = state.files.get(path) ?? [];
    findings.push({ line: scannerText(location.line), body: section.body });
    state.files.set(path, findings);
    const severity = /^\*\*Severity:\*\*[ \t]*([^\r\n]*)/m.exec(section.body)?.[1];
    const ruleId = /^\*\*Rule:\*\*[ \t]*([^\r\n]*)/m.exec(section.body)?.[1];
    if (severity) state.severities.add(scannerText(severity));
    if (ruleId) state.ruleIds.add(scannerText(ruleId));
    state.count++;
    return;
  }
  if (!section.body) return;
  const target = state.activeRule ? state.activeRule.sections : state.context;
  target.push({ title: scannerText(section.title || 'Additional Evidence'), body: section.body });
}

function collectScannerEvidence(markdown) {
  const state = createScannerEvidenceState();
  for (const section of scannerSections(markdown)) addScannerSection(state, section);
  return state;
}

function renderScannerEvidence(markdown, expanded, resolveImage) {
  const { files, context, rules, ruleIds, severities, count } = collectScannerEvidence(markdown);
  if (!files.size) return renderMarkdown(markdown, resolveImage);

  const fileSections = [...files].sort(([a], [b]) => a.localeCompare(b)).map(([path, findings]) => {
    const id = `scanner-file-${encodeURIComponent(path)}`;
    const label = `${findings.length} ${findings.length === 1 ? 'finding' : 'findings'}`;
    const content = findings.sort((a, b) => a.line.localeCompare(b.line, undefined, { numeric: true })).map(finding => `<article class="scanner-finding"><h4>Line ${escapeHtml(finding.line)}</h4><div class="box">${renderMarkdown(finding.body, resolveImage)}</div></article>`).join('');
    return { id, title: path, label, html: collapsible(id, escapeHtml(path), content, { open: expanded, level: 3, hint: label }) };
  });
  const jumpLinks = sections => sections.map(section => {
    const label = section.label ? ` <span class="hint">${escapeHtml(section.label)}</span>` : '';
    const children = section.children?.length ? `<ul>${jumpLinks(section.children)}</ul>` : '';
    return `<li><a href="#${encodeURIComponent(section.id)}" data-section-link="${section.id}">${escapeHtml(section.title)}${label}</a>${children}</li>`;
  }).join('');
  const multipleRules = ruleIds.size > 1 || rules.length > 1;
  const contextGroup = (sections, prefix, level) => sections.map((section, index) => {
    const id = `${prefix}${index}`;
    return { id, title: section.title, html: collapsible(id, escapeHtml(section.title), `<div class="box">${renderMarkdown(section.body, resolveImage)}</div>`, { open: false, level }) };
  });
  let contextHtml;
  let contextLinks;
  if (multipleRules) {
    const groups = rules.map((rule, index) => {
      const id = `scanner-rule-${index}`;
      const title = rule.key && rule.key !== rule.title ? `${rule.key} · ${rule.title}` : rule.title;
      const children = contextGroup(rule.sections, `scanner-context-${index}-`, 4);
      return {
        id, title, children,
        html: collapsible(id, escapeHtml(title), children.map(section => section.html).join(''), { open: false, level: 3 }),
      };
    });
    const extra = contextGroup(context, 'scanner-context-extra-', 3);
    contextHtml = groups.map(group => group.html).join('') + extra.map(section => section.html).join('');
    contextLinks = jumpLinks(groups) + jumpLinks(extra);
  } else {
    const sections = contextGroup([...context, ...rules.flatMap(rule => rule.sections)], 'scanner-context-', 3);
    contextHtml = sections.map(section => section.html).join('');
    contextLinks = jumpLinks(sections);
  }
  const ruleTitle = !multipleRules && rules[0]?.title;
  const ruleCount = ruleIds.size || rules.length;
  const findingLabel = count === 1 ? 'finding' : 'findings';
  const fileLabel = files.size === 1 ? 'file' : 'files';
  const ruleLabel = ruleCount === 1 ? 'rule type' : 'rule types';
  const ruleSummary = ruleCount ? ` · ${ruleCount} ${ruleLabel}` : '';
  const severitySummary = severities.size ? ` · ${escapeHtml([...severities].join(' · '))}` : '';
  const contextNavigation = contextLinks ? `<div><p class="toc-label">Rule Context</p><ul>${contextLinks}</ul></div>` : '';
  const contextContainer = contextHtml ? `<div class="scanner-context" aria-label="Rule context">${contextHtml}</div>` : '';
  return `<div class="scanner-overview"><h3>${escapeHtml(ruleTitle || 'Scanner findings')}</h3><p>${count} ${findingLabel} across ${files.size} ${fileLabel}${ruleSummary}${severitySummary}</p></div>
    <nav class="scanner-toc" aria-label="Scanner contents"><div><p class="toc-label">Affected Files</p><ul>${jumpLinks(fileSections)}</ul></div>${contextNavigation}</nav>
    <div class="scanner-files" aria-label="Affected files">${fileSections.map(section => section.html).join('')}</div>
    ${contextContainer}`;
}

// Preset labels and prompt wording follow what the selection actually contains.
// Agent-only affordances (activity indicator, session status, Send) render only
// when the host exposes both a status callback and a real send bridge; preview
// and copy always work.
function renderAgentControls(todos = [], actions = {}) {
  if (actions.showAskAgent === false) return '';
  const labels = PRESET_LABELS[selectionContext(todos)];
  const agentCapable = typeof actions.getAgentState === 'function' && typeof actions.sendAgentRequest === 'function';
  const activity = agentCapable
    ? '<span class="agent-activity" data-agent-activity><span class="agent-activity-dot" data-agent-dot></span><span data-agent-status-text></span></span>'
    : '';
  const sessionNote = agentCapable ? '<p data-agent-session role="status" aria-live="polite"></p>' : '';
  const sendButton = agentCapable ? '<button type="button" data-agent-send disabled>Send to Owning Copilot Session</button>' : '';
  return `<section class="agent-controls" aria-label="Ask agent">
    <label>Ask agent <select data-agent-intent aria-label="Request intent">
      <option value="explain">${labels.explain}</option><option value="investigate">${labels.investigate}</option>
      <option value="suggest-fix">${labels['suggest-fix']}</option><option value="verify">${labels.verify}</option>
    </select></label>
    <button type="button" data-agent-preview>Preview Request</button>
    ${activity}
    <dialog class="agent-dialog" data-agent-dialog aria-labelledby="agent-preview-title">
      <h2 id="agent-preview-title">Review Agent Request</h2>
      <p>Review for sensitive information before sending or copying. This request does not authorize implementation or bypass approvals.</p>
      <textarea data-agent-prompt readonly aria-label="Exact agent request" rows="14"></textarea>
      ${sessionNote}
      <p data-agent-message role="status" aria-live="polite"></p>
      <div class="agent-buttons">${sendButton}
      <button type="button" data-agent-copy>Copy Request</button><button type="button" data-agent-close>Close</button></div>
    </dialog>
  </section>`;
}

export function renderProposalPanel(proposals = [], canApply = false, policy = {}) {
  const choice = policy.mode === 'auto' ? `auto-${policy.scope}` : 'manual';
  const effectiveAuto = policy.effectiveMode === 'auto';
  const scope = policy.scope === 'workspace' ? policy.workspaceRoot : policy.todoId;
  const cards = proposals.map(proposal => {
    const pending = proposal.changes.some(change => change.state === 'pending');
    return `<article class="proposal-card" data-proposal-id="${escapeHtml(proposal.id)}">
      <h3>${escapeHtml(proposal.title)} <span class="badge">${escapeHtml(proposal.state)}</span></h3>
      ${renderProposalApproval(proposal.approval)}
      <p class="hint">Target: ${escapeHtml(proposal.todoId)} | Workspace: ${escapeHtml(proposal.workspaceRoot)}<br>File: ${escapeHtml(proposal.revision.path)}<br>Revision: <code>${escapeHtml(proposal.revision.content)}</code></p>
      <ul class="proposal-changes">${proposal.changes.map(change => `<li>
        <label><input type="checkbox" data-proposal-change="${escapeHtml(change.id)}"${change.state !== 'pending' ? ' disabled' : ''}>
        <span>Criterion ${change.criterionIndex + 1}: ${escapeHtml(change.text)}</span></label>
        <p><strong>${change.before ? 'Met' : 'Not met'} -&gt; ${change.after ? 'Met' : 'Not met'}</strong> <span class="badge">${escapeHtml(change.state)}</span></p>
        <p><strong>Rationale:</strong> ${escapeHtml(change.rationale)}</p>
        <details><summary>Supporting Evidence</summary><pre>${escapeHtml(change.evidence)}</pre></details>
      </li>`).join('')}</ul>
      ${pending ? `<label class="proposal-confirm"><input type="checkbox" data-proposal-confirm> I reviewed the selected changes and authorize only those checkbox updates.</label>` : ''}
      <div class="proposal-buttons">
        <button type="button" data-proposal-apply disabled${!canApply ? ' title="Application requires a host with a native permission guard"' : ''}>Apply Selected Changes</button>
        <button type="button" data-proposal-reject${pending ? '' : ' disabled'}>Reject Selected Changes</button>
        <button type="button" data-proposal-copy>Copy Proposal</button>
      </div>
      <p data-proposal-message role="status" aria-live="polite"></p>
    </article>`;
  }).join('');
  return `<section class="proposal-panel" data-proposals data-can-apply="${canApply}" aria-labelledby="proposals-heading">
    <h2 id="proposals-heading" class="sr-only">Proposed Criteria Changes</h2>
    <div class="approval-policy" data-approval-policy>
      <p role="status"><strong>Effective mode here: ${effectiveAuto ? 'Auto-approve new criteria proposals' : 'Manual review'}</strong></p>
      <p class="hint">${policy.mode === 'auto' ? `Authorized scope: ${escapeHtml(scope)} (${escapeHtml(policy.scope)}).` : 'No automatic changes are authorized.'} Authorization lasts only for this canvas session and is cleared when it closes. It grants no shell, generic patch, or lifecycle permissions.</p>
      <label>Approval mode <select data-approval-choice aria-label="Approval mode">
        <option value="manual"${choice === 'manual' ? ' selected' : ''}>Manual review</option>
        <option value="auto-todo"${choice === 'auto-todo' ? ' selected' : ''}${!canApply ? ' disabled' : ''}>Auto-approve this todo</option>
        <option value="auto-workspace"${choice === 'auto-workspace' ? ' selected' : ''}${!canApply ? ' disabled' : ''}>Auto-approve workspace (this session)</option>
      </select></label>
      <div class="proposal-buttons"><button type="button" data-approval-set>Use Approval Mode</button>
      <button type="button" data-approval-pause${policy.mode === 'auto' ? '' : ' disabled'}>Pause Auto-Approval</button></div>
      <p class="hint">Mode changes affect only new submissions. Existing pending or rejected suggestions are never automatically applied. Switch to manual review for focused work.</p>
    </div>
    <p>Proposals are not applied work until their result says applied. In manual mode, select only the changes you accept. Local checkbox completion does not verify scanner clearance or change todo status.</p>
    <p class="hint">Proposals and review decisions are temporary in this canvas session. Only explicitly applied checkbox updates are saved to the todo file.</p>
    ${!canApply ? '<p class="hint">This host cannot apply proposals through a native permission guard. Inspect or copy a proposal, then make reviewed changes manually in your normal editor.</p>' : ''}
    ${cards || '<p class="hint">No proposals for this todo. An agent can propose criteria changes, or you can import a proposal below.</p>'}
    <details class="proposal-import"><summary>Import Agent Proposal</summary>
      <p>Paste a JSON object with a <code>changes</code> array. Each change requires <code>criterionIndex</code> (zero-based), <code>met</code>, <code>rationale</code>, and <code>evidence</code>. Only this todo is targeted. ${effectiveAuto ? 'New submissions will be automatically applied through the active guarded policy.' : 'Importing creates a read-only preview, not a file change.'}</p>
      <textarea data-proposal-input rows="6" aria-label="Proposal changes (JSON)" placeholder='{"changes":[{"criterionIndex":0,"met":true,"rationale":"Reason for this change","evidence":"Verification evidence"}]}'></textarea>
      <button type="button" data-proposal-import>${effectiveAuto ? 'Submit Using Auto-Approval' : 'Preview Imported Changes'}</button>
    </details>
  </section>`;
}

function renderProposalApproval(approval) {
  if (!approval) return '';
  const modeLabel = approval.mode === 'auto' ? 'Auto-approval' : 'Manual review';
  const manualAction = approval.manualAction
    ? `<br>Later manual decision: ${escapeHtml(approval.manualAction)}`
    : '';
  return `<p class="approval-result"><strong>${modeLabel}: ${escapeHtml(approval.outcome)}</strong> ${escapeHtml(approval.message)}${manualAction}</p>`;
}

// The importer wraps scanner-managed status in `<!-- agendo:scan-resume:start -->`
// ... `<!-- agendo:scan-resume:end -->`. Render that block as a labeled card so
// Current state and Next step read distinctly from user-authored resume context.
// Anything malformed (missing end marker, stray markers) falls back to generic
// markdown rendering with the comment lines hidden, never losing content.
const SCAN_RESUME_MARKER_RE = /^[ \t]*<!--\s*agendo:scan-resume:(start|end)\s*-->[ \t]*$/;
const SCAN_RESUME_LABELS = { 'Current state': /^\*\*Current state:\*\*[ \t]*/, 'Next step': /^\*\*Next step:\*\*[ \t]*/ };

function renderScanResumeBlock(blockLines, resolveImage) {
  const fields = {};
  const unknown = [];
  for (const line of blockLines) {
    if (!line.trim()) continue;
    let matched = false;
    for (const [label, prefix] of Object.entries(SCAN_RESUME_LABELS)) {
      if (prefix.test(line)) {
        fields[label] = line.replace(prefix, '').trim();
        matched = true;
        break;
      }
    }
    if (!matched) unknown.push(line);
  }
  const fieldHtml = (label, value) => value
    ? `<div class="scan-resume-field"><span class="scan-resume-label">${escapeHtml(label)}</span><div class="scan-resume-value">${renderMarkdown(value, resolveImage)}</div></div>`
    : '';
  const fieldHtmls = Object.entries(SCAN_RESUME_LABELS).map(([label]) => fieldHtml(label, fields[label]));
  const unknownHtml = unknown.length
    ? `<div class="scan-resume-extra">${renderMarkdown(unknown.join('\n'), resolveImage)}</div>`
    : '';
  return `<div class="scan-resume"><p class="scan-resume-title">Scanner-managed status</p>${fieldHtmls.join('')}${unknownHtml}</div>`;
}

function renderResumeContext(text, resolveImage) {
  const lines = String(text).split(/\r?\n/);
  const markers = lines
    .map((line, index) => ({ match: SCAN_RESUME_MARKER_RE.exec(line), index }))
    .filter(({ match }) => match);
  const isMarker = line => SCAN_RESUME_MARKER_RE.test(line);
  if (markers.length !== 2 || markers[0].match[1] !== 'start' || markers[1].match[1] !== 'end') {
    // Malformed: keep the content but hide any marker comment lines so they
    // do not render as visible text.
    return renderMarkdown(lines.filter(line => !isMarker(line)).join('\n'), resolveImage);
  }
  const [start, end] = markers.map(({ index }) => index);
  const before = renderMarkdown(lines.slice(0, start).join('\n'), resolveImage);
  const block = renderScanResumeBlock(lines.slice(start + 1, end), resolveImage);
  const after = renderMarkdown(lines.slice(end + 1).join('\n'), resolveImage);
  return [before, block, after].filter(segment => segment.trim()).join('');
}

function renderWorkLogToggle(show, count) {
  if (!show) return '';
  const label = `Show all ${count} entries`;
  return `<button type="button" id="toggle-log" aria-expanded="false" data-label="${label}">${label}</button>`;
}

function renderSelectOption(value, selected) {
  const selectedAttribute = selected ? ' selected' : '';
  return `<option value="${escapeHtml(value)}"${selectedAttribute}>${escapeHtml(value)}</option>`;
}

// `progress` bundles the criteria tally so the section renderer takes a
// coherent unit rather than a spread of related scalars.
function renderTodoSections(todo, relations, profile, order, progress, resolveImage) {
  const { done, total, percent } = progress;
  const isOpen = id => profile.open.includes(id);
  const criteriaHtml = total > 0 ? collapsible('criteria', 'Acceptance Criteria', `
      <div class="progress-bar" role="progressbar" aria-label="Acceptance criteria progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}"><div class="progress-fill" style="width:${percent}%"></div></div>
      <p class="progress-text">${done}/${total} complete</p>
      <ul class="criteria-list">
        ${todo.criteria.map((criterion, index) => `<li class="${criterion.met ? 'met' : ''}"><label><input type="checkbox" ${criterion.met ? 'checked' : ''} data-index="${index}"><span>${inlineMarkdown(criterion.text, resolveImage)}</span></label></li>`).join('')}
      </ul>`, { open: isOpen('criteria'), hint: `${done}/${total}`, reorder: true }) : '';
  const descriptionHtml = todo.description
    ? collapsible('description', 'Description', `<div class="box">${renderMarkdown(todo.description, resolveImage)}</div>`, { open: isOpen('description'), reorder: true })
    : '';
  const scannerHtml = todo.scannerEvidence
    ? collapsible('scanner', 'Scanner Problem & Evidence', `<div class="scanner-evidence">${renderScannerEvidence(todo.scannerEvidence, isOpen('scanner'), resolveImage)}</div>`, { open: isOpen('scanner'), reorder: true })
    : '';
  const terminal = todo.status === 'completed' || todo.status === 'cancelled';
  const depsHtml = relations ? renderRelations(relations, terminal, isOpen('deps')) : '';
  const triageHtml = todo.triage.length
    ? collapsible('triage', 'Triage', todo.triage.map(item => `<h3>${escapeHtml(item.heading)}</h3><div class="box">${renderMarkdown(item.text, resolveImage)}</div>`).join(''), { open: isOpen('triage'), hint: todo.triage.map(item => item.heading).join(' · '), reorder: true })
    : '';
  const resumeHtml = todo.resumeContext
    ? collapsible('resume', 'Resume Context', `<div class="box">${renderResumeContext(todo.resumeContext, resolveImage)}</div>`, { open: isOpen('resume'), reorder: true })
    : '';
  const hasExtra = todo.workLog.length > VISIBLE_LOG_ENTRIES;
  const workLogHtml = todo.workLog.length
    ? collapsible('work-log', 'Work Log', `<div id="work-log-entries">
      ${todo.workLog.map((entry, index) => `<article class="log-entry box${index >= VISIBLE_LOG_ENTRIES ? ' extra' : ''}"><h3>${escapeHtml(entry.date)}</h3>${renderMarkdown(entry.content, resolveImage)}</article>`).join('')}
      ${renderWorkLogToggle(hasExtra, todo.workLog.length)}
      </div>`, { open: isOpen('work-log'), hint: String(todo.workLog.length), reorder: true })
    : '';
  const byId = { criteria: criteriaHtml, description: descriptionHtml, scanner: scannerHtml, triage: triageHtml, deps: depsHtml, resume: resumeHtml, 'work-log': workLogHtml };
  return order.map(id => byId[id]).join('');
}

// Optional render configuration travels in `options` so the exported surface
// stays small; each key keeps its previous default when omitted.
export function renderCanvas(todo, relations, nav, actions = {}, options = {}) {
  const { groups = [], proposals = [], policy = {}, savedOrders = {}, resolveImage = null } = options ?? {};
  const emptySettingsButton = '<button type="button" class="edit-button" data-settings title="Settings and About" aria-label="Settings and About"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l-.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.68 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg><span>Settings</span></button>';
  if (!todo) {
    const navigation = renderNavigation(nav);
    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Agendo Work Session</title>
    <link rel="stylesheet" href="/page.css"></head>
    <body><main class="empty"><div class="canvas-toolbar">${navigation}<div class="toolbar-actions">${emptySettingsButton}</div></div><h1>Agendo Work Session</h1><p>No todo selected. Choose a todo from the tree, board or history.</p><p class="error" id="status-message" role="status" aria-live="polite"></p></main><script src="/page.js"></script></body></html>`;
  }

  const profile = PROFILES[todo.status] ?? PROFILES.pending;
  // A saved layout only exists for statuses the user actually reordered; anything
  // stale, partial, or unknown falls back to the per-status default order.
  const order = normalizeSectionOrder(todo.status, savedOrders?.[todo.status]);
  const done = todo.criteria.filter(c => c.met).length;
  const total = todo.criteria.length;
  const percent = total ? Math.round((done / total) * 100) : 0;
  const sections = renderTodoSections(todo, relations, profile, order, { done, total, percent }, resolveImage);

  const statusPill = `<label class="badge-select"><span class="visually-hidden">Change status</span><select data-status-select class="badge status-${escapeHtml(todo.status)}" aria-label="Change status">${STATUS_OPTIONS.map(s => renderSelectOption(s, s === todo.status)).join('')}</select></label>`;

  const priorityPill = `<label class="badge-select"><span class="visually-hidden">Change priority</span><select data-priority-select class="badge badge-priority" aria-label="Change priority">${['p1', 'p2', 'p3'].map(p => renderSelectOption(p, p === todo.priority)).join('')}</select></label>`;

  const groupOptions = groups.map(group => renderSelectOption(group, group === todo.group)).join('');
  const groupPill = `<label class="badge-select"><span class="visually-hidden">Change group</span><select data-group-select class="badge badge-group" aria-label="Change group"><option value=""${!todo.group ? ' selected' : ''}>no group</option>${groupOptions}</select></label>`;
  const editButton = actions.edit ? '<button type="button" class="edit-button" data-edit title="Edit todo file" aria-label="Edit todo file"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m16 3 5 5-12 12H4v-5Z"/><path d="m13 6 5 5"/></svg><span>Edit</span></button>' : '';
  const copyContextButton = '<button type="button" class="edit-button" data-copy-context title="Copy context to clipboard" aria-label="Copy context to clipboard"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg><span>Copy Context</span></button>';
  const settingsButton = '<button type="button" class="edit-button" data-settings title="Settings and About" aria-label="Settings and About"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.68 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg><span>Settings</span></button>';
  const navigation = renderNavigation(nav, todo);

  const importGrouping = { file: 'File import', rule: 'Rule import', finding: 'Issue import' }[todo.scan?.grouping];
  const importPill = importGrouping
    ? `<span class="badge badge-import" title="${escapeHtml(scanTooltip(todo))}" aria-label="${escapeHtml(importGrouping)}">${escapeHtml(importGrouping)}</span>`
    : '';

  const validationItems = (todo.validation ?? []).map(renderValidationMessage).join('');
  const validationBanner = validationItems
    ? `<div class="validation-warning" role="alert"><strong>⚠ File structure issues:</strong><ul>${validationItems}</ul></div>`
    : '';

  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(displayTitle(todo))}</title>
  <link rel="stylesheet" href="/page.css"></head>
  <body data-todo-id="${escapeHtml(todo.id)}" data-status="${escapeHtml(todo.status)}" data-percent="${percent}" data-agent-visible="${actions.showAskAgent !== false}">
    <main>
      ${navigation || editButton || settingsButton || copyContextButton ? `<div class="canvas-toolbar">${navigation}<div class="toolbar-actions">${editButton}${copyContextButton}${settingsButton}</div></div>` : ''}
      ${validationBanner}
      <h1><span class="todo-id">#${escapeHtml(displayId(todo.id))}</span>${escapeHtml(displayTitle(todo))}</h1>
      <div class="meta">
        ${sourceBadge(todo.id)}
        ${statusPill}
        ${statusHelp(todo.status)}
        ${priorityPill}
        ${groupPill}
        ${todo.group ? `<button type="button" data-open-group="${escapeHtml(todo.group)}" title="Open group overview">Group overview</button>` : ''}
        ${importPill}
      </div>
      ${renderAgentControls([todo], actions)}
      ${proposals.length > 0 ? `<details class="proposal-details"><summary>Proposed Criteria Changes (${proposals.length})</summary>${renderProposalPanel(proposals, typeof actions.assertWritable === 'function', policy)}</details>` : ''}
      ${sections}
      <p class="error" id="status-message" role="status" aria-live="polite"></p>
    </main>
    <script src="/page.js"></script>
  </body></html>`;
}

export function renderGroupCanvas(groupName, members, nav, actions = {}, filters = {}) {
  const navigation = renderNavigation(nav, { id: `group:${groupName}`, title: `Group: ${groupName}`, status: 'pending', group: groupName });
  const settingsButton = '<button type="button" class="edit-button" data-settings title="Settings and About" aria-label="Settings and About"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l-.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.68 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg><span>Settings</span></button>';

  const filterBadges = [];
  if (filters?.status) filterBadges.push(`status: ${filters.status}`);
  if (filters?.priority) filterBadges.push(`priority: ${filters.priority}`);
  const filterBanner = filterBadges.length > 0
    ? `<div class="filter-banner" role="status">Filters active: ${filterBadges.join(' · ')}</div>`
    : '';

  const { statusCounts, activeMembers, terminalMembers } = summarizeGroupMembers(members);

  const summaryParts = [];
  if (statusCounts['in-progress']) summaryParts.push(`${statusCounts['in-progress']} in-progress`);
  if (statusCounts.pending) summaryParts.push(`${statusCounts.pending} pending`);
  if (statusCounts.ready) summaryParts.push(`${statusCounts.ready} ready`);
  if (statusCounts.completed) summaryParts.push(`${statusCounts.completed} completed`);
  if (statusCounts.cancelled) summaryParts.push(`${statusCounts.cancelled} cancelled`);
  if (statusCounts.backlogged) summaryParts.push(`${statusCounts.backlogged} backlogged`);
  const summary = summaryParts.join(' · ') || 'empty';

  const renderTodoRow = (todo) => {
    const done = todo.criteria.filter(c => c.met).length;
    const total = todo.criteria.length;
    const progress = total > 0 ? `${done}/${total}` : '';
    const blockedBy = (todo.dependencies && todo.dependencies.length > 0) ? `blocked by ${todo.dependencies.join(', ')}` : '';
    const progressBadge = progress ? `<span class="badge badge-progress">${escapeHtml(progress)}</span>` : '';
    const blockedNote = blockedBy ? `<span class="note">${escapeHtml(blockedBy)}</span>` : '';
    return `<li class="group-member">
      <button type="button" class="todo-link" data-open="${escapeHtml(todo.id)}"><span class="todo-id">#${escapeHtml(displayId(todo.id))}</span>${escapeHtml(displayTitle(todo))}</button>
      ${sourceBadge(todo.id)}
      <span class="badge status-${escapeHtml(todo.status)}">${escapeHtml(todo.status)}</span>
      <span class="badge badge-priority">${escapeHtml(todo.priority)}</span>
      ${progressBadge}
      ${blockedNote}
    </li>`;
  };

  const toolbar = navigation || settingsButton
    ? `<div class="canvas-toolbar">${navigation}<div class="toolbar-actions">${settingsButton}</div></div>`
    : '';
  const emptyMessage = members.length ? '' : '<p class="empty">No todos in this group.</p>';

  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Group: ${escapeHtml(groupName)}</title>
  <link rel="stylesheet" href="/page.css"></head>
  <body data-group="${escapeHtml(groupName)}" data-agent-visible="${actions.showAskAgent !== false}">
    <main>
      ${toolbar}
      ${filterBanner}
      <h1><span class="group-id">Group:</span> ${escapeHtml(groupName)}</h1>
      <div class="meta">
        <span class="badge badge-group">Group: ${escapeHtml(groupName)}</span>
        <span class="badge">${members.length} todos</span>
      </div>
      <p class="group-summary">${escapeHtml(summary)}</p>
      ${renderAgentControls(members, actions)}
      ${renderGroupSection('Active', activeMembers, renderTodoRow)}
      ${renderGroupSection('Terminal', terminalMembers, renderTodoRow)}
      ${emptyMessage}
      <p class="error" id="status-message" role="status" aria-live="polite"></p>
    </main>
    <script src="/page.js"></script>
  </body></html>`;
}

function renderValidationMessage(message) {
  return `<li>${escapeHtml(message)}</li>`;
}

function summarizeGroupMembers(members) {
  const statusCounts = {};
  const activeMembers = [];
  const terminalMembers = [];
  for (const todo of members) {
    statusCounts[todo.status] = (statusCounts[todo.status] ?? 0) + 1;
    if (todo.status === 'completed' || todo.status === 'cancelled' || todo.status === 'backlogged') {
      terminalMembers.push(todo);
    } else {
      activeMembers.push(todo);
    }
  }
  return { statusCounts, activeMembers, terminalMembers };
}

function renderGroupSection(title, members, renderTodoRow) {
  if (!members.length) return '';
  return `<h2>${title}</h2><ul class="group-members">${members.map(renderTodoRow).join('')}</ul>`;
}

function todoItem(item, note) {
  const badges = `${sourceBadge(item.id)}<span class="badge status-${escapeHtml(item.status)}">${escapeHtml(item.status)}</span><span class="badge badge-priority">${escapeHtml(item.priority)}</span>`;
  const stateClass = item.satisfied || item.active === false ? 'settled' : '';
  const noteHtml = note ? `<span class="note">${note}</span>` : '';
  return `<li class="${stateClass}"><button type="button" class="todo-link" data-open="${escapeHtml(item.id)}"><span class="todo-id">#${escapeHtml(displayId(item.id))}</span>${escapeHtml(displayTitle(item))}</button>${badges}${noteHtml}</li>`;
}

function renderDependencyItem(dependency) {
  if (dependency.missing) {
    return `<li class="unresolved"><span class="todo-id">#${escapeHtml(displayId(dependency.id))}</span>${sourceBadge(dependency.id)}Not found<span class="note">unresolved dependency</span></li>`;
  }
  const notes = [];
  if (dependency.status === 'cancelled') notes.push('cancelled, reassess this todo');
  if (dependency.circular) notes.push('circular dependency');
  return todoItem(dependency, notes.join(' · '));
}

function renderBlockedBy(dependencies, blocked, terminal, open, depItems) {
  if (!dependencies.length) return '';
  const summaryClass = blocked && !terminal ? 'warn' : 'ok';
  const summary = blocked ? `${open} of ${dependencies.length} still open` : 'All dependencies satisfied';
  return `<h3>Blocked by</h3><p class="summary ${summaryClass}" role="status">${summary}</p><ul class="relations">${depItems}</ul>`;
}

function renderBlocks(dependents, waiting) {
  if (!dependents.length) return '';
  let summary = 'Nothing active is waiting on this';
  if (waiting > 0) {
    const todoVerb = waiting === 1 ? 'todo is' : 'todos are';
    summary = `${waiting} active ${todoVerb} waiting on this`;
  }
  const items = dependents.map(dependent => todoItem(dependent)).join('');
  return `<h3>Blocks</h3><p class="summary">${summary}</p><ul class="relations">${items}</ul>`;
}

function renderRelations({ blocked, dependencies, dependents }, terminal, profileOpen) {
  // A finished todo no longer blocks anything, so only its own blockers are worth showing.
  const shownDependents = terminal ? [] : dependents;
  if (dependencies.length === 0 && shownDependents.length === 0) return '';

  const open = dependencies.filter(d => !d.satisfied).length;
  const waiting = shownDependents.filter(d => d.active).length;
  const needsAttention = !terminal && (blocked || waiting > 0);

  const depItems = dependencies.map(renderDependencyItem).join('');
  const blockedBy = renderBlockedBy(dependencies, blocked, terminal, open, depItems);
  const blocks = renderBlocks(shownDependents, waiting);

  const parts = [];
  if (blocked && !terminal) {
    const blockerLabel = open === 1 ? 'blocker' : 'blockers';
    parts.push(`${open} open ${blockerLabel}`);
  }
  if (waiting > 0) parts.push(`${waiting} waiting`);
  const hint = parts.length > 0 ? parts.join(' · ') : 'nothing open';

  return collapsible('deps', 'Dependencies', `<div class="box">${blockedBy}${blocks}</div>`, { open: needsAttention || profileOpen, hint, auto: true, reorder: true });
}

function boardTitle(scope) {
  return scope === 'code-scanning' ? 'Code Scanning Board' : 'Todos Board';
}

function historyItemLabel(item) {
  if (item.kind === 'board') return boardTitle(item.scope);
  if (item.kind === 'group') return `Group: ${item.groupName ?? ''}`;
  if (item.kind === 'digest') return item.title || item.scope || 'Digest';
  const id = item.todoId ?? item.id;
  const title = item.title ?? '';
  return id ? `#${displayId(id)} ${title}`.trim() : title || 'Todo';
}

// Legacy data-open* attributes stay on history menu items so existing tests and
// any host wiring keep working; the client routes menu clicks through /nav instead.
function historyItemDataAttributes(item) {
  if (item.kind === 'board') return `data-open-board="${escapeHtml(item.scope ?? '')}"`;
  if (item.kind === 'group') return `data-open-group="${escapeHtml(item.groupName ?? '')}"`;
  if (item.kind === 'digest') return `data-open-digest="${escapeHtml(item.scope ?? '')}"`;
  const id = item.todoId ?? item.id;
  return id ? `data-open="${escapeHtml(id)}"` : '';
}

function renderHistoryMenu(direction, entries) {
  const items = (Array.isArray(entries) ? entries : []).map(item => {
    const statusClass = item.status ? ` status-border-${escapeHtml(item.status)}` : '';
    return `<button type="button" role="menuitem" class="history-menu-item${statusClass}" data-history-index="${Number(item.index)}" ${historyItemDataAttributes(item)}>${escapeHtml(historyItemLabel(item))}</button>`;
  }).join('');
  const label = direction === 'back' ? 'Back history' : 'Forward history';
  return `<div class="history-menu" data-history-menu="${direction}" role="menu" aria-label="${label}" hidden>${items}</div>`;
}

export function renderNavigation(nav, _currentTodo) {
  if (!nav) return '';

  return `<nav class="history" aria-label="Workspace history">
      <div class="history-controls">
        <button type="button" data-nav="back" aria-label="Back" title="Go back one step. Right-click for history"${nav.canBack ? '' : ' disabled'}>&larr;</button>
        ${renderHistoryMenu('back', nav.back)}
        <button type="button" data-nav="forward" aria-label="Forward" title="Go forward one step. Right-click for history"${nav.canForward ? '' : ' disabled'}>&rarr;</button>
        ${renderHistoryMenu('forward', nav.forward)}
      </div>
      <div class="omnibox" data-omnibox>
        <input type="text" class="omnibox-input" data-omnibox-input role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-controls="omnibox-listbox" aria-autocomplete="list" aria-label="Search todos or run commands" placeholder="Search todos or type &gt; for commands" autocomplete="off" spellcheck="false">
        <ul class="omnibox-list" id="omnibox-listbox" role="listbox" aria-label="Suggestions" data-omnibox-list hidden></ul>
      </div>
    </nav>`;
}
