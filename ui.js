/* Shared interface helpers: toast messages, pop-up windows, confirmations. */
(function () {
  const A = window.Animora;
  const esc = A.util.esc;

  function toast(message, type, ms) {
    const host = document.getElementById('toasts');
    if (!host) return;
    const el = document.createElement('div');
    el.className = 'toast toast-' + (type || 'info');
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');
    el.textContent = message;
    host.appendChild(el);
    while (host.children.length > 3) host.removeChild(host.firstChild);
    setTimeout(function () {
      el.classList.add('out');
      setTimeout(function () { el.remove(); }, 250);
    }, ms || 3500);
  }

  /* Pop-up window.
     options: { title, body (HTML string or Node), actions:[{label,value,kind}],
                onOpen(bodyEl), onAction(value, bodyEl) -> return false to keep open }
     Returns a Promise with the clicked action's value (null if dismissed). */
  function modal(options) {
    return new Promise(function (resolve) {
      const previousFocus = document.activeElement;
      const backdrop = document.createElement('div');
      backdrop.className = 'modal-backdrop';
      backdrop.innerHTML =
        '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">' +
          '<div class="modal-head"><h2 id="modal-title">' + esc(options.title || '') + '</h2>' +
          '<button type="button" class="icon-btn" data-dismiss aria-label="Close">&times;</button></div>' +
          '<div class="modal-body"></div>' +
          '<div class="modal-foot"></div>' +
        '</div>';
      const dialog = backdrop.firstChild;
      const bodyEl = dialog.querySelector('.modal-body');
      const footEl = dialog.querySelector('.modal-foot');

      if (typeof options.body === 'string') bodyEl.innerHTML = options.body;
      else if (options.body) bodyEl.appendChild(options.body);

      (options.actions || []).forEach(function (a) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn ' + (a.kind === 'primary' ? 'btn-primary' : a.kind === 'danger' ? 'btn-danger' : 'btn-ghost');
        b.textContent = a.label;
        b.dataset.action = a.value;
        footEl.appendChild(b);
      });
      if (!footEl.children.length) footEl.remove();

      function onKey(e) { if (e.key === 'Escape') finish(null); }
      let finished = false;
      function finish(value) {
        if (finished) return;
        finished = true;
        document.removeEventListener('keydown', onKey);
        document.body.classList.remove('modal-open');
        backdrop.remove();
        if (previousFocus && previousFocus.focus) { try { previousFocus.focus(); } catch (e) { /* ignore */ } }
        resolve(value);
      }

      backdrop.addEventListener('mousedown', function (e) { if (e.target === backdrop) finish(null); });
      dialog.addEventListener('click', async function (e) {
        if (e.target.closest('[data-dismiss]')) { finish(null); return; }
        const btn = e.target.closest('[data-action]');
        if (!btn || !footEl.contains(btn)) return;
        const value = btn.dataset.action;
        const all = footEl.querySelectorAll('button');
        all.forEach(function (b) { b.disabled = true; });
        let keepOpen = false;
        try {
          if (options.onAction) keepOpen = (await options.onAction(value, bodyEl)) === false;
        } catch (err) {
          keepOpen = true;
          toast(err && err.message ? err.message : 'Something went wrong.', 'error', 6000);
        }
        if (keepOpen) { all.forEach(function (b) { b.disabled = false; }); return; }
        finish(value);
      });

      document.addEventListener('keydown', onKey);
      document.body.classList.add('modal-open');
      document.body.appendChild(backdrop);
      if (options.onOpen) options.onOpen(bodyEl);
      const first = bodyEl.querySelector('input,textarea,select');
      (first || dialog.querySelector('.modal-foot .btn') || dialog).focus();
    });
  }

  async function confirmBox(options) {
    const result = await modal({
      title: options.title,
      body: '<p class="modal-text">' + esc(options.message) + '</p>',
      actions: [
        { label: options.cancelLabel || 'Cancel', value: 'no' },
        { label: options.confirmLabel || 'OK', value: 'yes', kind: options.danger ? 'danger' : 'primary' }
      ]
    });
    return result === 'yes';
  }

  A.ui = { toast: toast, modal: modal, confirm: confirmBox };
})();
