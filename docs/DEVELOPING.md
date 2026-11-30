# Developing LifeLine

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
npm install
npm run app        # the desktop app, from source
npm start          # the browser version at http://localhost:4747
npm test           # quiet checks: syntax, server, desktop window
npm run dist:win   # Windows installer + portable .exe in release/
```

How it fits together is in [ARCHITECTURE.md](ARCHITECTURE.md). The README screenshots come from a made-up life (`demo/demo-timeline.json`): run `node tools/screenshots.cjs` to retake them with headless Edge.

## Files

```
electron/            the Windows desktop app (main.cjs, preload.cjs, quiet.cjs)
server.js            tiny local server that saves your timeline and photos
public/              the app itself (index.html, app.js, styles.css)
public/map/          the world map and list of towns (from Natural Earth, public domain)
tests/run.cjs        all checks (npm test)
scripts/publish.cjs  builds and uploads a release to GitHub
tools/               README screenshots (headless Edge)
demo/                a made-up life used for the screenshots
Start LifeLine.cmd   double-click to run the browser version
data/                your memories and photos in the browser version (never committed)
```

