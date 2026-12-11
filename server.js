#!/usr/bin/env node
/*
 * LifeLine — local server.
 * Serves the app from ./public, saves your timeline to ./data/lifeline.json
 * and keeps your photos in ./data/photos.
 * No dependencies. Listens on this computer only (127.0.0.1).
 *
 *   node server.js          start the server
 *   node server.js --open   start it and open LifeLine in your browser
 */
'use strict';

const http = require('http');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const { exec } = require('child_process');

let PORT = Number(process.env.LIFELINE_PORT) || 4747;
const VERSION = require('./package.json').version; // the one place the version number lives
const HOST = '127.0.0.1';
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = process.env.LIFELINE_DATA_DIR
  ? path.resolve(process.env.LIFELINE_DATA_DIR)
  : path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'lifeline.json');
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
const PHOTO_DIR = path.join(DATA_DIR, 'photos');
const HISTORY_FILE = path.join(DATA_DIR, 'undo-history.json'); // Undo's steps, so it works after closing
const KEEP_BACKUPS = 30; // one backup per day, last 30 days
const MAX_JSON = 25 * 1024 * 1024;
const MAX_PHOTO = 40 * 1024 * 1024;
const PHOTO_NAME = /^[a-z0-9]{6,40}(?:\.thumb)?\.(?:jpe?g|png|webp|gif|avif|bmp)$/;
const OPEN_BROWSER = process.argv.includes('--open');
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.bmp': 'image/bmp',
  '.ico': 'image/x-icon',
};

