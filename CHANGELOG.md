# Animora Studio - Changelog

## Patch 02 - Story Studio (v0.2.0) - 2026-11-30

### Completed features
- Story Studio: one story per project with title, genre, language, premise, summary, main plot, main conflict, beginning, middle, ending
- Episodes: add, rename, outline, reorder (up/down), delete with confirmation (says how many scenes go with it)
- Scenes: add, title, summary, reorder, delete with confirmation
- Script editor: dialogue lines (speaker + text) and narration lines, reorder, change type, delete (asks if the line has text)
- Speaker name suggestions taken from other scenes in the same project
- Autosave about 1.2 s after typing stops, plus on leaving the page; "Save now" button; honest status (Unsaved / Saving / Saved at / NOT saved)
- Overwrite protection: if the same item was changed in another tab, you choose Keep mine / Use saved / Decide later. Nothing is overwritten silently.
- Leaving a screen while a save is failing is blocked, so typed text is not lost
- Writing is never trimmed or reformatted (leading blank lines and indents are kept)
- Workspace shows story counts and a button to open the story
- Backup format 2 includes stories, episodes, scenes. Format 1 backups still import. Overwriting a project from a backup that has no story keeps your local story.
- Deleting a project also deletes its story data

### Files created
storyStore.js, autosave.js, story.js, episode.js, scene.js

### Files modified
index.html, config.js, db.js, store.js, backup.js, components.js, app.js, workspace.js, styles.css, README.md, CHANGELOG.md, PROJECT_STATE.md

### Database changes
- Version 2 (upgrade from 1, existing data untouched): new stores `stories`, `episodes`, `scenes` (each indexed by projectId; episodes also by storyId; scenes also by episodeId)
- Story/episode/scene records carry `rev` (save counter) for overwrite protection

### Testing
- Source: node --check on every JS file
- Automated browser test (headless desktop Chrome, 360px touch screen): 40 checks, run 4 times, all passed. Includes a real upgrade from a Patch 01 database with projects already in it.
- Patch 01 regression test: 34/35; the one difference is expected (menu now has 5 planned modules, not 6)
- NOT tested on a real Android phone

### Known limitations
- Scenes cannot be moved between episodes yet
- No character list yet: speaker names are free text until Patch 03
- No search inside scripts yet
- No undo. Deleted episodes/scenes are gone for good (export a backup first)
- Data lives only in this browser; export backups regularly

### Next patch
Patch 03 - Character Studio

---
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
