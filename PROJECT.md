# LifeLine: where things stand

*Updated 1 December 2026*

## Now

- **Version 1.4.0, 4 Dec 2026, committed on `main`, not released** (Ali's list of 12 changes): bars have a thin dark outline and a 1 px gap so neighbours don't blend; Country memories are drawn as their flag stretched along the bar (`public/flags.js`, 250 flags, 51 KB, built by an Opus helper; name and dates hidden when they don't fit); "dates are approximate" is gone from every menu (old files keep the field, it's just not shown); Delete removes the selected or open memory (Undo works); lock a memory or a whole layer (right-click, or Edit layer); Done/Enter with no title or layer name keeps the form open with a red box and a message; places grew from 7,342 to about 172,000 towns plus 22,700 regions (GeoNames cities1000, CC BY, credited in About and the README; `tools/build-places.cjs`; places.json is 7.1 MB); ⋯ has Help ▸ (tour, tips, About) and Backup/Restore moved into Settings; color codes are gone from the country form; the memory card is redesigned after Ali's reference (photo or flag header with title, dates, span, length and age; Delete, Zoom in, Edit). Follow-up the same day: the card's photo now fills the card down to the buttons and fades (faithful to Ali's reference; photo and flag cards are always dark), the photo can be changed from the card (gallery, upload, or none, so a country shows its flag again; new optional field `event.noCover`), and locked memories show a padlock on the bar's top-right corner and next to ✕ on the card (the "Locked in place" tag is gone). Then: the card is 16:9 (details scroll inside it, with a ⌄ button), a memory without a photo gets a gradient in its own colour, and an open card dims and slightly blurs the timeline behind it. Tests 6/6; checked in the preview pane and with `node tools/screenshots.cjs --out <dir>` (new check-only screens). README screenshots retaken. Not checked: the flags of every country by Ali's own eye (contact sheets are in the session scratchpad).
- **Design, 1 Dec 2026: Ali likes LifeLine's current look. Don't propose restyling it again unless he asks.** A design audit (`design-devibify` skill) led to three redesign mockups and then a "minor uplift" in the current look; Ali turned down all of them except one change, now on `main` (1 Dec 2026). Ali said it isn't worth a version number of its own, so it stays under 1.3.0 and goes out with the next release: a memory card leads with its layer's icon where it had a colored dot, and "None" in the color-code picker is an empty ring, so a round dot only ever means a color code.
  - Turned down, so leave as they are: the glossy bars, white text on bars, text sizes, the emoji disc in Play, the blur behind dialogs, the layer pills and "Welcome to LifeLine" in the first dialog, the look of Life in numbers. The rejected work is kept only on the local branch `design-uplift`; the mockups are in `docs/mockups` (untracked).
  - Real problems the audit found that are not about taste, still open: between 721 and about 860 px wide the top bar pushes Play and ⋯ off the window; titles at the right edge are cut without "…" ("Our bl"); Whole life shows 5 of 8 layers at 1440×900.
  - The preview pane has a safe setting, `lifeline-demo` (port 4748, saves into `.preview-data`, ignored by git). Load the demo life with a PUT of `demo/demo-timeline.json` to `/api/data`. The older `lifeline` setting points at the real `data/` folder; don't use it for previews.

- **Version 1.3.0 RELEASED 30 Nov 2026** (https://github.com/alistotleLB/LifeLine/releases/tag/v1.3.0): choose where your memories are saved. 1.2.0 brought the guided first memory, visible updates, What's new before and after updating, and the branded installer. 1.0.0 was the first public release; 1.1.0 was never published. The number lives in `package.json` only; ⋯ → About LifeLine and the bottom of Settings show it. `CHANGELOG.md` lists what each version changed.
- **Desktop app:** an Electron shell (`electron/`) runs the same server inside the app on port 4767. Memories are saved in `%APPDATA%\LifeLine\data`. The installer (NSIS, per-user) updates itself from GitHub Releases; the portable .exe doesn't. See `docs/ARCHITECTURE.md`.
- The browser version still works (`Start LifeLine.cmd`, port 4747, `./data`).
- **Tests:** `npm test` runs the syntax, server, tour (headless Edge, `tests/browser.cjs`) and quiet desktop checks; `--only <name>` runs one, and `--built` runs on the built app. Release with the `desktop-release` skill (`npm run publish`).
- **Your own memories** are still in the browser version's `data/` folder. To move them into the app: ⋯ → Back up everything in the browser version, then ⋯ → Restore from backup… in the app.
- **Public history:** GitHub has one fresh starting commit (UI-AUDIT.md was reworded so it holds no personal details). The full earlier history is kept only on this computer, in the branch `backup/full-history`. Never push that branch.
- The UI audit is done and all its findings are applied (see `UI-AUDIT.md`), except #13. Before/after screenshots are in `ui-audit-screens/index.html`, local only.

## Version 1.2.0 (30 Nov 2026, committed, not released): the first-run tour

- **What it is:** right after the Welcome dialog, a seven-step tour teaches by doing: click Add memory, name it, give a year (or "I don’t remember"), press Done, see it on the timeline, try Whole life, finish. A ring marks the one control to use and a card says what to do. Clicks anywhere else do nothing, so nobody gets lost. Esc or "Skip tour" ends it. ⋯ → Show me around replays it.
- **Who made what:** Codex (Astra) designed the steps and wording and reviewed the result; an Opus helper built it; a Sonnet helper wrote the headless check.
- **Saved file:** `settings.tourDone` (false = started, true = finished or skipped). Files without it never start the tour, so existing timelines are left alone.
- **Tests:** new `tour` check (`npm test -- --only tour`, headless Edge, `--shots <folder>` saves a picture of each step). `tests/browser.cjs` is a reusable headless driver, so the other UI flows in "Known follow-ups" can be added the same way.
- Also fixed: an error on every start-up in the color-code chips (`fitChips` ran before the bar was drawn).
- Not checked: Windows display scaling above 100%, screen readers, and the tour inside the installed app (the desktop check only confirms the app still starts).

## Log

- 30 Nov 2026, 1.3.0 published from the clean worktree (commit 3e90adc) with `gh release create` in one step, so all 4 files arrived at once. latest.yml says 1.3.0 and its sha512 matches the installer; the GitHub feed gives the 3 What's new items. Tests 6/6, plus desktop and missing on the built app. The foreground check now ignores the installed LifeLine, which Ali had open. scripts/publish.cjs now works this way (build with --publish never, then gh release create). Not checked: the real Windows folder picker, and an installed copy updating to 1.3.0.
- 30 Nov 2026, 1.3.0 built: you can choose the memories folder. Settings shows the path, Show in File Explorer and Change folder… (move, open an existing timeline, or replace it), and a missing folder gets its own screen. Codex (Astra) reviewed it for data loss; its real points were fixed: a restart could inherit the old folder through the environment, saves are now frozen during a move, the timeline is copied last, a target that changes after you confirm is re-checked, replace keeps their backups, an OneDrive folder that hasn't synced counts as missing, folder.json is written atomically, and "use the standard folder" asks first. Tests 6/6 (new: storage, missing).
- 30 Nov 2026, 1.2.0 published: built from the clean worktree ../LifeLine-release (commit 6fe3304). Installer 122 MB, portable 111 MB. Tests 4/4 passed on the source and the desktop check on the built app. The first upload only sent the blockmap (GitHub returned 422 on creating the release), and a second `--prepackaged` publish uploaded everything. Checked: latest.yml says 1.2.0 and its sha512 matches the uploaded installer, and the release notes from the GitHub feed give exactly the 5 What's new items. Not checked: an installed 1.0.0 actually updating to 1.2.0.
- 30 Nov 2026, What's new: shown before updating ("See what's new", from the GitHub release notes) and once after updating (from CHANGELOG.md via /api/whats-new; settings.seenVersion), and About has a What's new link. 1.1.0 was never published, so its items moved into 1.2.0. The tests check both dialogs.
- 30 Nov 2026, 1.1.0: updates are now visible. About and Settings show the status (checking, latest, downloading %, ready, couldn't check, portable) with Check for updates / Restart to update, and the self-test feeds every state through IPC into About. The installer is now a branded assisted one (navy, timeline artwork, its own words, per-user, "Open LifeLine now"), checked with tools/installer-check.ps1 on a hidden desktop. It was built from a clean worktree (../LifeLine-release) because the onboarding-tour session had uncommitted work in this folder.
- 30 Nov 2026, repo front page: the README now follows ShotRef's layout (icon, tagline, badges, screenshots, download table, quick start, privacy, FAQ). The detail moved to `docs/GUIDE.md` and `docs/DEVELOPING.md`. Screenshots come from the made-up life in `demo/demo-timeline.json` (Maya Okafor); `node tools/screenshots.cjs` retakes them with headless Edge. Repo topics and description are set. Copy was drafted by Codex and edited here.
- 30 Nov 2026, 1.0.0: Electron 45.5, electron-builder 26.18, electron-updater 6.8. Installer 122 MB, portable 111 MB. Tests: 3/3 passed on the source and on the built app.asar, and the window never came to the front. Codex reviewed the shell; its fixes were applied (save before close, one shutdown path, 127.0.0.1 only, redirect guard, no framing, portable skips updates). Not checked: an older installed copy offering an update (1.0.0 is the first), and Windows logoff with a change not yet saved.

## Version 0.11.0 (30 Nov 2026): no sidebar, layer icons, color codes as dots

- **No sidebar** (Ali's design, plus tweaks). The timeline shows life's structure; the bar under it is for finding and highlighting. Layers and Chapters had no list of their own because the timeline already does all of it (the chapter strip adds, zooms, and edits on double-click or right-click).
  - **Layers:** "Layers +" sits in the axis's left column when it's 150 px or wider (YEAR/AGE move to its right edge; snapshots keep the old look). Pointing at a layer name shows an eye in place of its count; clicking hides the layer with a toast. Hidden layers are listed as chips beside "+ Add a layer" (`#hiddenRow`); click one to show it.
  - **The bar under the timeline** (`#lensBar`, `renderLensBar`/`wireLensBar` in app.js): "Color codes ▾" opens the full list (highlight, edit, add); chips highlight a code and right-click edits it; chips that don't fit go behind "+N more"; + adds one. Then People ▾, Tags ▾ (hidden without tags) and Unplaced ▾ with a count (hidden when there are none). Their pop-ups open above the button (`anchor.above` in `positionPopover`). Below 900 px the chips fold into the Color codes menu.
  - **One kind of highlight:** a color code is now a filter like a person or a tag (`S.filter = { type: 'color', id }`, replacing `S.colorFilter`), so it shows in the filter bar at the top, works with "Play these" and Esc, and only one thing is highlighted at a time.
  - Search hint: "Search memories, a year or an age". The ☰ slide-out panel for small windows is gone with the sidebar.
- **Layer icons:** 31 built-in line icons (`GLYPHS` in app.js, drawn in the layer's color). Layers gain a `glyph` field; `icon` still holds a matching emoji so older builds and plain-text lists (dropdowns) still show something. Files without `glyph` get one matched from their emoji, then their name; an emoji with no match stays an emoji. Typing an emoji in the layer form clears the icon.
- **Two color languages:** a memory's fill is its layer's color (or its own custom fill color); a color code is a small round badge on the memory's top-right corner, in the timeline and in Snapshot. Everywhere else, a round dot means a color code. The memory form's field is now "Color code", with "None" and "Own fill color".

## What the UI audit changed (30 Nov 2026)

- **Readability:** fainter text is now readable in light and dark mode, the interface uses three main text sizes, and red buttons are readable in dark mode.
- **Small windows and Windows scaling:** button labels turn into icons below 1200 px (the slide-out sidebar this added was removed in 0.11.0). The search box never shrinks below 220 px.
- **Save warning:** if saving fails for 5 seconds, a red bar explains it in plain words. It goes away with an "All changes saved" message once saving works again.
- **Memory form:** shows title, layer, dates, notes and photos first. Color, place, people, tags and links sit under "More details", which opens on its own when a memory already uses them. The header and the Discard/Done buttons always stay in view.
- **Timeline:**
  - Periods that follow each other share a row; a label cut short shows in full in the tooltip.
  - Layers on their default size grow into empty space, up to twice as tall.
  - The ruler has a "Today" label, and no year is cut in half.
  - Memories can be reached with Tab: Enter opens one, and the menu key gives its right-click menu.
- **Dialogs:** keyboard focus stays inside an open dialog and returns to where it was afterwards.
- **Wording:** plain-language Settings text, "Snapshot of your life", no negative ages, an empty map that says how to start, Tips split into sections, and the Snapshot legend lists only colors that are used.
- **Map:** the thin lines across the oceans are gone (shapes crossing the 180° line are now drawn correctly).
- **Not changed:** #13, a faded card behind the right-click menu. I couldn't reproduce it in a clean test, so I left it alone.

## Version 0.10.0 (30 Nov 2026): timeline readability

- A period whose name doesn't fit beside it gets a caption (name and dates) under its bar. A layer only gets the extra height when it has a caption.
- At year zoom, the age you turn that year sits right under each year label. In-between gridlines are fainter.
- Empty layers no longer grow into spare space, and there is one shared hint instead of one per layer (the layer-specific prompts still show when everything is empty). Hovering a layer shows "+ Layer · year".
- The main button now says "Add memory".
- **Countries are places.** The Country layer has `places: "country"` (older files get it for a layer named Country/Countries). Clicking it opens "New country" with a country box instead of the title (picking sets the title and the place). Add memory never offers the Country layer. The place search knows short names (UAE, USA, UK, KSA…). On start-up, country memories without a place get one when their title is exactly a country name, with an Undo toast.
- Settings → Start over now warns that everything will be deleted and offers "Save a backup file first" (ticked by default). The backup .zip is fully downloaded before anything is erased; if the backup fails, nothing is erased. Undo still works right after.
- New ⋯ → About LifeLine dialog: icon, version (read from the server), a one-line privacy note, "Created by Ali Chehade Farhat" and a link to https://github.com/alistotleLB/LifeLine (REPO_URL in app.js; the repo doesn't exist until we publish, and the desktop app will need to open the link in the normal browser).
- Note: the Home layer is tall because its height was set by hand (saved as 110); dragging its bottom edge resets it.

## How to test quietly

`npm test` (desktop window unfocusable and see-through, temp data folder). For the browser version, run test copies with `LIFELINE_PORT=4748 LIFELINE_DATA_DIR=<a temp folder> node server.js` (never `--open`). Look at them in the in-app browser pane, or take screenshots with headless Edge driven over the DevTools protocol. Nothing should open on screen, and your real `data/` folder is never touched.

## Known follow-ups

- `tests/run.cjs` checks the server and the desktop shell, not the UI flows. The UI checks used for the audit (adding a memory, dragging, undo, the save warning, keyboard use, dialog focus) could be added to it.
- The app isn't code-signed, so Windows SmartScreen warns on first install.
