#!/usr/bin/env node
/*
 * LifeLine checks. Nothing opens on screen and your real data is never touched.
 *
 *   npm test                         every check
 *   npm test -- --only server        one check (syntax, server, desktop)
 *   npm test -- --built              run the desktop check on the built app
 *                                    (release/win-unpacked/resources/app.asar)
 */
'use strict';
const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');

const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const BUILT = args.includes('--built');
const VERSION = require('../package.json').version;

const results = [];
function tmpDir(name) {
  return fs.mkdtempSync(path.join(os.tmpdir(), `lifeline-test-${name}-`));
}
function expect(cond, msg) {
  if (!cond) throw new Error(msg);
}

// ---------- syntax ----------
async function syntax() {
  for (const f of ['server.js', 'electron/main.cjs', 'electron/preload.cjs', 'electron/quiet.cjs', 'public/app.js', 'scripts/publish.cjs']) {
    execFileSync(process.execPath, ['--check', path.join(ROOT, f)], { stdio: 'pipe' });
  }
}

// ---------- server ----------
function request(port, method, url, { body, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path: url, headers: { Host: `localhost:${port}`, ...headers } }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}
async function server() {
  const port = 4791;
  const dir = tmpDir('server');
  const child = spawn(process.execPath, [path.join(ROOT, 'server.js')], { env: { ...process.env, LIFELINE_PORT: String(port), LIFELINE_DATA_DIR: dir }, stdio: 'pipe', windowsHide: true });
  try {
    await new Promise((resolve, reject) => {
      child.stdout.on('data', (d) => String(d).includes('LifeLine is running') && resolve());
      child.on('exit', () => reject(new Error('server stopped')));
      setTimeout(() => reject(new Error('server did not start')), 8000);
    });
    const json = { 'Content-Type': 'application/json' };
    expect((await request(port, 'GET', '/')).status === 200, 'home page not served');
    expect(JSON.parse((await request(port, 'GET', '/api/version')).body).version === VERSION, 'wrong version');
    expect((await request(port, 'GET', '/api/data')).status === 204, 'new data folder should be empty');
    const t1 = { updatedAt: 'a', layers: [], events: [] };
    expect((await request(port, 'PUT', '/api/data', { body: JSON.stringify(t1), headers: { ...json, 'x-lifeline-base': '' } })).status === 200, 'first save failed');
    expect(JSON.parse((await request(port, 'GET', '/api/data')).body).updatedAt === 'a', 'save not read back');
    const t2 = { updatedAt: 'b', layers: [], events: [] };
    expect((await request(port, 'PUT', '/api/data', { body: JSON.stringify(t2), headers: { ...json, 'x-lifeline-base': 'stale' } })).status === 409, 'stale save not refused');
    expect((await request(port, 'PUT', '/api/data', { body: '{"x":1}', headers: json })).status === 400, 'bad timeline accepted');
    expect((await request(port, 'GET', '/api/data', { headers: { Host: 'evil.example' } })).status === 403, 'foreign host allowed');
    expect((await request(port, 'GET', '/../package.json')).status !== 200, 'path escape allowed');
    expect(fs.existsSync(path.join(dir, 'lifeline.json')), 'no file written');
    expect(fs.readdirSync(path.join(dir, 'backups')).length === 1, 'no daily backup');
  } finally {
    child.kill();
  }
}

