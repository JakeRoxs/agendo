{
  const message = document.getElementById('status-message');
  const parentOrigin = (() => {
    try {
      const origin = new URL(document.referrer).origin;
      return origin === 'null' ? null : origin;
    } catch {
      return null;
    }
  })();
  const post = (path, payload) => fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Agendo-Canvas': '1' },
    body: JSON.stringify(payload)
  });

  document.addEventListener('click', event => {
    const link = event.target instanceof Element ? event.target.closest('a[target="_blank"]') : null;
    if (!link) return;
    if (link.href.startsWith('sonarqube-issue://')) {
      // URL-free scanner reference: the extension host resolves the scanner
      // server URL from workspace settings at click time. The finding key and
      // project travel in the query so no hostname is ever persisted.
      event.preventDefault();
      let key;
      let project;
      let branch;
      try {
        const url = new URL(link.href);
        key = url.searchParams.get('key') ?? '';
        project = url.searchParams.get('project') ?? '';
        branch = url.searchParams.get('branch') ?? undefined;
      } catch {
        return;
      }
      if (window.parent !== window && parentOrigin) {
        window.parent.postMessage({ type: 'agendo:openScanIssue', key, project, branch }, parentOrigin);
      } else {
        message.textContent = 'Open this finding from the Agendo extension to resolve the scanner URL.';
      }
      return;
    }
    const url = new URL(link.href, location.href);
    if (url.protocol !== 'https:') return;
    event.preventDefault();
    if (window.parent !== window && parentOrigin) {
      window.parent.postMessage({ type: 'agendo:openExternal', url: url.href }, parentOrigin);
    } else {
      window.open(url.href, '_blank', 'noopener,noreferrer');
    }
  });

  for (const box of document.querySelectorAll('input[data-index]')) {
    box.addEventListener('change', async () => {
      box.disabled = true;
      try {
        const res = await post('/toggle', { index: Number(box.dataset.index), met: box.checked });
        if (!res.ok) throw new Error(await res.text());
        location.reload();
      } catch (err) {
        box.checked = !box.checked;
        box.disabled = false;
        message.textContent = 'Could not update: ' + err.message;
      }
    });
  }

  for (const link of document.querySelectorAll('[data-open]')) {
    if (link.closest('[data-history-menu]')) continue;
    link.addEventListener('click', async () => {
      try {
        const res = await post('/open', { todoId: link.dataset.open });
        if (!res.ok) throw new Error(await res.text());
        location.reload();
      } catch (err) {
        message.textContent = 'Could not open todo: ' + err.message;
      }
    });
  }

  document.querySelector('[data-open-select]')?.addEventListener('change', async e => {
    try {
      const selected = e.target.selectedOptions[0];
      const groupName = selected?.dataset.groupName;
      const scope = selected?.dataset.boardScope;
      let payload;
      if (scope) payload = { view: { kind: 'board', scope } };
      else if (groupName !== undefined) payload = { view: { kind: 'group', groupName } };
      else payload = { todoId: e.target.value };
      const res = await post('/open', payload);
      if (!res.ok) throw new Error(await res.text());
      location.reload();
    } catch (err) {
      message.textContent = 'Could not open todo: ' + err.message;
    }
  });

  for (const button of document.querySelectorAll('[data-open-group]')) {
    if (button.closest('[data-history-menu]')) continue;
    button.addEventListener('click', async () => {
      try {
        const res = await post('/open', { view: { kind: 'group', groupName: button.dataset.openGroup } });
        if (!res.ok) throw new Error(await res.text());
        location.reload();
      } catch (err) {
        message.textContent = 'Could not open group: ' + err.message;
      }
    });
  }

  for (const button of document.querySelectorAll('[data-open-board]')) {
    if (button.closest('[data-history-menu]')) continue;
    button.addEventListener('click', async () => {
      try {
        const res = await post('/open', { view: { kind: 'board', scope: button.dataset.openBoard } });
        if (!res.ok) throw new Error(await res.text());
        location.reload();
      } catch (err) {
        message.textContent = 'Could not open board: ' + err.message;
      }
    });
  }

  for (const button of document.querySelectorAll('[data-open-digest]')) {
    if (button.closest('[data-history-menu]')) continue;
    button.addEventListener('click', async () => {
      try {
        const res = await post('/open', { view: { kind: 'digest', scope: button.dataset.openDigest } });
        if (!res.ok) throw new Error(await res.text());
        location.reload();
      } catch (err) {
        message.textContent = 'Could not open digest: ' + err.message;
      }
    });
  }

  for (const btn of document.querySelectorAll('[data-nav]')) {
    btn.addEventListener('click', async () => {
      try {
        const res = await post('/nav', { direction: btn.dataset.nav });
        if (!res.ok) throw new Error(await res.text());
        location.reload();
      } catch (err) {
        message.textContent = 'Could not navigate: ' + err.message;
      }
    });
  }

  document.querySelector('[data-status-select]')?.addEventListener('change', async e => {
    const select = e.target;
    select.disabled = true;
    try {
      const res = await post('/status', { status: select.value });
      if (!res.ok) throw new Error(await res.text());
      location.reload();
    } catch (err) {
      select.disabled = false;
      message.textContent = 'Could not change status: ' + err.message;
    }
  });

  document.querySelector('[data-priority-select]')?.addEventListener('change', async e => {
    const select = e.target;
    select.disabled = true;
    try {
      const res = await post('/priority', { priority: select.value });
      if (!res.ok) throw new Error(await res.text());
      location.reload();
    } catch (err) {
      select.disabled = false;
      message.textContent = 'Could not change priority: ' + err.message;
    }
  });

  document.querySelector('[data-group-select]')?.addEventListener('change', async e => {
    const select = e.target;
    select.disabled = true;
    try {
      const res = await post('/group', { group: select.value });
      if (!res.ok) throw new Error(await res.text());
      location.reload();
    } catch (err) {
      select.disabled = false;
      message.textContent = 'Could not change group: ' + err.message;
    }
  });

  document.querySelector('[data-edit]')?.addEventListener('click', async event => {
    const button = event.currentTarget;
    button.disabled = true;
    message.textContent = '';
    try {
      const res = await post('/edit', {});
      if (!res.ok) throw new Error(await res.text());
    } catch (err) {
      message.textContent = 'Could not open editor: ' + err.message;
    } finally {
      button.disabled = false;
    }
  });

  document.querySelector('[data-settings]')?.addEventListener('click', () => {
    location.href = '/settings';
  });

  let clipboardResolve = null;
  if (parentOrigin && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('message', (event) => {
      if (event.source !== window.parent || event.origin !== parentOrigin) return;
      if (event.data?.type === 'clipboardResult') {
        clipboardResolve?.(event.data.success);
        clipboardResolve = null;
      }
    });
  }

  async function copyText(text) {
    // Try VS Code extension host clipboard first (reliable in webviews)
    if (typeof window !== 'undefined' && window.parent && parentOrigin) {
      try {
        const success = await new Promise((resolve) => {
          clipboardResolve = resolve;
          window.parent.postMessage({ type: 'agendo:copyToClipboard', text }, parentOrigin);
          // Fallback timer: if no response in 500ms, assume unsupported
          setTimeout(() => { resolve(false); }, 500);
        });
        if (success) return true;
      } catch { /* fall through to browser APIs */ }
    }

    // Browser clipboard API
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Webviews can deny the async clipboard API; try the legacy path next.
    }

    // The caller exposes a selected, visible copy field when browser clipboard
    // access is unavailable; avoid the deprecated execCommand API.
    return false;
  }

  function showManualCopy(text) {
    message.textContent = 'Clipboard unavailable. Select the text below and copy it manually:';
    let area = document.querySelector('[data-manual-copy]');
    if (!area) {
      area = document.createElement('textarea');
      area.dataset.manualCopy = '';
      area.setAttribute('readonly', '');
      area.setAttribute('aria-label', 'Context to copy');
      area.rows = 12;
      area.style.width = '100%';
      message.after(area);
    }
    area.value = text;
    area.focus();
    area.select();
  }

  document.querySelector('[data-copy-context]')?.addEventListener('click', async event => {
    const button = event.currentTarget;
    button.disabled = true;
    message.textContent = '';
    try {
      const res = await post('/context', {});
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      const text = [
        `# ${data.id}: ${data.title}`,
        `Status: ${data.status} | Priority: ${data.priority}${formatGroup(data.group)}`,
        '',
        data.description ? `## Description\n${data.description}` : '',
        '',
        data.criteria?.length ? `## Acceptance Criteria (${data.criteria.filter(c => c.met).length}/${data.criteria.length} met)` : '',
        ...(data.criteria || []).map((c, i) => `- [${c.met ? 'x' : ' '}] ${c.text}`),
        '',
        formatDependencies(data.dependencies),
        '',
        data.resumeContext ? `## Resume Context\n${data.resumeContext}` : '',
        '',
        data.scannerEvidence ? `## Scanner Evidence\n${data.scannerEvidence}` : ''
      ].filter(Boolean).join('\n');
      if (await copyText(text)) {
        message.textContent = 'Context copied to clipboard';
        setTimeout(() => { message.textContent = ''; }, 3000);
      } else {
        showManualCopy(text);
      }
    } catch (err) {
      message.textContent = 'Could not copy context: ' + err.message;
    } finally {
      button.disabled = false;
    }
  });

  function formatGroup(group) {
    return group ? ` | Group: ${group}` : '';
  }

  function formatDependencies(dependencies) {
    if (!dependencies?.length) return '';
    const entries = dependencies.map(dependency => `- ${dependency.id}: ${dependency.title} (${dependency.status})`);
    return `## Dependencies\n${entries.join('\n')}`;
  }

  const agentDialog = document.querySelector('[data-agent-dialog]');
  const agentMessage = document.querySelector('[data-agent-message]');
  const agentPrompt = document.querySelector('[data-agent-prompt]');
  const agentSend = document.querySelector('[data-agent-send]');
  const agentSession = document.querySelector('[data-agent-session]');
  let agentRequestId;
  let agentSubmitted = false;
  let agentSending = false;
  let agentStale = false;
  const requestJson = async (path, payload) => {
    const res = await post(path, payload);
    if (!res.ok) throw new Error(await res.text());
    return res.json();
  };
  const showAgentState = state => {
    if (agentSend) agentSend.disabled = agentStale || agentSubmitted || agentSending || !state.supported || ['busy', 'sending', 'queued', 'closed'].includes(state.status);
    if (!agentSession) return;
    agentSession.textContent = !state.supported
      ? 'Direct sending is unavailable in this host. Use Copy Request with your preferred agent.'
      : state.message || `Owning session: ${state.status}. Sending admits a request, not proof that work started or finished.`;
  };
  document.querySelector('[data-agent-preview]')?.addEventListener('click', async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      const view = document.body.dataset.todoId
        ? { kind: 'todo', todoId: document.body.dataset.todoId }
        : { kind: 'group', groupName: document.body.dataset.group };
      const preview = await requestJson('/agent/preview', { view, intent: document.querySelector('[data-agent-intent]').value });
      agentRequestId = preview.requestId;
      agentSubmitted = false;
      agentStale = false;
      agentMessage.textContent = '';
      agentPrompt.value = preview.prompt;
      showAgentState(preview.state);
      agentDialog.showModal();
    } catch (err) {
      message.textContent = 'Could not preview request: ' + err.message;
    } finally {
      button.disabled = false;
    }
  });
  agentSend?.addEventListener('click', async () => {
    if (!agentRequestId || agentSending || agentSubmitted) return;
    agentSending = true;
    agentSend.disabled = true;
    agentMessage.textContent = 'Submitting request. Agent work has not been confirmed.';
    try {
      const result = await requestJson('/agent/send', { requestId: agentRequestId });
      agentSubmitted = result.success === true;
      agentMessage.textContent = result.message;
    } catch (err) {
      agentMessage.textContent = 'Could not submit request: ' + err.message + '. Preview again if the selection changed.';
    } finally {
      agentSending = false;
      agentSend.disabled = agentStale || agentSubmitted;
    }
  });
  document.querySelector('[data-agent-copy]')?.addEventListener('click', async () => {
    agentMessage.textContent = await copyText(agentPrompt.value)
      ? 'Request copied. Paste it into your chosen agent session.'
      : 'Clipboard unavailable. Select the request text above and copy it manually.';
    if (agentMessage.textContent.startsWith('Clipboard')) {
      agentPrompt.focus();
      agentPrompt.select();
    }
  });
  document.querySelector('[data-agent-close]')?.addEventListener('click', () => agentDialog.close());

  const reportDialog = document.querySelector('[data-report-dialog]');
  const reportPrompt = document.querySelector('[data-report-prompt]');
  const reportSummary = document.querySelector('[data-report-summary]');
  const reportMessage = document.querySelector('[data-report-message]');
  const reportGenerate = document.querySelector('[data-report-generate]');
  let reportPreviewData = null;
  let reportGenerating = false;

  document.querySelector('[data-report-preview]')?.addEventListener('click', async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      const view = document.body.dataset.todoId
        ? { kind: 'todo', todoId: document.body.dataset.todoId }
        : { kind: 'group', groupName: document.body.dataset.group };
      const preview = await requestJson('/report/preview', { view });
      reportPreviewData = preview;
      reportSummary.textContent = `Matched: ${preview.matched} completed todo(s) | Included: ${preview.included} | Omitted: ${preview.omitted}`;
      reportPrompt.value = preview.prompt;
      reportMessage.textContent = '';
      reportGenerate.disabled = !preview.matched;
      reportDialog.showModal();
    } catch (err) {
      message.textContent = 'Could not preview report: ' + err.message;
    } finally {
      button.disabled = false;
    }
  });

  reportGenerate?.addEventListener('click', async () => {
    if (!reportPreviewData || reportGenerating) return;
    reportGenerating = true;
    reportGenerate.disabled = true;
    reportMessage.textContent = 'Generating report. The agent will respond in the owning session.';
    try {
      const result = await requestJson('/report/generate', { prompt: reportPreviewData.prompt });
      reportMessage.textContent = result.message;
    } catch (err) {
      reportMessage.textContent = 'Could not generate report: ' + err.message;
    } finally {
      reportGenerating = false;
      reportGenerate.disabled = true;
    }
  });

  document.querySelector('[data-report-copy]')?.addEventListener('click', async () => {
    if (!reportPreviewData) return;
    const ok = await copyText(reportPreviewData.prompt);
    reportMessage.textContent = ok
      ? 'Report request copied. Paste it into your chosen agent session.'
      : 'Clipboard unavailable. Select the request text above and copy it manually.';
    if (!ok) { reportPrompt.focus(); reportPrompt.select(); }
  });

  document.querySelector('[data-report-close]')?.addEventListener('click', () => reportDialog?.close());

  const proposalView = () => ({ kind: 'todo', todoId: document.body.dataset.todoId });
  const setApproval = async policy => {
    await requestJson('/proposals/policy', { view: proposalView(), policy });
    location.reload();
  };
  for (const button of document.querySelectorAll('[data-approval-set], [data-approval-pause]')) {
    button.addEventListener('click', async () => {
      button.disabled = true;
      try {
        const choice = button.dataset.approvalPause !== undefined ? 'manual' : document.querySelector('[data-approval-choice]').value;
        await setApproval(choice === 'manual' ? { mode: 'manual' } : { mode: 'auto', scope: choice === 'auto-todo' ? 'todo' : 'workspace' });
      } catch (err) {
        message.textContent = 'Could not change approval mode: ' + err.message;
      } finally {
        button.disabled = false;
      }
    });
  }
  let proposalSubmission;
  document.querySelector('[data-proposal-import]')?.addEventListener('click', async event => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      const text = document.querySelector('[data-proposal-input]').value;
      const input = JSON.parse(text);
      if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Expected an object containing changes');
      if (!proposalSubmission || proposalSubmission.text !== text) {
        proposalSubmission = { text, requestId: [...crypto.getRandomValues(new Uint8Array(16))].map(byte => byte.toString(16).padStart(2, '0')).join('') };
        try {
          const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
          const fingerprint = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
          const key = 'agendo-proposal-retry-' + document.body.dataset.todoId;
          const cached = JSON.parse(sessionStorage.getItem(key) || 'null');
          if (cached?.fingerprint === fingerprint && /^[a-f0-9]{32}$/.test(cached.requestId)) proposalSubmission.requestId = cached.requestId;
          // Cache only a digest and replay ID, never proposal evidence or approval authority.
          sessionStorage.setItem(key, JSON.stringify({ fingerprint, requestId: proposalSubmission.requestId }));
          proposalSubmission.retryKey = key;
        } catch { /* In-memory retry protection still works when browser storage is unavailable. */ }
      }
      await requestJson('/proposals/create', { view: proposalView(), changes: input.changes, requestId: proposalSubmission.requestId });
      try { if (proposalSubmission.retryKey) sessionStorage.removeItem(proposalSubmission.retryKey); } catch { /* ignore unavailable storage */ }
      location.reload();
    } catch (err) {
      message.textContent = 'Could not submit proposal: ' + err.message + '. Check the change record before retrying.';
    } finally {
      button.disabled = false;
    }
  });
  for (const card of document.querySelectorAll('[data-proposal-id]')) {
    const panel = card.closest('[data-proposals]');
    const apply = card.querySelector('[data-proposal-apply]');
    const reject = card.querySelector('[data-proposal-reject]');
    const confirmation = card.querySelector('[data-proposal-confirm]');
    const status = card.querySelector('[data-proposal-message]');
    const selected = () => [...card.querySelectorAll('[data-proposal-change]:checked:not(:disabled)')].map(box => box.dataset.proposalChange);
    let pending = false;
    const updateButtons = () => {
      apply.disabled = pending || panel.dataset.canApply !== 'true' || !confirmation?.checked || !selected().length;
      reject.disabled = pending || !selected().length;
    };
    card.addEventListener('change', updateButtons);
    updateButtons();
    for (const [button, path] of [[apply, '/proposals/apply'], [reject, '/proposals/reject']]) {
      button.addEventListener('click', async () => {
        if (pending || button.disabled) return;
        const changeIds = selected();
        pending = true;
        updateButtons();
        status.textContent = path.endsWith('apply') ? 'Applying only the selected checkbox changes...' : 'Rejecting only the selected changes...';
        try {
          await requestJson(path, { view: proposalView(), proposalId: card.dataset.proposalId, changeIds });
          location.reload();
        } catch (err) {
          status.textContent = 'Could not process proposal: ' + err.message + '. Inspect the current todo before retrying.';
          if (confirmation) confirmation.checked = false;
        } finally {
          pending = false;
          updateButtons();
        }
      });
    }
    card.querySelector('[data-proposal-copy]')?.addEventListener('click', async event => {
      const button = event.currentTarget;
      button.disabled = true;
      try {
        const result = await requestJson('/proposals/list', { view: proposalView() });
        const proposal = result.proposals.find(item => item.id === card.dataset.proposalId);
        if (!proposal) throw new Error('Proposal is no longer available');
        const text = [
          `Proposal for ${proposal.todoId}: ${proposal.title} (${proposal.state})`,
          `Workspace: ${proposal.workspaceRoot}`, `File: ${proposal.revision.path}`, `Revision: ${proposal.revision.content}`,
          `Approval: ${proposal.approval?.mode ?? 'manual'} / ${proposal.approval?.outcome ?? proposal.state}`,
          proposal.approval?.message ?? '',
          proposal.approval?.manualAction ? `Later manual decision: ${proposal.approval.manualAction}` : '',
          'This record is not authorization to reapply changes. Applied entries are history. Local progress does not establish remote verification.',
          ...proposal.changes.map(change => `\nCriterion ${change.criterionIndex + 1}: ${change.text}\n${change.before ? 'Met' : 'Not met'} -> ${change.after ? 'Met' : 'Not met'} (${change.state})\nRationale: ${change.rationale}\nEvidence: ${change.evidence}`)
        ].join('\n');
        if (await copyText(text)) status.textContent = 'Change record copied. Applied entries should not be repeated.';
        else showManualCopy(text);
      } catch (err) {
        status.textContent = 'Could not copy proposal: ' + err.message;
      } finally {
        button.disabled = false;
      }
    });
  }

  // Omnibox: search todos or run commands (leading ">"). Suggestions are built
  // with DOM APIs only, so untrusted titles never pass through innerHTML.
  const omniboxInput = document.querySelector('[data-omnibox-input]');
  const omniboxList = document.querySelector('[data-omnibox-list]');
  const openCanvasView = async view => {
    const res = await post('/open', { view });
    if (!res.ok) throw new Error(await res.text());
    location.reload();
  };
  const OMNIBOX_COMMANDS = [
    { label: 'Open Settings', run: () => { location.href = '/settings'; } },
    { label: 'Open extension settings', run: () => requestJson('/settings/action', { action: 'open-extension-settings' }) },
    { label: 'Open Todos Board', run: () => openCanvasView({ kind: 'board', scope: 'todos' }) },
    { label: 'Open Code Scanning Board', run: () => openCanvasView({ kind: 'board', scope: 'code-scanning' }) },
    { label: 'Open Task Digest', run: () => openCanvasView({ kind: 'digest', scope: 'todos' }) },
    { label: 'Open Code Scanning Digest', run: () => openCanvasView({ kind: 'digest', scope: 'code-scanning' }) },
  ];
  let omniboxItems = [];
  let omniboxActive = -1;
  let omniboxSearchTimer = null;
  let omniboxSearchController = null;
  let omniboxRequestSeq = 0;

  const omniboxCancelSearch = () => {
    omniboxSearchController?.abort();
    omniboxSearchController = null;
    omniboxRequestSeq++;
  };

  const omniboxClose = () => {
    clearTimeout(omniboxSearchTimer);
    omniboxCancelSearch();
    if (omniboxList) { omniboxList.hidden = true; omniboxList.textContent = ''; }
    omniboxItems = [];
    omniboxActive = -1;
    omniboxInput?.setAttribute('aria-expanded', 'false');
    omniboxInput?.removeAttribute('aria-activedescendant');
  };

  const omniboxSetActive = index => {
    omniboxActive = index;
    const options = [...(omniboxList?.querySelectorAll('[role="option"]') ?? [])];
    options.forEach((option, i) => {
      const active = i === index;
      option.classList.toggle('active', active);
      option.setAttribute('aria-selected', String(active));
    });
    if (index >= 0 && options[index]) {
      omniboxInput?.setAttribute('aria-activedescendant', options[index].id);
      options[index].scrollIntoView({ block: 'nearest' });
    } else {
      omniboxInput?.removeAttribute('aria-activedescendant');
    }
  };

  const omniboxExecute = async item => {
    if (!item?.run) return;
    omniboxClose();
    try {
      await item.run();
    } catch (err) {
      message.textContent = 'Could not run command: ' + err.message;
    }
  };

  const commandItems = query => {
    const text = query.replace(/^>\s*/, '').trim().toLowerCase();
    return OMNIBOX_COMMANDS
      .filter(command => !text || command.label.toLowerCase().includes(text))
      .map(command => ({ label: command.label, detail: 'Command', run: command.run }));
  };

  const omniboxRender = items => {
    omniboxItems = items;
    omniboxActive = -1;
    omniboxInput?.removeAttribute('aria-activedescendant');
    if (!omniboxList) return;
    omniboxList.textContent = '';
    for (const [index, item] of items.entries()) {
      const option = document.createElement('li');
      option.id = `omnibox-option-${index}`;
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', 'false');
      option.className = 'omnibox-option';
      const label = document.createElement('span');
      label.className = 'omnibox-option-label';
      label.textContent = item.label;
      option.append(label);
      if (item.detail) {
        const detail = document.createElement('span');
        detail.className = 'omnibox-option-detail';
        detail.textContent = item.detail;
        option.append(detail);
      }
      option.addEventListener('click', () => omniboxExecute(item));
      option.addEventListener('mouseenter', () => omniboxSetActive(index));
      omniboxList.append(option);
    }
    if (items.length) {
      omniboxList.hidden = false;
      omniboxInput?.setAttribute('aria-expanded', 'true');
    } else {
      omniboxClose();
    }
  };

  const omniboxSearch = async query => {
    const text = query.trim();
    if (!text) { omniboxRender(commandItems('')); return; }
    const seq = ++omniboxRequestSeq;
    omniboxSearchController?.abort();
    const controller = new AbortController();
    omniboxSearchController = controller;
    try {
      const res = await fetch('/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Agendo-Canvas': '1' },
        body: JSON.stringify({ query: text }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      if (seq !== omniboxRequestSeq) return;
      const list = Array.isArray(data) ? data : (data.results ?? data.todos ?? []);
      const results = list.map(item => {
        const id = item.todoId ?? item.id;
        return {
          label: id ? formatSearchLabel(id, item.title) : (item.title ?? ''),
          detail: item.status ?? '',
          run: async () => {
            const opened = await post('/open', { todoId: id });
            if (!opened.ok) throw new Error(await opened.text());
            location.reload();
          },
        };
      });
      omniboxRender(results);
    } catch (err) {
      if (err.name !== 'AbortError' && seq === omniboxRequestSeq) message.textContent = 'Search failed: ' + err.message;
    }
  };

  function formatSearchLabel(id, title) {
    return `#${id} ${title ?? ''}`.trim();
  }

  omniboxInput?.addEventListener('input', () => {
    const query = omniboxInput.value;
    clearTimeout(omniboxSearchTimer);
    if (query.startsWith('>') || !query.trim()) { omniboxCancelSearch(); omniboxRender(commandItems(query)); return; }
    omniboxSearchTimer = setTimeout(() => { void omniboxSearch(query); }, 250);
  });

  omniboxInput?.addEventListener('focus', () => {
    const query = omniboxInput.value;
    if (query.startsWith('>') || !query.trim()) { clearTimeout(omniboxSearchTimer); omniboxCancelSearch(); omniboxRender(commandItems(query)); return; }
    if (!query.trim()) { omniboxRender(commandItems('')); return; }
    void omniboxSearch(query);
  });

  omniboxInput?.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!omniboxItems.length) return;
      event.preventDefault();
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      let next = omniboxActive + delta;
      if (next < 0) next = omniboxItems.length - 1;
      if (next >= omniboxItems.length) next = 0;
      omniboxSetActive(next);
    } else if (event.key === 'Enter') {
      const item = omniboxItems[omniboxActive];
      if (item) { event.preventDefault(); void omniboxExecute(item); }
    } else if (event.key === 'Escape' && !omniboxList?.hidden) {
      event.preventDefault();
      event.stopPropagation();
      omniboxClose();
    }
  });

  document.addEventListener('click', event => {
    if (omniboxList?.hidden) return;
    const target = event.target;
    if (!(target instanceof Element) || !target.closest('[data-omnibox]')) omniboxClose();
  });

  // Back/Forward context menus: right-click or the ContextMenu key opens the
  // directional history list; selecting an entry jumps via /nav {index}.
  const closeHistoryMenus = () => {
    for (const menu of document.querySelectorAll('[data-history-menu]')) menu.hidden = true;
  };
  for (const button of document.querySelectorAll('[data-nav]')) {
    const menu = document.querySelector(`[data-history-menu="${button.dataset.nav}"]`);
    if (!menu) continue;
    const items = [...menu.querySelectorAll('[data-history-index]')];
    const openMenu = () => {
      closeHistoryMenus();
      menu.hidden = false;
      items[0]?.focus();
    };
    const toggleMenu = () => { if (menu.hidden) openMenu(); else { menu.hidden = true; button.focus(); } };
    button.addEventListener('contextmenu', event => { event.preventDefault(); toggleMenu(); });
    button.addEventListener('keydown', event => {
      if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) { event.preventDefault(); toggleMenu(); }
    });
    for (const [index, item] of items.entries()) {
      item.addEventListener('click', async () => {
        menu.hidden = true;
        button.focus();
        try {
          const res = await post('/nav', { index: Number(item.dataset.historyIndex) });
          if (!res.ok) throw new Error(await res.text());
          location.reload();
        } catch (err) {
          message.textContent = 'Could not navigate: ' + err.message;
        }
      });
      item.addEventListener('keydown', event => {
        if (event.key === 'Escape') { event.preventDefault(); menu.hidden = true; button.focus(); }
        else if (event.key === 'ArrowDown' && index < items.length - 1) { event.preventDefault(); items[index + 1].focus(); }
        else if (event.key === 'ArrowUp') { event.preventDefault(); if (index > 0) items[index - 1].focus(); else button.focus(); }
      });
    }
  }
  document.addEventListener('click', event => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (!target.closest('[data-history-menu]') && !target.closest('[data-nav]')) closeHistoryMenus();
  });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeHistoryMenus(); });

  // Sections start open (dependencies open only when something needs attention); a manual
  // toggle is remembered per todo, so each todo keeps its own layout when you come back to it.
  const currentTodo = document.body.dataset.todoId;
  for (const section of document.querySelectorAll('details.collapsible')) {
    const key = 'agendo-section-' + currentTodo + '-' + document.body.dataset.status + '-' + section.dataset.section;
    const saved = sessionStorage.getItem(key);
    if (saved !== null) section.open = saved === '1';
    section.addEventListener('toggle', () => sessionStorage.setItem(key, section.open ? '1' : '0'));
  }

  for (const link of document.querySelectorAll('[data-section-link]')) {
    link.addEventListener('click', event => {
      const target = document.getElementById(link.dataset.sectionLink);
      if (!target) return;
      event.preventDefault();
      for (let section = target; section; section = section.parentElement?.closest('details')) {
        section.open = true;
      }
      target.querySelector('summary')?.focus();
      target.scrollIntoView({ block: 'start' });
    });
  }

  // Section reordering: drag a handle, or focus one and press arrow up/down.
  // The resulting order is saved per status in workspace settings, so every
  // work item in that status shares it and other statuses keep independent orders.
  // A failed save restores the previous arrangement.
  const sectionHandles = [...document.querySelectorAll('[data-section-handle]')];
  if (sectionHandles.length) {
    const status = document.body.dataset.status;
    const sectionOf = handle => handle.closest('section');
    const orderedHandles = () => [...document.querySelectorAll('[data-section-handle]')];
    const orderFromDom = () => orderedHandles().map(handle => handle.dataset.sectionHandle);
    const save = async () => {
      const res = await post('/settings/action', { action: 'set-section-order', status, order: orderFromDom() });
      if (!res.ok) throw new Error(await res.text());
    };
    const restore = previous => {
      const byId = new Map(orderedHandles().map(handle => [handle.dataset.sectionHandle, sectionOf(handle)]));
      for (const id of previous) {
        const section = byId.get(id);
        if (section) section.parentElement.appendChild(section);
      }
    };
    let saving = false;
    const commit = async previous => {
      // One save at a time: reorder input is ignored while a save is pending,
      // so a late response or failure can never roll back or stale a newer move.
      saving = true;
      message.textContent = 'Saving section order…';
      try {
        await save();
        message.textContent = 'Section order saved for ' + status + ' todos.';
      } catch (err) {
        restore(previous);
        message.textContent = 'Could not save section order: ' + err.message;
      } finally {
        saving = false;
      }
    };
    let dragged = null;
    let dragOrder = null;
    let dropTarget = null;
    const setDropTarget = target => {
      if (dropTarget === target) return;
      dropTarget?.classList.remove('drop-target');
      dropTarget = target;
      dropTarget?.classList.add('drop-target');
    };
    const clearDropTarget = () => setDropTarget(null);
    for (const handle of sectionHandles) {
      const section = sectionOf(handle);
      handle.addEventListener('dragstart', event => {
        if (saving) {
          event.preventDefault();
          return;
        }
        dragged = section;
        dragOrder = orderFromDom();
        event.dataTransfer?.setData('text/plain', handle.dataset.sectionHandle);
        if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
        section.classList.add('dragging');
      });
      handle.addEventListener('dragend', () => {
        dragged?.classList.remove('dragging');
        dragged = null;
        clearDropTarget();
      });
      // A plain click on the handle must not toggle the section underneath it.
      handle.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
      });
      handle.addEventListener('keydown', event => {
        if (saving) {
          event.preventDefault();
          return;
        }
        const handles = orderedHandles();
        const index = handles.indexOf(handle);
        if (event.key === 'ArrowUp' && index > 0) {
          event.preventDefault();
          const previous = orderFromDom();
          const target = sectionOf(handles[index - 1]);
          target.parentElement.insertBefore(section, target);
          handle.focus();
          void commit(previous);
        } else if (event.key === 'ArrowDown' && index < handles.length - 1) {
          event.preventDefault();
          const previous = orderFromDom();
          const target = sectionOf(handles[index + 1]);
          target.parentElement.insertBefore(section, target.nextSibling);
          handle.focus();
          void commit(previous);
        }
      });
    }
    for (const handle of sectionHandles) {
      const section = sectionOf(handle);
      section.addEventListener('dragover', event => {
        if (!dragged || section === dragged || saving) return;
        event.preventDefault();
        if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
        setDropTarget(section);
      });
      section.addEventListener('dragleave', event => {
        // dragleave bubbles from descendants while the pointer is still inside
        // this section; keep the target active until it actually exits.
        if (event.relatedTarget && section.contains(event.relatedTarget)) return;
        if (dropTarget === section) clearDropTarget();
      });
      section.addEventListener('drop', event => {
        if (!dragged || section === dragged) return;
        if (saving) {
          // A keyboard move may have started a save while this drag was
          // active. Reject the drop and cancel the drag instead of starting
          // an overlapping commit or rolling back to the pre-save order.
          dragged.classList.remove('dragging');
          dragged = null;
          dragOrder = null;
          clearDropTarget();
          return;
        }
        event.preventDefault();
        const rect = section.getBoundingClientRect();
        const after = event.clientY >= rect.top + rect.height / 2;
        const moving = dragged;
        moving.classList.remove('dragging');
        clearDropTarget();
        section.parentElement.insertBefore(moving, after ? section.nextSibling : section);
        const previous = dragOrder;
        dragOrder = null;
        void commit(previous);
      });
    }
  }

  const logs = document.getElementById('work-log-entries');
  const toggle = document.getElementById('toggle-log');
  const logKey = 'agendo-log-expanded-' + currentTodo;
  const applyLog = expanded => {
    logs?.classList.toggle('show-all', expanded);
    if (toggle) {
      toggle.textContent = expanded ? 'Show fewer' : toggle.dataset.label;
      toggle.setAttribute('aria-expanded', String(expanded));
    }
  };
  applyLog(sessionStorage.getItem(logKey) === '1');
  toggle?.addEventListener('click', () => {
    const expanded = !logs.classList.contains('show-all');
    sessionStorage.setItem(logKey, expanded ? '1' : '0');
    applyLog(expanded);
  });

  // Status lifecycle help: click/tap/keyboard opens, Escape or outside click closes.
  const statusHelp = document.getElementById('status-help');
  statusHelp?.addEventListener('toggle', () => {
    if (!statusHelp.open) return;
    const close = event => {
      if (!statusHelp.contains(event.target)) {
        statusHelp.open = false;
        document.removeEventListener('click', close);
        document.removeEventListener('keydown', onKey);
      }
    };
    const onKey = event => {
      if (event.key === 'Escape') {
        statusHelp.open = false;
        document.removeEventListener('click', close);
        document.removeEventListener('keydown', onKey);
      }
    };
    setTimeout(() => {
      document.addEventListener('click', close);
      document.addEventListener('keydown', onKey);
    }, 0);
  });

  function celebrate(text) {
    message.textContent = text;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'celebration';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.width = innerWidth;
    canvas.height = innerHeight;
    const banner = document.createElement('div');
    banner.className = 'celebration-banner';
    banner.setAttribute('aria-hidden', 'true');
    banner.textContent = text;
    document.body.append(canvas, banner);
    const ctx = canvas.getContext('2d');
    const colors = ['#4caf50', '#ffbf7f', '#4da3ff', '#ff7fbf', '#ffff7f'];
    const pieces = Array.from({ length: 160 }, () => ({
      x: canvas.width / 2, y: canvas.height * 0.4,
      vx: (Math.random() - 0.5) * 16, vy: -Math.random() * 14 - 4,
      size: 5 + Math.random() * 6, rot: Math.random() * 6,
      color: colors[Math.floor(Math.random() * colors.length)]
    }));
    const start = performance.now();
    (function frame(now) {
      const t = now - start;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of pieces) {
        p.vy += 0.35; p.x += p.vx; p.y += p.vy; p.rot += 0.15;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        ctx.restore();
      }
      if (t > 3500) banner.style.opacity = '0';
      if (t < 4500) requestAnimationFrame(frame);
      else { canvas.remove(); banner.remove(); }
    })(start);
  }

  // Celebrate only on a transition, so reopening an already-finished todo stays quiet.
  const { todoId, status, percent } = document.body.dataset;
  const key = 'agendo-last-' + todoId;
  const last = JSON.parse(sessionStorage.getItem(key) || 'null');
  if (last) {
    if (status === 'completed' && last.status !== 'completed') {
      // Only celebrate completion if criteria haven't already hit 100 (which would
      // have fired its own celebration on the previous load).
      if (last.percent < 100) celebrate('Todo complete! 🎉');
    } else if (Number(percent) === 100 && last.percent < 100 && status !== 'completed') {
      celebrate('All criteria met! ✅');
    }
  }
  sessionStorage.setItem(key, JSON.stringify({ status, percent: Number(percent) }));

  const activityEl = document.querySelector('[data-agent-activity]');
  const activityDot = document.querySelector('[data-agent-dot]');
  const activityText = document.querySelector('[data-agent-status-text]');

  function updateActivityIndicator(state) {
    if (!activityEl || !activityDot || !activityText) return;
    const statusMap = {
      'unknown': { text: 'Session status unknown', class: '' },
      'queued': { text: 'Request admitted, awaiting agent', class: 'queued' },
      'busy': { text: 'Agent is working', class: 'busy' },
      'idle': { text: 'Agent is idle', class: 'idle' },
      'sending': { text: 'Sending request', class: 'sending' },
      'failed': { text: 'Session error occurred', class: 'failed' },
      'closed': { text: 'Session closed', class: 'closed' },
      'disconnected': { text: 'Disconnected from session', class: 'disconnected' },
      'no-response': { text: 'No response since request; check owning chat', class: 'no-response' }
    };
    const info = statusMap[state.status] ?? statusMap['unknown'];
    activityText.textContent = !state.supported ? 'Agent unavailable on this host' : info.text;
    activityDot.title = !state.supported ? 'Agent unavailable on this host' : info.text;
    activityDot.className = 'agent-activity-dot' + (info.class ? ' ' + info.class : '');
  }

  // Todo and group pages carry an explicit visibility marker so a preference
  // change is honored even before the first baseline or while a dialog is open.
  // Views without the marker skip the check and cannot reload-loop on it.
  const agentVisible = document.body.dataset.agentVisible;
  const versionVisibility = text => {
    const index = text.lastIndexOf('|');
    const suffix = index === -1 ? '' : text.slice(index + 1);
    return suffix === 'true' || suffix === 'false' ? suffix : null;
  };
  let version = null;
  setInterval(async () => {
    try {
      const next = await (await fetch('/version')).text();
      if (agentVisible !== undefined) {
        const visible = versionVisibility(next);
        if (visible !== null && visible !== agentVisible) {
          location.reload();
          return;
        }
      }
      if (version !== null && next !== version) {
        // Keep the inspected packet visible; the server rejects stale submissions.
        if (agentDialog?.open) {
          agentStale = true;
          if (agentSend) agentSend.disabled = true;
          agentMessage.textContent = 'The selection or workspace changed. Close and preview again before sending or copying.';
          return;
        }
        location.reload();
      }
      version = next;
      // Non-agent hosts render no indicator; skip state polling entirely there.
      if (!activityEl) return;
      const state = await requestJson('/agent/state', {});
      updateActivityIndicator(state);
      if (agentDialog?.open && !agentStale) showAgentState(state);
    } catch {
      // Server is gone; the host will reopen the canvas
    }
  }, 3000);
}
