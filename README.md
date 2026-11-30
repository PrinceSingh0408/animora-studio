# Animora Studio - "From Imagination to Animation."

Patch 02: Story Studio (includes Patch 01 Dashboard). Works with no server, no build, no paid service.

## Put it on your phone (pick ONE way)

### Way A - Test inside Acode (fastest, to try it)
1. Extract the zip with **Files by Google** (open zip → Extract).
2. In Acode: menu → **Open folder** → choose the `animora-studio` folder.
3. Open `index.html` → tap the **▶ (run/preview)** button.
4. Do NOT open `index.html` by tapping the file in a file manager: browsers treat file:// pages differently and saving may not work. If something looks wrong, use Way B.

### Way B - Free website with GitHub Pages (to use it every day)
1. Create a free account at github.com (mobile browser → "Desktop site" helps).
2. Create a new **public** repository named `animora-studio`.
3. Add every file: **Add file → Upload files** works for files in the main folder.
   For files inside folders use **Add file → Create new file**, type the path in the name box (for example `js/db.js`), paste the code, then **Commit**.
4. Repository **Settings → Pages → Branch: main / root → Save**.
5. After a minute your site is at `https://YOUR-NAME.github.io/animora-studio/`. Open it in Chrome and use menu → **Add to Home screen**.

Your data is saved in that browser for that web address only. Opening the site from a different address shows an empty app.

## First test (5 minutes)
1. Tap **+ New**, type a title, **Create project**.
2. Close and reopen the page → project is still there.
3. Projects → search, filter by status.
4. Open it → Edit → change the title → Save.
5. Settings → **Export all projects** (file appears in Downloads).
6. Delete the project (confirm).
7. Settings → **Import backup file** → choose the file → Import. Project is back.

Please tell me exactly what happened on each step, with a screenshot of anything wrong.

## Important
- Projects are stored only in this browser. Export a backup regularly.
- Nothing is uploaded anywhere. No API keys are used in Patch 01.

## Updating the website with a new patch (GitHub, phone)
1. Extract the new zip.
2. In your repository tap **Add file > Upload files**.
3. Choose ALL the files from the extracted folder (same names replace the old ones).
4. Tap **Commit changes**. Wait 1-2 minutes.
5. Open the site in Chrome and refresh. In **Settings > About** the version must say 0.2.0. If it still says 0.1.0, close the tab, reopen the link and refresh again.

Your projects stay safe: the app upgrades its database by itself.

## Story Studio test (5 minutes)
1. Open a project, tap **Start writing the story**. Type in Premise. After a moment the bar says "Saved at ...".
2. Tap **+ Episode**, rename it, tap back. The new name is in the list.
3. Open the episode, tap **+ Scene**, add one **+ Narration** and two **+ Dialogue** lines.
4. Refresh the page. Everything is still there.
5. Settings > Export all projects. Your story is inside the backup file.
