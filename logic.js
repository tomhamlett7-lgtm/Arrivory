// The rules of the app, with nothing about the screen in here. tests/logic.test.mjs checks them.

const HOUR = 60 * 60 * 1000, DAY = 24 * HOUR;
export const WINDOW_HOURS = 16;

export function newState(home = 'GB') {
  return { version: 2, home, current: null, trips: [], covers: {}, visited: [], regions: {}, locationOn: false };
}

// Trips and daily photo windows

/** The trip shown on Today. */
export function activeTrip(state) {
  return state.trips.findLast(t => !t.endedAt) || null;
}

/** Records the country you're in. Starts a trip abroad, ends one when you leave. Returns the trip or null. */
export function arrive(state, code, now, id) {
  if (code === state.current) return null;
  state.current = code;
  for (const t of state.trips) if (!t.endedAt) t.endedAt = now;
  if (code === state.home) return null;
  // Popping over a border and back within a day carries on the same trip and the same landing time.
  const recent = state.trips.findLast(t => t.code === code);
  if (recent && now - recent.endedAt < DAY) { recent.endedAt = null; return recent; }
  const trip = { id, code, landedAt: now, endedAt: null };
  state.trips.push(trip);
  return trip;
}

/** Adds a trip you've already been on, from its first and last day as YYYY-MM-DD. Returns the trip, or what's wrong as { problem }. */
export function addPastTrip(state, code, first, last, now, id) {
  const from = new Date(`${first}T00:00`).getTime(), lastDay = new Date(`${last}T23:59`).getTime(), to = Math.min(lastDay, now);
  if (!code) return { problem: 'Choose a country.' };
  if (code === state.home) return { problem: "That's your home country. Trips are for places abroad." };
  if (!from || !lastDay) return { problem: 'Add the first and last day.' };
  if (from > lastDay) return { problem: 'The last day is before the first day.' };
  if (from > now || lastDay - now > DAY) return { problem: "Those dates are in the future. Arrivory starts that trip when you land." };
  if (state.trips.some(t => t.code === code && t.landedAt <= to && (t.endedAt ?? now) >= from)) return { problem: 'You already have a trip there on those dates.' };
  const trip = { id, code, landedAt: from, endedAt: to };
  state.trips = [...state.trips, trip].sort((a, b) => a.landedAt - b.landedAt); // the newest trip is expected last
  return trip;
}

/** Same clock time as the landing, `days` days later. Clock changes don't move it. */
function sameTime(landedAt, days) {
  const d = new Date(landedAt);
  d.setDate(d.getDate() + days);
  return d.getTime();
}

/** The photo window for this moment. Each one opens at your landing time and lasts 16 hours. */
export function windowAt(trip, now) {
  let n = Math.max(0, Math.floor((now - trip.landedAt) / DAY));
  while (n > 0 && sameTime(trip.landedAt, n) > now) n--;
  while (sameTime(trip.landedAt, n + 1) <= now) n++;
  const opens = sameTime(trip.landedAt, n), closes = opens + WINDOW_HOURS * HOUR;
  return { day: n + 1, opens, closes, open: now >= opens && now < closes, next: sameTime(trip.landedAt, n + 1) };
}

/** Which day of a trip a photo belongs to. Timed photos go by their window, which can run past midnight. Added ones go by the calendar. */
export function dayOf(trip, p) {
  if (!p.extra) return windowAt(trip, p.at).day;
  const a = new Date(trip.landedAt), b = new Date(p.at);
  return Math.max(1, Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / DAY) + 1);
}

/** A trip's photos in sections, one for each day that has any, in order. Photos with no date are a last section, where day is null. */
export function sectionsOf(trip, photos) {
  const days = new Map();
  for (const p of [...photos].sort((a, b) => a.at - b.at)) {
    const day = p.undated ? null : dayOf(trip, p);
    if (!days.has(day)) days.set(day, []);
    days.get(day).push(p);
  }
  return [...days].sort(([a], [b]) => (a ?? Infinity) - (b ?? Infinity)).map(([day, list]) => ({ day, at: day && sameTime(trip.landedAt, day - 1), photos: list }));
}

/** The timed photo for a day. Extra ones added from the library never count. */
export function photoOnDay(trip, photos, day) {
  return photos.find(p => p.tripId === trip.id && !p.extra && windowAt(trip, p.at).day === day) || null;
}

