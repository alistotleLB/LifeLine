/*
 * A small headless-Edge driver for the UI checks (no window ever opens).
 *   const b = await open({ port, dataDir, width, height, dark });
 * Talks to Edge over the DevTools protocol with Node's built-in WebSocket.
 */
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const EDGE_PATHS = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function findEdge() {
  const found = EDGE_PATHS.find((p) => fs.existsSync(p));
  if (!found) throw new Error('Microsoft Edge was not found, so the screen checks cannot run (looked in Program Files and Program Files (x86))');
  return found;
}

function connect(url, onEvent) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    let id = 0;
    const pending = new Map();
    ws.onmessage = (m) => {
      const msg = JSON.parse(m.data);
      if (msg.id && pending.has(msg.id)) {
        const { res, rej } = pending.get(msg.id);
        pending.delete(msg.id);
        msg.error ? rej(new Error(msg.error.message)) : res(msg.result);
      } else if (msg.method) onEvent(msg);
    };
    ws.onerror = () => reject(new Error('could not connect to the headless browser'));
    ws.onopen = () => {
      const send = (method, params = {}) => new Promise((res, rej) => {
        const n = ++id;
        pending.set(n, { res, rej });
        ws.send(JSON.stringify({ id: n, method, params }));
      });
      send.close = () => { try { ws.close(); } catch {} };
      resolve(send);
    };
  });
}

function freePort() {
  return new Promise((resolve, reject) => {
    const s = require('net').createServer();
    s.on('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port;
      s.close(() => resolve(p));
    });
  });
}
async function open({ port, dataDir, width = 1400, height = 900, dark = false, debugPort }) {
  // Free ports by default, so a server left running elsewhere never breaks a test.
  port = port || (await freePort());
  debugPort = debugPort || (await freePort());
  const edgeExe = findEdge();
  const ownData = !dataDir;
  dataDir = dataDir || fs.mkdtempSync(path.join(os.tmpdir(), 'lifeline-ui-data-'));
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'lifeline-ui-edge-'));
  const errors = [];
  let server, edge, cdp;

  const close = async () => {
    try { cdp && cdp.close(); } catch {}
    for (const p of [edge, server]) { try { p && p.kill(); } catch {} }
    await sleep(500);
    const dirs = [profile, ...(ownData ? [dataDir] : [])];
    for (const d of dirs) { try { fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {} }
  };

  try {
    server = spawn(process.execPath, [path.join(ROOT, 'server.js')], {
      env: { ...process.env, LIFELINE_PORT: String(port), LIFELINE_DATA_DIR: dataDir },
      stdio: 'pipe',
      windowsHide: true,
    });
    await new Promise((resolve, reject) => {
      server.stdout.on('data', (d) => String(d).includes('LifeLine is running') && resolve());
      server.on('exit', () => reject(new Error('the test server stopped')));
      setTimeout(() => reject(new Error('the test server did not start')), 8000);
    });

    edge = spawn(edgeExe, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--mute-audio', '--no-first-run', '--no-default-browser-check', `--user-data-dir=${profile}`, `--remote-debugging-port=${debugPort}`, `--window-size=${width},${height}`, 'about:blank'], { stdio: 'ignore', windowsHide: true });
    let target;
    for (let i = 0; i < 40 && !target; i++) {
      try {
        target = (await (await fetch(`http://127.0.0.1:${debugPort}/json`)).json()).find((t) => t.type === 'page');
      } catch {}
      if (!target) await sleep(250);
    }
    if (!target) throw new Error('the headless browser did not start');

    cdp = await connect(target.webSocketDebuggerUrl, (msg) => {
      if (msg.method === 'Runtime.exceptionThrown') {
        const d = msg.params.exceptionDetails;
        errors.push(d.exception?.description || d.text);
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        errors.push('console: ' + msg.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
      }
    });
    await cdp('Page.enable');
    await cdp('Runtime.enable');
    const setSize = async (w, h) => {
      await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    };
    await setSize(width, height);
    await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }] });

    const url = `http://localhost:${port}/`;
    const loaded = async () => {
      await cdp('Page.navigate', { url });
      await waitFor('document.readyState === "complete" && !!document.querySelector("#addBtn")', 10000);
    };

    const ev = async (expression) => {
      const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(`${expression.slice(0, 80)}: ${r.exceptionDetails.exception?.description || r.exceptionDetails.text}`);
      return r.result.value;
    };
    async function waitFor(jsCondition, ms = 5000) {
      const end = Date.now() + ms;
      let last;
      while (Date.now() < end) {
        try { if (await ev(`!!(${jsCondition})`)) return true; } catch (e) { last = e; }
        await sleep(60);
      }
      throw new Error(`timed out waiting for: ${jsCondition}${last ? ` (${last.message})` : ''}`);
    }
    // Real mouse click at the middle of an element, or at {x, y}.
    const click = async (target) => {
      let pt = target;
      if (typeof target === 'string') {
        pt = await ev(`(() => { const el = document.querySelector(${JSON.stringify(target)}); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
        if (!pt) throw new Error(`not found on screen: ${target}`);
      }
      for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
        await cdp('Input.dispatchMouseEvent', { type, x: pt.x, y: pt.y, button: 'left', clickCount: 1 });
      }
      await sleep(150);
    };
    // Move the real mouse to the middle of an element, or to {x, y}, without clicking.
    const hover = async (target) => {
      let pt = target;
      if (typeof target === 'string') {
        pt = await ev(`(() => { const el = document.querySelector(${JSON.stringify(target)}); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
        if (!pt) throw new Error(`not found on screen: ${target}`);
      }
      await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pt.x, y: pt.y });
      await sleep(150);
    };
    const type = async (text) => { await cdp('Input.insertText', { text }); await sleep(100); };
    const keyCodes = { Escape: 27, Enter: 13, Tab: 9, Backspace: 8 };
    const key = async (name) => {
      const p = { key: name, code: name, windowsVirtualKeyCode: keyCodes[name] || 0 };
      await cdp('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...p });
      await cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...p });
      await sleep(150);
    };
    const shot = async (file) => {
      fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
      const { data } = await cdp('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(file, Buffer.from(data, 'base64'));
    };
    const reload = async () => { await loaded(); };

    await loaded();
    return { ev, click, hover, type, key, waitFor, shot, setSize, reload, close, errors, dataDir, port };
  } catch (err) {
    await close();
    throw err;
  }
}

module.exports = { open, sleep };
