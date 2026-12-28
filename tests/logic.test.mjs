// Run with: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as L from '../logic.js';
import * as B from '../backup.js';
import { pagesOf, makePdf } from '../book.js';

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();
const rings = L.readBorders(JSON.parse(readFileSync(new URL('../borders.json', import.meta.url))));

const H = 3600000;
const trip = landedAt => ({ id: 't', code: 'ES', landedAt, endedAt: null, demo: false });

test('landing abroad starts a trip, home ends it', () => {
  const s = L.newState('GB');
  assert.equal(L.arrive(s, 'GB', at(2026, 1, 1), 'a'), null);
  assert.equal(L.arrive(s, 'ES', at(2026, 2, 1), 'b').landedAt, at(2026, 2, 1));
  assert.equal(L.arrive(s, 'ES', at(2026, 2, 2), 'c'), null);
  L.arrive(s, 'GB', at(2026, 2, 5), 'd');
  assert.equal(L.activeTrip(s), null);
  assert.equal(L.arrive(s, 'ES', at(2026, 8, 1), 'e').id, 'e');
  assert.equal(s.trips.length, 2);
});

test('a border hop within a day carries on the same trip', () => {
  const s = L.newState('GB');
  L.arrive(s, 'FR', at(2026, 2, 4, 9), 'a');
  L.arrive(s, 'CH', at(2026, 2, 4, 13), 'b');
  assert.equal(L.arrive(s, 'FR', at(2026, 2, 4, 18), 'c').id, 'a');
  assert.equal(L.activeTrip(s).landedAt, at(2026, 2, 4, 9));
});

test('the window opens at landing, lasts 16 hours and repeats daily', () => {
  const t = trip(at(2026, 7, 10, 14));
  assert.deepEqual(L.windowAt(t, t.landedAt), { day: 1, opens: at(2026, 7, 10, 14), closes: at(2026, 7, 11, 6), open: true, next: at(2026, 7, 11, 14) });
  assert.equal(L.windowAt(t, t.landedAt + 16 * H - 1).open, true);
  assert.equal(L.windowAt(t, t.landedAt + 16 * H).open, false);
  assert.equal(L.windowAt(t, t.landedAt + 24 * H - 1).day, 1);
  assert.equal(L.windowAt(t, t.landedAt + 24 * H).day, 2);
  assert.equal(L.windowAt(t, at(2026, 7, 14, 15)).day, 5);
});

test('the window keeps its clock time when the clocks change', () => {
  const t = trip(at(2026, 3, 27, 10));
  for (const d of [28, 29, 30]) assert.equal(L.windowAt(t, at(2026, 3, d, 11)).opens, at(2026, 3, d, 10));
  const u = trip(at(2026, 10, 23, 10));
  for (const d of [24, 25, 26]) assert.equal(L.windowAt(u, at(2026, 10, d, 11)).opens, at(2026, 10, d, 10));
});

test('skipping ahead moves the demo on without touching real trips', () => {
  const s = L.newState('GB'), now = at(2026, 5, 5);
  const real = L.arrive(s, 'FR', now, 'r'), demo = L.startDemo(s, 'JP', now, 'd');
  const photos = [{ id: 'p', tripId: 'd', at: now }];
  assert.equal(L.activeTrip(s), demo);
  L.skipAhead(demo, photos, 24);
  assert.equal(L.windowAt(demo, now).day, 2);
  assert.ok(L.photoOnDay(demo, photos, 1));
  assert.equal(L.photoOnDay(demo, photos, 2), null);
  assert.equal(real.landedAt, now);
  assert.equal(s.current, 'FR');
});

