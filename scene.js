/* Scene screen: #/scene/<id> - title, summary and the dialogue / narration script. */
(function () {
  const A = window.Animora;
  A.views = A.views || {};
  const esc = A.util.esc;
  const C = A.components;

  function lineHtml(l) {
    const isN = l.kind === 'narration';
    return '<li class="line" data-id="' + esc(l.id) + '" data-kind="' + l.kind + '">' +
      '<div class="line-head">' +
        '<select class="ln-kind" aria-label="Line type"><option value="dialogue"' + (isN ? '' : ' selected') + '>Dialogue</option>' +
          '<option value="narration"' + (isN ? ' selected' : '') + '>Narration</option></select>' +
        '<input class="ln-speaker" list="dl-speakers" maxlength="60" placeholder="Speaker name" aria-label="Speaker" value="' + esc(l.speaker) + '"' + (isN ? ' hidden' : '') + '>' +
        '<span class="spacer"></span>' +
        '<button type="button" class="mini" data-ln="up" aria-label="Move line up">↑</button>' +
        '<button type="button" class="mini" data-ln="down" aria-label="Move line down">↓</button>' +
        '<button type="button" class="mini del" data-ln="del" aria-label="Delete line">✕</button>' +
      '</div>' +
      '<textarea class="ln-text" rows="2" maxlength="5000" aria-label="Line text" placeholder="' + (isN ? 'Narration...' : 'What do they say?') + '">\n' + esc(l.text) + '</textarea>' +
    '</li>';
  }

  A.views.scene = {
    async render(root, ctx) {
      const sc = ctx.id ? await A.storyStore.getScene(ctx.id) : null;
      if (!sc) {
        root.innerHTML = '<div class="empty"><h3>Scene not found</h3><p>It may have been deleted.</p><a class="btn btn-primary" href="#/story">Back to Story Studio</a></div>';
        return;
      }
      const ep = await A.storyStore.getEpisode(sc.episodeId);
      const all = await A.storyStore.listProjectScenes(sc.projectId);
      const speakers = new Set();
      all.forEach(function (s) { s.lines.forEach(function (l) { if (l.kind === 'dialogue' && l.speaker) speakers.add(l.speaker); }); });
      let rev = sc.rev;

      root.innerHTML =
        '<a class="back" href="#/episode/' + encodeURIComponent(sc.episodeId) + '">← ' + esc(ep && ep.title ? ep.title : 'Episode') + '</a>' +
        '<h1 class="page-title">Scene</h1>' +
        A.autosave.barHtml() +
        '<form id="sc-form" class="panel" onsubmit="return false" autocomplete="off">' +
          C.textInput('Scene title', 'title', sc.title, 120) +
          C.textarea('What happens in this scene?', 'summary', sc.summary, 4) +
        '</form>' +
        '<section class="panel" style="margin-top:16px"><h2>Script</h2>' +
          '<p class="muted small">Add dialogue and narration in the order they happen.</p>' +
          '<ol class="list" id="lines">' + sc.lines.map(lineHtml).join('') + '</ol>' +
          '<p class="muted" id="no-lines"' + (sc.lines.length ? ' hidden' : '') + '>No lines yet.</p>' +
          '<div class="btn-row"><button type="button" class="btn btn-primary btn-sm" id="add-dlg">+ Dialogue</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" id="add-nar">+ Narration</button></div>' +
          '<datalist id="dl-speakers">' + Array.from(speakers).sort().map(function (n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist>' +
        '</section>';

      const form = root.querySelector('#sc-form');
      const list = root.querySelector('#lines');
      const none = root.querySelector('#no-lines');

      function collectLines() {
        return Array.from(list.querySelectorAll('.line')).map(function (li) {
          return {
            id: li.dataset.id, kind: li.dataset.kind,
            speaker: li.dataset.kind === 'dialogue' ? li.querySelector('.ln-speaker').value : '',
            text: li.querySelector('.ln-text').value
          };
        });
      }
      function syncEmpty() { none.hidden = list.children.length > 0; }

      const saver = A.autosave.create({
        root: root,
        save: async function (force) {
          const saved = await A.storyStore.save('scene', sc.id, {
            title: form.elements.title.value, summary: form.elements.summary.value, lines: collectLines()
          }, rev, force);
          rev = saved.rev;
        },
        reload: ctx.refresh
      });

      function addLine(kind) {
        const tmp = document.createElement('div');
        tmp.innerHTML = lineHtml({ id: A.util.uid('ln'), kind: kind, speaker: '', text: '' });
        const li = tmp.firstChild;
        list.appendChild(li);
        syncEmpty();
        li.querySelector(kind === 'dialogue' ? '.ln-speaker' : '.ln-text').focus();
        saver.markDirty();
      }
      root.querySelector('#add-dlg').addEventListener('click', function () { addLine('dialogue'); });
      root.querySelector('#add-nar').addEventListener('click', function () { addLine('narration'); });

      list.addEventListener('change', function (e) {
        if (!e.target.classList.contains('ln-kind')) return;
        const li = e.target.closest('.line');
        li.dataset.kind = e.target.value;
        li.querySelector('.ln-speaker').hidden = e.target.value === 'narration';
        li.querySelector('.ln-text').placeholder = e.target.value === 'narration' ? 'Narration...' : 'What do they say?';
      });

      list.addEventListener('click', async function (e) {
        const b = e.target.closest('[data-ln]');
        if (!b) return;
        const li = b.closest('.line');
        if (b.dataset.ln === 'up' && li.previousElementSibling) { list.insertBefore(li, li.previousElementSibling); saver.markDirty(); }
        else if (b.dataset.ln === 'down' && li.nextElementSibling) { list.insertBefore(li.nextElementSibling, li); saver.markDirty(); }
        else if (b.dataset.ln === 'del') {
          if (li.querySelector('.ln-text').value.trim()) {
            const ok = await A.ui.confirm({ title: 'Delete this line?', message: 'The text of this line will be removed from the script.', confirmLabel: 'Delete line', danger: true });
            if (!ok) return;
          }
          li.remove(); syncEmpty(); saver.markDirty();
        }
      });
    }
  };
})();
