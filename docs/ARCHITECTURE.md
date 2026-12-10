# How LifeLine is built

## Two ways to run, one app

- **Desktop app (Windows):** `electron/main.cjs` starts the server from `server.js` inside the app on port 4767 (or the next free one, up to 4776), then shows `http://127.0.0.1:<port>/` in a window. Memories are saved in `%APPDATA%\LifeLine\data` (`LIFELINE_DATA_DIR`).
- **Browser version:** `node server.js` on port 4747, saving to `./data`. `Start LifeLine.cmd` does this and opens the browser.

The page (`public/`) is the same in both. It doesn't know which one it runs in, apart from `window.lifelineDesktop`, which `electron/preload.cjs` adds in the desktop app. That bridge carries the update state and actions (and the memories folder).

## server.js

- Has no dependencies. It listens on 127.0.0.1 only and refuses requests whose Host or Origin isn't this machine. Pages are served with a strict Content-Security-Policy (`CSP` in server.js: only LifeLine's own scripts run; inline styles, `data:` and `blob:` images are allowed), so nothing hidden in a timeline file can run as code.
- `GET/PUT /api/data` holds the whole timeline as one JSON file. Saves are queued, written atomically (`writeAtomic` retries a refused swap for about 2 s, then fails, so the page shows the problem and retries; it never writes over the file in place), and refused with 409 when another window saved first (the `updatedAt` stamps are compared as text). A daily copy goes to `backups/`, and the last 30 are kept.
- Backups (`/api/backup.zip`, `--backup-to`) hold `lifeline.json` and only the photos it still uses (`photosInUse`). Photos of deleted memories stay in `photos/` so Undo works, but never go into a backup.
- `/api/photos/*`, `/photos/*`, `/api/backup.zip`, `/api/version` (read from `package.json`, the only place the version lives).
- `/api/whats-new?v=` returns that version's items from `CHANGELOG.md`, which is shipped inside the app. The page shows them once after an update (`settings.seenVersion` remembers the last one shown; a fresh timeline just records it). Before an update, the desktop app shows the "What's new" items of every version since the running one (`autoUpdater.fullChangelog`, `changesFromNotes` and `whatsNewFromNotes` in `electron/main.cjs`) in the update dialog (`openUpdateDialog` in `app.js`).
- Run directly, it is the browser version. Required as a module, it exports `start(port)`, `whenIdle()` and `DATA_DIR` for the desktop app.

## Loading a timeline (public/app.js)

- `Store.load`: 200 is the timeline, 204 means none yet, a failed fetch or 404 means the browser-only mode. Any other answer is an error: the "couldn't be opened" dialog shows and saving stays paused, so a locked file never looks like a fresh start.
- `normalize` checks everything in a loaded or restored file. Ids go into the page's markup, so `idFixer` keeps only plain ones (`[A-Za-z0-9_-]`, up to 64) and gives anything else, or a repeat, a new id; references (an event's layer, colour code, people, related memories and cover photo) follow through `fix.ref`. `cleanD` drops dates the app can't draw (years outside 1800 to 2200, impossible months or days), and an event's end must come after its start.

## Undo and redo (public/app.js, "undo & redo")

- A step keeps only what it changed. `snap` cuts the timeline into records (each layer, colour code, chapter, person and memory, as JSON text, by id, plus `settings` and the top-level fields). `diffSnaps` gives, per list, `ch` = `[id, before, after, place before, place after]` (null and -1 = not there) and, only when records both states share swapped places, `order` = both id orders. `applyDiff` moves a snapshot back or forward along a step; a step that doesn't leave every record exactly once is refused, never allowed to lose one.
- `histRecord` (from `commit`) adds a step, at most `HIST_MAX` (100). Typing in a form is one step: the step is re-made from where it began. Undo and redo (`stepTo`) don't run `normalize` (it tidies, for example people in no memory); they only check that no unsafe id comes back (`idsSafe`). Tour and What's new changes are not steps (`histSync`).
- After an undo or redo, `showChange` brings the changed memories into view and gives them the `flash` class (a fading glow, `undo-glow` in styles.css) for 1.8 s; the message adds "— now <dates>" when one memory moved.
- `HistFile` keeps the history in `undo-history.json` next to the timeline (`GET/PUT /api/history`; in the browser-only mode, localStorage), with the timeline's `updatedAt` as its stamp. It is written about 1.5 s after a change, only once the timeline itself is saved, and on closing. The server only accepts a history whose stamp matches the timeline on disk, and the page drops a history whose stamp doesn't match the timeline it opened. Moving the memories folder takes it along; backups don't include it.