test('groups the year by country and remembers the picked photo', () => {
  const p = (id, code, when) => ({ id, code, at: when });
  const list = [p('1', 'IT', at(2026, 5, 1)), p('2', 'ES', at(2026, 2, 1)), p('3', 'ES', at(2026, 9, 1)), p('4', 'FR', at(2025, 12, 31, 23))];
  const y = L.yearsOf(list, { '2026-ES': '3' });
  assert.deepEqual(y.map(x => x.year), [2026, 2025]);
  assert.deepEqual(y[0].countries.map(c => c.code + c.cover.id), ['ES3', 'IT1']);
  assert.equal(L.daysUntilOpen(2026, at(2026, 12, 26, 18)), 5);
  assert.equal(L.daysUntilOpen(2026, at(2026, 12, 31, 0)), 0);
  assert.equal(L.daysUntilOpen(2025, at(2026, 3, 1)), 0);
  assert.deepEqual([1, 5, 12].map(n => L.formatsFor(n)[0]), ['postcard', 'grid', 'carousel']);
});

test('world completion counts home, trips and added countries once, out of 195', () => {
  const s = L.newState('GB');
  L.arrive(s, 'ES', at(2026, 1, 1), 'a');
  s.visited = ['ES', 'JP', 'GI'];
  const c = L.completion(s);
  assert.equal(c.total, 195);
  assert.equal(new Set(Object.values(L.CONTINENTS).flat()).size, 195);
  assert.equal(c.have, 3);
  assert.deepEqual(c.territories, ['GI']);
  assert.equal(c.continents.find(x => x.name === 'Europe').have, 2);
});

test('keeps photos and prompts saved by the first version', () => {
  const photos = [{ id: 'x', code: 'ES', at: at(2026, 2, 2), arrived: at(2026, 2, 1), sample: false }];
  const s = L.upgrade({ home: 'IE', current: 'JP', locationOn: true, waiting: [{ id: 'w', code: 'JP', at: at(2026, 3, 1), pretend: false }] }, photos);
  assert.equal(s.home, 'IE');
  assert.equal(L.activeTrip(s).code, 'JP');
  assert.equal(L.yearsOf(photos)[0].countries[0].code, 'ES');
  assert.equal(L.photoOnDay(s.trips[0], photos, 2).id, 'x');
  assert.equal(L.upgrade(s, photos), s);
});

test('finds the right country, including islands, borders and tiny states', () => {
  const places = {
    'Manchester GB': [53.48, -2.24], 'Belfast GB': [54.6, -5.93], 'Dublin IE': [53.35, -6.26], 'Heathrow GB': [51.47, -0.45],
    'Barcelona airport ES': [41.297, 2.083], 'Palma ES': [39.57, 2.65], 'Tenerife ES': [28.05, -16.57], 'Nice airport FR': [43.66, 7.215],
    'Geneva CH': [46.2, 6.15], 'Lisbon PT': [38.72, -9.14], 'Madeira PT': [32.65, -16.91], 'Venice airport IT': [45.505, 12.35],
    'Copenhagen DK': [55.68, 12.57], 'Malmo SE': [55.6, 13.0], 'Santorini GR': [36.4, 25.43], 'Malta MT': [35.9, 14.51],
    'Singapore SG': [1.35, 103.82], 'Hong Kong HK': [22.31, 113.92], 'Dubai AE': [25.25, 55.36], 'Bali ID': [-8.75, 115.17],
    'New York US': [40.64, -73.78], 'Tokyo JP': [35.55, 139.78], 'Sydney AU': [-33.95, 151.18], 'Maseru LS': [-29.31, 27.48],
    'Rome IT': [41.9, 12.6], 'Suva FJ': [-18.14, 178.44], 'Reykjavik IS': [63.98, -22.6], 'Maldives MV': [4.19, 73.53],
    'Monaco MC': [43.738, 7.424], 'Marrakesh MA': [31.63, -8.0], 'Antalya TR': [36.9, 30.8], 'Phuket TH': [8.11, 98.31]
  };
  const wrong = Object.entries(places).map(([n, [a, b]]) => [n, L.countryAt(rings, a, b)]).filter(([n, c]) => !n.endsWith(' ' + c));
  assert.deepEqual(wrong, []);
  assert.equal(L.countryAt(rings, 45, -35), null);
});

