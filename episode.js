/* Episode screen: #/episode/<id> - title, outline, and its scenes in order. */
(function () {
  const A = window.Animora;
  A.views = A.views || {};
  const esc = A.util.esc;
  const C = A.components;

  A.views.episode = {
    async render(root, ctx) {
      const ep = ctx.id ? await A.storyStore.getEpisode(ctx.id) : null;
      if (!ep) {
        root.innerHTML = '<div class="empty"><h3>Episode not found</h3><p>It may have been deleted.</p><a class="btn btn-primary" href="#/story">Back to Story Studio</a></div>';
        return;
      }
      const scenes = await A.storyStore.listScenes(ep.id);
      let rev = ep.rev;

      const rows = scenes.length ? '<ol class="list">' + scenes.map(function (s, i) {
        const dl = s.lines.length;
        return '<li class="list-row"><a class="row-main" href="#/scene/' + encodeURIComponent(s.id) + '"><b>' + (i + 1) + '. ' +
          (s.title ? esc(s.title) : '<span class="muted">Untitled scene</span>') + '</b><span class="muted small">' + dl + ' line' + (dl === 1 ? '' : 's') + '</span></a>' +
          '<div class="row-actions">' +
            '<button type="button" class="mini" data-act="up" data-id="' + esc(s.id) + '" aria-label="Move up"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
            '<button type="button" class="mini" data-act="down" data-id="' + esc(s.id) + '" aria-label="Move down"' + (i === scenes.length - 1 ? ' disabled' : '') + '>↓</button>' +
            '<button type="button" class="mini del" data-act="del" data-id="' + esc(s.id) + '" aria-label="Delete scene">✕</button>' +
          '</div></li>';
      }).join('') + '</ol>' : '<p class="muted">No scenes yet.</p>';

      root.innerHTML =
        '<a class="back" href="#/story/' + encodeURIComponent(ep.projectId) + '">← Story</a>' +
        '<h1 class="page-title">Episode</h1>' +
        A.autosave.barHtml() +
        '<form id="ep-form" class="panel" onsubmit="return false" autocomplete="off">' +
          C.textInput('Episode title', 'title', ep.title, 120) +
          C.textarea('Episode outline', 'outline', ep.outline, 6, 'What happens in this episode?') +
        '</form>' +
        '<section class="panel" style="margin-top:16px"><div class="row-between"><h2>Scenes</h2>' +
          '<button type="button" class="btn btn-primary btn-sm" id="add-scene">+ Scene</button></div>' + rows + '</section>';

      const form = root.querySelector('#ep-form');
      A.autosave.create({
        root: root,
        save: async function (force) {
          const saved = await A.storyStore.save('episode', ep.id, {
            title: form.elements.title.value, outline: form.elements.outline.value
          }, rev, force);
          rev = saved.rev;
        },
        reload: ctx.refresh
      });

      root.querySelector('#add-scene').addEventListener('click', async function () {
        try {
          const sc = await A.storyStore.createScene(ep.id);
          location.hash = '#/scene/' + encodeURIComponent(sc.id);
        } catch (e) { A.ui.toast(e.message, 'error'); }
      });

      root.addEventListener('click', async function (e) {
        const b = e.target.closest('[data-act]');
        if (!b || !b.dataset.id) return;
        const ids = scenes.map(function (x) { return x.id; });
        const i = ids.indexOf(b.dataset.id);
        try {
          if (b.dataset.act === 'up' || b.dataset.act === 'down') {
            const k = b.dataset.act === 'up' ? i - 1 : i + 1;
            if (i < 0 || k < 0 || k >= ids.length) return;
            const t = ids[i]; ids[i] = ids[k]; ids[k] = t;
            await A.storyStore.reorder('scene', ids);
            ctx.refresh();
          } else if (b.dataset.act === 'del') {
            const sc = scenes[i];
            const ok = await A.ui.confirm({
              title: 'Delete this scene?',
              message: '“' + (sc.title || 'Untitled scene') + '” and its ' + sc.lines.length + ' line' + (sc.lines.length === 1 ? '' : 's') +
                ' will be deleted for good. Export a backup first if you might want it back.',
              confirmLabel: 'Delete scene', danger: true
            });
            if (ok) { await A.storyStore.deleteScene(sc.id); A.ui.toast('Scene deleted.', 'ok'); ctx.refresh(); }
          }
        } catch (err) { A.ui.toast(err.message || 'Something went wrong.', 'error'); }
      });
    }
  };
})();
