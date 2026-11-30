# How LifeLine is built

## Two ways to run, one app

- **Desktop app (Windows):** `electron/main.cjs` starts the server from `server.js` inside the app on port 4767 (or the next free one, up to 4776), then shows `http://127.0.0.1:<port>/` in a window. Memories are saved in `%APPDATA%\LifeLine\data` (`LIFELINE_DATA_DIR`).
- **Browser version:** `node server.js` on port 4747, saving to `./data`. `Start LifeLine.cmd` does this and opens the browser.

The page (`public/`) is the same in both. It doesn't know which one it runs in, apart from `window.lifelineDesktop`, which `electron/preload.cjs` adds in the desktop app. That bridge only carries the "update ready" notice.

## server.js

- Has no dependencies. It listens on 127.0.0.1 only and refuses requests whose Host or Origin isn't this machine.
- `GET/PUT /api/data` holds the whole timeline as one JSON file. Saves are queued, written atomically, and refused with 409 when another window saved first. A daily copy goes to `backups/`, and the last 30 are kept.
- `/api/photos/*`, `/photos/*`, `/api/backup.zip`, `/api/version` (read from `package.json`, the only place the version lives).
- Run directly, it is the browser version. Required as a module, it exports `start(port)`, `whenIdle()` and `DATA_DIR` for the desktop app.

## electron/

- `main.cjs` contains:
  - The single-instance lock.
  - The window, whose size and place are remembered in `window.json`.
  - External links, sent to the normal browser through `setWindowOpenHandler` and `will-navigate`.
  - Updates through electron-updater and GitHub Releases, checked only in the installed app. When an update is ready, the page shows a toast with "Restart now"; otherwise it installs on quit.
- Quitting waits for `server.whenIdle()`, plus 400 ms for the page's last save, so a change made just before closing reaches the disk. The page's "leave site?" prompt is overridden (`will-prevent-unload`) because the app waits for saves itself.
- `quiet.cjs` is the test-only quiet mode: `LIFELINE_TEST_QUIET=1` in a dev run makes the window unfocusable, see-through and click-through. Packaged builds ignore it.
- `LIFELINE_TEST_REPORT=<file>`, in dev runs only, makes the app check itself, write a JSON report and quit. `tests/run.cjs` uses this.

## Building and releasing

- `npm test` runs the syntax, server and quiet desktop checks; `--only <name>` runs one, and `--built` runs the desktop check on the built `app.asar`.
- `npm run dist:win` builds `release/LifeLine-Setup-<v>.exe` (NSIS, per-user, auto-updating), `LifeLine-<v>-portable.exe` and `latest.yml`.
- `npm run publish` (or `-- --draft`) refuses to run with uncommitted or unpushed work, then builds and uploads to GitHub Releases (alistotleLB/LifeLine).
- `build/icon.png` is drawn from `public/icon.svg` (512 px, rendered with headless Edge).