test('time left and flags', () => {
  assert.equal(L.timeLeft(9 * H + 60000 * 5), '9h 5m');
  assert.equal(L.timeLeft(59000), '1m');
  assert.equal(L.flag('ES'), '🇪🇸');
});

const load = path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url)));
const regions = load('regions.json'), shapes = load('region-shapes.json');
const regionAt = (code, lat, lon) => L.countryAt(L.readBorders(shapes[code].shapes, shapes[code].per), lat, lon);

test('version.json matches the app', () => {
  assert.equal(load('version.json').version, readFileSync(new URL('../app.js', import.meta.url), 'utf8').match(/VERSION = '(.+?)'/)[1]);
});

test('Russia and Fiji crossing the 180 line do not swallow other countries', () => {
  for (const [lat, lon, code] of [[65.68, -18.09, 'IS'], [66.5, 25.72, 'FI'], [67.28, 14.41, 'NO'], [-16.5, -68.15, 'BO'], [66.2, -175, 'RU'], [68, 178, 'RU'], [55.75, 37.6, 'RU'], [-16.8, 179.9, 'FJ'], [-18.14, 178.44, 'FJ']]) {
    assert.equal(L.countryAt(rings, lat, lon), code, `${lat},${lon}`);
  }
});

test('region names match their outlines, with none twice', () => {
  for (const code in regions) {
    assert.deepEqual(Object.keys(shapes[code].shapes), regions[code], code);
    assert.equal(new Set(regions[code]).size, regions[code].length, code);
  }
});

test('positions land in the right region', () => {
  for (const [code, lat, lon, name] of [['ES', 41.39, 2.17, 'Catalonia'], ['ES', 28.12, -15.43, 'Canary Islands'], ['GB', 53.48, -2.24, 'Greater Manchester'], ['GB', 57.48, -4.22, 'Highlands and Skye'], ['GB', 51.48, -3.18, 'Cardiff and the Vale'], ['GB', 53.39, -3.03, 'Merseyside (Liverpool)'], ['GB', 50.26, -5.05, 'Cornwall and Scilly'], ['GB', 54.6, -3.13, 'Cumbria (Lake District)'], ['GB', 54.6, -5.93, 'Belfast'], ['GB', 53.58, -2.43, 'Greater Manchester'], ['GB', 53.07, -4.08, 'Gwynedd (Snowdonia)'], ['GB', 51.45, -2.59, 'Bristol'], ['GB', 55.95, -3.19, 'Edinburgh and the Lothians'], ['GB', 51.18, -1.83, 'Wiltshire (Stonehenge)'], ['MT', 35.9, 14.514, 'South and Valletta'], ['MT', 36.04, 14.24, 'Gozo and Comino'], ['US', 21.31, -157.86, 'Hawaii'], ['TH', 7.88, 98.39, 'Southern Thailand'], ['FJ', -17.8, 177.42, 'Western'], ['JP', 35.01, 135.77, 'Kansai'], ['PT', 32.65, -16.91, 'Madeira']]) {
    assert.equal(regionAt(code, lat, lon), name, `${code} ${lat},${lon}`);
  }
});

test('regions are ticked and counted per country, and leave the world score alone', () => {
  const s = L.newState('GB'), before = L.completion(s).percent;
  assert.equal(L.reachRegion(s, 'GB', 'Kent'), true);
  assert.equal(L.reachRegion(s, 'GB', 'Kent'), false);
  assert.deepEqual(L.regionProgress(s, 'GB', regions.GB), { have: 1, total: 79, percent: 1 });
  L.setRegion(s, 'GB', 'Kent', false);
  assert.equal(L.reachRegion(s, 'GB', 'Kent'), false, 'a region you untick stays unticked');
  assert.equal(L.regionProgress(s, 'GB', regions.GB).have, 0);
  assert.equal(L.regionProgress(s, 'VA', undefined).total, 0);
  assert.equal(L.completion(s).percent, before);
});

