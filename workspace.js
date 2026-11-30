/* Project workspace: details, status, planned modules, history. */
(function () {
  const A = window.Animora;
  A.views = A.views || {};
  const esc = A.util.esc;
  const util = A.util;

  function row(label, value) {
    return '<div class="kv"><dt>' + esc(label) + '</dt><dd>' + (value ? esc(value) : '<span class="muted">Not set</span>') + '</dd></div>';
  }

  A.views.project = {
    async render(root, ctx) {
      const p = await A.store.getProject(ctx.id);
      if (!p) {
        root.innerHTML = '<div class="empty"><h3>Project not found</h3><p>It may have been deleted.</p>' +
          '<a class="btn btn-primary" href="#/projects">Back to projects</a></div>';
        return;
      }
      const history = await A.store.listHistory(p.id);
      const sc = await A.storyStore.counts(p.id);

      const statusOptions = A.config.statuses.map(function (s) {
        return '<option value="' + s.id + '"' + (s.id === p.status ? ' selected' : '') + '>' + esc(s.label) + '</option>';
      }).join('');

      const modules = A.config.modules.filter(function (m) { return m.patch; }).map(function (m) {
        return '<div class="module" aria-disabled="true"><b>' + esc(m.label) + '</b>' +
          '<span class="tag">Planned · Patch ' + String(m.patch).padStart(2, '0') + '</span></div>';
      }).join('');

      const hist = history.length
        ? '<ol class="timeline">' + history.slice(0, 25).map(function (h) {
            return '<li><span>' + esc(h.summary) + '</span><time datetime="' + esc(h.at) + '">' + esc(util.fmtDateTime(h.at)) + '</time></li>';
          }).join('') + '</ol>' + (history.length > 25 ? '<p class="muted small">Showing the latest 25 of ' + history.length + ' entries.</p>' : '')
        : '<p class="muted">No history yet.</p>';

      root.innerHTML =
        '<a class="back" href="#/projects">← All projects</a>' +
        '<section class="ws-hero">' +
          '<div class="cover">' + A.components.cover(p) + '</div>' +
          '<div class="ws-info">' +
            '<div>' + A.components.badge(p.status) + '</div>' +
            '<h1 class="page-title">' + esc(p.title) + '</h1>' +
            (A.components.metaLine(p) ? '<p class="meta">' + esc(A.components.metaLine(p)) + '</p>' : '') +
            '<div class="btn-row">' +
              '<button type="button" class="btn btn-primary btn-sm" data-act="edit" data-id="' + esc(p.id) + '">Edit</button>' +
              '<button type="button" class="btn btn-ghost btn-sm" data-act="export" data-id="' + esc(p.id) + '">Export backup</button>' +
              '<button type="button" class="btn btn-ghost btn-sm btn-danger-text" data-act="delete" data-id="' + esc(p.id) + '">Delete</button>' +
            '</div>' +
          '</div>' +
        '</section>' +
        '<section class="panel"><h2>Details</h2><dl class="kvs">' +
          row('Description', p.description) + row('Genre', p.genre) + row('Language', p.language) +
          row('Target audience', p.audience) + row('Animation style', p.style) +
          row('Created', util.fmtDateTime(p.createdAt)) + row('Last modified', util.fmtDateTime(p.updatedAt)) +
          row('Project ID', p.id) +
        '</dl>' +
        '<label class="field"><span>Change status</span><select id="ws-status">' + statusOptions + '</select></label></section>' +
        '<section class="panel"><h2>Story Studio</h2>' +
          '<p class="muted">' + (sc.hasStory ? sc.episodes + ' episode' + (sc.episodes === 1 ? '' : 's') + ' \u00B7 ' + sc.scenes + ' scene' + (sc.scenes === 1 ? '' : 's')
            : 'No story written yet.') + '</p>' +
          '<a class="btn btn-primary" href="#/story/' + encodeURIComponent(p.id) + '">' + (sc.hasStory ? 'Open story' : 'Start writing the story') + '</a></section>' +
        '<section class="panel"><h2>Other studio modules</h2>' +
          '<p class="muted small">These are not built yet. They will be added in later patches.</p>' +
          '<div class="modules">' + modules + '</div></section>' +
        '<section class="panel"><h2>History</h2>' + hist + '</section>';

      root.querySelector('#ws-status').addEventListener('change', async function (e) {
        try {
          await A.store.updateProject(p.id, { status: e.target.value });
          A.ui.toast('Status updated.', 'ok');
          ctx.refresh();
        } catch (err) {
          A.ui.toast(err.message || 'Could not update the status.', 'error');
          ctx.refresh();
        }
      });
      A.components.bindProjectActions(root, function (deleted) {
        if (deleted) location.hash = '#/projects'; else ctx.refresh();
      });
    }
  };
})();
