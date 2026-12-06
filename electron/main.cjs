'use strict';
/*
 * LifeLine desktop app.
 * Starts the same local server the browser version uses (server.js) inside the app,
 * then shows it in a window. Memories live in %APPDATA%\LifeLine\data, or in the folder
 * the user chose in Settings (electron/storage.cjs).
 */
const { app, BrowserWindow, Menu, shell, ipcMain, screen, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const quiet = require('./quiet.cjs');
const storage = require('./storage.cjs');

const TEST_REPORT = !app.isPackaged ? process.env.LIFELINE_TEST_REPORT : null;
const DESKTOP_PORT = 4767; // the browser version uses 4747, so both can run at once

// Where memories are saved. Tests point LIFELINE_DATA_DIR at a temp folder, and then
// LifeLine's own settings (folder.json, window.json) go next to it, never into the real ones.
// The installed app never takes the folder from the environment (a restart inherits it).
const TEST_DIR = !app.isPackaged && process.env.LIFELINE_DATA_DIR ? path.resolve(process.env.LIFELINE_DATA_DIR) : null;
if (TEST_DIR) {
  process.env.LIFELINE_TEST_DATA_DIR_SET = '1';
  app.setPath('userData', path.join(path.dirname(TEST_DIR), 'userdata'));
}
const USER_DATA = app.getPath('userData');
const folder = TEST_DIR && !process.env.LIFELINE_TEST_USE_CONFIG ? { dataDir: TEST_DIR, custom: false } : storage.readConfig(USER_DATA);
// A chosen folder that has gone (a USB drive unplugged, a cloud folder renamed or not synced
// yet): never start an empty timeline there; show the "can't find your memories" screen.
const folderMissing = storage.isMissing(folder);
if (folder.custom && !folderMissing && !folder.hasTimeline && storage.timelineInfo(folder.dataDir)) {
  try {
    storage.writeConfig(USER_DATA, folder.dataDir); // remember it has a timeline now
  } catch {}
}
process.env.LIFELINE_DATA_DIR = folder.dataDir;
const server = require('../server.js');

let win = null;
let closeChecked = false; // the page confirmed its last change is saved
let closeTries = 0;
let readyToQuit = false;
let installUpdate = null; // set when the user chose "Restart now"
let appUrl = null;
const opened = []; // links the page asked to open (recorded for tests)

// `LifeLine.exe --backup-to <file.zip>`: saves the same backup as ⋯ → Back up everything, from
// wherever the memories are kept, then quits without showing anything. The uninstaller uses it.
// Exit codes: 0 saved, 2 nothing saved yet, 3 the memories folder can't be found, 4 too many
// photos for one file, 1 anything else.
const backupArg = process.argv.indexOf('--backup-to');
const backupTo = backupArg > 0 ? process.argv[backupArg + 1] : null;

if (backupTo) {
  app.whenReady().then(async () => {
    let code = 0;
    if (folderMissing) code = 3;
    else {
      try {
        await server.saveBackup(path.resolve(backupTo));
      } catch (err) {
        code = err.code === 'ENOENT' ? 2 : err.code === 'TOO_BIG' ? 4 : 1;
      }
    }
    app.exit(code);
  });
} else if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (win) quiet.focusWindow(win);
  });
  app.whenReady().then(boot);
}

// ---- window size and place, remembered between runs ----
const STATE_FILE = path.join(app.getPath('userData'), 'window.json');
function loadBounds() {
  try {
    const b = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    const area = screen.getDisplayMatching(b).workArea;
    const visible = b.x < area.x + area.width - 100 && b.x + b.width > area.x + 100 && b.y >= area.y - 10 && b.y < area.y + area.height - 100;
    return visible ? b : { width: b.width, height: b.height, maximized: b.maximized };
  } catch {
    return { width: 1400, height: 900 };
  }
}
function saveBounds() {
  if (!win || quiet.QUIET) return;
  try {
    fs.writeFileSync(STATE_FILE, JSON.stringify({ ...win.getNormalBounds(), maximized: win.isMaximized() }));
  } catch {}
}

