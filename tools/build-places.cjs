// Builds public/map/places.json (the offline list of towns and regions) from GeoNames.
// Usage: node tools/build-places.cjs <folder with cities1000.txt, admin1CodesASCII.txt, admin2Codes.txt>
// Files from https://download.geonames.org/export/dump/ (CC BY 4.0). Also writes the ISO code of each
// country into public/map/countries.json, so places and the map match by code instead of by name.
'use strict';
const fs = require('fs');
const path = require('path');

const src = process.argv[2];
if (!src) {
  console.error('Usage: node tools/build-places.cjs <geonames folder>');
  process.exit(1);
}
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(src, f), 'utf8').split('\n').filter(Boolean).map((l) => l.split('\t'));

// Natural Earth names that the old places list couldn't match to a code.
const NE_CC = {
  Micronesia: 'FM', 'Marshall Is.': 'MH', 'N. Mariana Is.': 'MP', 'U.S. Virgin Is.': 'VI', 'S. Geo. and the Is.': 'GS',
  'Br. Indian Ocean Ter.': 'IO', 'Saint Helena': 'SH', 'Pitcairn Is.': 'PN', Anguilla: 'AI', 'Falkland Is.': 'FK',
  'Cayman Is.': 'KY', 'British Virgin Is.': 'VG', 'Turks and Caicos Is.': 'TC', Montserrat: 'MS', Jersey: 'JE',
  Guernsey: 'GG', 'Timor-Leste': 'TL', 'S. Sudan': 'SS', 'Solomon Is.': 'SB', 'São Tomé and Principe': 'ST',
  'St. Vin. and Gren.': 'VC', 'St. Kitts and Nevis': 'KN', 'Cook Is.': 'CK', 'Curaçao': 'CW', Nauru: 'NR',
  'W. Sahara': 'EH', Macedonia: 'MK', Kosovo: 'XK', 'Guinea-Bissau': 'GW', Gambia: 'GM', 'St. Pierre and Miquelon': 'PM',
  'Wallis and Futuna Is.': 'WF', 'St-Martin': 'MF', 'St-Barthélemy': 'BL', 'Fr. Polynesia': 'PF',
  'Fr. S. Antarctic Lands': 'TF', 'Åland': 'AX', 'Eq. Guinea': 'GQ', 'Dominican Rep.': 'DO', 'Faeroe Is.': 'FO',
  "Côte d'Ivoire": 'CI', 'Antigua and Barb.': 'AG', 'Dem. Rep. Congo': 'CD', Congo: 'CG', Macao: 'MO', 'Hong Kong': 'HK', 'Central African Rep.': 'CF',
  'Cabo Verde': 'CV', 'Bosnia and Herz.': 'BA', Bahamas: 'BS', 'Indian Ocean Ter.': 'CX', 'Heard I. and McDonald Is.': 'HM',
  'Norfolk Island': 'NF', 'Sint Maarten': 'SX',
  // No code of their own (or one that belongs to a bigger neighbour): left empty on purpose.
  'N. Cyprus': '', Somaliland: '', 'Ashmore and Cartier Is.': '', 'Siachen Glacier': '',
};

// 1. The country code of every Natural Earth country, kept in countries.json.
const countriesPath = path.join(root, 'public/map/countries.json');
const countries = JSON.parse(fs.readFileSync(countriesPath, 'utf8'));
const oldPlacesPath = path.join(root, 'public/map/places.json');
const old = JSON.parse(fs.readFileSync(oldPlacesPath, 'utf8'));
const byName = new Map();
if (old.places && Array.isArray(old.places[0]) && typeof old.places[0][2] === 'string' && old.fields && old.fields[2] === 'country') {
  for (const q of old.places) if (q[3] && !byName.has(q[2])) byName.set(q[2], q[3]);
}
for (const c of countries.countries) {
  if (c.name in NE_CC) c.cc = NE_CC[c.name];
  else if (byName.has(c.name)) c.cc = byName.get(c.name);
  else if (!('cc' in c)) {
    console.warn('No code for', c.name);
    c.cc = '';
  }
}
fs.writeFileSync(countriesPath, JSON.stringify(countries));