// ---------- desktop (Electron, quiet) ----------
// Polls the window in front while the app runs, so we can prove LifeLine never jumps forward.
function watchForeground(seconds) {
  const ps = `
Add-Type @"
using System; using System.Runtime.InteropServices;
public class FG { [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p); }
"@
$end = (Get-Date).AddSeconds(${seconds}); $seen = @{}
while ((Get-Date) -lt $end) { $p = 0; [void][FG]::GetWindowThreadProcessId([FG]::GetForegroundWindow(), [ref]$p)
  try { $seen[(Get-Process -Id $p).ProcessName] = 1 } catch {}; Start-Sleep -Milliseconds 150 }
$seen.Keys -join ','`;
  const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { stdio: 'pipe', windowsHide: true });
  let out = '';
  child.stdout.on('data', (d) => (out += d));
  return { stop: () => new Promise((r) => (child.exitCode !== null ? r(out) : child.on('exit', () => r(out)))), kill: () => child.kill() };
}
async function desktop() {
  const electronExe = require('electron'); // path to the dev Electron binary
  const appPath = BUILT ? path.join(ROOT, 'release', 'win-unpacked', 'resources', 'app.asar') : ROOT;
  expect(fs.existsSync(appPath), `not found: ${appPath} (run npm run dist:win first)`);
  const dir = tmpDir('desktop');
  const report = path.join(dir, 'report.json');
  const fg = watchForeground(12);
  const child = spawn(electronExe, [appPath], {
    env: { ...process.env, LIFELINE_TEST_QUIET: '1', LIFELINE_DATA_DIR: path.join(dir, 'data'), LIFELINE_TEST_REPORT: report, ELECTRON_ENABLE_LOGGING: '' },
    stdio: 'ignore',
    windowsHide: true,
  });
  await new Promise((resolve) => {
    const t = setTimeout(() => (child.kill(), resolve()), 40000);
    child.on('exit', () => (clearTimeout(t), resolve()));
  });
  const front = (await fg.stop()).trim();
  expect(fs.existsSync(report), 'the app wrote no report (it may have crashed)');
  const r = JSON.parse(fs.readFileSync(report, 'utf8'));
  if (r.error) throw new Error(r.error);
  const c = r.checks;
  expect(c.quiet.quietMode && !c.quiet.focusable && c.quiet.opacity === 0 && !c.quiet.focused, `window not quiet: ${JSON.stringify(c.quiet)}`);
  expect(c.page.title === 'LifeLine' || /LifeLine/.test(c.page.title), `unexpected title ${c.page.title}`);
  expect(c.page.hasTimeline, 'timeline did not load');
  expect(c.page.desktopBridge, 'update bridge missing');
  expect(c.page.safeClose, 'save-before-close step missing');
  expect(c.version.version === VERSION, `version ${c.version.version} ≠ ${VERSION}`);
  expect(c.save.putStatus === 200 && c.save.savedBack, `save failed: ${JSON.stringify(c.save)}`);
  expect(c.linksOpenOutside.includes('https://github.com/alistotleLB/LifeLine'), 'links do not open in the normal browser');
  expect(c.page.updateState && c.page.updateState.status === 'dev', `update state: ${JSON.stringify(c.page.updateState)}`);
  expect(c.page.updateRowInAbout, 'About shows no update row');
  const rows = c.updateRows || {};
  const want = { checking: 'Checking for updates', latest: 'Check for updates', downloading: '42%', ready: 'Restart to update', error: 'Try again', portable: 'doesn’t update itself' };
  for (const [s, text] of Object.entries(want)) expect((rows[s] || '').includes(text), `About, update "${s}": shows "${rows[s]}"`);
  expect(path.resolve(c.dataDir) === path.resolve(dir, 'data'), 'wrong data folder');
  expect(fs.existsSync(path.join(dir, 'data', 'lifeline.json')), 'nothing saved to disk');
  expect(!/electron|lifeline/i.test(front), `LifeLine came to the front (seen: ${front})`);
}

(async () => {
  const checks = { syntax, server, desktop };
  for (const [name, fn] of Object.entries(checks)) {
    if (only && only !== name) continue;
    const t = Date.now();
    try {
      await fn();
      results.push([name, 'ok', Date.now() - t]);
    } catch (err) {
      results.push([name, `FAILED: ${err.message}`, Date.now() - t]);
    }
  }
  for (const [n, s, ms] of results) console.log(`  ${s === 'ok' ? '✓' : '✗'} ${n.padEnd(8)} ${s === 'ok' ? '' : s} (${ms} ms)`);
  const failed = results.filter((r) => r[1] !== 'ok').length;
  console.log(failed ? `\n  ${failed} failed` : `\n  All ${results.length} passed`);
  process.exit(failed ? 1 : 0);
})();
