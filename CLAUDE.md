# LifeLine

A layered timeline of your life: a Windows desktop app (Electron) around a small local Node server. It also runs in the browser. Details are in `docs/ARCHITECTURE.md`; where the work stands is in `PROJECT.md`.

## Map

- `public/`: the whole app UI (`app.js`, `index.html`, `styles.css`, `map/`).
- `server.js`: the local server, with saving, photos and backups. It has no dependencies.
- `electron/`: the desktop shell (`main.cjs`, `preload.cjs`, `quiet.cjs`).
- `tests/run.cjs`: all checks. `scripts/publish.cjs`: release to GitHub.

## Rules that break things when missed

- **Test quietly:** run `npm test` (or `npm test -- --only desktop`). It uses `LIFELINE_TEST_QUIET=1` and a temp data folder, so no window takes focus and real memories are never touched. Never run `npm start` or `npm run app` while testing. The browser version for the preview pane is `LIFELINE_PORT=4748 LIFELINE_DATA_DIR=<temp> node server.js`.
- The version lives only in `package.json`.
- Saved files: new versions only add fields, and the loader in `app.js` repairs older files.
- Never commit `data/` or `ui-audit-screens/` (personal memories).
- Release with the `desktop-release` skill. `npm run publish` refuses to run with uncommitted or unpushed work.
