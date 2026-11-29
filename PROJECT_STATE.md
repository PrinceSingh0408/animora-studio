# Animora Studio - Project State

**Current patch:** 01 complete (awaiting phone testing). **Next:** Patch 02 - Story Studio.
**Version:** 0.1.0 · **DB version:** 1

## Architecture (decisions - do not change without a reason)
- Plain HTML + CSS + vanilla JS. No build step, no npm, no frameworks.
- Classic `<script>` tags (not ES modules) so the app also works from simple file previews. Everything hangs off one global: `window.Animora`.
- Script load order matters (see index.html): config → utils → db → store → ui → backup → projectForm → components → views → app.
- Layers: `views/*` (screens) → `store.js` (data rules) → `db.js` (IndexedDB). Views never touch IndexedDB.
- Router: hash-based (`#/dashboard`, `#/projects?status=x`, `#/project/<id>`, `#/settings`). Each view is `Animora.views.<name>.render(root, ctx)`.
- Provider adapters (Patch 06+) will live in `js/providers/`. API keys never go in browser code; a serverless proxy will hold them.
- Hosting: GitHub Pages (static). Cloud (Supabase) is a later, optional stage.

## Folder structure
```
animora-studio/
├── index.html
├── css/styles.css
├── js/
│   ├── config.js        constants, statuses, menu list
│   ├── utils.js         ids, dates, escaping, helpers
│   ├── db.js            IndexedDB + MIGRATIONS list
│   ├── store.js         projects, history, backup logic
│   ├── ui.js            toast, modal, confirm
│   ├── backup.js        export/import flow
│   ├── projectForm.js   create/edit window
│   ├── components.js    cards, badges, shared actions
│   ├── app.js           router, menu, start-up
│   └── views/ dashboard.js projects.js workspace.js settings.js
├── README.md  CHANGELOG.md  PROJECT_STATE.md
```

## Data model (IndexedDB `animora-studio`)
| Store | Key | Indexes | Purpose |
|---|---|---|---|
| projects | id (`prj_…`) | status, updatedAt | project records |
| history | id (`his_…`) | projectId, at | per-project event log |
| meta | key | - | small settings (e.g. `lastBackupAt`) |

Project record: `id, title, description, genre, language, audience, style, status (planning|in_progress|completed|archived), coverImage (data URL), createdAt, updatedAt, schemaVersion`.

Planned stores (added by later migrations, always with a project-id link): stories, episodes (P02) · characters (P03) · voice_profiles (P04) · scenes, shots (P05) · provider_configs, generation_jobs (P06) · assets (P07/08). `users` only when cloud sync exists.

## Migration rules
1. Add a new function at the END of `MIGRATIONS` in `db.js`. Never edit old ones. Never delete stores.
2. Bump `Animora.config.version`; raise `backupFormat` only if the backup layout changes.
3. Importer accepts older backup formats and rejects newer ones.
4. Unknown fields on records are preserved on import/edit.

## Backup format (v1)
`{ app:"animora-studio", format:1, appVersion, dbVersion, exportedAt, counts, projects:[…], history:[…] }`

## Known limitations of the zero-budget approach
- Browser storage can be wiped by the user/browser → backups are essential.
- Large media (video) must NOT go in IndexedDB long-term; later use provider URLs / downloads / Supabase free tier (1 GB storage, limits apply).
- Real AI generation needs provider accounts. Free tiers have quotas, queues and may change; some providers have no free API. Provider keys need a serverless proxy (Cloudflare Workers / Netlify Functions free tiers have limits).
- Perfect character consistency cannot be guaranteed by text prompts; reference-image features vary per provider.
- Lip-sync and long video generation are rarely free; workflow will be built, provider-dependent.

## Roadmap
P01 Foundation ✅ · P02 Story Studio · P03 Character Studio · P04 Voice Studio · P05 Scene Director · P06 AI Integration Foundation · P07 Image & Video Generation · P08 Export, Backup & QA.

## Test status (Patch 01)
- Source: `node --check` passed on all 13 JS files.
- Automated browser test (headless desktop Chrome, 360×740 touch viewport): 35 checks covering the 11 acceptance steps, import/export, bad files, delete cancel/confirm, drawer, overflow at 360px.
- Not done: real Android phone testing.
- Flakiness note: one run in about eight failed on a wait for the project list after a reload; it did not reproduce in 13 further runs. Cause not identified (possibly test timing). If you see projects not appearing after refresh on your phone, report it.
