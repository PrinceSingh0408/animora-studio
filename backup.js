/* Backup export (download a .json file) and import (restore from a file). */
(function () {
  const A = window.Animora;
  const util = A.util;
  const esc = util.esc;

  function download(obj, filename) {
    const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 15000);
  }

  async function exportAll() {
    const backup = await A.store.buildBackup();
    if (!backup.projects.length) {
      A.ui.toast('There is nothing to back up yet. Create a project first.', 'info');
      return false;
    }
    download(backup, 'animora-backup-all-' + util.stamp() + '.json');
    await A.store.setMeta('lastBackupAt', util.now());
    A.ui.toast('Backup file created (' + backup.projects.length + ' project' + (backup.projects.length === 1 ? '' : 's') + '). Check your Downloads folder.', 'ok', 5000);
    return true;
  }

  async function exportProject(id) {
    const backup = await A.store.buildBackup([id]);
    if (!backup.projects.length) { A.ui.toast('This project no longer exists.', 'error'); return false; }
    download(backup, 'animora-project-' + util.slug(backup.projects[0].title) + '-' + util.stamp() + '.json');
    A.ui.toast('Project backup created. Check your Downloads folder.', 'ok', 5000);
    return true;
  }

  function pickFile() {
    return new Promise(function (resolve) {
      const input = document.getElementById('import-file');
      input.onchange = function () {
        const f = input.files && input.files[0];
        input.value = '';
        resolve(f || null);
      };
      input.click();
    });
  }

  // Full import flow: choose file -> check -> ask -> save. afterFn() refreshes the screen.
  async function startImport(afterFn) {
    const file = await pickFile();
    if (!file) return;
    if (file.size > 80 * 1024 * 1024) { A.ui.toast('That file is too large to be an Animora backup.', 'error', 6000); return; }

    let parsed, plan;
    try {
      parsed = A.store.parseBackup(await file.text());
      plan = await A.store.planImport(parsed);
    } catch (e) {
      A.ui.toast(e.message || 'Could not read that file.', 'error', 7000);
      return;
    }

    const hasFresh = plan.fresh.length > 0, hasConf = plan.conflicts.length > 0;
    let body = '<ul class="plain-list">' +
      '<li><b>File:</b> ' + esc(file.name) + '</li>' +
      (parsed.exportedAt ? '<li><b>Made on:</b> ' + esc(util.fmtDateTime(parsed.exportedAt)) + '</li>' : '') +
      '<li><b>Projects in file:</b> ' + parsed.projects.length + '</li>' +
      '<li><b>Story data:</b> ' + parsed.episodes.length + ' episodes, ' + parsed.scenes.length + ' scenes</li>' +
      '<li><b>New to this phone:</b> ' + plan.fresh.length + '</li>' +
      '<li><b>Already here:</b> ' + plan.conflicts.length +
        (plan.newerHere ? ' (' + plan.newerHere + ' changed more recently on this phone)' : '') + '</li>' +
      (parsed.skipped.length ? '<li class="warn"><b>Skipped (unreadable):</b> ' + parsed.skipped.length + '</li>' : '') +
      '</ul>';
    if (hasConf) {
      body += '<p class="modal-text">Nothing is overwritten unless you choose it. ' +
        '<b>Import new only</b> keeps your saved copies. <b>Overwrite</b> replaces them with the file’s version. A project’s story is replaced only if the file contains one.</p>';
    }

    const actions = [{ label: 'Cancel', value: 'cancel' }];
    if (hasConf && hasFresh) actions.push({ label: 'Import new only', value: 'new_only', kind: 'primary' });
    if (hasConf) actions.push({ label: 'Overwrite existing', value: 'overwrite', kind: hasFresh ? 'danger' : 'primary' });
    if (!hasConf) actions.push({ label: 'Import', value: 'new_only', kind: 'primary' });

    const choice = await A.ui.modal({ title: 'Import backup', body: body, actions: actions });
    if (!choice || choice === 'cancel') return;

    try {
      const r = await A.store.applyImport(parsed, choice);
      const bits = [];
      if (r.added) bits.push(r.added + ' added');
      if (r.replaced) bits.push(r.replaced + ' replaced');
      if (r.kept) bits.push(r.kept + ' kept as they were');
      A.ui.toast('Import finished: ' + (bits.join(', ') || 'nothing changed') + '.', 'ok', 5000);
      if (afterFn) afterFn();
    } catch (e) {
      A.ui.toast('Import failed, nothing was changed. ' + (e.message || ''), 'error', 8000);
    }
  }

  A.backup = { exportAll: exportAll, exportProject: exportProject, startImport: startImport };
})();
