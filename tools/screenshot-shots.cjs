'use strict';
// The README screenshots. Each opens one screen of the demo life (demo/demo-timeline.json).
const ev = (id) => `#lanes [data-ev="${id}"]`;
const menu = async (t, act) => {
  await t.click('#menuBtn');
  await t.click(`#menu [data-act="${act}"]`, { wait: 1500 });
};

// Types into the open memory form the way a person would (each box fires 'input').
const formFill = (title, year) => `(() => { const set = (n, v) => { const el = document.querySelector('.ev-form [name=' + n + ']'); if (!el) return; el.focus(); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }; set('title', ${JSON.stringify(title)}); set('sy', ${JSON.stringify(year)}); return 1; })()`;
// Searches, then leaves the box, as after opening a result.
const searchFor = (q) => `(async () => { const s = document.querySelector('#search'); s.focus(); s.value = ${JSON.stringify(q)}; s.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, 500)); s.blur(); document.body.dispatchEvent(new MouseEvent('click', { bubbles: true })); await new Promise((r) => setTimeout(r, 500)); return 1; })()`;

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
  // Group A (1.8.0): the steadier form, the search bar, the card's close button.
  { name: '16-form-more-details', check: true, steps: async (t) => { await t.click('#addBtn', { wait: 700 }); await t.ev(formFill('Trip to Lisbon', '2019')); await t.ev(`(() => { const d = document.querySelector('.ev-form details'); if (d) d.open = true; return 1; })()`); await t.sleep(900); } },
  { name: '17-added-message', check: true, steps: async (t) => { await t.click('#addBtn', { wait: 700 }); await t.ev(formFill('Trip to Lisbon', '2019')); await t.sleep(700); await t.click('.ev-form [type=submit]', { wait: 600 }); } },
  { name: '18-search-bar', check: true, steps: async (t) => { await t.key('f'); await t.ev(searchFor('Ibadan')); } },
  { name: '19-search-bar-small', check: true, small: true, steps: async (t) => { await t.key('f'); await t.ev(searchFor('a very long search for the house in Ibadan')); } },
  { name: '20-card-scrolled', check: true, steps: async (t) => { await t.key('f'); await t.click(ev('e9'), { wait: 900 }); await t.ev(`(() => { const st = document.querySelector('.card-stage'); if (st) st.scrollTop = st.scrollHeight; return 1; })()`); await t.sleep(600); } },
];
