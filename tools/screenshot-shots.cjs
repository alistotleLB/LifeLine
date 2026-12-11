'use strict';
// The README screenshots. Each opens one screen of the demo life (demo/demo-timeline.json).
const ev = (id) => `#lanes [data-ev="${id}"]`;
const menu = async (t, act) => {
  await t.click('#menuBtn');
  await t.click(`#menu [data-act="${act}"]`, { wait: 1500 });
};

// Imports the made-up Facebook backup (tests/fixtures, Maya Okafor) and opens one of its days in the day sheet.
const fbDay = (day, part = 'posts', then) => async (t) => {
  await t.ev(`__lifelineImport.run(null, { categories: 'all' }).then((r) => r.ok)`);
  await t.sleep(600);
  const id = await t.ev(`__lifelineUndo.data().events.find((e) => e.source && e.source.part === '${part}' && e.source.day === '${day}').id`);
  const title = await t.ev(`__lifelineUndo.data().events.find((e) => e.id === ${JSON.stringify(id)}).title`);
  await t.ev(`(() => { const s = document.querySelector('#search'); s.focus(); s.value = ${JSON.stringify(title.slice(0, 18))}; s.dispatchEvent(new Event('input', { bubbles: true })); return 1; })()`);
  await t.sleep(500);
  await t.click(`#searchResults [data-id="${id}"]`, { wait: 1200 });
  if (then) await then(t);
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
  // The day sheet for imported days (made-up backup).
  { name: '21-day-sheet-posts', check: true, steps: fbDay('2019-03-02') },
  { name: '22-day-sheet-video', check: true, steps: fbDay('2019-04-14', 'posts', (t) => t.ev(`document.querySelector('#daySheet .ds-page').scrollTop = 99999; 1`)) },
  { name: '23-day-sheet-photos', check: true, steps: fbDay('2019-03-10', 'media') },
  { name: '24-day-sheet-dark', check: true, dark: true, steps: fbDay('2019-03-02') },
  { name: '25-day-sheet-small', check: true, small: true, steps: fbDay('2019-03-02') },
  // One post's own details, and its Edit post form (pictures and More details only).
  { name: '26-day-sheet-edit-post', check: true, steps: fbDay('2019-03-02', 'posts', async (t) => {
    await t.ev(`__lifelineUndo.change((d) => { const ev = d.events.find((e) => e.source && e.source.part === 'posts' && e.source.day === '2019-03-02'); const p = ev.posts[0]; p.colorId = d.colors[0].id; p.people = d.people.slice(0, 2).map((x) => x.id); p.tags = ['lagos']; }, 'Details'); 1`);
    await t.sleep(400);
    await t.click('#daySheet .ds-post:nth-child(2) [data-ds-post-edit]', { wait: 900 });
  }) },
  { name: '27-day-sheet-photos-form', check: true, steps: fbDay('2019-03-10', 'media', (t) => t.click('#daySheet [data-ds-edit]', { wait: 900 })) },
  { name: '28-day-sheet-edit-post-small', check: true, small: true, steps: fbDay('2019-03-02', 'posts', (t) => t.click('#daySheet [data-ds-post-edit]', { wait: 900 })) },
];
