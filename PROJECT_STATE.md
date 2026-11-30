# Animora Studio - Project State

**Current patch:** 02 complete (Story Studio). **Next:** Patch 03 - Character Studio.
**Version:** 0.2.0 · **DB version:** 2 · **Backup format:** 2
**Deployment:** GitHub Pages, FLAT layout (all files in one folder, uploaded from a phone). New files are referenced without folder names in index.html.

## Architecture (decisions - do not change without a reason)
- Plain HTML + CSS + vanilla JS. No build step, no npm, no frameworks.
- Classic `<script>` tags (not ES modules) so the app also works from simple file previews. Everything hangs off one global: `window.Animora`.
- Script load order matters (see index.html): config → utils → db → store → ui → backup → projectForm → components → views → app.
- Layers: `views/*` (screens) → `store.js` (data rules) → `db.js` (IndexedDB). Views never touch IndexedDB.
- Router: hash-based (`#/dashboard`, `#/projects?status=x`, `#/project/<id>`, `#/settings`). Each view is `Animora.views.<name>.render(root, ctx)`.
- Provider adapters (Patch 06+) will live in `js/providers/`. API keys never go in browser code; a serverless proxy will hold them.
- Hosting: GitHub Pages (static). Cloud (Supabase) is a later, optional stage.

## Folder structure (flat, same as the GitHub repo)
```
index.html  styles.css  README.md  CHANGELOG.md  PROJECT_STATE.md
config.js utils.js db.js store.js storyStore.js ui.js autosave.js backup.js
projectForm.js components.js
dashboard.js projects.js workspace.js story.js episode.js scene.js settings.js
app.js
```
Script load order (index.html): config, utils, db, store, storyStore, ui, autosave, backup, projectForm, components, views..., app.

## Data model (IndexedDB `animora-studio`)
| Store | Key | Indexes | Purpose |
|---|---|---|---|
| projects | id (`prj_…`) | status, updatedAt | project records |
| history | id (`his_…`) | projectId, at | per-project event log |
| meta | key | - | small settings (e.g. `lastBackupAt`) |
| stories (v2) | id (`sto_…`) | projectId | one story per project |
| episodes (v2) | id (`epi_…`) | projectId, storyId | ordered by `order` |
| scenes (v2) | id (`scn_…`) | projectId, episodeId | ordered by `order`; `lines:[{id,kind:dialogue|narration,speaker,text}]` |

Project record: `id, title, description, genre, language, audience, style, status (planning|in_progress|completed|archived), coverImage (data URL), createdAt, updatedAt, schemaVersion`.

Story/episode/scene records have `rev` (integer, +1 per save) used for overwrite protection (CONFLICT error). Planned stores (added by later migrations, always with a project-id link): characters (P03) · voice_profiles (P04) · shots + extra scene fields (P05) · provider_configs, generation_jobs (P06) · assets (P07/08). `users` only when cloud sync exists.

## Migration rules
1. Add a new function at the END of `MIGRATIONS` in `db.js`. Never edit old ones. Never delete stores.
2. Bump `Animora.config.version`; raise `backupFormat` only if the backup layout changes.
3. Importer accepts older backup formats and rejects newer ones.
4. Unknown fields on records are preserved on import/edit.

## Backup format (v1)
`{ app:"animora-studio", format:2, appVersion, dbVersion, exportedAt, counts, projects, history, stories, episodes, scenes }`. Format 1 (no story arrays) is still accepted. Overwrite-import replaces a project's story data only when the file has story data for it.

## Known limitations of the zero-budget approach
- Browser storage can be wiped by the user/browser → backups are essential.
- Large media (video) must NOT go in IndexedDB long-term; later use provider URLs / downloads / Supabase free tier (1 GB storage, limits apply).
- Real AI generation needs provider accounts. Free tiers have quotas, queues and may change; some providers have no free API. Provider keys need a serverless proxy (Cloudflare Workers / Netlify Functions free tiers have limits).
- Perfect character consistency cannot be guaranteed by text prompts; reference-image features vary per provider.
- Lip-sync and long video generation are rarely free; workflow will be built, provider-dependent.

## Roadmap
P01 Foundation ✅ · P02 Story Studio ✅ · P03 Character Studio · P04 Voice Studio · P05 Scene Director · P06 AI Integration Foundation · P07 Image & Video Generation · P08 Export, Backup & QA.

## Autosave design (use for all later editors)
`autosave.js`: `A.autosave.create({root, save(force), reload})` + `A.autosave.barHtml()`. Editors hold the record `rev`, call `A.storyStore.save(kind,id,patch,rev,force)` and update `rev`. `route()` in app.js flushes all editors first and refuses to leave the screen if a save failed. Text is never trimmed; textareas get a leading newline in markup (browsers drop it) so user text is preserved exactly.

## Test status (Patch 02)
- Source: `node --check` on all JS files.
- Automated browser test (headless desktop Chrome, 360x740 touch viewport): 40 checks x4 runs, all passed. Covers upgrade from a real v1 database, autosave, leave-immediately save, exact text preservation, episode/scene/line CRUD and reordering, two-tab conflict flow, backup round trip, format 1 import, orphan records, project delete cascade, layout overflow.
- Patch 01 regression: 34/35 (expected: planned-module count changed 6 to 5).
- Not done: real Android phone testing.
