// Rebuilds the regions from Natural Earth data (public domain).
// Run: npm i topojson-server topojson-client topojson-simplify && node tools/build-regions.mjs ne_10m_admin_1_states_provinces.geojson
// The file comes from github.com/nvkelso/natural-earth-vector. Edit region-groups.mjs to change which areas count.
// Writes regions.json { "ES": ["Andalusia", ...] } and region-shapes.json { "ES": { per, shapes } }. The shapes use the same format as
// borders.json, in whole steps of 1/per of a degree. Small countries use finer steps.
// region-headings.json { "GB": { "Scotland": [...] } } sorts long lists under headings.
// People's ticks are saved by name, so don't rename a region. If you split one, make its old name a heading and the app
// asks people which parts they've been to.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { CONTINENTS, TERRITORIES } from '../logic.js';
import { GROUPED, BY_HAND, RENAME } from './region-groups.mjs';
const load = createRequire(process.cwd() + '/');
const { topology } = load('topojson-server'), { merge } = load('topojson-client'), { presimplify, simplify } = load('topojson-simplify');

const MISNAMED = { 'GB-WRL': 'Wirral' }; // Natural Earth calls it Halton, which is a different place
const byCode = {}, odd = { 'Northern Cyprus': 'CY', Somaliland: 'SO' };
for (const f of JSON.parse(readFileSync(process.argv[2])).features) {
  const p = f.properties, crimea = /Crimea|Sevastopol/.test(p.name_en);
  const code = crimea ? 'UA' : odd[p.admin] || p.iso_a2;
  if (!/^[A-Z]{2}$/.test(code)) continue;
  (byCode[code] ||= []).push({ f, name: MISNAMED[p.iso_3166_2] ?? (p.name === 'District of Columbia' ? p.name : p.name_en || p.name), region: p.region, at: [p.longitude, p.latitude] });
}

const shorter = s => s.replace(/^(Emirate|Canton|Province|Governorate|Municipality|Republic) of /, '').replace(/ (Province|Prefecture|County|Governorate|Region|Department|Municipality|Voivodeship|Oblast|Canton|State|Zone|Quarter|Parish|City|Regional Corporation|Community Development Council)$/, '');
const problems = [], headings = {};
// Countries with small regions keep finer outlines than their size would give them.
const FINE = { GB: 0.0002 };

/** Region name for each area of a country. An area can also move to another country's list. */
function sort(code, areas) {
  const out = [], add = (a, name, to = code) => out.push({ ...a, name, to });
  if (BY_HAND[code]) {
    const home = {}; let rest = null;
    let heading = null;
    for (const line of BY_HAND[code].split('\n')) {
      if (line[0] === '#') { ((headings[code] ||= {})[heading = line.slice(2)]) = []; continue; }
      const [name, list] = line.split(': ');
      if (heading) headings[code][heading].push(name);
      if (list === '*') rest = name; else for (const a of list.split(', ')) home[a] = name;
    }
    for (const a of areas) if (home[a.name] || rest) add(a, home[a.name] || rest); else problems.push(`${code}: ${a.name} left out`);
    for (const n in home) if (!areas.some(a => a.name === n)) problems.push(`${code}: nothing called ${n}`);
  } else if (GROUPED[code]) {
    const { name = {}, move = {}, own = {} } = GROUPED[code], known = areas.filter(a => a.region);
    for (const a of areas) {
      if (move[a.name]) { add(a, move[a.name]); continue; }
      let region = a.region;
      if (!region) {
        region = known.toSorted((x, y) => Math.hypot(x.at[0] - a.at[0], x.at[1] - a.at[1]) - Math.hypot(y.at[0] - a.at[0], y.at[1] - a.at[1]))[0].region;
        problems.push(`${code}: ${a.name} joined ${name[region] ?? region}, its nearest`);
      }
      own[region] ? add(a, region, own[region]) : add(a, name[region] ?? region);
    }
  } else for (const a of areas) {
    const to = RENAME[code]?.[a.name];
    if (to === null || !a.name) continue;
    to?.[0] === '>' ? add(a, a.name, to.slice(1)) : add(a, to ?? shorter(a.name));
  }
  return out;
}

const wanted = new Set([...Object.values(CONTINENTS).flat(), ...TERRITORIES]);
const sorted = {};
for (const code in byCode) for (const a of sort(code, byCode[code])) (sorted[a.to] ||= []).push(a);

let per = 100;
const flatten = ring => {
  const flat = []; let px = 0, py = 0;
  for (const [lon, lat] of ring) {
    const x = Math.round(lon * per), y = Math.round(lat * per);
    if (flat.length && x === px && y === py) continue;
    flat.push(x - px, y - py); px = x; py = y;
  }
  return flat;
};
const size = ring => Math.abs(ring.reduce((n, [x, y], i) => { const [a, b] = ring[(i + 1) % ring.length]; return n + x * b - a * y; }, 0) / 2);

const names = {}, outlines = {};
for (const [code, areas] of Object.entries(sorted)) {
  const list = [...new Set(areas.map(a => a.name))].sort((a, b) => a.localeCompare(b, 'en-GB'));
  if (list.length < 2 || !wanted.has(code)) continue;
  // Areas share their edges, so simplifying them together leaves no gaps. Bigger countries lose finer detail.
  let topo = topology({ all: { type: 'FeatureCollection', features: areas.map(a => a.f) } });
  const all = areas.reduce((n, a) => n + (a.f.geometry.type === 'Polygon' ? [a.f.geometry.coordinates] : a.f.geometry.coordinates).reduce((m, p) => m + size(p[0]), 0), 0); // in square degrees
  topo = simplify(presimplify(topo), FINE[code] ?? Math.min(0.012, Math.max(0.00002, all * 0.00008)));
  const out = {};
  per = all < 12 || FINE[code] ? 1000 : 100;
  for (const name of list) {
    const shapes = topo.objects.all.geometries.filter((g, i) => areas[i].name === name);
    const polys = merge(topo, shapes).coordinates.sort((a, b) => size(b[0]) - size(a[0]));
    const big = size(polys[0]?.[0] ?? []);
    out[name] = polys.filter((p, i) => i === 0 || size(p[0]) > Math.min(big * 0.002, 0.004)).flat().map(flatten).filter(r => r.length >= 6);
    if (!out[name].length) {
      // Too small to survive: keep a small square so it can still be found and marked.
      const [x, y] = areas.find(a => a.name === name).at, d = 0.02;
      out[name] = [flatten([[x - d, y - d], [x + d, y - d], [x + d, y + d], [x - d, y + d]])];
    }
  }
  names[code] = list;
  outlines[code] = { per, shapes: out };
}
writeFileSync('regions.json', JSON.stringify(names));
writeFileSync('region-headings.json', JSON.stringify(headings));
writeFileSync('region-shapes.json', JSON.stringify(outlines));
console.log(problems.join('\n'));
console.log(Object.keys(names).length, 'countries,', Object.values(names).flat().length, 'regions');
for (const code in RENAME) for (const n in RENAME[code]) if (RENAME[code][n] && !byCode[code].some(a => a.name === n)) console.log(`${code}: nothing called ${n}`);
