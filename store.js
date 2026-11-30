/* Data logic for projects, history and backups.
   Views never touch IndexedDB directly - they call these functions. */
(function () {
  const A = window.Animora;
  const util = A.util;
  const db = A.db;
  const cfg = A.config;

  const SCHEMA_VERSION = 1; // version of a project record's shape

  // Fields a user can edit, with the label shown in history.
  const FIELDS = [
    ['title', 'Title'], ['description', 'Description'], ['genre', 'Genre'],
    ['language', 'Language'], ['audience', 'Target audience'],
    ['style', 'Animation style'], ['status', 'Status'], ['coverImage', 'Cover image']
  ];

  const COVER_RE = /^data:image\/(jpeg|png|webp|gif);base64,/;

  function clamp(v, max) { return (typeof v === 'string' ? v : '').trim().slice(0, max); }

  function statusLabel(id) {
    const s = cfg.statuses.find(function (x) { return x.id === id; });
    return s ? s.label : id;
  }

  /* Cleans one project record. Throws a readable Error if it cannot be used.
     Unknown extra fields are kept, so later patches never lose data. */
  function normalizeProject(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('A project record is not valid.');
    if (typeof raw.id !== 'string' || !raw.id || raw.id.length > 64) throw new Error('A project is missing its ID.');
    const title = clamp(raw.title, 100);
    if (!title) throw new Error('A project title cannot be empty.');
    const createdAt = util.isValidIso(raw.createdAt) ? raw.createdAt : util.now();
    const updatedAt = util.isValidIso(raw.updatedAt) ? raw.updatedAt : createdAt;
    const cover = (typeof raw.coverImage === 'string' && raw.coverImage.length < 1500000 && COVER_RE.test(raw.coverImage))
      ? raw.coverImage : '';
    return Object.assign({}, raw, {
      id: raw.id,
      title: title,
      description: clamp(raw.description, 2000),
      genre: clamp(raw.genre, 60),
      language: clamp(raw.language, 60),
      audience: clamp(raw.audience, 60),
      style: clamp(raw.style, 60),
      status: cfg.statuses.some(function (s) { return s.id === raw.status; }) ? raw.status : 'planning',
      coverImage: cover,
      createdAt: createdAt,
      updatedAt: updatedAt,
      schemaVersion: SCHEMA_VERSION
    });
  }

  function historyEntry(projectId, action, summary, at) {
    return { id: util.uid('his'), projectId: projectId, action: action, summary: summary, at: at || util.now() };
  }

  function normalizeHistory(raw) {
    if (!raw || typeof raw !== 'object') return null;
    if (typeof raw.id !== 'string' || typeof raw.projectId !== 'string') return null;
    if (raw.id.length > 64 || raw.projectId.length > 64) return null;
    return {
      id: raw.id,
      projectId: raw.projectId,
      action: clamp(raw.action, 20) || 'edited',
      summary: clamp(raw.summary, 300),
      at: util.isValidIso(raw.at) ? raw.at : util.now()
    };
  }

  /* ---------- Projects ---------- */

  function listProjects() {
    return db.run(['projects'], 'readonly', function (tx) {
      return db.req(tx.objectStore('projects').getAll());
    });
  }

  function getProject(id) {
    return db.run(['projects'], 'readonly', function (tx) {
      return db.req(tx.objectStore('projects').get(id));
    }).then(function (p) { return p || null; });
  }

  function createProject(input) {
    const t = util.now();
    const project = normalizeProject(Object.assign({}, input, {
      id: util.uid('prj'), createdAt: t, updatedAt: t
    }));
    return db.run(['projects', 'history'], 'readwrite', function (tx) {
      return db.req(tx.objectStore('projects').add(project)).then(function () {
        return db.req(tx.objectStore('history').add(historyEntry(project.id, 'created', 'Project created', t)));
      });
    }).then(function () { return project; });
  }

  function updateProject(id, patch) {
    return db.run(['projects', 'history'], 'readwrite', async function (tx) {
      const store = tx.objectStore('projects');
      const current = await db.req(store.get(id));
      if (!current) throw new Error('This project no longer exists.');
      const t = util.now();
      const next = normalizeProject(Object.assign({}, current, patch, {
        id: id, createdAt: current.createdAt, updatedAt: t
      }));
      const changed = FIELDS.filter(function (f) { return current[f[0]] !== next[f[0]]; });
      if (!changed.length) return { project: current, changed: [] };

      await db.req(store.put(next));
      const parts = changed.map(function (f) {
        return f[0] === 'status'
          ? 'Status: ' + statusLabel(current.status) + ' → ' + statusLabel(next.status)
          : f[1];
      });
      const onlyStatus = changed.length === 1 && changed[0][0] === 'status';
      await db.req(tx.objectStore('history').add(historyEntry(
        id, onlyStatus ? 'status' : 'edited',
        onlyStatus ? parts[0] : 'Edited: ' + parts.join(', '), t)));
      return { project: next, changed: changed.map(function (f) { return f[0]; }) };
    });
  }

  function deleteProject(id) {
    return db.run(['projects', 'history', 'stories', 'episodes', 'scenes'], 'readwrite', async function (tx) {
      await A.storyStore.wipeInTx(tx, id);
      await db.req(tx.objectStore('projects').delete(id));
      const hs = tx.objectStore('history');
      const keys = await db.req(hs.index('projectId').getAllKeys(id));
      for (const k of keys) await db.req(hs.delete(k));
    });
  }

  function listHistory(projectId) {
    return db.run(['history'], 'readonly', function (tx) {
      return db.req(tx.objectStore('history').index('projectId').getAll(projectId));
    }).then(function (rows) {
      return rows.sort(function (a, b) { return Date.parse(b.at) - Date.parse(a.at); });
    });
  }

  /* ---------- Small settings ("meta") ---------- */

  function getMeta(key) {
    return db.run(['meta'], 'readonly', function (tx) {
      return db.req(tx.objectStore('meta').get(key));
    }).then(function (row) { return row ? row.value : null; });
  }

  function setMeta(key, value) {
    return db.run(['meta'], 'readwrite', function (tx) {
      return db.req(tx.objectStore('meta').put({ key: key, value: value }));
    });
  }

  /* ---------- Backups ---------- */

  // projectIds = optional list; leave out to back up everything.
  function buildBackup(projectIds) {
    return db.run(['projects', 'history', 'stories', 'episodes', 'scenes'], 'readonly', async function (tx) {
      let projects = await db.req(tx.objectStore('projects').getAll());
      let history = await db.req(tx.objectStore('history').getAll());
      let stories = await db.req(tx.objectStore('stories').getAll());
      let episodes = await db.req(tx.objectStore('episodes').getAll());
      let scenes = await db.req(tx.objectStore('scenes').getAll());
      if (projectIds) {
        const set = new Set(projectIds);
        const keep = function (x) { return set.has(x.projectId); };
        projects = projects.filter(function (p) { return set.has(p.id); });
        history = history.filter(keep); stories = stories.filter(keep);
        episodes = episodes.filter(keep); scenes = scenes.filter(keep);
      }
      return {
        app: 'animora-studio',
        format: cfg.backupFormat,
        appVersion: cfg.version,
        dbVersion: db.DB_VERSION,
        exportedAt: util.now(),
        counts: { projects: projects.length, history: history.length, stories: stories.length, episodes: episodes.length, scenes: scenes.length },
        projects: projects,
        history: history,
        stories: stories,
        episodes: episodes,
        scenes: scenes
      };
    });
  }

  // Reads backup text and checks it. Never writes anything.
  function parseBackup(text) {
    let data;
    try { data = JSON.parse(text); } catch (e) { throw new Error('This file is not a valid backup (it is not readable JSON).'); }
    if (!data || typeof data !== 'object' || data.app !== 'animora-studio') {
      throw new Error('This file is not an Animora Studio backup.');
    }
    if (typeof data.format !== 'number' || data.format < 1) throw new Error('The backup has no valid format number.');
    if (data.format > cfg.backupFormat) {
      throw new Error('This backup was made by a newer version of Animora Studio. Update the app first, then import it.');
    }
    if (!Array.isArray(data.projects)) throw new Error('The backup has no project list.');

    const projects = [], skipped = [], seen = new Set();
    data.projects.forEach(function (raw, i) {
      try {
        const p = normalizeProject(raw);
        if (seen.has(p.id)) throw new Error('duplicate ID');
        seen.add(p.id);
        projects.push(p);
      } catch (e) {
        skipped.push('Project #' + (i + 1) + ': ' + e.message);
      }
    });
    if (!projects.length) {
      throw new Error(data.projects.length ? 'No usable projects were found in this backup.' : 'This backup contains no projects.');
    }
    const history = (Array.isArray(data.history) ? data.history : [])
      .map(normalizeHistory)
      .filter(function (h) { return h && seen.has(h.projectId); });

    // Story data (backup format 2). Older backups simply have none of it.
    const SS = A.storyStore;
    function clean(list, normalize, label, ok) {
      const out = [];
      (Array.isArray(list) ? list : []).forEach(function (raw, i) {
        try {
          const rec = normalize(raw);
          if (!seen.has(rec.projectId)) return;
          if (ok && !ok(rec)) throw new Error('its parent is missing');
          out.push(rec);
        } catch (e) { skipped.push(label + ' #' + (i + 1) + ': ' + e.message); }
      });
      return out;
    }
    const stories = clean(data.stories, SS.normalizeStory, 'Story');
    const storyIds = new Set(stories.map(function (s) { return s.id; }));
    const episodes = clean(data.episodes, SS.normalizeEpisode, 'Episode', function (e) { return storyIds.has(e.storyId); });
    const episodeIds = new Set(episodes.map(function (e) { return e.id; }));
    const scenes = clean(data.scenes, SS.normalizeScene, 'Scene', function (s) { return episodeIds.has(s.episodeId); });

    return { projects: projects, history: history, stories: stories, episodes: episodes, scenes: scenes,
             skipped: skipped, exportedAt: data.exportedAt || null };
  }

  // Compares the backup with what is already saved.
  async function planImport(parsed) {
    const existing = await listProjects();
    const map = new Map(existing.map(function (p) { return [p.id, p]; }));
    const fresh = [], conflicts = [];
    let newerHere = 0;
    parsed.projects.forEach(function (p) {
      const local = map.get(p.id);
      if (!local) { fresh.push(p); return; }
      conflicts.push(p);
      if (Date.parse(local.updatedAt) > Date.parse(p.updatedAt)) newerHere++;
    });
    return { fresh: fresh, conflicts: conflicts, newerHere: newerHere };
  }

  // mode: 'new_only' (keep existing) or 'overwrite' (replace existing).
  function applyImport(parsed, mode) {
    return db.run(['projects', 'history', 'stories', 'episodes', 'scenes'], 'readwrite', async function (tx) {
      const ps = tx.objectStore('projects');
      const hs = tx.objectStore('history');
      const t = util.now();
      const imported = new Set();
      let added = 0, replaced = 0, kept = 0;

      for (const p of parsed.projects) {
        const exists = !!(await db.req(ps.getKey(p.id)));
        if (exists && mode !== 'overwrite') { kept++; continue; }
        await db.req(ps.put(p));
        imported.add(p.id);
        // Replace the saved story only if the backup actually contains story data for this project.
        const mine = function (x) { return x.projectId === p.id; };
        if (parsed.stories.some(mine)) {
          await A.storyStore.wipeInTx(tx, p.id);
          for (const s of parsed.stories.filter(mine)) await db.req(tx.objectStore('stories').put(s));
          for (const e of parsed.episodes.filter(mine)) await db.req(tx.objectStore('episodes').put(e));
          for (const sc of parsed.scenes.filter(mine)) await db.req(tx.objectStore('scenes').put(sc));
        }
        if (exists) replaced++; else added++;
        await db.req(hs.add(historyEntry(
          p.id, 'imported', exists ? 'Restored from a backup file (replaced the saved copy)' : 'Imported from a backup file', t)));
      }
      for (const h of parsed.history) {
        if (imported.has(h.projectId)) await db.req(hs.put(h));
      }
      return { added: added, replaced: replaced, kept: kept };
    });
  }

  A.store = {
    FIELDS, statusLabel, normalizeProject,
    listProjects, getProject, createProject, updateProject, deleteProject, listHistory,
    getMeta, setMeta,
    buildBackup, parseBackup, planImport, applyImport
  };
})();