## Drawing the timeline

- `render` rebuilds the axis, chapters, lanes and Whole life strip from markup. On screen, `lanesMarkup` draws only rows within `BAND` (700 px) of what you can see; scrolling near the edge of that band redraws. The selected memories, the focused one and `S.keepEv` (a memory being brought into view by `focusEvent` or the tour) are always drawn. Snapshots draw everything.
- The Whole life strip's memories are rebuilt only when their markup changes; panning just moves its window (`placeOverviewWindow`).

## The memories folder (desktop)

`LifeLine.exe --backup-to <file.zip>` saves the same backup as Settings → Back up now (`server.saveBackup`, sharing `writeZip` with `/api/backup.zip`) from the folder in use and quits without a window; exit codes 0 saved, 2 nothing saved yet, 3 folder missing, 4 too big, 1 other. The uninstaller uses it.

`electron/storage.cjs` (plain Node, tested by `npm test -- --only storage`) decides where memories live. `<userData>/folder.json` holds the chosen folder; without it the folder is `<userData>/data`. On start, `main.cjs` reads it before requiring `server.js`. A chosen folder that no longer exists shows `electron/missing-folder.html` and the server isn't started, so nothing is ever created there. Settings → Move to another folder… (IPC `storage-*`) works like this (`storage-apply` only accepts a folder that `storage-pick` or `storage-describe-default` offered, so nothing in the page can send the memories elsewhere): pick, then `resolveTarget` (a busy folder gets a `LifeLine` subfolder), then `problemWith` (refuses the same folder, nested folders, or the app's own folder), then the page's own confirm dialog, then save and wait for `whenIdle`, then `switchTo` (copy, check every size, parse lifeline.json; `replace` keeps the other timeline in its backups), then `writeConfig`, then relaunch. Tests use `LIFELINE_TEST_PICK` instead of the folder picker, and put `userData` next to the test data folder.

## electron/

- `main.cjs` contains:
  - The single-instance lock.
  - The window, whose size and place are remembered in `window.json`.
  - External links, sent to the normal browser through `setWindowOpenHandler` and `will-navigate`.
  - Updates through electron-updater and GitHub Releases, checked only in the installed app (on start and every 6 hours). States: checking, latest, available (found, not downloaded), downloading, ready, error, portable, dev. When one is found, "Update available" (`#updateBtn`) appears beside ⋯ and opens the update dialog: the changes since the running version, newest first, with Update later and Update now. Update now restarts at once if the update is downloaded; otherwise it downloads it and restarts when it's done (`installWhenReady`; Update later or closing the dialog cancels the restart, not the download). A downloaded update also installs when LifeLine closes. A download that has been quiet for 30 minutes is checked again.
  - "Download updates automatically" (Settings, on by default, hidden in the portable copy) is saved in `<userData>/updates.json` as `{ autoDownload }`, not in the timeline, because the updater needs it before the page loads. Off: LifeLine only checks, and downloads when the person picks Update now. Turning it on while an update is waiting starts the download.
  - Backups from Settings → Back up now are downloads of `LifeLine backup <day>.zip`. `watchBackupDownload` (a `will-download` handler) starts Windows' Save window in the folder used last time, and records each saved backup's time and path in `<userData>/backup.json` (`{ at, path }`). A save that stops as "interrupted" (an unplugged drive, a full disk) is cancelled and reported as failed for this session. The page reads this through `lifelineDesktop.backup` (`get`, `show`, `onState`), with `sameDrive` true when the backup is on the same drive as the memories and not in a OneDrive, Dropbox, Google Drive or iCloud folder. Each `backup-state` message also carries `done` (`{ outcome: 'completed' | 'cancelled' | 'failed', folder, url }`), how the backup download that just ended went; a cancelled Save window sends it too (the page says nothing about a cancel). **Start over waits for it:** `confirmErase` calls `exportData({ wait: true })`, which on the desktop sets `backupWaiter` and returns only when the `done` for its own download arrives (matched by the blob: address `download()` returns, since a Back up now may still be writing), so the timeline is erased only after the backup file is really written. The backup box is locked while it waits, and closing the window before the Save window opens skips it (`opts.stillWanted`). A cancelled or failed save erases nothing: the Start over window stays open and says why ("Plug the drive in, or pick another place"). While Start over waits, `onState` skips its own "Backup saved" or "wasn’t saved" toast, and the erase ends with one toast, "Backup saved in <folder> · Your timeline is empty again" with Undo (there is one toast slot). Tests set `LIFELINE_TEST_BACKUP_TO` instead of the Save window, and `LIFELINE_TEST_BACKUP_CANCEL=1` to act as if it were cancelled. The browser version only remembers when a backup was last handed to the browser (localStorage `lifeline.lastBackup`, written by `exportData` for Back up now and Start over alike); it can't see where the file went, so its Start over toast says "in your Downloads folder".
  - `checkedAt` (sent with the update state) is when GitHub last answered a check, for Settings' "Checked 5 minutes ago".
  - A permission handler refuses everything the page might ask for (camera, location, notifications…) except copying a snapshot to the clipboard.
