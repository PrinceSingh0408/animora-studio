/* Autosave for editors.
   - Saves about 1.2 seconds after you stop typing, and also when you leave the page.
   - Shows an honest status: Unsaved / Saving / Saved / NOT saved.
   - If the same item was changed in another tab, asks you before overwriting anything. */
(function () {
  const A = window.Animora;
  const savers = new Set();
  let conflictOpen = false;

  function clock() { return new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }); }

  function barHtml() {
    return '<div class="save-bar"><span id="save-status" class="save-status ok" role="status">All changes saved</span>' +
      '<button type="button" id="save-now" class="btn btn-ghost btn-sm">Save now</button></div>';
  }

  /* opts: root (element holding the bar), save(force) -> Promise, reload() -> reload screen */
  function create(opts) {
    const root = opts.root;
    const statusEl = root.querySelector('#save-status');
    const nowBtn = root.querySelector('#save-now');
    let dirty = false, timer = null, queue = Promise.resolve(), gone = false;

    function setStatus(text, cls) {
      if (!statusEl) return;
      statusEl.textContent = text;
      statusEl.className = 'save-status ' + (cls || '');
    }

    function markDirty() {
      if (gone) return;
      dirty = true;
      setStatus('Unsaved changes...', 'pending');
      clearTimeout(timer);
      timer = setTimeout(function () { flush(); }, 1200);
    }

    function flush() {
      clearTimeout(timer); timer = null;
      queue = queue.then(function () { return doSave(false); });
      return queue;
    }

    async function doSave(force) {
      if (!dirty) return true;
      dirty = false;
      setStatus('Saving...', 'pending');
      try {
        await opts.save(force);
        if (!dirty) setStatus('Saved at ' + clock(), 'ok');
        return true;
      } catch (err) {
        if (err && err.code === 'GONE') {
          dirty = false;
          setStatus('This item was deleted elsewhere', 'error');
          A.ui.toast('This item no longer exists, so it could not be saved.', 'error', 6000);
          return true;
        }
        dirty = true;
        if (err && err.code === 'CONFLICT') return handleConflict();
        setStatus('NOT saved. Tap "Save now" to try again.', 'error');
        A.ui.toast('Could not save: ' + (err && err.message ? err.message : 'unknown error'), 'error', 6000);
        return false;
      }
    }

    async function handleConflict() {
      if (conflictOpen) { setStatus('NOT saved. Changed elsewhere.', 'error'); return false; }
      conflictOpen = true;
      const choice = await A.ui.modal({
        title: 'Changed somewhere else',
        body: '<p class="modal-text">This was changed in another tab or window after you opened it. Nothing has been overwritten yet.</p>' +
          '<ul class="plain-list"><li><b>Keep mine</b>: replace the saved version with what is on your screen.</li>' +
          '<li><b>Use saved</b>: throw away what is on your screen and load the saved version.</li></ul>',
        actions: [
          { label: 'Decide later', value: 'later' },
          { label: 'Use saved', value: 'theirs', kind: 'danger' },
          { label: 'Keep mine', value: 'mine', kind: 'primary' }
        ]
      });
      conflictOpen = false;
      if (choice === 'mine') { dirty = true; return doSave(true); }
      if (choice === 'theirs') {
        dirty = false; gone = true; savers.delete(api);
        setTimeout(function () { opts.reload(); }, 0);
        return true;
      }
      setStatus('NOT saved. Changed elsewhere.', 'error');
      return false;
    }

    root.addEventListener('input', markDirty);
    root.addEventListener('change', markDirty);
    if (nowBtn) nowBtn.addEventListener('click', function () {
      dirty = true; flush().then(function (ok) { if (ok) A.ui.toast('Saved.', 'ok', 1500); });
    });

    const api = { markDirty: markDirty, flush: flush, isDirty: function () { return dirty; }, retire: function () { gone = true; clearTimeout(timer); } };
    savers.add(api);
    return api;
  }

  // Saves every open editor. Resolves true only if everything is saved.
  function flushAll() {
    return Promise.all(Array.from(savers).map(function (s) { return s.flush(); }))
      .then(function (r) { return r.every(Boolean); });
  }
  function reset() { savers.forEach(function (s) { s.retire(); }); savers.clear(); }

  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') flushAll(); });
  window.addEventListener('pagehide', function () { flushAll(); });

  A.autosave = { create: create, barHtml: barHtml, flushAll: flushAll, reset: reset };
})();