test('cities ticked before carry over to their region', () => {
  const moves = load('city-regions.json');
  for (const code in moves) for (const city in moves[code]) assert.ok(regions[code].includes(moves[code][city]), `${code} ${city}`);
  const s = { ...L.newState('GB'), cities: { ES: { Madrid: 1, Granada: 1, 'Málaga': 1, Bilbao: 0 }, XX: { Nowhere: 1 } } };
  L.citiesToRegions(s, moves);
  assert.deepEqual(s.regions, { ES: { Madrid: 1, Andalusia: 1 } });
  assert.equal(s.cities, undefined);
});

const headings = load('region-headings.json');

test('headings hold every region of their country exactly once', () => {
  for (const code in headings) assert.deepEqual(Object.values(headings[code]).flat().sort(), [...regions[code]].sort(), code);
});

test('ticks for regions that were split up are kept until the parts are chosen', () => {
  const s = { ...L.newState('GB'), regions: { GB: { Scotland: 1, London: 1, 'North West': 1, Wales: 0 }, ES: { Madrid: 1 } } };
  assert.equal(L.splitRegions(s, regions, headings), true);
  assert.deepEqual(s.regions, { GB: { London: 1 }, ES: { Madrid: 1 } });
  assert.deepEqual(s.split, { GB: ['Scotland', 'North West'] });
  assert.equal(L.splitRegions(s, regions, headings), false);
  assert.equal(L.settleSplit(s, 'GB', headings), false);
  L.setRegion(s, 'GB', 'Fife (St Andrews)', true);
  assert.equal(L.settleSplit(s, 'GB', headings), true);
  assert.deepEqual(s.split.GB, ['North West']);
  L.settleSplit(s, 'GB', headings, 'North West');
  assert.equal(s.split.GB, undefined);
  assert.equal(L.settleSplit(s, 'ES', headings), false);
});

const bytes = (...n) => new Uint8Array(n).buffer;
const real = () => ({
  state: { ...L.newState('IE'), visited: ['FR'], regions: { ES: { Madrid: 1 } }, covers: { '2026-ES': 'p1' },
    trips: [{ id: 't1', code: 'ES', landedAt: 1000, endedAt: null, demo: false }, { id: 't2', code: 'JP', landedAt: 2000, endedAt: null, demo: true }] },
  photos: [{ id: 'p1', tripId: 't1', code: 'ES', at: 1500, caption: 'Olé ☀️', photo: bytes(1, 2, 3), selfie: bytes(9), sample: false }, { id: 'p2', tripId: 't2', code: 'JP', at: 2500, caption: '', photo: bytes(4), selfie: null, sample: true }],
});
const packed = ({ state, photos }) => new Blob(B.packBackup(state, photos));

test('a backup restores real trips and photos onto a new phone, without practice trips', async () => {
  const from = real(), to = L.newState('GB');
  const { state, photos } = B.mergeBackup(to, [], await B.readBackup(packed(from)));
  assert.equal(state.home, 'IE');
  assert.equal(state.current, 'ES');
  assert.deepEqual(state.trips.map(t => t.id), ['t1']);
  assert.deepEqual(state.visited, ['FR']);
  assert.deepEqual(state.regions, { ES: { Madrid: 1 } });
  assert.deepEqual(photos, [from.photos[0]]);
});

