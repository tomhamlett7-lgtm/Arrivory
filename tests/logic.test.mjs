// Run with: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as L from '../logic.js';
import * as B from '../backup.js';
import { takenAt, placeIn } from '../uploads.js';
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

test('books have an even number of inside pages, 20 or more, and each day opens once', () => {
  for (const isTrip of [true, false]) for (const sizes of [[1], [5], [12], [1, 2, 3], [40, 1]]) {
    const days = sizes.map((n, d) => ({ date: `d${d}`, photos: Array.from({ length: n }, (_, i) => ({ caption: `${d}.${i}`, selfie: i === 1 ? 's' : null })) }));
    const pages = pagesOf({ isTrip, places: [{ days }] }), inside = pages.length - 2, photos = pages.filter(p => p.kind === 'photo');
    assert.ok(inside >= 20 && inside % 2 === 0, `${isTrip} ${sizes}: ${inside}`);
    assert.equal(pages[0].kind, 'front'); assert.equal(pages.at(-1).kind, 'back');
    assert.deepEqual(photos.map(p => p.photo), days.flatMap(d => d.photos));
    assert.equal(pages.filter(p => p.kind === 'day').length, isTrip ? sizes.length : 0);
    if (!isTrip) assert.equal(photos.filter(p => p.date).length, sizes.length);
    // Every caption and selfie is printed once.
    if (isTrip) pages.forEach((p, i) => { if (p.kind === 'day') { const one = p.day.photos.length === 1; assert.equal(p.day.caption, one ? p.day.photos[0].caption : ''); assert.equal(!!p.day.selfie, !one); assert.equal(pages[i + 1].caption, one ? '' : p.day.photos[0].caption); } });
  }
});

test('photos are put into the days of a trip', () => {
  const t = { id: 't', landedAt: at(2026, 7, 4, 18) }, p = (id, when, more) => ({ id, tripId: 't', at: when, extra: true, ...more });
  const list = L.sectionsOf(t, [p('late', at(2026, 7, 9, 10), { undated: true }), p('c', at(2026, 7, 7, 9)), p('b', at(2026, 7, 5, 9)), p('timed', at(2026, 7, 5, 1), { extra: false }), p('a', at(2026, 7, 4, 20)), p('before', at(2026, 7, 4, 2))]);
  assert.deepEqual(list.map(s => [s.day, s.photos.map(x => x.id)]), [[1, ['before', 'a', 'timed']], [2, ['b']], [4, ['c']], [null, ['late']]]);
  assert.equal(new Date(list[2].at).getDate(), 7);
});

test('the PDF points at every object correctly', async () => {
  const jpeg = new Uint8Array([255, 216, 0, 200, 255, 217]).buffer;
  const pdf = Buffer.from(await new Blob(makePdf([{ jpeg, w: 2, h: 3 }, { jpeg, w: 2, h: 3 }])).arrayBuffer()).toString('latin1');
  const table = +pdf.match(/startxref\n(\d+)/)[1];
  assert.equal(pdf.slice(table, table + 4), 'xref');
  [...pdf.slice(table).matchAll(/(\d{10}) 00000 n/g)].forEach(([, at], i) => assert.ok(pdf.slice(+at).startsWith(`${i + 1} 0 obj`)));
  assert.match(pdf, /\/Count 2/);
});

/** The start of a photo file, with a date and maybe a time zone hidden in it the way a camera does. */
function photoFile(date, zone, little) {
  const v = new DataView(new ArrayBuffer(400)), put = (at, s) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0))), T = 26;
  put(0, '\xff\xd8\xff\xe1'); put(20, 'Exif\0\0'); put(T, little ? 'II' : 'MM');
  const n16 = (at, n) => v.setUint16(T + at, n, little), n32 = (at, n) => v.setUint32(T + at, n, little);
  const entry = (at, tag, type, size, value) => { n16(at, tag); n16(at + 2, type); n32(at + 4, size); n32(at + 8, value); };
  n16(2, 42); n32(4, 8); n16(8, 1); entry(10, 0x8769, 4, 1, 40);
  n16(40, zone ? 2 : 1); entry(42, 0x9003, 2, 20, 100); put(T + 100, date);
  if (zone) { entry(54, 0x9011, 2, 7, 140); put(T + 140, zone); }
  return v.buffer;
}