- Quitting waits for `server.whenIdle()`, plus 400 ms for the page's last save, so a change made just before closing reaches the disk. The page's "leave site?" prompt is overridden (`will-prevent-unload`) because the app waits for saves itself.
- `quiet.cjs` is the test-only quiet mode: `LIFELINE_TEST_QUIET=1` in a dev run makes the window unfocusable, see-through and click-through. Packaged builds ignore it.
- `LIFELINE_TEST_REPORT=<file>`, in dev runs only, makes the app check itself, write a JSON report and quit. `tests/run.cjs` uses this.

## Places, countries and flags

- `public/map/places.json` (built by `tools/build-places.cjs` from GeoNames cities1000 and its admin codes): about 172,000 towns of 1,000+ people and 22,700 provinces and regions (pinned on their biggest town). Rows are `[name, region #, cc, lat×100, lon×100, ascii name?, region flag?]`, biggest first, so a row's position is its rank. `loadMap` unpacks them; search ignores accents. Photo import's "nearest town" skips regions.
- `public/map/countries.json` carries each country's ISO code (`cc`), so places, the map and flags match by code, not by name.
- `public/flags.js` (`window.LLFlags.svg(cc, w, h)`) draws any flag into a box of any shape: horizontal stripes stretch, hoist bands and cantons keep their width, emblems stay centred at their natural size. A memory on the Country layer is drawn as its flag alone (`flagCc` in `app.js`). Its name and dates (`flagLabelMarkup`) come in on a dark fade from the left only on hover, keyboard focus or selection (`.flag-label` in `styles.css`), and always in snapshots. Everything stays inside the bar: words too long for it fade out at its end, so zooming in shows them in full.  The memory card uses the flag as its header when there's no photo, and place pickers show small flags (Windows can't show emoji flags).

## Locks

- `event.locked` and `layer.locked` (both optional, false by default). A locked memory, or any memory on a locked layer, can't be moved or resized by dragging (`isLocked`, checked in `startEvDrag`), and a dragged memory can't drop into a locked layer. Right-click a memory or a layer, or use Edit layer, to lock or unlock. A locked layer shows a padlock after its name; every locked memory gets a small padlock badge on its top-right corner (`lockMarkup`, not drawn in Snapshot) and one next to ✕ on its card, which unlocks it.

## The memory card

