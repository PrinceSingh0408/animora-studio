/* Story Studio screen.
   #/story            -> pick a project
   #/story/<project>  -> write that project's story and manage its episodes */
(function () {
  const A = window.Animora;
  A.views = A.views || {};
  const esc = A.util.esc;
  const C = A.components;

  const FIELDS = ['title', 'genre', 'language', 'premise', 'summary', 'mainPlot', 'conflict', 'beginning', 'middle', 'ending'];

  async function renderPicker(root) {
    const projects = (await A.store.listProjects()).sort(function (a, b) { return Date.parse(b.updatedAt) - Date.parse(a.updatedAt); });
    if (!projects.length) {
      root.innerHTML = '<h1 class="page-title">Story Studio</h1><div class="empty"><h3>No projects yet</h3>' +
        '<p>Create a project first. Every story belongs to a project.</p><a class="btn btn-primary" href="#/projects">Go to projects</a></div>';
      return;
    }
    const counts = await Promise.all(projects.map(function (p) { return A.storyStore.counts(p.id); }));
    root.innerHTML = '<h1 class="page-title">Story Studio</h1><p class="muted">Choose a project to write its story.</p><div class="list">' +
      projects.map(function (p, i) {
        const c = counts[i];
        return '<a class="pick-row" href="#/story/' + encodeURIComponent(p.id) + '"><span><b>' + esc(p.title) + '</b><br><span class="muted small">' +
          (c.hasStory ? c.episodes + ' episodes · ' + c.scenes + ' scenes' : 'No story yet') + '</span></span><span>›</span></a>';
      }).join('') + '</div>';
  }

  A.views.story = {
    async render(root, ctx) {
      if (!ctx.id) return renderPicker(root);
      const project = await A.store.getProject(ctx.id);
      if (!project) {
        root.innerHTML = '<div class="empty"><h3>Project not found</h3><a class="btn btn-primary" href="#/story">Back</a></div>';
        return;
      }
      const story = await A.storyStore.ensureStory(project.id);
      const episodes = await A.storyStore.listEpisodes(project.id);
      const scenes = await A.storyStore.listProjectScenes(project.id);
      const sceneCount = {};
      scenes.forEach(function (s) { sceneCount[s.episodeId] = (sceneCount[s.episodeId] || 0) + 1; });
      let rev = story.rev;

      const epRows = episodes.length ? '<ol class="list" id="ep-list">' + episodes.map(function (e, i) {
        const n = sceneCount[e.id] || 0;
        return '<li class="list-row"><a class="row-main" href="#/episode/' + encodeURIComponent(e.id) + '"><b>' + (i + 1) + '. ' +
          (e.title ? esc(e.title) : '<span class="muted">Untitled episode</span>') + '</b><span class="muted small">' + n + ' scene' + (n === 1 ? '' : 's') + '</span></a>' +
          '<div class="row-actions">' +
            '<button type="button" class="mini" data-act="up" data-id="' + esc(e.id) + '" aria-label="Move up"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
            '<button type="button" class="mini" data-act="down" data-id="' + esc(e.id) + '" aria-label="Move down"' + (i === episodes.length - 1 ? ' disabled' : '') + '>↓</button>' +
            '<button type="button" class="mini del" data-act="del" data-id="' + esc(e.id) + '" aria-label="Delete episode">✕</button>' +
          '</div></li>';
      }).join('') + '</ol>' : '<p class="muted">No episodes yet.</p>';

      root.innerHTML =
        '<a class="back" href="#/project/' + encodeURIComponent(project.id) + '">← ' + esc(project.title) + '</a>' +
        '<h1 class="page-title">Story</h1>' +
        A.autosave.barHtml() +
        '<form id="story-form" class="panel" onsubmit="return false" autocomplete="off">' +
          C.textInput('Story title', 'title', story.title, 120) +
          '<div class="field-row">' + C.textInput('Genre', 'genre', story.genre, 60) + C.textInput('Language', 'language', story.language, 60) + '</div>' +
          C.textarea('Premise', 'premise', story.premise, 4, 'The big idea in a few lines.') +
          C.textarea('Summary', 'summary', story.summary, 4) +
          C.textarea('Main plot', 'mainPlot', story.mainPlot, 5) +
          C.textarea('Main conflict', 'conflict', story.conflict, 3) +
          C.textarea('Beginning', 'beginning', story.beginning, 4) +
          C.textarea('Middle', 'middle', story.middle, 4) +
          C.textarea('Ending', 'ending', story.ending, 4) +
        '</form>' +
        '<section class="panel" style="margin-top:16px"><div class="row-between"><h2>Episodes</h2>' +
          '<button type="button" class="btn btn-primary btn-sm" id="add-ep">+ Episode</button></div>' + epRows + '</section>';

      const form = root.querySelector('#story-form');
      A.autosave.create({
        root: root,
        save: async function (force) {
          const patch = {};
          FIELDS.forEach(function (n) { patch[n] = form.elements[n].value; });
          const saved = await A.storyStore.save('story', story.id, patch, rev, force);
          rev = saved.rev;
        },
        reload: ctx.refresh
      });

      root.querySelector('#add-ep').addEventListener('click', async function () {
        try {
          const ep = await A.storyStore.createEpisode(project.id);
          location.hash = '#/episode/' + encodeURIComponent(ep.id);
        } catch (e) { A.ui.toast(e.message, 'error'); }
      });

      root.addEventListener('click', async function (e) {
        const b = e.target.closest('[data-act]');
        if (!b || !b.dataset.id) return;
        const ids = episodes.map(function (x) { return x.id; });
        const i = ids.indexOf(b.dataset.id);
        try {
          if (b.dataset.act === 'up' || b.dataset.act === 'down') {
            const k = b.dataset.act === 'up' ? i - 1 : i + 1;
            if (i < 0 || k < 0 || k >= ids.length) return;
            const t = ids[i]; ids[i] = ids[k]; ids[k] = t;
            await A.storyStore.reorder('episode', ids);
            ctx.refresh();
          } else if (b.dataset.act === 'del') {
            const ep = episodes[i], n = sceneCount[ep.id] || 0;
            const ok = await A.ui.confirm({
              title: 'Delete this episode?',
              message: '“' + (ep.title || 'Untitled episode') + '”' + (n ? ' and its ' + n + ' scene' + (n === 1 ? '' : 's') : '') +
                ' will be deleted for good. Export a backup first if you might want it back.',
              confirmLabel: 'Delete episode', danger: true
            });
            if (ok) { await A.storyStore.deleteEpisode(ep.id); A.ui.toast('Episode deleted.', 'ok'); ctx.refresh(); }
          }
        } catch (err) { A.ui.toast(err.message || 'Something went wrong.', 'error'); }
      });
    }
  };
})();
