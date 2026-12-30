import { renderNavigation } from './page.mjs';
import { escapeHtml } from './markdown.mjs';

export function renderDigestCanvas(scope, nav, nonce, _csp) {
  if (!['todos', 'code-scanning'].includes(scope)) throw new Error('Invalid digest scope');
  const bootstrap = String.raw`
    (() => {
      // Minimal Markdown renderer: headings, paragraphs, bullet/numbered lists,
      // fenced code, inline bold/italic styles, and local todo asset images.
      // Images only render when the server rewrote the destination to a
      // validated /asset/<capability>/<todoId>/<name> URL; anything else stays literal text.
      // Todo Markdown controls the alt text, so it is escaped here before it
      // is interpolated into the img attribute.
      const escapeHtml = ${escapeHtml.toString()};
      function inlineMarkdown(text) {
        return String(text)
          .replace(/!\[([^\]]*)\]\((\/asset\/[0-9a-f]{32}\/[A-Za-z0-9._%\-]+\/[A-Za-z0-9._\-]+)\)/g, (match, alt, url) => '<img src="' + url + '" alt="' + escapeHtml(alt) + '" loading="lazy">')
          .replace(new RegExp('\\*\\*(.+?)\\*\\*', 'g'), '<strong>$1</strong>')
          .replace(new RegExp('(^|[^*\\w])\\*(?!\\s)([^*]+?)\\*(?!\\w)', 'g'), '$1<em>$2</em>');
      }
      function renderMarkdown(markdown) {
        const lines = String(markdown).split(new RegExp('\\r?\\n'));
        const out = [];
        let paragraph = [];
        let list = null;
        let fence = null;
        const flushParagraph = () => {
          if (paragraph.length) out.push('<p>' + inlineMarkdown(paragraph.join(' ')) + '</p>');
          paragraph = [];
        };
        const flushList = () => {
          if (list) out.push('<' + list.tag + '>' + list.items.map(i => '<li>' + inlineMarkdown(i) + '</li>').join('') + '</' + list.tag + '>');
          list = null;
        };
        for (const line of lines) {
          if (fence !== null) {
            if (line.trim().startsWith('\`\`\`')) {
              out.push('<pre><code>' + fence.join('\n') + '</code></pre>');
              fence = null;
            } else {
              fence.push(line);
            }
            continue;
          }
          if (line.trim().startsWith('\`\`\`')) {
            flushParagraph();
            flushList();
            fence = [];
            continue;
          }
          const heading = line.match(new RegExp('^(#{1,6})\\s+(.+)$'));
          const bullet = line.match(new RegExp('^\\s*[-*]\\s+(.+)$'));
          const ordered = line.match(new RegExp('^\\s*\\d+\\.\\s+(.+)$'));
          if (heading) {
            flushParagraph();
            flushList();
            const level = Math.max(3, heading[1].length);
            out.push('<h' + level + '>' + inlineMarkdown(heading[2]) + '</h' + level + '>');
          } else if (bullet || ordered) {
            flushParagraph();
            const tag = bullet ? 'ul' : 'ol';
            if (list && list.tag !== tag) flushList();
            list ??= { tag, items: [] };
            list.items.push((bullet || ordered)[1]);
          } else if (line.trim() === '') {
            flushParagraph();
            flushList();
          } else {
            flushList();
            paragraph.push(line.trim());
          }
        }
        if (fence !== null) out.push('<pre><code>' + fence.join('\n') + '</code></pre>');
        flushParagraph();
        flushList();
        return out.join('');
      }

      const scope = ${JSON.stringify(scope)};
      const status = document.createElement('p');
      status.className = 'error';
      status.setAttribute('role', 'status');
      status.setAttribute('aria-live', 'polite');
      document.body.append(status);
      const refresh = async () => {
        try {
          const response = await fetch('/digest-snapshot');
          if (!response.ok) throw new Error(await response.text());
          const digest = await response.json();
          const container = document.getElementById('digest-content');
          if (container) {
            container.innerHTML = '';
            const div = document.createElement('div');
            div.className = 'digest-markdown';
            div.innerHTML = renderMarkdown(digest.content);
            container.appendChild(div);
          }
        } catch (error) {
          status.textContent = 'Could not load digest: ' + error.message;
        }
      };
      setInterval(refresh, 5000);
      refresh();
      const open = async (path, payload) => {
        try {
          const response = await fetch(path, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Agendo-Canvas': '1' },
            body: JSON.stringify(payload)
          });
          if (!response.ok) throw new Error(await response.text());
          location.reload();
        } catch (error) {
          status.textContent = 'Could not navigate: ' + error.message;
        }
      };
      for (const button of document.querySelectorAll('[data-nav]')) {
        button.addEventListener('click', () => open('/nav', { direction: button.dataset.nav }));
      }
      for (const button of document.querySelectorAll('[data-open]')) {
        if (button.closest('[data-history-menu]')) continue;
        button.addEventListener('click', () => open('/open', { todoId: button.dataset.open }));
      }
      for (const button of document.querySelectorAll('[data-open-board]')) {
        if (button.closest('[data-history-menu]')) continue;
        button.addEventListener('click', () => open('/open', { view: { kind: 'board', scope: button.dataset.openBoard } }));
      }
      for (const button of document.querySelectorAll('[data-open-digest]')) {
        if (button.closest('[data-history-menu]')) continue;
        button.addEventListener('click', () => open('/open', { view: { kind: 'digest', scope: button.dataset.openDigest } }));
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
      const post = async (path, payload) => {
        const response = await fetch(path, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Agendo-Canvas': '1' },
          body: JSON.stringify(payload),
        });
        if (!response.ok) throw new Error(await response.text());
      };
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
      // Clicking a todo reference in the digest opens that todo in the canvas.
      for (const link of document.querySelectorAll('a[href^="/open/"]')) {
        link.addEventListener('click', (e) => {
          e.preventDefault();
          const href = link.getAttribute('href');
          const todoId = href?.split('/').pop();
          if (todoId) open('/open', { todoId });
        });
      }
    })();
  `;
  const navigation = `<div class="canvas-toolbar">${renderNavigation(nav)}</div>`;
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Agendo Task Digest</title>
  <link rel="stylesheet" href="/page.css">
  <style>
    .digest-markdown {
      font-family: inherit;
      font-size: 0.95rem;
      line-height: 1.6;
      margin: 0;
      padding: 1rem;
      background: var(--bg-secondary, #252525);
      color: var(--fg-secondary, #d4d4d4);
      border-radius: 6px;
      border: 1px solid var(--border, #3a3a3a);
    }
    .digest-markdown h3 {
      margin-top: 1rem;
      margin-bottom: 0.5rem;
      font-size: 1.1rem;
    }
    .digest-markdown ul,
    .digest-markdown ol {
      margin: 0.5rem 0;
      padding-left: 1.5rem;
    }
    .digest-markdown li {
      margin-bottom: 0.25rem;
    }
    .digest-markdown strong {
      font-weight: bold;
    }
  </style>
</head>
<body>
  ${navigation}
  <main class="digest-view">
    <h1>Task Digest</h1>
    <div id="digest-content"></div>
  </main>
  <script nonce="${nonce}">${bootstrap}</script>
</body>
</html>`;
  return html;
}
