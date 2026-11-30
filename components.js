/* Reusable pieces: status badge, project card, and button actions
   (edit / delete / export) shared by several screens. */
(function () {
  const A = window.Animora;
  const util = A.util;
  const esc = util.esc;

  function badge(statusId) {
    return '<span class="badge s-' + esc(statusId) + '">' + esc(A.store.statusLabel(statusId)) + '</span>';
  }

  function cover(p) {
    if (p.coverImage) return '<img src="' + esc(p.coverImage) + '" alt="" loading="lazy">';
    const ch = (p.title || '?').trim().charAt(0).toUpperCase();
    return '<div class="cover-ph" aria-hidden="true">' + esc(ch) + '</div>';
  }

  function metaLine(p) {
    return [p.genre, p.language, p.style].filter(Boolean).join(' · ');
  }

  function projectCard(p) {
    return '<article class="card project-card">' +
      '<a class="card-link" href="#/project/' + encodeURIComponent(p.id) + '" aria-label="Open ' + esc(p.title) + '">' +
        '<div class="cover">' + cover(p) + '</div>' +
        '<div class="card-body">' +
          '<div class="row-between">' + badge(p.status) + '<span class="muted small">' + esc(util.timeAgo(p.updatedAt)) + '</span></div>' +
          '<h3>' + esc(p.title) + '</h3>' +
          (metaLine(p) ? '<p class="meta">' + esc(metaLine(p)) + '</p>' : '') +
          (p.description ? '<p class="desc">' + esc(p.description) + '</p>' : '') +
        '</div>' +
      '</a>' +
      '<div class="card-actions">' +
        '<button type="button" class="btn btn-ghost btn-sm" data-act="edit" data-id="' + esc(p.id) + '">Edit</button>' +
        '<button type="button" class="btn btn-ghost btn-sm btn-danger-text" data-act="delete" data-id="' + esc(p.id) + '">Delete</button>' +
      '</div>' +
    '</article>';
  }

  async function deleteWithConfirm(id) {
    const p = await A.store.getProject(id);
    if (!p) { A.ui.toast('This project no longer exists.', 'info'); return true; }
    const ok = await A.ui.confirm({
      title: 'Delete this project?',
      message: '“' + p.title + '” and its history will be removed from this phone for good. ' +
        'If you might want it back, export a backup first.',
      confirmLabel: 'Delete project',
      danger: true
    });
    if (!ok) return false;
    await A.store.deleteProject(id);
    A.ui.toast('Project deleted.', 'ok');
    return true;
  }

  /* Makes buttons with data-act="edit|delete|export" and data-id work inside root.
     onChange() is called after something changed so the screen can refresh. */
  function bindProjectActions(root, onChange) {
    root.addEventListener('click', async function (e) {
      const btn = e.target.closest('[data-act]');
      if (!btn || !root.contains(btn)) return;
      const id = btn.dataset.id, act = btn.dataset.act;
      try {
        if (act === 'edit') {
          const p = await A.store.getProject(id);
          if (!p) { A.ui.toast('This project no longer exists.', 'error'); onChange(); return; }
          const saved = await A.projectForm.open(p);
          if (saved) { A.ui.toast('Changes saved.', 'ok'); onChange(); }
        } else if (act === 'delete') {
          if (await deleteWithConfirm(id)) onChange(true);
        } else if (act === 'export') {
          await A.backup.exportProject(id);
        }
      } catch (err) {
        A.ui.toast('Something went wrong: ' + (err && err.message ? err.message : err), 'error', 6000);
      }
    });
  }

  // A leading newline is always added: browsers drop the first newline inside <textarea>,
  // so this keeps text that starts with a blank line exactly as the user wrote it.
  function textarea(label, name, value, rows, hint) {
    return '<label class="field"><span>' + esc(label) + '</span><textarea name="' + name + '" rows="' + rows +
      '" maxlength="30000">\n' + esc(value) + '</textarea>' + (hint ? '<small class="muted">' + esc(hint) + '</small>' : '') + '</label>';
  }
  function textInput(label, name, value, max, placeholder) {
    return '<label class="field"><span>' + esc(label) + '</span><input type="text" name="' + name + '" maxlength="' + max +
      '" value="' + esc(value) + '"' + (placeholder ? ' placeholder="' + esc(placeholder) + '"' : '') + '></label>';
  }

  A.components = { textarea: textarea, textInput: textInput, badge: badge, cover: cover, metaLine: metaLine, projectCard: projectCard, bindProjectActions: bindProjectActions };
})();