export function timeLeft(ms) {
  const mins = Math.max(0, Math.ceil(ms / 60000));
  return mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`;
}

// The year

/** Years newest first. Each has its countries in the order visited, with the photo picked for each. */
export function yearsOf(photos, covers = {}) {
  const years = new Map();
  for (const p of [...photos].sort((a, b) => a.at - b.at)) {
    const year = new Date(p.at).getFullYear();
    if (!years.has(year)) years.set(year, []);
    years.get(year).push(p);
  }
  return [...years].sort((a, b) => b[0] - a[0]).map(([year, list]) => {
    const countries = [...new Set(list.map(p => p.code))].map(code => {
      const mine = list.filter(p => p.code === code);
      return { code, photos: mine, cover: mine.find(p => p.id === covers[`${year}-${code}`]) || mine[0] };
    });
    return { year, photos: list, countries };
  });
}

/** Trips that have photos, newest first, or every trip if `all` is true. `again` marks one of several trips to the same country in the same year. */
export function tripsOf(trips, photos, all = false) {
  const list = trips.map(trip => ({ trip, code: trip.code, year: new Date(trip.landedAt).getFullYear(), photos: photos.filter(p => p.tripId === trip.id).sort((a, b) => a.at - b.at) }))
    .filter(t => all || t.photos.length).sort((a, b) => b.trip.landedAt - a.trip.landedAt);
  for (const t of list) t.again = list.some(o => o !== t && o.code === t.code && o.year === t.year);
  return list;
}

/** Days until 31 December of that year. Zero means the recap is open. */
export function daysUntilOpen(year, now) {
  const d = new Date(now);
  const today = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.max(0, Math.round((Date.UTC(year, 11, 31) - today) / DAY));
}

/** The Instagram formats that suit this many countries, best first. */
export function formatsFor(count) {
  if (count <= 1) return ['postcard', 'story'];
  if (count <= 9) return ['grid', 'carousel', 'story'];
  return ['carousel', 'grid', 'story'];
}

/** A post with someone's own changes: { title, line, back, font, heading, labels, order, hidden, crops }. Items are known by their `key`. The first item leads. */
export function editedPost(post, edit = {}) {
  const hidden = new Set(edit.hidden), order = new Map((edit.order ?? []).map((key, i) => [key, i])), place = i => order.get(i.key) ?? Infinity;
  const items = post.items.filter(i => !hidden.has(i.key)).sort((a, b) => place(a) === place(b) ? 0 : place(a) - place(b));
  const { title, line } = edit;
  // With photos left out, the counts have to match what's shown. `words` writes them again.
  if (items.length && items.length < post.items.length) post = { ...post, ...post.words?.(items.length), items: post.items };
  return { ...post, items: (items.length ? items : post.items).map(i => edit.crops?.[i.photo?.id] ? { ...i, crop: edit.crops[i.photo.id] } : i), title: title || post.title, count: line || post.count, about: line || post.about, card: [title || post.card[0], line || post.card[1]],
    look: { back: edit.back, font: edit.font, heading: edit.heading !== false, labels: edit.labels !== false } };
}

// World completion: the 193 members of the United Nations, plus Vatican City and Palestine.

export const CONTINENTS = {
  Europe: 'AL AD AT BY BE BA BG HR CY CZ DK EE FI FR DE GR HU IS IE IT LV LI LT LU MT MD MC ME NL MK NO PL PT RO RU SM RS SK SI ES SE CH UA GB VA',
  Asia: 'AF AM AZ BH BD BT BN KH CN GE IN ID IR IQ IL JP JO KZ KW KG LA LB MY MV MN MM NP KP OM PK PS PH QA SA SG KR LK SY TJ TH TL TR TM AE UZ VN YE',
  Africa: 'DZ AO BJ BW BF BI CV CM CF TD KM CG CD CI DJ EG GQ ER SZ ET GA GM GH GN GW KE LS LR LY MG MW ML MR MU MA MZ NA NE NG RW ST SN SC SL SO ZA SS SD TZ TG TN UG ZM ZW',
  'North America': 'AG BS BB BZ CA CR CU DM DO SV GD GT HT HN JM MX NI PA KN LC VC TT US',
  'South America': 'AR BO BR CL CO EC GY PY PE SR UY VE',
  Oceania: 'AU FJ KI MH FM NR NZ PW PG WS SB TO TV VU'
};
for (const k in CONTINENTS) CONTINENTS[k] = CONTINENTS[k].split(' ');

// Places people collect that aren't counted in the 195.
export const TERRITORIES = 'AW AI AX BM BQ CK CW KY FK FO GG GI GP GL GF GU HK IM JE XK MO MF MP MS MQ YT NC NU PN PR PF RE SH SX TC TW VG VI'.split(' ');

/** The years someone was in a country: from their trips, and any they've added by hand in `state.years`. */
export function yearsIn(state, code, now) {
  const years = new Set(state.years?.[code]);
  for (const t of state.trips) if (t.code === code) for (let y = new Date(t.landedAt).getFullYear(), last = new Date(t.endedAt ?? now).getFullYear(); y <= last; y++) years.add(y);
  return [...years].sort((a, b) => b - a);
}

/** World completion for one year. Home isn't counted, or every year would start at one. `undated` are countries with no year yet. */
export function completionIn(state, year, now) {
  const all = [...completion(state).visited], when = new Map(all.map(code => [code, yearsIn(state, code, now)]));
  return { ...completion(state, all.filter(code => when.get(code).includes(year))), undated: all.filter(code => code !== state.home && !when.get(code).length), first: Math.min(...[...when.values()].flat()) };
}

/** World completion for all time, or for the countries in `codes`. */
export function completion(state, codes = [state.home, ...state.visited, ...state.trips.map(t => t.code), ...Object.keys(state.years ?? {}).filter(c => state.years[c].length)]) {
  const visited = new Set(codes);
  const continents = Object.entries(CONTINENTS).map(([name, codes]) =>
    ({ name, total: codes.length, have: codes.filter(c => visited.has(c)).length }));
  const total = continents.reduce((n, c) => n + c.total, 0), have = continents.reduce((n, c) => n + c.have, 0);
  const listed = new Set(Object.values(CONTINENTS).flat());
  return { visited, continents, total, have, percent: have / total * 100, territories: [...visited].filter(c => !listed.has(c)) };
}

/** Brings data saved by the first version up to date. Changes the photos in place. */
export function upgrade(old, photos) {
  if (old?.version === 2) return old;
  const state = { ...newState(old?.home), current: old?.current ?? null, locationOn: !!old?.locationOn };
  for (const p of photos) {
    if (p.tripId) continue;
    p.tripId = 'trip-' + p.id;
    state.trips.push({ id: p.tripId, code: p.code, landedAt: p.arrived ?? p.at, endedAt: p.at, demo: !!p.sample });
  }
  for (const w of old?.waiting ?? []) state.trips.push({ id: w.id, code: w.code, landedAt: w.at, endedAt: null, demo: !!w.pretend });
  return state;
}

export const flag = code => String.fromCodePoint(...[...code].map(c => 127397 + c.charCodeAt(0)));

// Finding the country. This happens on the device, so your location is never sent anywhere.

/** Unpacks borders.json into rings of points with a bounding box each. `per` is how many steps make a degree. */
export function readBorders(data, per = 100) {
  const rings = [];
  for (const [code, list] of Object.entries(data)) {
    for (const flat of list) {
      const pts = []; let x = 0, y = 0, turn = 0;
      let w = Infinity, e = -Infinity, s = Infinity, n = -Infinity;
      for (let i = 0; i < flat.length; i += 2) {
        x += flat[i]; y += flat[i + 1];
        // Russia and Fiji cross the 180° line. Carry on past 180 there, or the shape would stretch right round the world.
        if (i && code !== 'AQ' && Math.abs(flat[i]) > 180 * per) turn -= Math.sign(flat[i]) * 360;
        const lon = x / per + turn, lat = y / per;
        pts.push([lon, lat]);
        w = Math.min(w, lon); e = Math.max(e, lon);
        s = Math.min(s, lat); n = Math.max(n, lat);
      }
      rings.push({ code, pts, w, e, s, n });
      // The part past 180 also belongs on the other side of the map.
      const over = code === 'AQ' ? 0 : e > 180.01 ? -360 : w < -180.01 ? 360 : 0;
      if (over) rings.push({ code, pts: pts.map(([a, b]) => [a + over, b]), w: w + over, e: e + over, s, n });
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

// Regions. `state.regions` holds 1 for one you've explored and 0 for one you unticked by hand, such as { ES: { Catalonia: 1 } }.

export function setRegion(state, code, name, on) {
  (state.regions[code] ??= {})[name] = on ? 1 : 0;
}

/** Ticks a region because you're there, unless you've already unticked it yourself. Returns true if that's new. */
export function reachRegion(state, code, name) {
  if (state.regions[code]?.[name] !== undefined) return false;
  setRegion(state, code, name, true);
  return true;
}

export function regionProgress(state, code, list) {
  const mine = state.regions[code] ?? {}, have = (list ?? []).filter(n => mine[n]).length, total = list?.length ?? 0;
  return { have, total, percent: total ? Math.round(have / total * 100) : 0 };
}

/**
 * When a region is split up, its old name becomes a heading. Nobody can tell which parts an old tick meant, so it moves
 * to `state.split`, such as { GB: ['Scotland'] }, and the app asks. Returns true if anything moved.
 */
export function splitRegions(state, regions, headings) {
  let moved = false;
  for (const code in headings) {
    const ticks = state.regions[code] ?? {};
    for (const name of Object.keys(ticks)) {
      if (regions[code].includes(name) || !headings[code][name]) continue;
      if (ticks[name]) ((state.split ??= {})[code] ??= []).push(name);
      delete ticks[name];
      moved = true;
    }
  }
  return moved;
}

/** Stops asking about an old region: all of a country's that now have a part ticked, or just `name`. */
export function settleSplit(state, code, headings, name) {
  const waiting = state.split?.[code];
  if (!waiting) return false;
  const left = waiting.filter(h => name ? h !== name : !headings[code][h].some(n => state.regions[code]?.[n]));
  if (left.length) state.split[code] = left; else delete state.split[code];
  return left.length !== waiting.length;
}

/** Turns cities ticked in the version before regions into the regions they're in. `moves` is city-regions.json. */
export function citiesToRegions(state, moves) {
  for (const [code, ticks] of Object.entries(state.cities ?? {})) {
    for (const name in ticks) if (ticks[name] && moves[code]?.[name]) reachRegion(state, code, moves[code][name]);
  }
  delete state.cities;
}