- `openEventCard`: a 16:9 title card (`.pop-card` has `aspect-ratio: 16 / 9`). The cover photo, a country's flag, or (with neither) a gradient in the memory's colour fills it and fades out (`.card-media::after`); title, dates, span, length and age sit on the faded part. People, notes, links and other photos are below, inside the card's own scroll (`.card-stage`); a small ⌄ button scrolls to them. Every card is dark (`.pop-dark` sets dark colour tokens) so the white text stays readable in light mode. While a card is open, `#popDim` dims and blurs everything behind it; clicking it closes the card.
- The photo button opens a picker: one of the memory's photos, Upload a photo… (`uploadPhoto`), or no photo. `event.noCover` (optional) means "show no photo" on the card and bar; a country then shows its flag. Flag bars never show a photo thumbnail.

## Forms

- The memory and layer forms save as you type, but Done (or Enter) with no title or name keeps the form open, says what's missing and outlines the box in red, so nothing is lost.
- `event.approx` is still read and kept from older files but is no longer shown or offered.

## The first-run tour

- Lives in the "tour" section near the end of `public/app.js`, with `#tour` (`#tourDim`, `#tourRing`, `#tourCard`) in `index.html` and a block at the end of `styles.css`.
- Steps: `add, title, year, done, memory, whole, finish`, shown as `#tour[data-step]`. `tourGo(step)` enters a step and skips one whose control is missing; `tourLayout` keeps the ring and card on the control every frame.
- It starts when the Welcome dialog closes, at start-up when the saved file has `settings.tourDone === false`, and from ⋯ → Help → Show me around. Finishing or skipping sets `tourDone` to true. That change is not an Undo step.
- While it runs, `tourGuard` (capture phase on `window`) swallows clicks and one-key shortcuts outside what the step needs. The memory form tells the tour it opened (`tourFormOpened`), and a watcher on `#popover` sees it close.
- It hides while a dialog is open. The dim sits under the memory form (z 59), the ring and card above it (70/71), below dialogs and the toast.
- `window.__lifelineTour` (`start`, `stop`, `step`) is for tests.

## Building and releasing

- **Settings** (`openSettings` in `app.js`): one row per section (Profile, Timeline, Appearance, Your files, Backup, Updates or Version, Start over), section name on the left. Changes save as you go; the header (`paintSettingsStatus`) follows the save pill, and says "Not saved yet" while a year is invalid. There is no ×: Done or Escape closes it. The line under the years (`drawRuler`) shows the years the timeline covers, dashed where a chosen year leaves part of your life out. Long folder paths are shortened in the middle (`shortPath`), full on hover.
- `npm test` runs the syntax (also: no file declares the same function twice in its shared scope, which once replaced every memory's date with "Invalid Date"), server, storage, missing, safety (a crafted timeline file, an unreadable file, the security policy, a lost mouse release), undo (a dozen kinds of change undone and redone exactly, the history's size, reopening, a damaged history file), tour (headless Edge, `tests/browser.cjs`), flags, the UI flows (add, dates (no "Invalid Date" anywhere, each memory's label names its year, a card shows its start and end), drag, undokeys, unsaved, keyboard, focus, startover: headless Edge on `demo/demo-timeline.json` in a temp folder; `browser.cjs` can drag, press key combinations and stop and restart the test server), backup (`--backup-to` against `/api/backup.zip`, compared by each file's name, checksum and size, since the zip's timestamps differ) and quiet desktop checks (the desktop check also runs Start over with a cancelled, a failed and a saved backup, then Undo); `--only <name>` runs one, and `--built` runs the desktop check on the built `app.asar`.
- `npm run dist:win` builds `release/LifeLine-Setup-<v>.exe` (NSIS, per-user, auto-updating), `LifeLine-<v>-portable.exe` and `latest.yml`.
- `npm run publish` (or `-- --draft`) refuses to run with uncommitted or unpushed work, then builds and uploads to GitHub Releases (alistotleLB/LifeLine).
- `build/icon.png` is drawn from `public/icon.svg` (512 px, rendered with headless Edge).

## Hover tooltips

- A memory's tooltip (`showTooltip`) is its name, then its dates and age, and appears only when the timeline cuts or hides either. While drawing, `labelMarkup`, the caption branch and `flagLabelMarkup` set `it.full` when the whole name and dates are on screen; the item's `<g>` then carries `data-full`, and the pointermove handler shows no tooltip for it. A bar's edge shows the drag hint instead. Chapters show their name, then dates and age.
