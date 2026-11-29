# Animora Studio - Changelog

## Patch 01 - Foundation and Dashboard (v0.1.0) - 2026-11-29

### Completed features
- Responsive dark "cinematic studio" interface (mobile first, 360px tested)
- Slide-out menu with all 9 modules; unfinished ones are greyed out and labelled "Planned - Patch NN"
- Dashboard: project counts per status (tap to filter), recently updated projects, quick actions, backup reminder
- Projects: create, edit, delete (with confirmation), search (multi-word, across all text fields), status filter, sorting
- Project workspace: details, quick status change, history timeline, per-project backup export
- Cover image: chosen from the phone, shrunk to max 800px JPEG, stored locally
- Project history: created / edited / status changed / imported entries
- IndexedDB persistence (all-or-nothing transactions)
- JSON backup: export all, export one project, import with conflict choice (new only / overwrite)
- Error handling: storage-blocked message, invalid backup files rejected, global error toasts

### Files created
index.html, css/styles.css, js/config.js, js/utils.js, js/db.js, js/store.js, js/ui.js,
js/backup.js, js/projectForm.js, js/components.js, js/views/dashboard.js, js/views/projects.js,
js/views/workspace.js, js/views/settings.js, js/app.js, README.md, CHANGELOG.md, PROJECT_STATE.md

### Files modified
None (first patch).

### Database changes
- Created database `animora-studio`, version 1: stores `projects`, `history`, `meta`.

### Known limitations / bugs
- Tested in desktop Chrome (headless) with a 360px phone-sized screen. NOT yet tested on a real Android phone.
- Data lives only in this browser. Clearing site data erases it. Backups are the safety net.
- No offline/installable app mode yet.
- The test run showed one unexplained one-off timeout in 1 of the first ~8 automated runs; 13 later runs all passed (see PROJECT_STATE.md).

### Pending tasks
- Run the acceptance checklist on your Android phone and report any problems.

### Next patch
Patch 02 - Story Studio
