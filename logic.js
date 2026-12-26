// The rules of the app, with nothing about the screen in here. tests/logic.test.mjs checks them.

const DAY = 24 * 60 * 60 * 1000;

export function newTracker(home = 'GB') {
  return { home, current: null, waiting: [], lastPrompted: {} };
}

function addPrompt(tracker, prompt) {
  tracker.waiting = tracker.waiting.filter(p => p.code !== prompt.code);
  tracker.waiting.push(prompt);
  return prompt;
}

/** Records the country you're in. Returns a new prompt on a fresh arrival abroad, otherwise null. */
export function arrive(tracker, code, now, id) {
  if (code === tracker.current) return null;
  tracker.current = code;
  if (code === tracker.home) return null;
  // Hopping back over a border within a day doesn't ask again.
  if (now - (tracker.lastPrompted[code] ?? -Infinity) < DAY) return null;
  tracker.lastPrompted[code] = now;
  return addPrompt(tracker, { id, code, at: now, pretend: false });
}

/** Demo only: adds a prompt without changing the real detected country. */
export function pretendArrival(tracker, code, now, id) {
  return addPrompt(tracker, { id, code, at: now, pretend: true });
}

export function changeHome(tracker, code) {
  tracker.home = code;
  tracker.waiting = tracker.waiting.filter(p => p.code !== code || p.pretend);
}

/** Groups photos into years, newest year first, oldest photo first inside each. */
export function yearDumps(photos) {
  const years = new Map();
  for (const p of [...photos].sort((a, b) => a.at - b.at)) {
    const year = new Date(p.at).getFullYear();
    if (!years.has(year)) years.set(year, []);
    years.get(year).push(p);
  }
  return [...years].sort((a, b) => b[0] - a[0])
    .map(([year, list]) => ({ year, photos: list, countries: [...new Set(list.map(p => p.code))] }));
}

/** Days until 31 December of that year. Zero means the dump is open. */
export function daysUntilOpen(year, now) {
  const d = new Date(now);
  const today = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.max(0, Math.round((Date.UTC(year, 11, 31) - today) / DAY));
}

export function delayText(arrived, taken) {
  const mins = Math.max(0, Math.floor((taken - arrived) / 60000));
  if (mins < 2) return 'Taken on time';
  if (mins < 60) return `Taken ${mins} min after landing`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Taken ${hours} hr after landing`;
  const days = Math.floor(hours / 24);
  return `Taken ${days} day${days === 1 ? '' : 's'} after landing`;
}

export const flag = code => String.fromCodePoint(...[...code].map(c => 127397 + c.charCodeAt(0)));

// Finding the country. This happens on the device, so your location is never sent anywhere.

/** Unpacks borders.json into rings of points with a bounding box each. */
export function readBorders(data) {
  const rings = [];
  for (const [code, list] of Object.entries(data)) {
    for (const flat of list) {
      const pts = []; let x = 0, y = 0;
      let w = Infinity, e = -Infinity, s = Infinity, n = -Infinity;
      for (let i = 0; i < flat.length; i += 2) {
        x += flat[i]; y += flat[i + 1];
        pts.push([x / 100, y / 100]);
        w = Math.min(w, x / 100); e = Math.max(e, x / 100);
        s = Math.min(s, y / 100); n = Math.max(n, y / 100);
      }
      rings.push({ code, pts, w, e, s, n });
    }
  }
  return rings;
}

function inside(pts, x, y) {
  let hit = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

function kmToRing(pts, x, y) {
  const kx = 111.3 * Math.cos(y * Math.PI / 180), ky = 111.3;
  let best = Infinity;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const ax = (pts[j][0] - x) * kx, ay = (pts[j][1] - y) * ky;
    const dx = (pts[i][0] - x) * kx - ax, dy = (pts[i][1] - y) * ky - ay;
    const len = dx * dx + dy * dy;
    const t = len ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len)) : 0;
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return best;
}

/** Country code for a position. Just off the coast counts as the nearest country within 40 km. */
export function countryAt(rings, lat, lon) {
  // Crossing count per country, so a hole such as Lesotho inside South Africa cancels out.
  const inCode = {};
  for (const r of rings) {
    if (lon >= r.w && lon <= r.e && lat >= r.s && lat <= r.n && inside(r.pts, lon, lat)) {
      inCode[r.code] = !inCode[r.code];
    }
  }
  const found = Object.keys(inCode).find(c => inCode[c]);
  if (found) return found;
  const pad = 40 / (111.3 * Math.max(0.1, Math.cos(lat * Math.PI / 180)));
  let best = 40, code = null;
  for (const r of rings) {
    if (lon < r.w - pad || lon > r.e + pad || lat < r.s - 0.4 || lat > r.n + 0.4) continue;
    const km = kmToRing(r.pts, lon, lat);
    if (km < best) { best = km; code = r.code; }
  }
  return code;
}
