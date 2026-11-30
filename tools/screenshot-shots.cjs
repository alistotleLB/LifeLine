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
];
