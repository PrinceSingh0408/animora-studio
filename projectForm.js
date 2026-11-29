/* The "New project" / "Edit project" window. */
(function () {
  const A = window.Animora;
  const esc = A.util.esc;

  const SUGGEST = {
    genre: ['Adventure', 'Comedy', 'Fantasy', 'Sci-Fi', 'Educational', 'Moral story', 'Mystery', 'Action', 'Family', 'Slice of life'],
    language: ['English', 'Hindi', 'Hinglish', 'Marathi', 'Bengali', 'Tamil', 'Telugu', 'Gujarati', 'Punjabi'],
    audience: ['Kids 3-7', 'Kids 8-12', 'Teens', 'Family', 'Adults'],
    style: ['3D cartoon', '2D cartoon', 'Anime style', 'Claymation style', 'Storybook', 'Pixel art']
  };

  function datalist(id, items) {
    return '<datalist id="' + id + '">' + items.map(function (i) { return '<option value="' + esc(i) + '">'; }).join('') + '</datalist>';
  }

  // Shrinks a chosen picture so it is small enough to store safely.
  function resizeImage(file) {
    return new Promise(function (resolve, reject) {
      if (!file.type || file.type.indexOf('image/') !== 0) { reject(new Error('Please choose an image file.')); return; }
      if (file.size > 20 * 1024 * 1024) { reject(new Error('That image is too large (over 20 MB).')); return; }
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        const max = 800;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale)), h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('That image could not be read.')); };
      img.src = url;
    });
  }

  // Opens the window. Pass a project to edit, or null for a new one.
  // Resolves with the saved project, or null if cancelled.
  function open(project) {
    const editing = !!project;
    const p = project || { title: '', description: '', genre: '', language: '', audience: '', style: '', status: 'planning', coverImage: '' };
    let cover = p.coverImage || '';
    let saved = null;

    const statusOptions = A.config.statuses.map(function (s) {
      return '<option value="' + s.id + '"' + (s.id === p.status ? ' selected' : '') + '>' + esc(s.label) + '</option>';
    }).join('');

    const body =
      '<form id="project-form" novalidate autocomplete="off">' +
        '<label class="field"><span>Project title *</span>' +
          '<input name="title" type="text" maxlength="100" value="' + esc(p.title) + '" placeholder="e.g. The Little Lantern" required></label>' +
        '<p class="field-error" id="title-error" hidden>Please enter a project title.</p>' +
        '<label class="field"><span>Description</span>' +
          '<textarea name="description" rows="3" maxlength="2000" placeholder="What is this series about?">' + esc(p.description) + '</textarea></label>' +
        '<div class="field-row">' +
          '<label class="field"><span>Genre</span><input name="genre" list="dl-genre" maxlength="60" value="' + esc(p.genre) + '"></label>' +
          '<label class="field"><span>Language</span><input name="language" list="dl-language" maxlength="60" value="' + esc(p.language) + '"></label>' +
        '</div>' +
        '<div class="field-row">' +
          '<label class="field"><span>Target audience</span><input name="audience" list="dl-audience" maxlength="60" value="' + esc(p.audience) + '"></label>' +
          '<label class="field"><span>Animation style</span><input name="style" list="dl-style" maxlength="60" value="' + esc(p.style) + '"></label>' +
        '</div>' +
        '<label class="field"><span>Status</span><select name="status">' + statusOptions + '</select></label>' +
        '<div class="field"><span>Cover image (optional)</span>' +
          '<div class="cover-picker">' +
            '<div class="cover-preview" id="cover-preview"></div>' +
            '<div class="cover-buttons">' +
              '<button type="button" class="btn btn-ghost btn-sm" id="cover-choose">Choose image</button>' +
              '<button type="button" class="btn btn-ghost btn-sm" id="cover-remove">Remove</button>' +
            '</div>' +
            '<input type="file" id="cover-file" accept="image/*" hidden>' +
          '</div>' +
          '<small class="muted">The picture is shrunk and stored only on this phone.</small>' +
        '</div>' +
        datalist('dl-genre', SUGGEST.genre) + datalist('dl-language', SUGGEST.language) +
        datalist('dl-audience', SUGGEST.audience) + datalist('dl-style', SUGGEST.style) +
      '</form>';

    function paintCover(root) {
      const box = root.querySelector('#cover-preview');
      box.innerHTML = cover ? '<img alt="Cover preview" src="' + esc(cover) + '">' : '<span class="muted">No image</span>';
      root.querySelector('#cover-remove').hidden = !cover;
    }

    return A.ui.modal({
      title: editing ? 'Edit project' : 'New project',
      body: body,
      actions: [
        { label: 'Cancel', value: 'cancel' },
        { label: editing ? 'Save changes' : 'Create project', value: 'save', kind: 'primary' }
      ],
      onOpen: function (root) {
        paintCover(root);
        const fileInput = root.querySelector('#cover-file');
        root.querySelector('#cover-choose').addEventListener('click', function () { fileInput.click(); });
        root.querySelector('#cover-remove').addEventListener('click', function () { cover = ''; paintCover(root); });
        fileInput.addEventListener('change', async function () {
          const f = fileInput.files && fileInput.files[0];
          fileInput.value = '';
          if (!f) return;
          try { cover = await resizeImage(f); paintCover(root); }
          catch (e) { A.ui.toast(e.message, 'error', 5000); }
        });
        root.querySelector('[name="title"]').addEventListener('keydown', function (e) {
          if (e.key === 'Enter') {
            e.preventDefault();
            const btn = root.ownerDocument.querySelector('.modal-foot [data-action="save"]');
            if (btn) btn.click();
          }
        });
      },
      onAction: async function (value, root) {
        if (value !== 'save') return;
        const form = root.querySelector('#project-form');
        const get = function (n) { return form.elements[n].value; };
        const title = get('title').trim();
        const err = root.querySelector('#title-error');
        if (!title) { err.hidden = false; form.elements.title.focus(); return false; }
        err.hidden = true;
        const data = {
          title: title, description: get('description'), genre: get('genre'), language: get('language'),
          audience: get('audience'), style: get('style'), status: get('status'), coverImage: cover
        };
        if (editing) {
          const r = await A.store.updateProject(project.id, data);
          saved = r.project;
        } else {
          saved = await A.store.createProject(data);
        }
      }
    }).then(function (v) { return v === 'save' ? saved : null; });
  }

  A.projectForm = { open: open };
})();