// 2. Country names for places: the map's own name unless it's abbreviated ("Dem. Rep. Congo").
const dn = new Intl.DisplayNames(['en'], { type: 'region' });
const ccName = {};
for (const c of countries.countries) if (c.cc && !/\./.test(c.name) && !ccName[c.cc]) ccName[c.cc] = c.name;
const nameOf = (cc) => {
  if (!ccName[cc]) {
    try {
      ccName[cc] = dn.of(cc).replace(/ & /g, ' and ');
    } catch {
      ccName[cc] = cc;
    }
  }
  return ccName[cc];
};

// 3. Towns (GeoNames cities1000: every place with 1,000 people or more).
const admin1 = new Map(read('admin1CodesASCII.txt').map((r) => [r[0], r[1]]));
const admin2 = new Map(read('admin2Codes.txt').map((r) => [r[0], r[1]]));
const SKIP = new Set(['PPLH', 'PPLQ', 'PPLW', 'PPLCH']); // historical, abandoned, destroyed
const r2 = (v) => Math.round(Number(v) * 100) / 100;
const towns = [];
const units = new Map(); // admin key -> { name, cc, a1, pop, best }
for (const r of read('cities1000.txt')) {
  if (r[6] !== 'P' || SKIP.has(r[7])) continue;
  const cc = r[8];
  if (!/^[A-Z]{2}$/.test(cc)) continue;
  const pop = Number(r[14]) || 0;
  const a1 = `${cc}.${r[10]}`;
  const t = { name: r[1], ascii: r[2], cc, a1, region: admin1.get(a1) || '', lat: r2(r[4]), lon: r2(r[5]), pop };
  towns.push(t);
  for (const [key, nm] of [[a1, admin1.get(a1)], [`${a1}.${r[11]}`, r[11] ? admin2.get(`${a1}.${r[11]}`) : null]]) {
    if (!nm) continue;
    let u = units.get(key);
    if (!u) units.set(key, (u = { name: nm, cc, a1, pop: 0, best: null, isA1: key === a1 }));
    u.pop += pop;
    if (!u.best || pop > u.best.pop) u.best = t;
  }
}

// 4. Provinces and regions (Palawan, Bali, Tuscany…), pinned on their biggest town.
const clean = (n) =>
  n
    .replace(/^(Province of|Provincia de|Provincia di|Provincia del|Departamento de|Departamento del|Distrito de) /i, '')
    .replace(/ (Province|Prefecture|Governorate)$/i, '')
    .trim();
const townKey = new Set(towns.map((t) => `${t.cc}|${t.a1}|${t.name.toLowerCase()}`));
const regions = [];
for (const u of units.values()) {
  const name = clean(u.name);
  if (!name || townKey.has(`${u.cc}|${u.a1}|${name.toLowerCase()}`)) continue;
  regions.push({ name, ascii: '', cc: u.cc, a1: u.a1, region: u.isA1 ? '' : admin1.get(u.a1) || '', lat: u.best.lat, lon: u.best.lon, pop: u.pop, area: true });
}

// 5. Write the compact file: region names and countries are listed once and referred to by number.
const all = towns.concat(regions).sort((a, b) => b.pop - a.pop);
const regionIdx = new Map();
const regionList = [''];
const ri = (n) => {
  if (!n) return 0;
  if (!regionIdx.has(n)) regionIdx.set(n, regionList.push(n) - 1);
  return regionIdx.get(n);
};
const plain = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
// Rows are sorted biggest first, so a row's position is its rank and no population is stored.
// Latitude and longitude are stored in hundredths of a degree (about 1 km).
const places = all.map((p) => {
  const row = [p.name, ri(p.region), p.cc, Math.round(p.lat * 100), Math.round(p.lon * 100)];
  const asc = p.ascii && p.ascii !== p.name && p.ascii !== plain(p.name) ? p.ascii : '';
  if (asc || p.area) row.push(asc);
  if (p.area) row.push(1);
  return row;
});
const ccUsed = [...new Set(all.map((p) => p.cc))].sort();
const out = {
  source: 'GeoNames cities1000 and admin codes (CC BY 4.0, geonames.org)',
  version: 2,
  fields: ['name', 'region (index into regions)', 'cc', 'lat × 100', 'lon × 100', 'ascii name if different', '1 = a province or region'],
  countries: Object.fromEntries(ccUsed.map((cc) => [cc, nameOf(cc)])),
  regions: regionList,
  places,
};
fs.writeFileSync(oldPlacesPath, JSON.stringify(out));
console.log(`${towns.length} towns, ${regions.length} regions, ${(fs.statSync(oldPlacesPath).size / 1e6).toFixed(1)} MB`);