async function boot() {
  Menu.setApplicationMenu(null);

  let port = null;
  if (!folderMissing) {
    try {
      port = await server.start(DESKTOP_PORT);
    } catch (err) {
      console.error(err);
    }
  }

  const b = loadBounds();
  win = new BrowserWindow(
    quiet.windowOptions({
      x: b.x,
      y: b.y,
      width: b.width,
      height: b.height,
      minWidth: 640,
      minHeight: 480,
      show: false,
      title: 'LifeLine',
      icon: path.join(__dirname, '..', 'build', 'icon.png'),
      backgroundColor: '#f6f6f8',
      autoHideMenuBar: true,
      webPreferences: {
        preload: path.join(__dirname, 'preload.cjs'),
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
        spellcheck: true,
      },
    }),
  );
  if (b.maximized && !quiet.QUIET) win.maximize();

  // Links (GitHub, a memory's links) open in the normal browser, never inside LifeLine.
  win.webContents.setWindowOpenHandler(({ url }) => {
    openOutside(url);
    return { action: 'deny' };
  });
  appUrl = port ? `http://127.0.0.1:${port}/` : null;
  const guard = (e, url) => {
    if (!appUrl || !url.startsWith(appUrl)) {
      e.preventDefault();
      openOutside(url);
    }
  };
  win.webContents.on('will-navigate', guard);
  win.webContents.on('will-redirect', guard);
  // The page's "leave site?" prompt: the app has already waited for the save (see 'close').
  win.webContents.on('will-prevent-unload', (e) => e.preventDefault());
  // The page never needs the camera, microphone, location or notifications; only copying a
  // snapshot to the clipboard is allowed.
  win.webContents.session.setPermissionRequestHandler((_wc, permission, done) => done(permission === 'clipboard-sanitized-write'));

  win.once('ready-to-show', () => quiet.showWindow(win));
  win.on('close', (e) => {
    saveBounds();
    if (closeChecked || !appUrl) return;
    e.preventDefault();
    closeTries++;
    askPageToSave().then((ok) => {
      // Saved, or the user closed a second time after being told it isn't saved.
      if (ok || closeTries > 1) {
        closeChecked = true;
        if (win) win.close();
      }
    });
  });
  win.on('closed', () => (win = null));

  setUpStorage();
  if (folderMissing) {
    win.loadFile(path.join(__dirname, 'missing-folder.html'), { query: { path: folder.broken ? '' : folder.dataDir } });
  } else if (appUrl) {
    win.loadURL(appUrl);
  } else {
    win.loadURL(
      'data:text/html;charset=utf-8,' +
        encodeURIComponent(
          '<body style="font:15px system-ui;padding:40px;color:#222"><h2>LifeLine couldn’t start</h2>' +
            '<p>Another program is using the ports LifeLine needs (4767 to 4776). Close it, or restart your computer, then open LifeLine again.</p></body>',
        ),
    );
  }

  setUpUpdates();
  if (TEST_REPORT) runSelfTest(port);
}

// Ask the page to save an open form and wait for the last change to reach the disk.
function askPageToSave() {
  if (!win || win.webContents.isCrashed()) return Promise.resolve(true);
  const ask = win.webContents
    .executeJavaScript('window.__lifelinePrepareToClose ? window.__lifelinePrepareToClose() : true', true)
    .then((ok) => ok !== false)
    .catch(() => true);
  const timeout = new Promise((r) => setTimeout(() => r(false), 8000));
  return Promise.race([ask, timeout]);
}

