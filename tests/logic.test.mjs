// Run with: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as L from '../logic.js';

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();
const rings = L.readBorders(JSON.parse(readFileSync(new URL('../borders.json', import.meta.url))));

test('prompts once per arrival abroad, never at home', () => {
  const t = L.newTracker('GB');
  assert.equal(L.arrive(t, 'GB', at(2026, 1, 1), 'a'), null);
  assert.equal(L.arrive(t, 'ES', at(2026, 2, 1), 'b').code, 'ES');
  assert.equal(L.arrive(t, 'ES', at(2026, 2, 3), 'c'), null);
});

test('a border hop stays quiet but a later trip prompts', () => {
  const t = L.newTracker('GB');
  assert.ok(L.arrive(t, 'FR', at(2026, 2, 4, 9), 'a'));
  assert.ok(L.arrive(t, 'CH', at(2026, 2, 4, 13), 'b'));
  assert.equal(L.arrive(t, 'FR', at(2026, 2, 4, 15), 'c'), null);
  L.arrive(t, 'GB', at(2026, 2, 9), 'd');
  assert.ok(L.arrive(t, 'FR', at(2026, 8, 1), 'e'));
  assert.equal(t.waiting.filter(p => p.code === 'FR').length, 1);
});

test('pretending leaves the real country alone, and a new home drops its prompt', () => {
  const t = L.newTracker('GB');
  L.arrive(t, 'ES', at(2026, 1, 1), 'a');
  L.pretendArrival(t, 'JP', at(2026, 1, 2), 'b');
  assert.equal(t.current, 'ES');
  L.changeHome(t, 'ES');
  assert.deepEqual(t.waiting.map(p => p.code), ['JP']);
});

test('groups photos by year and opens on 31 December', () => {
  const p = (code, when) => ({ code, at: when });
  const d = L.yearDumps([p('IT', at(2026, 5, 1)), p('ES', at(2026, 2, 1)), p('ES', at(2026, 9, 1)), p('FR', at(2025, 12, 31, 23))]);
  assert.deepEqual(d.map(x => x.year), [2026, 2025]);
  assert.deepEqual(d[0].countries, ['ES', 'IT']);
  assert.equal(L.daysUntilOpen(2026, at(2026, 12, 26, 18)), 5);
  assert.equal(L.daysUntilOpen(2026, at(2026, 12, 31, 0)), 0);
  assert.equal(L.daysUntilOpen(2025, at(2026, 3, 1)), 0);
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

test('delay text and flags', () => {
  assert.equal(L.delayText(at(2026, 1, 1, 12), at(2026, 1, 1, 15)), 'Taken 3 hr after landing');
  assert.equal(L.flag('ES'), '🇪🇸');
});
