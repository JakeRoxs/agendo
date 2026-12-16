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

  document.querySelectorAll('select[data-setting], input[type="checkbox"][data-setting]').forEach(control => {
    control.addEventListener('change', () => perform(control, {
      action: control.dataset.setting,
      value: control.type === 'checkbox' ? control.checked : control.value,
      scope: control.dataset.scope,
      status: control.dataset.status,
    }));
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
