# Developing LifeLine

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
npm install
npm run app        # the desktop app, from source
npm start          # the browser version at http://localhost:4747
npm test           # quiet checks: syntax, server, desktop window
npm run dist:win   # Windows installer + portable .exe in release/
```

**The installer** is LifeLine's own: `build/installer.nsh` sets its pages, colours and words, and `node tools/installer-art.cjs` redraws its artwork from `tools/installer-art.html`. To check it without anything appearing on screen, build a renamed test copy and click through it on a hidden desktop. This installs the test copy, so uninstall it afterwards with `"%LOCALAPPDATA%\Programs\LifeLine Install Test\Uninstall LifeLine Install Test.exe" /S`:

```bash
npx electron-builder --win nsis --publish never -c.extraMetadata.name=lifeline-installtest "-c.productName=LifeLine Install Test" -c.appId=com.alichehadefarhat.lifeline.installtest "-c.nsis.shortcutName=LifeLine Install Test" -c.nsis.artifactName=LifeLine-InstallTest.exe -c.directories.output=release-test
powershell -File tools/installer-check.ps1 -Installer release-test/LifeLine-InstallTest.exe -Out <folder>
```

How it fits together is in [ARCHITECTURE.md](ARCHITECTURE.md). The README screenshots come from a made-up life (`demo/demo-timeline.json`): run `node tools/screenshots.cjs` to retake them with headless Edge.

## Files

```
electron/            the Windows desktop app (main.cjs, preload.cjs, quiet.cjs)
server.js            tiny local server that saves your timeline and photos
public/              the app itself (index.html, app.js, styles.css)
public/map/          the world map (Natural Earth, public domain) and the list of towns and regions
                     (GeoNames cities1000, CC BY 4.0; rebuild with node tools/build-places.cjs <folder>)
public/flags.js      the offline flag library (flags drawn stretched along a Country bar)
tests/run.cjs        all checks (npm test)
scripts/publish.cjs  builds and uploads a release to GitHub
tools/               README screenshots (headless Edge)
demo/                a made-up life used for the screenshots
Start LifeLine.cmd   double-click to run the browser version
data/                your memories and photos in the browser version (never committed)
```

