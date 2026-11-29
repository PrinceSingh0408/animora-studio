/* Projects screen: search, status filter, sorting, project cards. */
(function () {
  const A = window.Animora;
  A.views = A.views || {};
  const esc = A.util.esc;

  A.views.projects = {
    async render(root, ctx) {
      const validStatus = A.config.statuses.map(function (s) { return s.id; });
      const state = {
        q: '',
        status: validStatus.indexOf(ctx.query.status) >= 0 ? ctx.query.status : 'all',
        sort: 'updated'
      };
      let all = await A.store.listProjects();

      const chips = [{ id: 'all', label: 'All' }].concat(A.config.statuses).map(function (s) {
        return '<button type="button" class="chip" data-status="' + s.id + '">' + esc(s.label) + '</button>';
      }).join('');

      root.innerHTML =
        '<div class="row-between"><h1 class="page-title">Projects</h1>' +
          '<button type="button" class="btn btn-primary btn-sm" id="pv-new">+ New</button></div>' +
        '<div class="toolbar">' +
          '<input id="pv-search" type="search" placeholder="Search projects..." aria-label="Search projects" autocomplete="off">' +
          '<select id="pv-sort" aria-label="Sort projects">' +
            '<option value="updated">Recently updated</option><option value="created">Newest first</option>' +
            '<option value="title">Title A-Z</option></select>' +
        '</div>' +
        '<div class="chips" role="group" aria-label="Filter by status">' + chips + '</div>' +
        '<p class="muted small" id="pv-count" aria-live="polite"></p>' +
        '<div id="pv-list"></div>';

      const listEl = root.querySelector('#pv-list');
      const countEl = root.querySelector('#pv-count');

      function paint() {
        root.querySelectorAll('.chip').forEach(function (c) {
          c.classList.toggle('active', c.dataset.status === state.status);
          c.setAttribute('aria-pressed', c.dataset.status === state.status ? 'true' : 'false');
        });
        const tokens = state.q.toLowerCase().split(/\s+/).filter(Boolean);
        let rows = all.filter(function (p) {
          if (state.status !== 'all' && p.status !== state.status) return false;
          if (!tokens.length) return true;
          const hay = [p.title, p.description, p.genre, p.language, p.audience, p.style].join(' ').toLowerCase();
          return tokens.every(function (t) { return hay.indexOf(t) >= 0; });
        });
        rows.sort(function (a, b) {
          if (state.sort === 'title') return a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });
          const key = state.sort === 'created' ? 'createdAt' : 'updatedAt';
          return Date.parse(b[key]) - Date.parse(a[key]);
        });

        countEl.textContent = all.length ? 'Showing ' + rows.length + ' of ' + all.length + ' project' + (all.length === 1 ? '' : 's') : '';
        if (!all.length) {
          listEl.innerHTML = '<div class="empty"><h3>No projects yet</h3><p>Create your first animation project.</p>' +
            '<button type="button" class="btn btn-primary" id="pv-empty-new">+ Create project</button></div>';
        } else if (!rows.length) {
          listEl.innerHTML = '<div class="empty"><h3>No matches</h3><p>Try a different search or filter.</p></div>';
        } else {
          listEl.innerHTML = '<div class="grid">' + rows.map(A.components.projectCard).join('') + '</div>';
        }
      }

      async function reload() {
        all = await A.store.listProjects();
        paint();
      }

      root.querySelector('#pv-search').addEventListener('input', A.util.debounce(function (e) {
        state.q = e.target.value; paint();
      }, 150));
      root.querySelector('#pv-sort').addEventListener('change', function (e) { state.sort = e.target.value; paint(); });
      root.querySelector('.chips').addEventListener('click', function (e) {
        const c = e.target.closest('.chip');
        if (c) { state.status = c.dataset.status; paint(); }
      });
      root.addEventListener('click', function (e) {
        if (e.target.id === 'pv-new' || e.target.id === 'pv-empty-new') A.app.newProject();
      });
      A.components.bindProjectActions(root, reload);
      paint();
    }
  };
})();
