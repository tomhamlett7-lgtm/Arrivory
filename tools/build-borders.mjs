// Rebuilds borders.json from Natural Earth data (public domain).
// Run: npm i world-atlas topojson-client world-countries && node tools/build-borders.mjs
// Format: { "ES": [ring, ...] }, each ring a flat list of whole numbers in hundredths of a degree:
// first longitude and latitude, then the change to each next point.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const load = createRequire(process.cwd() + '/');
const { feature } = load('topojson-client');
const topo = JSON.parse(readFileSync(load.resolve('world-atlas/countries-50m.json')));
const byNumber = Object.fromEntries(load('world-countries').map(c => [c.ccn3, c.cca2]));
const byName = { Kosovo: 'XK', 'N. Cyprus': 'CY', Somaliland: 'SO' };
const out = {};
for (const f of feature(topo, topo.objects.countries).features) {
  const code = byNumber[f.id] || byName[f.properties.name];
  if (!code) { console.log('Left out:', f.properties.name); continue; }
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  for (const ring of polys.flat()) {
    const flat = []; let px = 0, py = 0;
    for (const [lon, lat] of ring) {
      const x = Math.round(lon * 100), y = Math.round(lat * 100);
      if (flat.length && x === px && y === py) continue;
      flat.push(x - px, y - py); px = x; py = y;
    }
    if (flat.length >= 6) (out[code] ||= []).push(flat);
  }
}
writeFileSync('borders.json', JSON.stringify(out));
console.log(Object.keys(out).length, 'countries');
