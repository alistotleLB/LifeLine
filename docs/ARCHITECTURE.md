# How LifeLine is built

## Two ways to run, one app

- **Desktop app (Windows):** `electron/main.cjs` starts the server from `server.js` inside the app on port 4767 (or the next free one, up to 4776), then shows `http://127.0.0.1:<port>/` in a window. Memories are saved in `%APPDATA%\LifeLine\data` (`LIFELINE_DATA_DIR`).
- **Browser version:** `node server.js` on port 4747, saving to `./data`. `Start LifeLine.cmd` does this and opens the browser.

The page (`public/`) is the same in both. It doesn't know which one it runs in, apart from `window.lifelineDesktop`, which `electron/preload.cjs` adds in the desktop app. That bridge only carries the "update ready" notice.

## server.js

- Has no dependencies. It listens on 127.0.0.1 only and refuses requests whose Host or Origin isn't this machine.
- `GET/PUT /api/data` holds the whole timeline as one JSON file. Saves are queued, written atomically, and refused with 409 when another window saved first. A daily copy goes to `backups/`, and the last 30 are kept.
- `/api/photos/*`, `/photos/*`, `/api/backup.zip`, `/api/version` (read from `package.json`, the only place the version lives).
- `/api/whats-new?v=` returns that version's items from `CHANGELOG.md`, which is shipped inside the app. The page shows them once after an update (`settings.seenVersion` remembers the last one shown; a fresh timeline just records it). Before an update, the desktop app shows the items from the GitHub release notes' "What's new" list (`whatsNewFromNotes` in `electron/main.cjs`), next to "Restart to update".
- Run directly, it is the browser version. Required as a module, it exports `start(port)`, `whenIdle()` and `DATA_DIR` for the desktop app.

## The memories folder (desktop)

`electron/storage.cjs` (plain Node, tested by `npm test -- --only storage`) decides where memories live. `<userData>/folder.json` holds the chosen folder; without it the folder is `<userData>/data`. On start, `main.cjs` reads it before requiring `server.js`. A chosen folder that no longer exists shows `electron/missing-folder.html` and the server isn't started, so nothing is ever created there. Settings → Change folder… (IPC `storage-*`) works like this: pick, then `resolveTarget` (a busy folder gets a `LifeLine` subfolder), then `problemWith` (refuses the same folder, nested folders, or the app's own folder), then the page's own confirm dialog, then save and wait for `whenIdle`, then `switchTo` (copy, check every size, parse lifeline.json; `replace` keeps the other timeline in its backups), then `writeConfig`, then relaunch. Tests use `LIFELINE_TEST_PICK` instead of the folder picker, and put `userData` next to the test data folder.

## electron/

- `main.cjs` contains:
  - The single-instance lock.
  - The window, whose size and place are remembered in `window.json`.
  - External links, sent to the normal browser through `setWindowOpenHandler` and `will-navigate`.
  - Updates through electron-updater and GitHub Releases, checked only in the installed app. When an update is ready, the page shows a toast with "Restart now"; otherwise it installs on quit.
- Quitting waits for `server.whenIdle()`, plus 400 ms for the page's last save, so a change made just before closing reaches the disk. The page's "leave site?" prompt is overridden (`will-prevent-unload`) because the app waits for saves itself.
- `quiet.cjs` is the test-only quiet mode: `LIFELINE_TEST_QUIET=1` in a dev run makes the window unfocusable, see-through and click-through. Packaged builds ignore it.
- `LIFELINE_TEST_REPORT=<file>`, in dev runs only, makes the app check itself, write a JSON report and quit. `tests/run.cjs` uses this.

## The first-run tour

- Lives in the "tour" section near the end of `public/app.js`, with `#tour` (`#tourDim`, `#tourRing`, `#tourCard`) in `index.html` and a block at the end of `styles.css`.
- Steps: `add, title, year, done, memory, whole, finish`, shown as `#tour[data-step]`. `tourGo(step)` enters a step and skips one whose control is missing; `tourLayout` keeps the ring and card on the control every frame.
- It starts when the Welcome dialog closes, at start-up when the saved file has `settings.tourDone === false`, and from ⋯ → Show me around. Finishing or skipping sets `tourDone` to true. That change is not an Undo step.
- While it runs, `tourGuard` (capture phase on `window`) swallows clicks and one-key shortcuts outside what the step needs. The memory form tells the tour it opened (`tourFormOpened`), and a watcher on `#popover` sees it close.
- It hides while a dialog is open. The dim sits under the memory form (z 59), the ring and card above it (70/71), below dialogs and the toast.
- `window.__lifelineTour` (`start`, `stop`, `step`) is for tests.

## Building and releasing

- `npm test` runs the syntax, server, tour (headless Edge, `tests/browser.cjs`) and quiet desktop checks; `--only <name>` runs one, and `--built` runs the desktop check on the built `app.asar`.
- `npm run dist:win` builds `release/LifeLine-Setup-<v>.exe` (NSIS, per-user, auto-updating), `LifeLine-<v>-portable.exe` and `latest.yml`.
- `npm run publish` (or `-- --draft`) refuses to run with uncommitted or unpushed work, then builds and uploads to GitHub Releases (alistotleLB/LifeLine).
- `build/icon.png` is drawn from `public/icon.svg` (512 px, rendered with headless Edge).
