/* Database layer (IndexedDB). Only this file talks to IndexedDB directly.

   HOW UPGRADES WORK (important for later patches)
   - Each item in MIGRATIONS is one database version.
   - To change the database in a later patch, ADD a new function at the end.
   - NEVER edit or delete an old migration, and never delete existing stores.
   - Browsers run only the migrations the phone has not run yet,
     so existing projects stay safe. */
(function () {
  const A = window.Animora;
  const DB_NAME = 'animora-studio';

  const MIGRATIONS = [
    // Version 1 (Patch 01)
    function v1(db) {
      const projects = db.createObjectStore('projects', { keyPath: 'id' });
      projects.createIndex('status', 'status');
      projects.createIndex('updatedAt', 'updatedAt');

      const history = db.createObjectStore('history', { keyPath: 'id' });
      history.createIndex('projectId', 'projectId');
      history.createIndex('at', 'at');

      db.createObjectStore('meta', { keyPath: 'key' });
    },

    // Version 2 (Patch 02 - Story Studio)
    function v2(db) {
      const stories = db.createObjectStore('stories', { keyPath: 'id' });
      stories.createIndex('projectId', 'projectId');

      const episodes = db.createObjectStore('episodes', { keyPath: 'id' });
      episodes.createIndex('projectId', 'projectId');
      episodes.createIndex('storyId', 'storyId');

      const scenes = db.createObjectStore('scenes', { keyPath: 'id' });
      scenes.createIndex('projectId', 'projectId');
      scenes.createIndex('episodeId', 'episodeId');
    },

    // Version 3 (Patch 03 - Character Studio)
    function v3(db) {
      const characters = db.createObjectStore('characters', { keyPath: 'id' });
      characters.createIndex('projectId', 'projectId');

      const images = db.createObjectStore('characterImages', { keyPath: 'id' });
      images.createIndex('projectId', 'projectId');
      images.createIndex('characterId', 'characterId');
    }
  ];

  const DB_VERSION = MIGRATIONS.length;
  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      if (!('indexedDB' in window)) {
        reject(new Error('This browser does not support IndexedDB, so projects cannot be saved.'));
        return;
      }
      let req;
      try { req = indexedDB.open(DB_NAME, DB_VERSION); } catch (e) { reject(e); return; }

      req.onupgradeneeded = function (e) {
        const db = req.result;
        for (let v = e.oldVersion; v < e.newVersion; v++) MIGRATIONS[v](db, req.transaction);
      };
      req.onsuccess = function () {
        const db = req.result;
        db.onversionchange = function () {
          db.close();
          dbPromise = null;
          if (A.ui) A.ui.toast('Animora was updated in another tab. Please reload this page.', 'error', 8000);
        };
        resolve(db);
      };
      req.onerror = function () { reject(req.error || new Error('Could not open the database.')); };
      req.onblocked = function () {
        reject(new Error('The database is blocked by another open Animora tab. Close the other tabs and reload.'));
      };
    });
    dbPromise.catch(function () { dbPromise = null; });
    return dbPromise;
  }

  // Turns one IndexedDB request into a Promise.
  function req(r) {
    return new Promise(function (resolve, reject) {
      r.onsuccess = function () { resolve(r.result); };
      r.onerror = function () { reject(r.error); };
    });
  }

  /* Runs fn(tx) inside one transaction. Everything inside succeeds together
     or fails together (no half-saved data). Inside fn, only await req(...). */
  function run(storeNames, mode, fn) {
    return open().then(function (db) {
      return new Promise(function (resolve, reject) {
        const tx = db.transaction(storeNames, mode);
        let result;
        tx.oncomplete = function () { resolve(result); };
        tx.onerror = function () { reject(tx.error); };
        tx.onabort = function () { reject(tx.error || new Error('The save was cancelled.')); };
        Promise.resolve()
          .then(function () { return fn(tx); })
          .then(function (r) { result = r; })
          .catch(function (err) {
            try { tx.abort(); } catch (e) { /* already finished */ }
            reject(err);
          });
      });
    });
  }

  A.db = { open, req, run, DB_NAME, DB_VERSION };
})();
