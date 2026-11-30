/* Story data: one story per project, episodes inside it, scenes inside episodes.
   Every record has a "rev" number. Each save raises it by 1. If another tab saved
   in the meantime, the save is refused (CONFLICT) so nothing is silently overwritten. */
(function () {
  const A = window.Animora;
  const util = A.util;
  const db = A.db;

  const STORES = { story: 'stories', episode: 'episodes', scene: 'scenes' };
  const LONG = 30000;

  // trim = true only for short titles. Long writing is never trimmed or altered.
  function str(v, max, trim) {
    let s = typeof v === 'string' ? v : '';
    if (trim) s = s.trim();
    return s.slice(0, max);
  }
  function codeError(code, message) { const e = new Error(message); e.code = code; return e; }

  function base(raw, what) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('A ' + what + ' record is not valid.');
    if (typeof raw.id !== 'string' || !raw.id || raw.id.length > 64) throw new Error('A ' + what + ' is missing its ID.');
    if (typeof raw.projectId !== 'string' || !raw.projectId || raw.projectId.length > 64) throw new Error('A ' + what + ' is missing its project.');
    const createdAt = util.isValidIso(raw.createdAt) ? raw.createdAt : util.now();
    return {
      id: raw.id, projectId: raw.projectId, createdAt: createdAt,
      updatedAt: util.isValidIso(raw.updatedAt) ? raw.updatedAt : createdAt,
      rev: Number.isInteger(raw.rev) && raw.rev >= 1 ? raw.rev : 1,
      schemaVersion: 1
    };
  }

  function normalizeStory(raw) {
    const b = base(raw, 'story');
    return Object.assign({}, raw, b, {
      title: str(raw.title, 120, true), genre: str(raw.genre, 60, true), language: str(raw.language, 60, true),
      premise: str(raw.premise, LONG), summary: str(raw.summary, LONG), mainPlot: str(raw.mainPlot, LONG),
      conflict: str(raw.conflict, LONG), beginning: str(raw.beginning, LONG), middle: str(raw.middle, LONG), ending: str(raw.ending, LONG)
    });
  }

  function normalizeEpisode(raw) {
    const b = base(raw, 'episode');
    if (typeof raw.storyId !== 'string' || !raw.storyId) throw new Error('An episode is missing its story.');
    return Object.assign({}, raw, b, {
      storyId: raw.storyId, title: str(raw.title, 120, true), outline: str(raw.outline, LONG),
      order: Number.isFinite(raw.order) ? raw.order : 0
    });
  }

  function normalizeLine(l) {
    if (!l || typeof l !== 'object') return null;
    return {
      id: typeof l.id === 'string' && l.id && l.id.length <= 64 ? l.id : util.uid('ln'),
      kind: l.kind === 'narration' ? 'narration' : 'dialogue',
      speaker: str(l.speaker, 60, true),
      text: str(l.text, 5000)
    };
  }

  function normalizeScene(raw) {
    const b = base(raw, 'scene');
    if (typeof raw.episodeId !== 'string' || !raw.episodeId) throw new Error('A scene is missing its episode.');
    const lines = (Array.isArray(raw.lines) ? raw.lines : []).slice(0, 1000).map(normalizeLine).filter(Boolean);
    return Object.assign({}, raw, b, {
      episodeId: raw.episodeId, title: str(raw.title, 120, true), summary: str(raw.summary, LONG),
      order: Number.isFinite(raw.order) ? raw.order : 0, lines: lines
    });
  }

  const NORM = { story: normalizeStory, episode: normalizeEpisode, scene: normalizeScene };

  function byOrder(a, b) { return (a.order - b.order) || (Date.parse(a.createdAt) - Date.parse(b.createdAt)); }

  async function touchProject(tx, projectId, t) {
    const ps = tx.objectStore('projects');
    const p = await db.req(ps.get(projectId));
    if (p) { p.updatedAt = t; await db.req(ps.put(p)); }
  }

  /* ---------- Story ---------- */
  function getStory(projectId) {
    return db.run(['stories'], 'readonly', async function (tx) {
      const rows = await db.req(tx.objectStore('stories').index('projectId').getAll(projectId));
      return rows[0] || null;
    });
  }

  // Returns the project's story, creating an empty one the first time.
  function ensureStory(projectId) {
    return db.run(['stories', 'projects'], 'readwrite', async function (tx) {
      const ss = tx.objectStore('stories');
      const rows = await db.req(ss.index('projectId').getAll(projectId));
      if (rows[0]) return rows[0];
      const p = await db.req(tx.objectStore('projects').get(projectId));
      if (!p) throw codeError('GONE', 'This project no longer exists.');
      const t = util.now();
      const story = normalizeStory({
        id: util.uid('sto'), projectId: projectId, title: p.title, genre: p.genre, language: p.language,
        createdAt: t, updatedAt: t, rev: 1
      });
      await db.req(ss.add(story));
      return story;
    });
  }

  /* ---------- Generic save with conflict check ---------- */
  function save(kind, id, patch, expectedRev, force) {
    const storeName = STORES[kind];
    return db.run([storeName, 'projects'], 'readwrite', async function (tx) {
      const s = tx.objectStore(storeName);
      const cur = await db.req(s.get(id));
      if (!cur) throw codeError('GONE', 'This item no longer exists.');
      if (!force && expectedRev != null && (cur.rev || 1) !== expectedRev) {
        throw codeError('CONFLICT', 'This item was changed somewhere else.');
      }
      const t = util.now();
      const next = NORM[kind](Object.assign({}, cur, patch, {
        id: id, projectId: cur.projectId, createdAt: cur.createdAt, updatedAt: t, rev: (cur.rev || 1) + 1
      }));
      await db.req(s.put(next));
      await touchProject(tx, cur.projectId, t);
      return next;
    });
  }

  /* ---------- Episodes ---------- */
  function listEpisodes(projectId) {
    return db.run(['episodes'], 'readonly', function (tx) {
      return db.req(tx.objectStore('episodes').index('projectId').getAll(projectId));
    }).then(function (rows) { return rows.sort(byOrder); });
  }
  function getEpisode(id) {
    return db.run(['episodes'], 'readonly', function (tx) { return db.req(tx.objectStore('episodes').get(id)); })
      .then(function (r) { return r || null; });
  }
  function createEpisode(projectId) {
    return db.run(['episodes', 'stories', 'projects'], 'readwrite', async function (tx) {
      const stories = await db.req(tx.objectStore('stories').index('projectId').getAll(projectId));
      if (!stories[0]) throw codeError('GONE', 'Open the Story Studio for this project first.');
      const es = tx.objectStore('episodes');
      const eps = await db.req(es.index('projectId').getAll(projectId));
      const order = eps.reduce(function (m, e) { return Math.max(m, e.order); }, -1) + 1;
      const t = util.now();
      const ep = normalizeEpisode({
        id: util.uid('epi'), projectId: projectId, storyId: stories[0].id, title: 'Episode ' + (eps.length + 1),
        outline: '', order: order, createdAt: t, updatedAt: t, rev: 1
      });
      await db.req(es.add(ep));
      await touchProject(tx, projectId, t);
      return ep;
    });
  }
  function deleteEpisode(id) {
    return db.run(['episodes', 'scenes', 'projects'], 'readwrite', async function (tx) {
      const es = tx.objectStore('episodes');
      const ep = await db.req(es.get(id));
      if (!ep) return;
      const ss = tx.objectStore('scenes');
      const keys = await db.req(ss.index('episodeId').getAllKeys(id));
      for (const k of keys) await db.req(ss.delete(k));
      await db.req(es.delete(id));
      await touchProject(tx, ep.projectId, util.now());
    });
  }

  /* ---------- Scenes ---------- */
  function listScenes(episodeId) {
    return db.run(['scenes'], 'readonly', function (tx) {
      return db.req(tx.objectStore('scenes').index('episodeId').getAll(episodeId));
    }).then(function (rows) { return rows.sort(byOrder); });
  }
  function listProjectScenes(projectId) {
    return db.run(['scenes'], 'readonly', function (tx) {
      return db.req(tx.objectStore('scenes').index('projectId').getAll(projectId));
    });
  }
  function getScene(id) {
    return db.run(['scenes'], 'readonly', function (tx) { return db.req(tx.objectStore('scenes').get(id)); })
      .then(function (r) { return r || null; });
  }
  function createScene(episodeId) {
    return db.run(['scenes', 'episodes', 'projects'], 'readwrite', async function (tx) {
      const ep = await db.req(tx.objectStore('episodes').get(episodeId));
      if (!ep) throw codeError('GONE', 'This episode no longer exists.');
      const ss = tx.objectStore('scenes');
      const rows = await db.req(ss.index('episodeId').getAll(episodeId));
      const order = rows.reduce(function (m, e) { return Math.max(m, e.order); }, -1) + 1;
      const t = util.now();
      const scene = normalizeScene({
        id: util.uid('scn'), projectId: ep.projectId, episodeId: episodeId, title: 'Scene ' + (rows.length + 1),
        summary: '', lines: [], order: order, createdAt: t, updatedAt: t, rev: 1
      });
      await db.req(ss.add(scene));
      await touchProject(tx, ep.projectId, t);
      return scene;
    });
  }
  function deleteScene(id) {
    return db.run(['scenes', 'projects'], 'readwrite', async function (tx) {
      const ss = tx.objectStore('scenes');
      const sc = await db.req(ss.get(id));
      if (!sc) return;
      await db.req(ss.delete(id));
      await touchProject(tx, sc.projectId, util.now());
    });
  }

  // Saves a new order for episodes or scenes. ids = full list in the wanted order.
  function reorder(kind, ids) {
    const storeName = STORES[kind];
    return db.run([storeName], 'readwrite', async function (tx) {
      const s = tx.objectStore(storeName);
      for (let i = 0; i < ids.length; i++) {
        const rec = await db.req(s.get(ids[i]));
        if (rec && rec.order !== i) { rec.order = i; await db.req(s.put(rec)); }
      }
    });
  }

  function counts(projectId) {
    return db.run(['stories', 'episodes', 'scenes'], 'readonly', async function (tx) {
      const c = function (name) { return db.req(tx.objectStore(name).index('projectId').count(projectId)); };
      return { hasStory: (await c('stories')) > 0, episodes: await c('episodes'), scenes: await c('scenes') };
    });
  }

  // Used when a project is deleted or restored from a backup (inside an open transaction).
  async function wipeInTx(tx, projectId) {
    for (const name of ['stories', 'episodes', 'scenes']) {
      const s = tx.objectStore(name);
      const keys = await db.req(s.index('projectId').getAllKeys(projectId));
      for (const k of keys) await db.req(s.delete(k));
    }
  }

  A.storyStore = {
    normalizeStory: normalizeStory, normalizeEpisode: normalizeEpisode, normalizeScene: normalizeScene,
    getStory: getStory, ensureStory: ensureStory, save: save,
    listEpisodes: listEpisodes, getEpisode: getEpisode, createEpisode: createEpisode, deleteEpisode: deleteEpisode,
    listScenes: listScenes, listProjectScenes: listProjectScenes, getScene: getScene,
    createScene: createScene, deleteScene: deleteScene, reorder: reorder, counts: counts, wipeInTx: wipeInTx
  };
})();