function openOutside(url) {
  if (!/^https?:\/\//i.test(url)) return;
  opened.push(url);
  if (TEST_REPORT) return;
  shell.openExternal(url);
}

// ---- the memories folder (Settings → Change folder…) ----
let storageBusy = false;
function setUpStorage() {
  const fromSender = (e) => win && e.sender === win.webContents;
  const appDirs = app.isPackaged ? [path.dirname(process.execPath), process.resourcesPath] : [];
  // Only a folder the user actually picked (or the standard one) can be applied, so nothing
  // running in the page can make LifeLine copy the memories somewhere else.
  const offered = new Set();
  const describe = (target) => {
    offered.add(path.resolve(target));
    return {
      target,
      existing: storage.timelineInfo(target),
      problem: storage.problemWith(target, { current: folderMissing ? null : folder.dataDir, appDirs }),
    };
  };
  ipcMain.handle('storage-get', (e) =>
    fromSender(e) ? { dataDir: folder.dataDir, custom: folder.custom, defaultDir: storage.defaultDir(USER_DATA), missing: folderMissing } : null,
  );
  ipcMain.handle('storage-open', (e) => (fromSender(e) && !folderMissing ? shell.openPath(folder.dataDir) : null));
  // Pick a folder (the system's folder picker), then say what's in it.
  ipcMain.handle('storage-pick', async (e) => {
    if (!fromSender(e)) return null;
    let picked = !app.isPackaged && process.env.LIFELINE_TEST_PICK; // tests: no picker window
    if (!picked) {
      const r = await dialog.showOpenDialog(win, { title: 'Choose where LifeLine keeps your memories', properties: ['openDirectory', 'createDirectory'] });
      if (r.canceled || !r.filePaths[0]) return { canceled: true };
      picked = r.filePaths[0];
    }
    return describe(folderMissing ? picked : storage.resolveTarget(picked));
  });
  ipcMain.handle('storage-describe-default', (e) => (fromSender(e) ? describe(storage.defaultDir(USER_DATA)) : null));
  // mode: 'move' | 'replace' | 'use'. Saves first, copies and checks, then restarts LifeLine on the new folder.
  ipcMain.handle('storage-apply', async (e, { target, mode }) => {
    if (!fromSender(e) || storageBusy || typeof target !== 'string' || !['move', 'replace', 'use'].includes(mode)) return { error: 'Not now.' };
    if (!offered.has(path.resolve(target))) return { error: 'Choose the folder again.' };
    const d = describe(target);
    if (d.problem) return { error: d.problem };
    if (folderMissing && mode !== 'use') return { error: 'Not now.' };
    storageBusy = true;
    try {
      if (!folderMissing) {
        const saved = await askPageToSave();
        if (!saved) throw new Error('your last change isn’t saved yet');
        server.freeze(true); // no saves or photo uploads while moving
        await server.whenIdle(30000);
      }
      const result = await storage.switchTo({
        from: folder.dataDir,
        to: target,
        mode,
        allowEmpty: storage.samePath(target, storage.defaultDir(USER_DATA)),
        onProgress: (pct) => win && !win.isDestroyed() && win.webContents.send('storage-progress', pct),
      });
      storage.writeConfig(USER_DATA, target);
      if (TEST_REPORT) storageTestResult = { target, mode, ...result };
      else restart();
      return { ok: true, ...result };
    } catch (err) {
      server.freeze(false);
      return { error: `LifeLine couldn’t use that folder: ${err.message}. Nothing was changed.` };
    } finally {
      storageBusy = false;
    }
  });
  ipcMain.handle('storage-retry', (e) => {
    if (fromSender(e) && !TEST_REPORT) restart();
  });
}
let storageTestResult = null;
function restart() {
  closeChecked = true; // the page has already saved
  for (const k of ['LIFELINE_DATA_DIR', 'LIFELINE_TEST_DATA_DIR_SET']) delete process.env[k]; // the restart reads folder.json
  app.relaunch();
  app.quit();
}

// ---- updates from GitHub Releases ----
// The page shows this state in About and Settings, and a toast when an update is ready.
let update = { status: 'dev' };
let autoUpdater = null;
let updateChangedAt = 0;
function setUpdate(next) {
  update = { ...next };
  updateChangedAt = Date.now();
  if (win && !win.isDestroyed()) win.webContents.send('update-state', update);
}
function checkForUpdates() {
  if (!autoUpdater || update.status === 'ready') return;
  if (update.status === 'downloading') {
    // A download that has gone quiet for 30 minutes has stalled. Say so (About then offers
    // "Check for updates"), rather than show "Downloading" for ever.
    if (Date.now() - updateChangedAt > 30 * 60 * 1000) setUpdate({ status: 'error' });
    return;
  }
  setUpdate({ status: 'checking' });
  autoUpdater
    .checkForUpdates()
    .then((r) => r && r.downloadPromise && r.downloadPromise.catch(() => {}))
    .catch(() => {});
}
function setUpUpdates() {
  const fromSender = (e) => win && e.sender === win.webContents;
  ipcMain.handle('update-get', (e) => (fromSender(e) ? update : null));
  ipcMain.handle('update-check', (e) => {
    if (fromSender(e)) checkForUpdates();
    return update;
  });
  ipcMain.on('restart-to-update', (e) => {
    if (!fromSender(e) || update.status !== 'ready') return;
    installUpdate = () => autoUpdater.quitAndInstall(true, true);
    win.close(); // saves first, then quits and installs (see before-quit)
  });

  if (!app.isPackaged) return; // dev runs and tests: { status: 'dev' }
  if (process.env.PORTABLE_EXECUTABLE_FILE) {
    update = { status: 'portable' };
    return;
  }
  try {
    ({ autoUpdater } = require('electron-updater'));
  } catch {
    return;
  }
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('update-not-available', () => setUpdate({ status: 'latest' }));
  autoUpdater.on('update-available', (info) => setUpdate({ status: 'downloading', version: info.version, percent: 0 }));
  autoUpdater.on('download-progress', (p) => setUpdate({ ...update, status: 'downloading', percent: Math.round(p.percent || 0) }));
  autoUpdater.on('update-downloaded', (info) => setUpdate({ status: 'ready', version: info.version, notes: whatsNewFromNotes(info.releaseNotes) }));
  autoUpdater.on('error', () => {
    if (update.status !== 'ready') setUpdate({ status: 'error' });
  });
  checkForUpdates();
  setInterval(checkForUpdates, 6 * 60 * 60 * 1000); // and every 6 hours while open
}

// The GitHub release notes arrive as HTML. Keep the items of the list under "What's new",
// as plain text ("Name: what it does"), for the app's own What's new dialog.
function whatsNewFromNotes(notes) {
  let html = Array.isArray(notes) ? notes.map((n) => n.note || '').join('\n') : String(notes || '');
  const at = html.search(/what(?:'|&#39;|&#x27;|’|&rsquo;)s new/i);
  if (at >= 0) html = html.slice(at);
  const list = html.match(/<ul[^>]*>([\s\S]*?)<\/ul>/i);
  if (!list) return [];
  const decode = (t) =>
    t.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&#x27;|&rsquo;/g, '’').replace(/&nbsp;/g, ' ');
  return [...list[1].matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)]
    .map((m) => decode(m[1].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim().slice(0, 240))
    .filter(Boolean)
    .slice(0, 6);
}

// ---- quitting: let the last save reach the disk first ----
let shuttingDown = false;
app.on('window-all-closed', () => app.quit());
app.on('before-quit', (e) => {
  if (readyToQuit) return;
  e.preventDefault();
  if (shuttingDown) return; // one shutdown at a time
  shuttingDown = true;
  const finish = async () => {
    if (win && !closeChecked) {
      const ok = await askPageToSave();
      if (!ok && win) {
        shuttingDown = false; // the page says the last change isn't saved: stay open
        return;
      }
      closeChecked = true;
    }
    await new Promise((r) => setTimeout(r, 200)); // a last save sent while closing
    await server.whenIdle();
    readyToQuit = true;
    if (installUpdate) installUpdate();
    else app.quit();
  };
  finish();
});

// ---- self-test (dev runs only, used by tests/run.cjs) ----
function runSelfTest(port) {
  const report = { checks: {}, error: null };
  if (!process.env.LIFELINE_TEST_DATA_DIR_SET) {
    report.error = 'Self-test needs its own LIFELINE_DATA_DIR';
    fs.writeFileSync(TEST_REPORT, JSON.stringify(report));
    readyToQuit = true;
    return app.quit();
  }
  const done = () => {
    try {
      fs.writeFileSync(TEST_REPORT, JSON.stringify(report, null, 2));
    } catch {}
    if (win) win.close();
  };
  const timer = setTimeout(() => {
    report.error = 'Timed out after 30 s';
    done();
  }, 30000);
  win.webContents.once('did-finish-load', async () => {
    try {
      const js = (code) => win.webContents.executeJavaScript(code, true);
      await new Promise((r) => setTimeout(r, 1500));
      const shotEarly = async (name) => {
        if (!process.env.LIFELINE_TEST_SHOTS) return;
        fs.mkdirSync(process.env.LIFELINE_TEST_SHOTS, { recursive: true });
        fs.writeFileSync(path.join(process.env.LIFELINE_TEST_SHOTS, `${name}.png`), (await win.webContents.capturePage()).toPNG());
      };
      if (folderMissing) {
        report.checks.missing = { text: await js('document.body.innerText'), serverStarted: !!port, folderCreated: fs.existsSync(folder.dataDir) };
        await shotEarly('missing-folder');
        clearTimeout(timer);
        return done();
      }
      report.checks.serverPort = port;
      const shot = async (name) => {
        if (!process.env.LIFELINE_TEST_SHOTS) return;
        fs.mkdirSync(process.env.LIFELINE_TEST_SHOTS, { recursive: true });
        fs.writeFileSync(path.join(process.env.LIFELINE_TEST_SHOTS, `${name}.png`), (await win.webContents.capturePage()).toPNG());
      };
      await shot('whats-new-after-update');
      report.checks.whatsNewOnStart = await js(`(() => { const h = document.querySelector('#modal:not([hidden]) h2'); const t = h ? h.textContent : ''; const c = document.querySelector('#modal [data-close]'); if (c) c.click(); return t; })()`);
      report.checks.quiet = { quietMode: quiet.QUIET, focusable: win.isFocusable(), opacity: win.getOpacity(), focused: win.isFocused() };
      report.checks.page = await js(`(async () => ({
        title: document.title,
        hasTimeline: !!document.querySelector('#lensBar'),
        storeMode: typeof fetch === 'function',
        desktopBridge: typeof window.lifelineDesktop === 'object' && typeof window.lifelineDesktop.onUpdateState === 'function' && typeof window.lifelineDesktop.checkForUpdates === 'function',
        safeClose: typeof window.__lifelinePrepareToClose === 'function',
        updateState: await window.lifelineDesktop.getUpdateState(),
        updateRowInAbout: (() => { document.querySelector('#menu [data-act="about"]').click(); const ok = !!document.querySelector('#modal [data-update-row]'); return ok; })(),
      }))()`);
      // Feed each update state through the real IPC path and read what About shows.
      // LIFELINE_TEST_SHOTS=<folder> also saves a picture of each.
      const shots = process.env.LIFELINE_TEST_SHOTS;
      report.checks.updateRows = {};
      for (const state of [{ status: 'checking' }, { status: 'latest' }, { status: 'downloading', version: '9.9.9', percent: 42 }, { status: 'ready', version: '9.9.9' }, { status: 'error' }, { status: 'portable' }]) {
        setUpdate(state);
        await new Promise((r) => setTimeout(r, 250));
        report.checks.updateRows[state.status] = await js(`document.querySelector('#modal [data-update-row]').innerText.trim()`);
        if (shots) {
          const img = await win.webContents.capturePage();
          fs.mkdirSync(shots, { recursive: true });
          fs.writeFileSync(path.join(shots, `about-${state.status}.png`), img.toPNG());
        }
      }
      setUpdate({ status: 'ready', version: '9.9.9', notes: whatsNewFromNotes('<h2>What&#39;s new</h2><ul><li><strong>Test item:</strong> it works</li></ul><h2>Download</h2><ul><li>not this</li></ul>') });
      await new Promise((r) => setTimeout(r, 250));
      report.checks.whatsNewBeforeUpdate = await js(`(async () => { document.querySelector('#modal [data-update-act="notes"]').click(); await new Promise(r => setTimeout(r, 300)); return document.querySelector('#modal').innerText; })()`);
      await shot('whats-new-before-update');
      setUpdate({ status: 'dev' });
      report.checks.version = await js(`fetch('api/version').then(r => r.json())`);
      report.checks.save = await js(`(async () => {
        const body = { version: 1, updatedAt: 'selftest-' + Date.now(), events: [], layers: [] };
        const put = await fetch('api/data', { method: 'PUT', headers: { 'Content-Type': 'application/json', 'x-lifeline-force': '1' }, body: JSON.stringify(body) });
        const after = await fetch('api/data', { cache: 'no-store' }).then(r => r.json());
        return { putStatus: put.status, savedBack: after.updatedAt === body.updatedAt };
      })()`);
      await js(`window.open('https://github.com/alistotleLB/LifeLine'); 1`);
      report.checks.linksOpenOutside = opened.slice();
      report.checks.dataDir = server.DATA_DIR;
      if (process.env.LIFELINE_TEST_PICK) {
        const st = {};
        st.shown = await js(`(async () => {
          document.querySelector('#modal [data-close]') && document.querySelector('#modal [data-close]').click();
          document.querySelector('#menu [data-act="settings"]').click();
          for (let i = 0; i < 20 && document.querySelector('#modal [data-storage-path]')?.textContent === '…'; i++) await new Promise(r => setTimeout(r, 100));
          return { path: document.querySelector('#modal [data-storage-path]')?.textContent, buttons: [...document.querySelectorAll('#modal [data-storage-act]:not([hidden])')].map(b => b.textContent) };
        })()`);
        await shotEarly('settings-folder');
        st.confirm = await js(`(async () => {
          document.querySelector('#modal [data-storage-act="change"]').click();
          for (let i = 0; i < 30 && !document.querySelector('#modal [data-storage-go]'); i++) await new Promise(r => setTimeout(r, 100));
          return document.querySelector('#modal').innerText;
        })()`);
        await shotEarly('move-confirm');
        st.after = await js(`(async () => {
          document.querySelector('#modal [data-storage-go="move"]').click();
          for (let i = 0; i < 50 && !/Restarting/.test(document.querySelector('#modal').innerText); i++) await new Promise(r => setTimeout(r, 100));
          return document.querySelector('#modal').innerText;
        })()`);
        st.result = storageTestResult;
        st.config = storage.readConfig(USER_DATA);
        report.checks.storage = st;
      }
    } catch (err) {
      report.error = String((err && err.stack) || err);
    }
    clearTimeout(timer);
    done();
  });
}