test('restoring adds to what is there and never doubles or replaces it', async () => {
  const from = real(), b = await B.readBackup(packed(from));
  const again = B.mergeBackup(from.state, from.photos, b);
  assert.equal(again.photos.length, 0);
  assert.equal(again.state.trips.length, 2);
  const here = { ...L.newState('GB'), current: 'PT', visited: ['US'], regions: { ES: { Madrid: 0 } }, trips: [{ id: 'x', code: 'PT', landedAt: 5000, endedAt: null, demo: false }] };
  const { state } = B.mergeBackup(here, [], b);
  assert.equal(state.home, 'GB');
  assert.equal(state.current, 'PT');
  assert.deepEqual(state.trips.filter(t => !t.endedAt).map(t => t.id), ['x']);
  assert.equal(state.regions.ES.Madrid, 0);
  assert.deepEqual(state.visited, ['US', 'FR']);
});

test('damaged or made-up backup files are refused', async () => {
  const good = packed(real());
  await assert.rejects(B.readBackup(new Blob(['hello'])), /isn't an Arrivory backup/);
  await assert.rejects(B.readBackup(good.slice(0, good.size - 2)), /damaged/);
  for (const change of [f => { f.state.trips[0].code = '"><b'; }, f => { f.state.trips[0].landedAt = 'x'; }, f => { f.photos[0].id = '<img>'; }, f => { f.state.home = null; }]) {
    const f = real(); change(f);
    await assert.rejects(B.readBackup(packed(f)), /damaged/);
  }
});

test('each trip with photos gets its own recap, newest first', () => {
  const day = (m, d, y = 2027) => new Date(y, m - 1, d, 12).getTime();
  const trips = [['a', 'ES', day(3, 1)], ['b', 'FR', day(5, 1)], ['c', 'ES', day(8, 1)], ['d', 'ES', day(12, 30, 2028)], ['e', 'IT', day(9, 1)]].map(([id, code, landedAt]) => ({ id, code, landedAt }));
  const photos = [['2', 'a', day(3, 2)], ['1', 'a', day(3, 1)], ['3', 'b', day(5, 1)], ['4', 'c', day(8, 1)], ['5', 'd', day(1, 2, 2029)]].map(([id, tripId, at]) => ({ id, tripId, at }));
  const list = L.tripsOf(trips, photos);
  assert.deepEqual(list.map(t => t.trip.id), ['d', 'c', 'b', 'a']);
  assert.deepEqual(list.at(-1).photos.map(p => p.id), ['1', '2']);
  assert.deepEqual(list.map(t => t.again), [false, true, false, true]);
  assert.equal(list[0].year, 2028);
});

test('books have an even number of inside pages, 20 or more, with pairs facing each other', () => {
  const photo = {};
  for (const isTrip of [true, false]) for (const sizes of [[1], [5], [12], [1, 2, 3], [40, 1]]) {
    const pages = pagesOf({ isTrip, places: sizes.map(n => ({ photos: Array(n).fill(photo) })) }), inside = pages.length - 2;
    assert.ok(inside >= 20 && inside % 2 === 0, `${isTrip} ${sizes}: ${inside}`);
    assert.equal(pages[0].kind, 'front'); assert.equal(pages.at(-1).kind, 'back');
    assert.equal(pages.filter(p => p.kind === 'photo').length, sizes.reduce((a, b) => a + b));
    // An even inside page is on the left.
    pages.forEach((p, i) => { if (['map', 'words'].includes(p.kind)) assert.equal(i % 2, 0, p.kind); });
  }
});

test('the PDF points at every object correctly', async () => {
  const jpeg = new Uint8Array([255, 216, 0, 200, 255, 217]).buffer;
  const pdf = Buffer.from(await new Blob(makePdf([{ jpeg, w: 2, h: 3 }, { jpeg, w: 2, h: 3 }])).arrayBuffer()).toString('latin1');
  const table = +pdf.match(/startxref\n(\d+)/)[1];
  assert.equal(pdf.slice(table, table + 4), 'xref');
  [...pdf.slice(table).matchAll(/(\d{10}) 00000 n/g)].forEach(([, at], i) => assert.ok(pdf.slice(+at).startsWith(`${i + 1} 0 obj`)));
  assert.match(pdf, /\/Count 2/);
});
