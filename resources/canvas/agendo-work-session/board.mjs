import { readFileSync } from 'node:fs';
import { renderNavigation } from './page.mjs';

// Only transport and navigation are host-specific. The board document is also used by VS Code.
export function renderBoardCanvas(scope, nav, nonce, csp) {
  if (!['todos', 'code-scanning'].includes(scope)) throw new Error('Invalid board scope');
  const bootstrap = String.raw`
    (() => {
      const scope = ${JSON.stringify(scope)};
      const listeners = new Set();
      let queue = Promise.resolve();
      let pending = 0;
      let revision = 0;
      let lastSnapshot;
      const status = document.createElement('p');
      status.className = 'error';
      status.setAttribute('role', 'status');
      status.setAttribute('aria-live', 'polite');
      document.body.append(status);
      const emit = message => { for (const listener of listeners) listener(message); };
      const post = async (path, payload) => {
        const response = await fetch(path, {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Agendo-Canvas': '1' },
          body: JSON.stringify(payload)
        });
        if (!response.ok) throw new Error(await response.text());
        return response.json();
      };
      const refresh = async (force = false) => {
        const requested = revision;
        const response = await fetch('/board-snapshot');
        if (response.status === 400) { location.reload(); return; }
        if (!response.ok) throw new Error(await response.text());
        const snapshot = await response.json();
        if (requested !== revision) return;
        const serialized = JSON.stringify(snapshot);
        if (force || serialized !== lastSnapshot) emit({ type: 'snapshot', snapshot });
        lastSnapshot = serialized;
      };
      // The host object is assigned, not returned, so the listener wiring
      // below still runs. Returning early left search, commands, and the
      // history menus inert because every statement after the return was
      // unreachable.
      const host = {
        getState: () => { try { return JSON.parse(sessionStorage.getItem('agendo-board-' + scope) || '{}'); } catch { return {}; } },
        setState: state => { try { sessionStorage.setItem('agendo-board-' + scope, JSON.stringify(state)); } catch { /* Storage is optional. */ } },
        onMessage: listener => listeners.add(listener),
        postMessage: message => {
          if (message.type === 'settings') {
            location.href = '/settings';
            return;
          }
          pending++;
          revision++;
          queue = queue.then(async () => {
            status.textContent = '';
            if (message.type !== 'ready') {
              if (['setStatus', 'setPriority', 'delete'].includes(message.type)) emit({ type: 'busy', todoId: message.todoId });
              const result = await post('/board-message', message);
              if (result.view?.kind !== 'board' || result.view.scope !== scope) { location.reload(); return; }
            }
            await refresh(true);
          }).catch(async error => {
            status.textContent = 'Could not update board: ' + error.message;
            try { await refresh(true); } catch { /* Keep the original failure visible. */ }
          }).finally(() => { pending--; });
        }
      };
      setInterval(() => {
        if (!pending) refresh().catch(error => { status.textContent = 'Could not refresh board: ' + error.message; });
      }, 1500);
      const open = async (path, payload) => {
        try { await post(path, payload); location.reload(); }
        catch (error) { status.textContent = 'Could not navigate: ' + error.message; }
      };
      for (const button of document.querySelectorAll('[data-nav]')) button.addEventListener('click', () => open('/nav', { direction: button.dataset.nav }));
      for (const button of document.querySelectorAll('[data-open]')) {
        if (button.closest('[data-history-menu]')) continue;
        button.addEventListener('click', () => open('/open', { todoId: button.dataset.open }));
      }
      for (const button of document.querySelectorAll('[data-open-group]')) {
        if (button.closest('[data-history-menu]')) continue;
        button.addEventListener('click', () => open('/open', { view: { kind: 'group', groupName: button.dataset.openGroup } }));
      }
      for (const button of document.querySelectorAll('[data-open-board]')) {
        if (button.closest('[data-history-menu]')) continue;
        button.addEventListener('click', () => open('/open', { view: { kind: 'board', scope: button.dataset.openBoard } }));
      }
      // Omnibox: search todos or run commands (leading ">"). Suggestions are
      // built with DOM APIs only, so untrusted titles never pass through innerHTML.
      const omniboxInput = document.querySelector('[data-omnibox-input]');
      const omniboxList = document.querySelector('[data-omnibox-list]');
      const OMNIBOX_COMMANDS = [
        { label: 'Open Settings', run: () => { location.href = '/settings'; } },
        { label: 'Open extension settings', run: () => post('/settings/action', { action: 'open-extension-settings' }) },
        { label: 'Open Todos Board', run: () => open('/open', { view: { kind: 'board', scope: 'todos' } }) },
        { label: 'Open Code Scanning Board', run: () => open('/open', { view: { kind: 'board', scope: 'code-scanning' } }) },
        { label: 'Open Task Digest', run: () => open('/open', { view: { kind: 'digest', scope: 'todos' } }) },
        { label: 'Open Code Scanning Digest', run: () => open('/open', { view: { kind: 'digest', scope: 'code-scanning' } }) },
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
        } catch (error) {
          status.textContent = 'Could not run command: ' + error.message;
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
          option.id = 'omnibox-option-' + index;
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
          const response = await fetch('/search', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Agendo-Canvas': '1' },
            body: JSON.stringify({ query: text }),
            signal: controller.signal,
          });
          if (!response.ok) throw new Error(await response.text());
          const data = await response.json();
          if (seq !== omniboxRequestSeq) return;
          const list = Array.isArray(data) ? data : (data.results ?? data.todos ?? []);
          const results = list.map(item => {
            const id = item.todoId ?? item.id;
            return {
              label: id ? '#' + id + ' ' + (item.title ?? '') : (item.title ?? ''),
              detail: item.status ?? '',
              run: () => open('/open', { todoId: id }),
            };
          });
          omniboxRender(results);
        } catch (error) {
          if (error.name !== 'AbortError' && seq === omniboxRequestSeq) status.textContent = 'Search failed: ' + error.message;
        }
      };
      omniboxInput?.addEventListener('input', () => {
        const query = omniboxInput.value;
        clearTimeout(omniboxSearchTimer);
        if (query.startsWith('>') || !query.trim()) { omniboxCancelSearch(); omniboxRender(commandItems(query)); return; }
        omniboxSearchTimer = setTimeout(() => { void omniboxSearch(query); }, 250);
      });
      omniboxInput?.addEventListener('focus', () => {
        const query = omniboxInput.value;
        if (query.startsWith('>') || !query.trim()) { clearTimeout(omniboxSearchTimer); omniboxCancelSearch(); omniboxRender(commandItems(query)); return; }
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
        const menu = document.querySelector('[data-history-menu="' + button.dataset.nav + '"]');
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
              await post('/nav', { index: Number(item.dataset.historyIndex) });
              location.reload();
            } catch (error) {
              status.textContent = 'Could not navigate: ' + error.message;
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
      document.querySelector('[data-open-select]')?.addEventListener('change', event => {
        const option = event.target.selectedOptions[0];
        const view = option.dataset.boardScope ? { kind: 'board', scope: option.dataset.boardScope }
          : option.dataset.groupName !== undefined ? { kind: 'group', groupName: option.dataset.groupName }
          : { kind: 'todo', todoId: option.value };
        open('/open', { view });
      });
      return host;
    })();
  `;
  const navigation = renderNavigation(nav);
  return readFileSync(new URL('./board.html', import.meta.url), 'utf8')
    .replaceAll('__AGENDO_BOARD_NONCE__', nonce)
    .replace('__AGENDO_BOARD_CSP__', csp)
    .replace('__AGENDO_BOARD_HOST__', () => bootstrap)
    .replace('__AGENDO_BOARD_STYLES__', '<link rel="stylesheet" href="/page.css">')
    .replace('__AGENDO_BOARD_NAV__', () => navigation);
}
