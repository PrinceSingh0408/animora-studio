/* Dashboard screen: statistics, recently updated projects, quick actions. */
(function () {
  const A = window.Animora;
  A.views = A.views || {};
  const esc = A.util.esc;

  A.views.dashboard = {
    async render(root, ctx) {
      const projects = await A.store.listProjects();
      const lastBackup = await A.store.getMeta('lastBackupAt');
      const counts = {};
      A.config.statuses.forEach(function (s) { counts[s.id] = 0; });
      projects.forEach(function (p) { counts[p.status] = (counts[p.status] || 0) + 1; });

      const recent = projects.slice()
        .sort(function (a, b) { return Date.parse(b.updatedAt) - Date.parse(a.updatedAt); })
        .slice(0, 4);

      const tiles = '<a class="stat" href="#/projects"><b>' + projects.length + '</b><span>All projects</span></a>' +
        A.config.statuses.map(function (s) {
          return '<a class="stat s-' + s.id + '" href="#/projects?status=' + s.id + '"><b>' + counts[s.id] + '</b><span>' + esc(s.label) + '</span></a>';
        }).join('');

      let notice = '';
      const stale = !lastBackup || (Date.now() - Date.parse(lastBackup)) > 7 * 24 * 3600 * 1000;
      if (projects.length && stale) {
        notice = '<div class="notice"><b>Back up your work.</b> Projects are saved only inside this browser. ' +
          (lastBackup ? 'Your last backup was ' + esc(A.util.timeAgo(lastBackup)) + '.' : 'You have never made a backup.') +
          ' <button type="button" class="link-btn" data-go="export">Export a backup now</button></div>';
      }

      let recentHtml;
      if (!projects.length) {
        recentHtml = '<div class="empty"><h3>No projects yet</h3>' +
          '<p>Create your first animation project to get started.</p>' +
          '<button type="button" class="btn btn-primary" data-go="new">+ Create project</button>' +
          '<p class="small muted">Already have a backup file? <button type="button" class="link-btn" data-go="import">Import it</button></p></div>';
      } else {
        recentHtml = '<div class="grid">' + recent.map(A.components.projectCard).join('') + '</div>';
      }

      root.innerHTML =
        '<h1 class="page-title">Dashboard</h1>' +
        notice +
        '<section class="stats" aria-label="Project statistics">' + tiles + '</section>' +
        '<section><div class="row-between"><h2>Recently updated</h2>' +
          (projects.length > 4 ? '<a href="#/projects">See all</a>' : '') + '</div>' + recentHtml + '</section>' +
        '<section class="quick"><h2>Quick actions</h2><div class="btn-row">' +
          '<button type="button" class="btn btn-primary" data-go="new">+ New project</button>' +
          '<button type="button" class="btn btn-ghost" data-go="export">Export backup</button>' +
          '<button type="button" class="btn btn-ghost" data-go="import">Import backup</button>' +
        '</div></section>';

      A.components.bindProjectActions(root, ctx.refresh);
      root.addEventListener('click', async function (e) {
        const b = e.target.closest('[data-go]');
        if (!b) return;
        try {
          if (b.dataset.go === 'new') A.app.newProject();
          if (b.dataset.go === 'export') { await A.backup.exportAll(); ctx.refresh(); }
          if (b.dataset.go === 'import') A.backup.startImport(ctx.refresh);
        } catch (err) { A.ui.toast(err.message || 'Something went wrong.', 'error'); }
      });
    }
  };
})();
