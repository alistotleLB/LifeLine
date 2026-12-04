'use strict';
// The README screenshots. Each opens one screen of the demo life (demo/demo-timeline.json).
const ev = (id) => `#lanes [data-ev="${id}"]`;
const menu = async (t, act) => {
  await t.click('#menuBtn');
  await t.click(`#menu [data-act="${act}"]`, { wait: 1500 });
};

module.exports = [
  { name: '01-whole-life', steps: async (t) => t.key('f') },
  { name: '02-memory-card', steps: async (t) => { await t.key('f'); await t.click(ev('e65'), { wait: 900 }); } },
  { name: '03-your-map', steps: async (t) => menu(t, 'map'), settle: 1500 },
  { name: '04-life-in-numbers', steps: async (t) => menu(t, 'stats') },
  { name: '05-snapshot', steps: async (t) => t.click('#snapBtn', { wait: 1800 }) },
  { name: '06-dark-mode', dark: true, steps: async (t) => t.key('f') },
  // Check-only screens (taken with --out, never in the README).
  { name: '11-country-card', check: true, dark: true, steps: async (t) => { await t.key('f'); await t.ev(`(() => { const el = [...document.querySelectorAll('#lanes [data-ev]')].find((g) => /^United Kingdom/.test(g.getAttribute('aria-label') || '')); el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return 1; })()`); await t.sleep(700); } },
  { name: '12-help-menu', check: true, steps: async (t) => { await t.click('#menuBtn'); await t.click('#menu [data-sub]'); } },
  { name: '13-settings', check: true, steps: async (t) => menu(t, 'settings') },
  { name: '14-title-warning', check: true, steps: async (t) => { await t.click('#addBtn', { wait: 700 }); await t.click('.ev-form [type=submit]'); } },
  { name: '15-small-window', check: true, small: true, steps: async (t) => t.key('f') },
];
