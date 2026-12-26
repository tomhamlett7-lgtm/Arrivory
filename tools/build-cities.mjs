// Rebuilds cities.json: the places that count towards each country's completion.
// Popular countries use the hand-picked list in city-picks.txt, with positions from GeoNames (CC BY 4.0).
// Every other country gets its capital and largest cities from Natural Earth (public domain).
// Run: npm i all-the-cities && node tools/build-cities.mjs populated-places.geojson
// The file is ne_10m_populated_places_simple.geojson from github.com/nvkelso/natural-earth-vector.
// Format: { "ES": [["Madrid", 40.42, -3.7], ...] }. People's ticks are saved by name, so don't rename a place.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { CONTINENTS, kmBetween } from '../logic.js';
const all = createRequire(process.cwd() + '/')('all-the-cities');
const MOST = 10;
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
const place = (name, lat, lon) => [name, +lat.toFixed(2), +lon.toFixed(2)];
const byCode = {};
for (const c of all) (byCode[c.country] ||= []).push(c);
const out = {};

for (const line of readFileSync(new URL('city-picks.txt', import.meta.url), 'utf8').split('\n')) {
  if (!line || line[0] === '#') continue;
  const code = line.slice(0, 2);
  out[code] = line.slice(3).split(/,(?! ?-?\d)/).map(text => {
    const [name, spot] = text.trim().split('@');
    if (spot) return place(name, ...spot.split(',').map(Number));
    const [shown, look = shown] = name.split('=');
    const same = byCode[code].filter(c => plain(c.name) === plain(look) || c.altName && plain(c.altName) === plain(look)).sort((a, b) => b.population - a.population);
    if (!same.length) throw new Error(`${code}: no match for ${look}`);
    if (same[1]) console.log(code, shown, same.slice(0, 3).map(c => `${c.population} at ${c.loc.coordinates.map(n => n.toFixed(2)).reverse()}`).join(' | '));
    return place(shown, ...same[0].loc.coordinates.toReversed());
  });
}

// Two towns that Natural Earth puts in the wrong country.
const WRONG = ['SN Kaédi', 'AZ Kapan'];
const odd = { 'Northern Cyprus': 'CY', Kosovo: 'XK', Somaliland: 'SO' }, towns = {};
for (const { properties: p } of JSON.parse(readFileSync(process.argv[2])).features) (towns[odd[p.adm0name] || p.iso_a2] ||= []).push(p);
for (const code in towns) {
  if (out[code] || !/^[A-Z]{2}$/.test(code)) continue;
  const list = out[code] = [];
  for (const t of towns[code].sort((a, b) => b.adm0cap - a.adm0cap || b.pop_max - a.pop_max)) {
    if (WRONG.includes(`${code} ${t.name}`) || list.some(c => c[0] === t.name)) continue;
    if (list.length < MOST && !list.some(c => kmBetween(c[1], c[2], t.latitude, t.longitude) < 12)) list.push(place(t.name.replace(/\u200e/g, '').replace(/\s+/g, ' ').trim(), t.latitude, t.longitude));
  }
}
console.log('No places:', Object.values(CONTINENTS).flat().filter(c => !out[c]).join(' ') || 'none');
writeFileSync('cities.json', JSON.stringify(out));
console.log(Object.keys(out).length, 'countries,', Object.values(out).flat().length, 'places');
