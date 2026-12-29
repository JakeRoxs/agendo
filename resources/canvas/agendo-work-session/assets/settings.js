(() => {
  const message = document.getElementById('status-message');
  const setMessage = (text, state = 'info') => {
    if (!message) return;
    message.textContent = text;
    message.className = state === 'info' ? 'settings-status' : `settings-status is-${state}`;
  };
  const post = (path, payload) => fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Agendo-Canvas': '1' },
    body: JSON.stringify(payload)
  });

  const perform = async (element, payload) => {
    if (element.dataset.saving === 'true') return;
    element.dataset.saving = 'true';
    const controls = element.matches('form') ? [...element.querySelectorAll('input, button')] : [element];
    controls.forEach(control => { control.disabled = true; });
    setMessage('Saving…', 'saving');
    try {
      const res = await post('/settings/action', payload);
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      if (data.reload !== false) location.reload();
      else setMessage('Saved.', 'success');
    } catch (err) {
      setMessage('Could not save setting: ' + err.message, 'error');
    } finally {
      delete element.dataset.saving;
      controls.forEach(control => { control.disabled = false; });
    }
  };

  // Board preference controls carry scope and, for per-column overrides, the
  // status or card field they apply to. Forward only the dataset keys the
  // server understands so unrelated attributes do not leak into the payload.
  const BOARD_CONTROL_FIELDS = ['scope', 'status', 'field', 'limit', 'columnSort'];
  const boardPayload = control => {
    const payload = {
      action: control.dataset.setting,
      value: control.type === 'checkbox' ? control.checked : control.value,
    };
    for (const key of BOARD_CONTROL_FIELDS) {
      if (control.dataset[key] !== undefined) payload[key] = control.dataset[key];
    }
    if (control.dataset.setting === 'set-board-column-sort') payload.columnSort = control.value;
    if (control.dataset.setting === 'set-board-wip-limit') payload.limit = Number(control.value);
    return payload;
  };

  document.querySelectorAll('select[data-setting], input[type="checkbox"][data-setting], input[type="number"][data-setting]').forEach(control => {
    control.addEventListener('change', () => perform(control, boardPayload(control)));
  });

  // Status and card field order edits swap two adjacent entries and post the
  // full ordered array so the server never reconstructs a partial order. Each
  // list carries its own id attribute (`data-status` or `data-field`) and
  // payload key (`statuses` or `fields`).
  document.querySelectorAll('.settings-order-list[data-setting]').forEach(list => {
    const setting = list.dataset.setting;
    const idKey = setting === 'set-board-card-field-order' ? 'field' : 'status';
    const payloadKey = setting === 'set-board-card-field-order' ? 'fields' : 'statuses';
    list.querySelectorAll('button[data-move]').forEach(button => {
      button.addEventListener('click', () => {
        if (button.disabled) return;
        const ids = list.dataset.order.split(',').filter(Boolean);
        const index = ids.indexOf(button.dataset[idKey]);
        const step = button.dataset.move === 'up' ? -1 : 1;
        const target = index + step;
        if (index < 0 || target < 0 || target >= ids.length) return;
        [ids[index], ids[target]] = [ids[target], ids[index]];
        list.dataset.order = ids.join(',');
        // `perform` owns its own error reporting and pending guard, so the
        // rejection is intentionally not surfaced to the click handler.
        void perform(button, {
          action: setting,
          scope: list.dataset.scope,
          [payloadKey]: ids,
        });
      });
    });
  });

  document.querySelectorAll('form[data-setting]').forEach(form => {
    form.addEventListener('submit', event => {
      event.preventDefault();
      return perform(form, { action: form.dataset.setting, value: form.elements.value.value });
    });
  });

  document.querySelectorAll('[data-action]').forEach(link => {
    link.addEventListener('click', async e => {
      e.preventDefault();
      // Reuse the pending guard so repeated clicks on component actions do
      // not stack duplicate commands while one is still running.
      if (link.dataset.saving === 'true') return;
      link.dataset.saving = 'true';
      link.setAttribute('aria-disabled', 'true');
      const action = link.dataset.action;
      const component = link.dataset.component;
      const scope = link.dataset.scope;
      try {
        const res = await post('/settings/action', { action, component, scope });
        if (!res.ok) throw new Error(await res.text());
        const data = await res.json();
        if (data.reload !== false) location.reload();
      } catch (err) {
        setMessage('Could not complete action: ' + err.message, 'error');
      } finally {
        delete link.dataset.saving;
        link.removeAttribute('aria-disabled');
      }
    });
  });
})();