test('finds when a photo was taken', () => {
  for (const little of [true, false]) {
    assert.equal(takenAt(photoFile('2027:03:02 18:30:05', '+09:00', little)), Date.UTC(2027, 2, 2, 9, 30, 5));
    assert.equal(takenAt(photoFile('2027:03:02 18:30:05', '', little)), new Date(2027, 2, 2, 18, 30, 5).getTime());
  }
  assert.equal(takenAt(photoFile('2027:03:02 18:30:05', '+09:00', true), true), new Date(2027, 2, 2, 18, 30, 5).getTime());
  assert.equal(takenAt(photoFile('0000:00:00 00:00:00', '', true)), null);
  assert.equal(takenAt(photoFile('2027:03:02 18:30:05', '', true).slice(0, 90)), null);
  assert.equal(takenAt(new ArrayBuffer(5)), null);
});

test('added photos go on the right day, or at the end if their date is no help', () => {
  const H = 36e5, trip = { landedAt: 1000 * H, endedAt: 1100 * H }, now = 2000 * H;
  assert.deepEqual(placeIn(trip, 1030 * H, now, now), { at: 1030 * H });
  assert.deepEqual(placeIn(trip, 990 * H, now, now), { at: 990 * H }); // taken on the way there
  assert.deepEqual(placeIn(trip, 500 * H, 1030 * H, now), { at: 1100 * H, undated: true });
  assert.deepEqual(placeIn(trip, null, 1030 * H, now), { at: 1030 * H });
  assert.deepEqual(placeIn(trip, null, now, now), { at: 1100 * H, undated: true });
  assert.deepEqual(placeIn({ landedAt: 1000 * H, endedAt: null }, null, now, now), { at: now, undated: true });
});

test('an added photo never counts as the timed daily one', () => {
  const t = { id: 't', landedAt: 1000 }, extra = { id: 'e', tripId: 't', at: 2000, extra: true }, daily = { id: 'd', tripId: 't', at: 3000 };
  assert.equal(L.photoOnDay(t, [extra], 1), null);
  assert.equal(L.photoOnDay(t, [extra, daily], 1), daily);
});

test('added photos and your picks survive a backup', async () => {
  const from = real();
  from.state.leftOut = ['e1'];
  from.photos.push({ id: 'e1', tripId: 't1', code: 'ES', at: 1600, caption: 'x', photo: new Blob([bytes(5, 6)]), selfie: null, extra: true, wide: true, source: '9-a', thumb: bytes(7) });
  const { state, photos } = B.mergeBackup(L.newState('GB'), [], await B.readBackup(packed(from))), e = photos[1];
  assert.deepEqual([e.extra, e.wide, e.undated, e.source, e.thumb], [true, true, false, '9-a', undefined]);
  assert.deepEqual([...new Uint8Array(await e.photo.arrayBuffer())], [5, 6]);
  assert.deepEqual(state.leftOut, ['e1']);
  // Picked again since the backup: restoring doesn't undo that.
  assert.deepEqual(B.mergeBackup({ ...from.state, leftOut: [] }, from.photos, await B.readBackup(packed(from))).state.leftOut, []);
});

test('a past trip can be added, and only with sensible dates', () => {
  const now = new Date(2027, 0, 2, 13).getTime(), s = L.newState('GB');
  const add = (...a) => L.addPastTrip(s, ...a, now, 'p' + s.trips.length);
  for (const bad of [['', '2026-08-01', '2026-08-05'], ['GB', '2026-08-01', '2026-08-05'], ['ES', '', ''], ['ES', '2026-08-05', '2026-08-01'], ['ES', '2027-03-01', '2027-03-05']]) assert.ok(add(...bad).problem);
  const spain = add('ES', '2026-08-01', '2026-08-05');
  assert.equal(spain.landedAt, new Date(2026, 7, 1).getTime());
  assert.ok(add('ES', '2026-08-05', '2026-08-09').problem);
  add('IT', '2026-05-01', '2026-05-01');
  assert.deepEqual(s.trips.map(t => t.code), ['IT', 'ES']);
  assert.equal(add('FR', '2027-01-01', '2027-01-02').endedAt, now);
  assert.equal(L.activeTrip(s), null);
});