// Only answer requests addressed to this machine (blocks DNS-rebinding tricks).
let ALLOWED_HOSTS = new Set();
function setPort(p) {
  PORT = p;
  ALLOWED_HOSTS = new Set([`localhost:${p}`, `127.0.0.1:${p}`, `[::1]:${p}`]);
}
setPort(PORT);
function fromThisMachine(req) {
  if (!ALLOWED_HOSTS.has(req.headers.host)) return false;
  const origin = req.headers.origin;
  return !origin || ALLOWED_HOSTS.has(origin.replace(/^https?:\/\//, ''));
}

function send(res, status, body, type = 'text/plain; charset=utf-8') {
  res.writeHead(status, {
    'Content-Type': type,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(body);
}

function localDay() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(Object.assign(new Error('Too large'), { status: 413 }));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

// Writes the whole file next to the old one, then swaps it in, so a crash never leaves half a file.
// Windows sometimes refuses the swap for a moment (antivirus, OneDrive, the file being read):
// try again for about two seconds, then fail, so the page shows the problem and saves again later.
let tmpSeq = 0;
async function writeAtomic(file, data) {
  const tmp = `${file}.${process.pid}-${++tmpSeq}.tmp`; // its own, so two writes never share one
  await fsp.writeFile(tmp, data);
  for (let i = 0; ; i++) {
    try {
      return await fsp.rename(tmp, file);
    } catch (err) {
      if (i >= 8 || !['EPERM', 'EACCES', 'EBUSY'].includes(err.code)) {
        await fsp.rm(tmp, { force: true }).catch(() => {});
        throw err;
      }
      await new Promise((r) => setTimeout(r, 50 * (i + 1)));
    }
  }
}

async function readCurrent() {
  try {
    return JSON.parse(await fsp.readFile(DATA_FILE, 'utf8'));
  } catch {
    return null;
  }
}

async function pruneBackups() {
  const names = (await fsp.readdir(BACKUP_DIR))
    .filter((n) => /^lifeline-\d{4}-\d{2}-\d{2}\.json$/.test(n))
    .sort();
  for (const n of names.slice(0, Math.max(0, names.length - KEEP_BACKUPS))) {
    await fsp.rm(path.join(BACKUP_DIR, n), { force: true });
  }
}

// While the desktop app moves the memories folder, saves and photo uploads are refused.
let frozen = false;
function freeze(on) {
  frozen = !!on;
}

// Saves are queued so two requests can never interleave their writes.
let queue = Promise.resolve();
// bases: the versions this window last saw (usually one). If the file on disk is none of them,
// another window saved since, so the save is refused instead of overwriting.
function save(obj, bases, force) {
  const job = queue.then(async () => {
    if (!force && bases.length) {
      const current = await readCurrent();
      if (current && !bases.includes(String(current.updatedAt ?? ''))) return 'conflict';
    }
    const json = JSON.stringify(obj, null, 2);
    await fsp.mkdir(BACKUP_DIR, { recursive: true });
    await writeAtomic(DATA_FILE, json);
    // The timeline is saved. The daily copy is a bonus: if it fails, the save still counts
    // (otherwise the page would retry and trip over its own save as "another window").
    try {
      await writeAtomic(path.join(BACKUP_DIR, `lifeline-${localDay()}.json`), json);
      await pruneBackups();
    } catch (err) {
      console.error(`  Daily copy not saved: ${err.message}`);
    }
    return 'ok';
  });
  queue = job.catch(() => {});
  return job;
}

async function handleData(req, res, query) {
  if (!fromThisMachine(req)) return send(res, 403, 'Forbidden');

  if (req.method === 'GET') {
    try {
      return send(res, 200, await fsp.readFile(DATA_FILE, 'utf8'), MIME['.json']);
    } catch (err) {
      if (err.code === 'ENOENT') {
        res.writeHead(204, { 'Cache-Control': 'no-store' });
        return res.end();
      }
      throw err;
    }
  }

  // PUT is the normal save; POST is the last-moment save a closing page sends (sendBeacon).
  if (req.method === 'PUT' || req.method === 'POST') {
    if (frozen) return send(res, 503, 'LifeLine is moving your memories to another folder');
    if (!String(req.headers['content-type'] || '').includes('application/json')) {
      return send(res, 415, 'Expected JSON');
    }
    let obj;
    try {
      obj = JSON.parse((await readBody(req, MAX_JSON)).toString('utf8'));
    } catch (err) {
      if (err.status) return send(res, err.status, err.message);
      return send(res, 400, 'Invalid JSON');
    }
    if (!obj || typeof obj !== 'object' || !Array.isArray(obj.layers) || !Array.isArray(obj.events)) {
      return send(res, 400, 'Not a LifeLine timeline');
    }
    const header = req.headers['x-lifeline-base'];
    const bases = header !== undefined ? [String(header)] : query.getAll('base');
    const force = req.headers['x-lifeline-force'] === '1';
    const result = await save(obj, bases, force);
    if (result === 'conflict') return send(res, 409, 'Changed in another window');
    return send(res, 200, JSON.stringify({ ok: true, savedAt: new Date().toISOString() }), MIME['.json']);
  }

  return send(res, 405, 'Method not allowed');
}

// GET/PUT /api/history: the page's Undo steps. They belong to one saved version of the timeline
// (the page checks that), so this only keeps the file.
async function handleHistory(req, res) {
  if (!fromThisMachine(req)) return send(res, 403, 'Forbidden');
  if (req.method === 'GET') {
    try {
      return send(res, 200, await fsp.readFile(HISTORY_FILE, 'utf8'), MIME['.json']);
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
      res.writeHead(204, { 'Cache-Control': 'no-store' });
      return res.end();
    }
  }
  if (req.method !== 'PUT' && req.method !== 'POST') return send(res, 405, 'Method not allowed');
  if (frozen) return send(res, 503, 'LifeLine is moving your memories to another folder');
  if (!String(req.headers['content-type'] || '').includes('application/json')) return send(res, 415, 'Expected JSON');
  let body;
  let stamp;
  try {
    body = await readBody(req, MAX_JSON);
    const h = JSON.parse(body.toString('utf8'));
    if (!h || typeof h !== 'object' || !Array.isArray(h.past) || !Array.isArray(h.future)) throw new Error('Not an undo history');
    stamp = h.stamp;
  } catch (err) {
    return send(res, err.status || 400, err.status ? err.message : 'Not an undo history');
  }
  // In the save queue, and only for the timeline as it is on disk: a late write from a window
  // that has fallen behind never replaces the history of a newer version.
  const job = queue.then(async () => {
    const current = await readCurrent();
    if (!current || String(current.updatedAt ?? '') !== String(stamp)) return 'conflict';
    await writeAtomic(HISTORY_FILE, body);
    return 'ok';
  });
  queue = job.catch(() => {});
  if ((await job) === 'conflict') return send(res, 409, 'The timeline has changed since');
  return send(res, 200, JSON.stringify({ ok: true }), MIME['.json']);
}

// PUT /api/photos/<name> stores one photo (or its thumbnail) in data/photos.
async function handlePhotoUpload(req, res, name) {
  if (!fromThisMachine(req)) return send(res, 403, 'Forbidden');
  if (frozen) return send(res, 503, 'LifeLine is moving your memories to another folder');
  if (req.method !== 'PUT') return send(res, 405, 'Method not allowed');
  if (!PHOTO_NAME.test(name)) return send(res, 400, 'Bad photo name');
  if (!String(req.headers['content-type'] || '').startsWith('image/')) return send(res, 415, 'Expected an image');
  let body;
  try {
    body = await readBody(req, MAX_PHOTO);
  } catch (err) {
    return send(res, err.status || 400, err.message);
  }
  if (!body.length) return send(res, 400, 'Empty file');
  await fsp.mkdir(PHOTO_DIR, { recursive: true });
  await writeAtomic(path.join(PHOTO_DIR, name), body);
  return send(res, 200, JSON.stringify({ ok: true, file: name }), MIME['.json']);
}

// ── GET /api/backup.zip: the whole timeline and every photo, in one file.
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
const ZIP_LIMIT = 0xfff00000; // a plain zip file tops out at 4 GB
const README_TXT = (day) =>
  `LifeLine backup — ${day}\r\n\r\n` +
  'This file holds your whole timeline (lifeline.json) and all your photos (the photos folder).\r\n\r\n' +
  'To restore it: in LifeLine, open ⋯ → Settings, click Restore from backup… and choose this .zip file.\r\n';

// The photo files the timeline still uses, or null when the timeline can't be read (then every
// photo goes into the backup, to be safe). Photos of deleted memories stay on disk, so Undo can
// bring them back, but they never go into a backup.
function photosInUse(json) {
  let data;
  try {
    data = JSON.parse(json.toString('utf8'));
  } catch {
    return null;
  }
  if (!data || !Array.isArray(data.events)) return null;
  const used = new Set();
  for (const ev of data.events) {
    for (const p of Array.isArray(ev && ev.photos) ? ev.photos : []) {
      if (p && typeof p.file === 'string') used.add(p.file);
      if (p && typeof p.thumb === 'string') used.add(p.thumb);
    }
  }
  return used;
}

async function backupContents() {
  const json = await fsp.readFile(DATA_FILE);
  const used = photosInUse(json);
  let names = [];
  try {
    names = (await fsp.readdir(PHOTO_DIR)).filter((n) => PHOTO_NAME.test(n) && (!used || used.has(n))).sort();
  } catch {
    names = [];
  }
  let bytes = json.length;
  for (const n of names) bytes += (await fsp.stat(path.join(PHOTO_DIR, n))).size + 100;
  return { json, names, bytes, photos: names.filter((n) => !n.includes('.thumb.')).length };
}

async function handleBackup(req, res, query) {
  if (!fromThisMachine(req)) return send(res, 403, 'Forbidden');
  if (req.method !== 'GET') return send(res, 405, 'Method not allowed');
  await queue.catch(() => {}); // let a save that's under way finish first
  let c;
  try {
    c = await backupContents();
  } catch (err) {
    if (err.code === 'ENOENT') return send(res, 404, 'Nothing has been saved yet');
    throw err;
  }
  const fits = c.bytes < ZIP_LIMIT && c.names.length + 2 < 65535;
  if (query.has('check')) return send(res, 200, JSON.stringify({ ok: fits, photos: c.photos, bytes: c.bytes }), MIME['.json']);
  if (!fits) return send(res, 413, 'Too many photos for one backup file — copy the data folder instead.');

  const day = localDay();
  const now = new Date();
  const time = `${String(now.getHours()).padStart(2, '0')}.${String(now.getMinutes()).padStart(2, '0')}`; // a dot: Windows file names can't hold a colon
  res.writeHead(200, {
    'Content-Type': 'application/zip',
    'Content-Disposition': `attachment; filename="LifeLine backup ${day} ${time}.zip"`, // with the time: a second backup that day gets its own name
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  let closed = false;
  res.on('close', () => (closed = true));
  const write = (buf) =>
    new Promise((resolve, reject) => {
      if (closed) return reject(new Error('the download was cancelled'));
      if (res.write(buf)) resolve();
      else {
        res.once('drain', resolve);
        res.once('close', () => reject(new Error('the download was cancelled')));
      }
    });
  try {
    await writeZip(c, day, write);
    res.end();
  } catch (err) {
    console.error(`  Backup stopped: ${err.message}`);
    res.destroy();
  }
}

// Writes a backup .zip of c (from backupContents) through write(buf), which returns a promise.
async function writeZip(c, day, rawWrite) {
  let offset = 0;
  const write = (buf) => {
    offset += buf.length;
    return rawWrite(buf);
  };
  const now = new Date();
  const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const central = [];
  const addFile = async (name, data, deflate) => {
    const body = deflate ? zlib.deflateRawSync(data) : data;
    const nameBuf = Buffer.from(name, 'utf8');
    const entry = { nameBuf, crc: crc32(data), csize: body.length, usize: data.length, method: deflate ? 8 : 0, at: offset };
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0);
    h.writeUInt16LE(20, 4);
    h.writeUInt16LE(0x0800, 6); // names are UTF-8
    h.writeUInt16LE(entry.method, 8);
    h.writeUInt16LE(dosTime, 10);
    h.writeUInt16LE(dosDate, 12);
    h.writeUInt32LE(entry.crc, 14);
    h.writeUInt32LE(entry.csize, 18);
    h.writeUInt32LE(entry.usize, 22);
    h.writeUInt16LE(nameBuf.length, 26);
    await write(h);
    await write(nameBuf);
    await write(body);
    central.push(entry);
  };
  {
    await addFile('lifeline.json', c.json, true);
    await addFile('README.txt', Buffer.from(README_TXT(day), 'utf8'), true);
    for (const n of c.names) await addFile(`photos/${n}`, await fsp.readFile(path.join(PHOTO_DIR, n)), false); // photos are already compressed
    const cdStart = offset;
    for (const e of central) {
      const h = Buffer.alloc(46);
      h.writeUInt32LE(0x02014b50, 0);
      h.writeUInt16LE(20, 4);
      h.writeUInt16LE(20, 6);
      h.writeUInt16LE(0x0800, 8);
      h.writeUInt16LE(e.method, 10);
      h.writeUInt16LE(dosTime, 12);
      h.writeUInt16LE(dosDate, 14);
      h.writeUInt32LE(e.crc, 16);
      h.writeUInt32LE(e.csize, 20);
      h.writeUInt32LE(e.usize, 24);
      h.writeUInt16LE(e.nameBuf.length, 28);
      h.writeUInt32LE(e.at, 42);
      await write(h);
      await write(e.nameBuf);
    }
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(central.length, 8);
    end.writeUInt16LE(central.length, 10);
    end.writeUInt32LE(offset - cdStart, 12);
    end.writeUInt32LE(cdStart, 16);
    await write(end);
  }
}

// Saves a backup .zip to a file: `LifeLine.exe --backup-to <file>` (the uninstaller uses it).
// Fails with code 'ENOENT' when nothing has been saved yet, and 'TOO_BIG' when it can't fit in one zip.
async function saveBackup(file) {
  await queue.catch(() => {});
  const c = await backupContents();
  if (!(c.bytes < ZIP_LIMIT && c.names.length + 2 < 65535)) throw Object.assign(new Error('too many photos for one backup file'), { code: 'TOO_BIG' });
  const part = `${file}.part`;
  const out = fs.createWriteStream(part);
  const write = (buf) => new Promise((resolve, reject) => out.write(buf, (err) => (err ? reject(err) : resolve())));
  try {
    await writeZip(c, localDay(), write);
    await new Promise((resolve, reject) => out.end((err) => (err ? reject(err) : resolve())));
    await fsp.rename(part, file);
  } catch (err) {
    out.destroy();
    await fsp.rm(part, { force: true });
    throw err;
  }
}

// GET /api/whats-new?v=1.2.0 -> { version, items } from that version's CHANGELOG.md section
// (the current version when v is missing). Items are the "- Name: what it does" lines.
async function handleWhatsNew(req, res, query) {
  if (!fromThisMachine(req)) return send(res, 403, 'Forbidden');
  const version = query.get('v') || VERSION;
  let items = [];
  try {
    const text = await fsp.readFile(path.join(__dirname, 'CHANGELOG.md'), 'utf8');
    const lines = text.split(/\r?\n/);
    const start = lines.findIndex((l) => l.startsWith(`## ${version} `) || l.trim() === `## ${version}`);
    if (start >= 0) {
      for (const l of lines.slice(start + 1)) {
        if (l.startsWith('## ')) break;
        if (l.startsWith('- ')) items.push(l.slice(2).trim());
      }
    }
  } catch {}
  items = items.slice(0, 6);
  send(res, 200, JSON.stringify({ version, items }), MIME['.json']);
}

// GET /photos/<name>
async function handlePhoto(req, res, name) {
  if (!fromThisMachine(req)) return send(res, 403, 'Forbidden');
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed');
  if (!PHOTO_NAME.test(name)) return send(res, 404, 'Not found');
  let body;
  try {
    body = await fsp.readFile(path.join(PHOTO_DIR, name));
  } catch {
    return send(res, 404, 'Not found');
  }
  res.writeHead(200, {
    'Content-Type': MIME[path.extname(name).toLowerCase()] || 'application/octet-stream',
    'Cache-Control': 'private, max-age=31536000, immutable', // names never change
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(req.method === 'HEAD' ? undefined : body);
}

async function handleStatic(req, res, pathname) {
  if (!fromThisMachine(req)) return send(res, 403, 'Forbidden');
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed');
  let rel;
  try {
    rel = decodeURIComponent(pathname);
  } catch {
    return send(res, 400, 'Bad request');
  }
  if (rel === '/') rel = '/index.html';
  const file = path.resolve(PUBLIC_DIR, `.${rel}`);
  if (!file.startsWith(PUBLIC_DIR + path.sep)) return send(res, 403, 'Forbidden');
  let body;
  try {
    body = await fsp.readFile(file);
  } catch {
    return send(res, 404, 'Not found');
  }
  res.writeHead(200, {
    'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    // Only LifeLine's own files may run or be fetched, so text hidden in a shared timeline can never run as code.
    'Content-Security-Policy': CSP,
  });
  res.end(req.method === 'HEAD' ? undefined : body);
}

// A backup file the user picked in the desktop app's Open window (Restore from backup…). The page
// reads it once from GET /api/restore/<token>, streamed from disk, so a big backup full of photos
// never has to pass through the app's message channel. Only a file offered here can be read, the
// token is random and works once, and it expires after a minute.
const offered = new Map(); // token -> { file, until }
function offerFile(file) {
  const token = crypto.randomBytes(24).toString('hex');
  offered.set(token, { file, until: Date.now() + 60000 });
  setTimeout(() => offered.delete(token), 61000).unref();
  return token;
}
function handleRestoreFile(req, res, token) {
  if (!fromThisMachine(req)) return send(res, 403, 'Forbidden');
  if (req.method !== 'GET') return send(res, 405, 'Method not allowed');
  const o = offered.get(token);
  offered.delete(token);
  if (!o || o.until < Date.now()) return send(res, 404, 'Not found');
  return new Promise((resolve) => {
    const rs = fs.createReadStream(o.file);
    rs.once('error', () => {
      if (!res.headersSent) send(res, 404, 'Not found');
      else res.destroy();
      resolve();
    });
    rs.once('open', () => {
      res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
      rs.pipe(res);
    });
    res.once('close', () => {
      rs.destroy();
      resolve();
    });
  });
}

let active = 0; // requests still being answered (the desktop app waits for these before quitting)
const server = http.createServer(async (req, res) => {
  active++;
  try {
    const { pathname, searchParams } = new URL(req.url, 'http://localhost');
    if (pathname === '/api/data') await handleData(req, res, searchParams);
    else if (pathname === '/api/version') fromThisMachine(req) ? send(res, 200, JSON.stringify({ version: VERSION }), 'application/json; charset=utf-8') : send(res, 403, 'Forbidden');
    else if (pathname === '/api/where') fromThisMachine(req) ? send(res, 200, JSON.stringify({ dataDir: DATA_DIR }), MIME['.json']) : send(res, 403, 'Forbidden');
    else if (pathname === '/api/whats-new') await handleWhatsNew(req, res, searchParams);
    else if (pathname === '/api/history') await handleHistory(req, res);
    else if (pathname === '/api/backup.zip') await handleBackup(req, res, searchParams);
    else if (pathname.startsWith('/api/restore/')) await handleRestoreFile(req, res, pathname.slice(13));
    else if (pathname.startsWith('/api/photos/')) await handlePhotoUpload(req, res, pathname.slice(12));
    else if (pathname.startsWith('/photos/')) await handlePhoto(req, res, pathname.slice(8));
    else await handleStatic(req, res, pathname);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) send(res, 500, 'Server error');
    else res.end();
  } finally {
    active--;
  }
});

/*
 * Used by the desktop app (electron/main.cjs): start on the first free port from
 * `port` upwards and resolve with the port actually used.
 */
function start(port = PORT, tries = 10) {
  return new Promise((resolve, reject) => {
    const attempt = (p, left) => {
      setPort(p);
      const onError = (err) => {
        server.off('listening', onListening);
        if (err.code === 'EADDRINUSE' && left > 1) attempt(p + 1, left - 1);
        else reject(err);
      };
      const onListening = () => {
        server.off('error', onError);
        resolve(p);
      };
      server.once('error', onError);
      server.once('listening', onListening);
      server.listen(p, HOST);
    };
    attempt(port, tries);
  });
}

// Resolves once every save has reached the disk and no request is in flight (max `ms`).
async function whenIdle(ms = 5000) {
  const until = Date.now() + ms;
  for (;;) {
    await queue;
    if (active === 0 || Date.now() > until) return;
    await new Promise((r) => setTimeout(r, 50));
  }
}

module.exports = { start, whenIdle, freeze, saveBackup, offerFile, DATA_DIR };

if (require.main === module) runFromCommandLine();

function runFromCommandLine() {
  function openBrowser() {
    const url = `http://localhost:${PORT}/`;
    const cmd =
      process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`;
    exec(cmd, () => {});
  }

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.log(`\n  LifeLine is already running at http://localhost:${PORT}/\n`);
      if (OPEN_BROWSER) openBrowser();
      setTimeout(() => process.exit(0), 1500);
    } else {
      console.error(err);
      process.exit(1);
    }
  });

  server.listen(PORT, HOST, () => {
    console.log('');
    console.log('  LifeLine is running');
    console.log(`  Open:   http://localhost:${PORT}/`);
    console.log(`  Saving: ${DATA_FILE}`);
    console.log(`  Photos: ${PHOTO_DIR}`);
    console.log('');
    console.log('  Keep this window open while you use LifeLine. Close it to stop.');
    console.log('');
    if (OPEN_BROWSER) openBrowser();
  });

  function shutdown() {
    queue.finally(() => process.exit(0));
  }
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
