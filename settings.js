/* Settings screen: backup/restore, storage information, about. */
(function () {
  const A = window.Animora;
  A.views = A.views || {};
  const esc = A.util.esc;
  const util = A.util;

  A.views.settings = {
    async render(root, ctx) {
      const lastBackup = await A.store.getMeta('lastBackupAt');
      const projects = await A.store.listProjects();

      let usage = 'Not available in this browser', persisted = 'Unknown';
      try {
        if (navigator.storage && navigator.storage.estimate) {
          const e = await navigator.storage.estimate();
          usage = util.fmtBytes(e.usage || 0) + (e.quota ? ' used of about ' + util.fmtBytes(e.quota) : ' used');
        }
        if (navigator.storage && navigator.storage.persisted) persisted = (await navigator.storage.persisted()) ? 'Yes' : 'No';
      } catch (e) { /* keep defaults */ }
      const canPersist = !!(navigator.storage && navigator.storage.persist) && persisted === 'No';

      root.innerHTML =
        '<h1 class="page-title">Settings</h1>' +
        '<section class="panel"><h2>Backup and restore</h2>' +
          '<p class="muted">Your projects live only inside this browser on this phone. ' +
          'Clearing browser data or uninstalling the browser can erase them, so export backups regularly.</p>' +
          '<p><b>Projects saved:</b> ' + projects.length + '<br><b>Last backup:</b> ' +
            (lastBackup ? esc(util.fmtDateTime(lastBackup)) : 'Never') + '</p>' +
          '<div class="btn-row"><button type="button" class="btn btn-primary" id="st-export">Export all projects</button>' +
          '<button type="button" class="btn btn-ghost" id="st-import">Import backup file</button></div>' +
        '</section>' +
        '<section class="panel"><h2>Storage</h2>' +
          '<p><b>Browser storage:</b> ' + esc(usage) + '<br><b>Protected from automatic cleanup:</b> ' + esc(persisted) + '</p>' +
          (canPersist ? '<button type="button" class="btn btn-ghost btn-sm" id="st-persist">Ask browser to protect my data</button>' +
            '<p class="muted small">The browser may refuse. Backups are still your real safety net.</p>' : '') +
        '</section>' +
        '<section class="panel"><h2>AI providers</h2>' +
          '<p class="muted">Not available yet. Provider settings arrive in Patch 06. No API keys are stored by this version.</p></section>' +
        '<section class="panel"><h2>About</h2><dl class="kvs">' +
          '<div class="kv"><dt>App</dt><dd>' + esc(A.config.appName) + '</dd></div>' +
          '<div class="kv"><dt>Version</dt><dd>' + esc(A.config.version) + '</dd></div>' +
          '<div class="kv"><dt>Patch</dt><dd>' + String(A.config.patch).padStart(2, '0') + ' - ' + esc(A.config.patchName) + '</dd></div>' +
          '<div class="kv"><dt>Database version</dt><dd>' + A.db.DB_VERSION + '</dd></div>' +
        '</dl></section>';

      root.querySelector('#st-export').addEventListener('click', async function () {
        try { await A.backup.exportAll(); ctx.refresh(); } catch (e) { A.ui.toast(e.message, 'error'); }
      });
      root.querySelector('#st-import').addEventListener('click', function () { A.backup.startImport(ctx.refresh); });
      const pb = root.querySelector('#st-persist');
      if (pb) pb.addEventListener('click', async function () {
        try {
          const ok = await navigator.storage.persist();
          A.ui.toast(ok ? 'Done. Your data is now protected.' : 'The browser did not grant this. Keep making backups.', ok ? 'ok' : 'info', 5000);
          ctx.refresh();
        } catch (e) { A.ui.toast('Could not ask the browser.', 'error'); }
      });
    }
  };
})();