test('changes to a post are applied without touching the original', () => {
  const post = { title: 'Spain 2026', count: '4 Jul', about: '3 photos', card: ['a', 'b'], items: ['x', 'y', 'z'].map(key => ({ key })) };
  const keys = e => L.editedPost(post, e).items.map(i => i.key).join('');
  assert.equal(keys(), 'xyz');
  assert.equal(keys({ order: ['z', 'x'] }), 'zxy'); // one picked later goes at the end
  assert.equal(keys({ order: ['z', 'x', 'y'], hidden: ['z'] }), 'xy');
  assert.equal(keys({ hidden: ['x', 'y', 'z'] }), 'xyz'); // a post needs a photo
  const d = L.editedPost(post, { title: 'Lads', back: 'navy', labels: false });
  assert.deepEqual([d.title, d.count, d.card, d.look], ['Lads', '4 Jul', ['Lads', 'b'], { back: 'navy', font: undefined, heading: true, labels: false }]);
  assert.equal(post.title, 'Spain 2026');
  const cropped = L.editedPost({ ...post, items: [{ key: 'x', photo: { id: 'p1' } }, { key: 'y', photo: { id: 'p2' } }] }, { crops: { p1: { x: 0, y: 1, z: 2 } } });
  assert.deepEqual(cropped.items.map(i => i.crop), [{ x: 0, y: 1, z: 2 }, undefined]);
  const counted = { ...post, words: n => ({ about: `${n} photos` }) };
  assert.equal(L.editedPost(counted, { hidden: ['x'] }).about, '2 photos');
  assert.equal(L.editedPost(counted, { hidden: ['x'], line: 'Mine' }).about, 'Mine');
});

test('edited posts and book messages survive a backup', async () => {
  const from = real();
  from.state.posts = { t1: { title: 'Lads', back: 'navy', order: ['b', 'a'], hidden: ['a'], font: 'hand', crops: { a: { x: .2, y: 7, z: 9 } }, stickers: { grid: [{ id: 'stamp:ES/Andalucía', on: 'all', x: .5, y: .5, size: .3, turn: 20 }] } } };
  from.state.bookMessages = { t1: 'For Sam' };
  const { state } = B.mergeBackup(L.newState('GB'), [], await B.readBackup(packed(from)));
  assert.deepEqual(state.posts.t1, { title: 'Lads', line: '', back: 'navy', heading: true, labels: true, order: ['b', 'a'], hidden: ['a'], font: 'hand', crops: { a: { x: .2, y: 1, z: 3 } }, stickers: from.state.posts.t1.stickers });
  from.state.posts.t1.stickers.grid[0].x = 'x';
  await assert.rejects(B.readBackup(packed(from)));
  assert.equal(state.bookMessages.t1, 'For Sam');
});

test('a year only counts countries from that year, without home', () => {
  const s = L.newState('GB'), now = at(2027, 1, 2), year = y => [...L.completionIn(s, y, now).visited].sort().join();
  s.visited = ['FR', 'US', 'JM'];
  s.years = { US: [2019, 2026] };
  s.trips = [{ id: 'a', code: 'ES', landedAt: at(2026, 7, 4), endedAt: at(2026, 7, 9) }, { id: 'b', code: 'IT', landedAt: at(2026, 12, 29), endedAt: null }];
  assert.equal(year(2026), 'ES,IT,US');
  assert.equal(year(2027), 'IT'); // still there after New Year
  assert.equal(year(2019), 'US');
  const c = L.completionIn(s, 2026, now);
  assert.deepEqual([c.have, c.total, c.undated, c.first], [3, 195, ['FR', 'JM'], 2019]);
  assert.equal(L.completion(s).have, 6);
  assert.equal(L.completionIn(L.newState('GB'), 2027, now).have, 0);
});

test('years added by hand survive a backup, and join ones already here', async () => {
  const from = real();
  from.state.years = { US: [2019] };
  const b = await B.readBackup(packed(from));
  assert.deepEqual(B.mergeBackup({ ...L.newState('GB'), years: { US: [2024] } }, [], b).state.years, { US: [2024, 2019] });
});

test('a country with any year always counts in All Time, even after its trip is deleted', () => {
  const s = { ...L.newState('GB'), years: { ES: [2026], FR: [] } };
  const all = L.completion(s);
  assert.deepEqual([...all.visited].sort(), ['ES', 'GB']);
  assert.equal(all.continents.find(c => c.name === 'Europe').have, 2);
  for (const code of L.completionIn(s, 2026, Date.now()).visited) assert.ok(all.visited.has(code));
});
