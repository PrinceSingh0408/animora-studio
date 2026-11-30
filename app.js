/* App start-up, menu and screen switching (router). */
(function () {
  const A = window.Animora;
  const esc = A.util.esc;
  const main = document.getElementById('main');
  const drawer = document.getElementById('drawer');
  const backdrop = document.getElementById('drawer-backdrop');
  const menuBtn = document.getElementById('menu-btn');

  /* ---------- Menu ---------- */
  function buildMenu() {
    document.getElementById('drawer-nav').innerHTML = A.config.modules.map(function (m) {
      if (m.available) {
        return '<a class="nav-item" data-id="' + m.id + '" href="' + m.route + '">' + esc(m.label) + '</a>';
      }
      return '<div class="nav-item disabled" aria-disabled="true">' + esc(m.label) +
        '<span class="tag">Planned · Patch ' + String(m.patch).padStart(2, '0') + '</span></div>';
    }).join('');
    document.getElementById('drawer-foot').textContent =
      'v' + A.config.version + ' · Patch ' + String(A.config.patch).padStart(2, '0');
  }

  function openMenu() {
    drawer.removeAttribute('inert');
    drawer.classList.add('open');
    backdrop.hidden = false;
    menuBtn.setAttribute('aria-expanded', 'true');
    const first = drawer.querySelector('a');
    if (first) first.focus();
  }
  function closeMenu() {
    if (!drawer.classList.contains('open')) return;
    drawer.classList.remove('open');
    drawer.setAttribute('inert', '');
    backdrop.hidden = true;
    menuBtn.setAttribute('aria-expanded', 'false');
  }

  function markActive(name) {
    const id = name === 'project' ? 'projects' : (name === 'episode' || name === 'scene') ? 'story' : name;
    document.querySelectorAll('#drawer-nav .nav-item[data-id]').forEach(function (a) {
      a.classList.toggle('active', a.dataset.id === id);
      if (a.dataset.id === id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }

  /* ---------- Router ---------- */
  function parseHash() {
    const raw = location.hash.replace(/^#\/?/, '');
    const parts = raw.split('?');
    const segs = parts[0].split('/').filter(Boolean);
    const query = {};
    new URLSearchParams(parts[1] || '').forEach(function (v, k) { query[k] = v; });
    let id = null;
    if (segs[1]) { try { id = decodeURIComponent(segs[1]); } catch (e) { id = segs[1]; } }
    return { name: segs[0] || 'dashboard', id: id, query: query };
  }

  let lastName = null;
  let currentHash = location.hash;
  // Returns false (and changes nothing on screen) if unsaved text could not be saved.
  async function route(keepScroll) {
    const saved = await A.autosave.flushAll();
    if (!saved) {
      A.ui.toast('Your latest changes are not saved yet, so you stayed on this page.', 'error', 6000);
      return false;
    }
    A.autosave.reset();

    const r = parseHash();
    const view = A.views[r.name];
    closeMenu();
    markActive(r.name);

    const el = document.createElement('div');
    el.className = 'view';
    main.replaceChildren(el);

    if (!view) {
      el.innerHTML = '<div class="empty"><h3>Page not found</h3><a class="btn btn-primary" href="#/dashboard">Go to dashboard</a></div>';
      return true;
    }
    el.innerHTML = '<p class="muted loading">Loading...</p>';
    const ctx = { id: r.id, query: r.query, refresh: function (leave) { if (!leave) route(true); else route(); } };
    try {
      el.innerHTML = '';
      await view.render(el, ctx);
    } catch (err) {
      console.error(err);
      el.innerHTML = '<div class="empty"><h3>This screen could not load</h3><p>' + esc(err && err.message ? err.message : err) +
        '</p><button type="button" class="btn btn-primary" id="retry">Try again</button></div>';
      const b = el.querySelector('#retry');
      if (b) b.addEventListener('click', function () { route(); });
    }
    if (!keepScroll || lastName !== r.name) window.scrollTo(0, 0);
    lastName = r.name;
    currentHash = location.hash;
    return true;
  }

  /* ---------- Actions used by several screens ---------- */
  async function newProject() {
    try {
      const saved = await A.projectForm.open(null);
      if (saved) {
        A.ui.toast('Project created.', 'ok');
        location.hash = '#/project/' + encodeURIComponent(saved.id);
      }
    } catch (err) {
      A.ui.toast('Could not create the project: ' + (err.message || err), 'error', 6000);
    }
  }

  A.app = { newProject: newProject, refresh: function () { return route(true); } };
  A.router = { parseHash: parseHash };

  /* ---------- Global error safety net ---------- */
  let lastErrorAt = 0;
  function report(msg) {
    if (Date.now() - lastErrorAt < 4000) return;
    lastErrorAt = Date.now();
    A.ui.toast('Something went wrong: ' + msg, 'error', 6000);
  }
  window.addEventListener('error', function (e) { report(e.message || 'unknown error'); });
  window.addEventListener('unhandledrejection', function (e) {
    report(e.reason && e.reason.message ? e.reason.message : 'unknown error');
  });

  /* ---------- Start ---------- */
  async function start() {
    buildMenu();
    menuBtn.addEventListener('click', openMenu);
    document.getElementById('drawer-close').addEventListener('click', closeMenu);
    backdrop.addEventListener('click', closeMenu);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });
    document.getElementById('new-btn').addEventListener('click', newProject);

    try {
      await A.db.open();
    } catch (err) {
      const box = document.getElementById('boot-error');
      box.hidden = false;
      box.innerHTML = '<b>Animora cannot save data in this browser.</b><br>' + esc(err.message || err) +
        '<br><small>Tips: do not use private/incognito mode, and make sure browser storage is not blocked.</small>';
      return;
    }
    let reverting = false;
    window.addEventListener('hashchange', async function () {
      if (reverting) { reverting = false; return; }
      const ok = await route();
      if (!ok) { reverting = true; location.hash = currentHash; }
    });
    route();
  }

  start();
})();
