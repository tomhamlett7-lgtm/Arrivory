// Backup files: every real trip and photo in one file, so they can move to a new phone or survive a lost one.
// Layout: the word ARRIVORY1, the length of the list as 4 bytes, the list as JSON, then the pictures one after another.

const MARK = 'ARRIVORY1';
const COUNTRY = /^[A-Z]{2}$/, ID = /^[\w-]{1,80}$/;
const BROKEN = "That isn't an Arrivory backup, or it's damaged.";

/** The parts of a backup file, ready for `new Blob(parts)`. Pictures can be ArrayBuffers or Blobs. Practice trips are left out. */
export function packBackup(state, photos) {
  const trips = state.trips.filter(t => !t.demo), ids = new Set(trips.map(t => t.id));
  const real = photos.filter(p => ids.has(p.tripId)), pictures = [];
  const size = x => x?.byteLength ?? x?.size ?? 0;
  const list = real.map(({ photo, selfie, thumb, ...p }) => {
    pictures.push(photo);
    if (selfie) pictures.push(selfie);
    return { ...p, sizes: [size(photo), size(selfie)] };
  });
  const { home, covers, visited, regions, split, leftOut, posts, bookMessages, years } = state;
  const head = new TextEncoder().encode(JSON.stringify({ home, covers, visited, regions, split, leftOut, posts, bookMessages, years, trips, photos: list }));
  return [MARK, new Uint32Array([head.length]), head, ...pictures];
}

/** Reads a backup file. Everything in it is checked, because a file can come from anywhere.
 * Extra photos stay as unread slices of the file, because there can be hundreds. */
export async function readBackup(file) {
  const start = MARK.length + 4;
  if (await file.slice(0, MARK.length).text() !== MARK) throw new Error(BROKEN);
  const [length] = new Uint32Array(await file.slice(MARK.length, start).arrayBuffer());
  let at = start + length, d;
  try { d = JSON.parse(await file.slice(start, at).text()); } catch { throw new Error(BROKEN); }
  try {
    const time = n => { if (!Number.isFinite(n) || Math.abs(n) > 8.6e15) throw 0; return n; };
    const good = (rule, x) => { if (typeof x !== 'string' || !rule.test(x)) throw 0; return x; };
    const trips = d.trips.map(t => ({ id: good(ID, t.id), code: good(COUNTRY, t.code), landedAt: time(t.landedAt), endedAt: t.endedAt === null ? null : time(t.endedAt), demo: false }));
    const ids = new Set(trips.map(t => t.id)), photos = [];
    for (const p of d.photos) {
      if (!ids.has(p.tripId)) throw 0;
      const [size, selfie] = p.sizes;
      if (!(size > 0) || !(selfie >= 0) || at + size + selfie > file.size) throw 0;
      photos.push({ id: good(ID, p.id), tripId: p.tripId, code: good(COUNTRY, p.code), at: time(p.at), caption: String(p.caption ?? '').slice(0, 120), sample: false,
        ...(p.extra === true && { extra: true, wide: p.wide === true, undated: p.undated === true, source: String(p.source ?? '').slice(0, 200) }),
        photo: p.extra === true ? file.slice(at, at + size) : await file.slice(at, at + size).arrayBuffer(), selfie: selfie ? await file.slice(at + size, at + size + selfie).arrayBuffer() : null });
      at += size + selfie;
    }
    const regions = {}, split = {}, covers = {};
    for (const [code, ticks] of Object.entries(d.regions)) regions[good(COUNTRY, code)] = Object.fromEntries(Object.entries(ticks).map(([name, on]) => [name, on ? 1 : 0]));
    for (const [code, names] of Object.entries(d.split ?? {})) split[good(COUNTRY, code)] = names.map(String);
    for (const [key, id] of Object.entries(d.covers)) covers[good(/^\d{1,6}-[A-Z]{2}$/, key)] = good(ID, id);
    const posts = {}, bookMessages = {}, keys = list => (list ?? []).map(k => good(ID, k));
    const share = (n, most = 1) => Math.max(0, Math.min(most, time(n))), word = (x, or) => good(/^[a-z]{1,20}$/, x ?? or);
    const sticker = s => ({ id: good(/^(art|say|stamp):.{1,120}$/u, s.id), on: good(ID, s.on), x: share(s.x), y: share(s.y), size: share(s.size), turn: time(s.turn) % 360 });
    for (const [key, e] of Object.entries(d.posts ?? {})) posts[good(ID, key)] = { font: word(e.font, 'clean'), crops: Object.fromEntries(Object.entries(e.crops ?? {}).map(([id, c]) => [good(ID, id), { x: share(c.x), y: share(c.y), z: Math.max(1, share(c.z, 3)) }])),
      stickers: Object.fromEntries(Object.entries(e.stickers ?? {}).map(([f, list]) => [word(f), list.slice(0, 40).map(sticker)])), title: String(e.title ?? '').slice(0, 40), line: String(e.line ?? '').slice(0, 60), back: word(e.back, 'black'), heading: e.heading !== false, labels: e.labels !== false, order: keys(e.order), hidden: keys(e.hidden) };
    for (const [key, words] of Object.entries(d.bookMessages ?? {})) bookMessages[good(ID, key)] = String(words).slice(0, 160);
    const years = Object.fromEntries(Object.entries(d.years ?? {}).map(([code, list]) => [good(COUNTRY, code), list.map(y => { if (!Number.isInteger(y) || y < 1900 || y > 2200) throw 0; return y; })]));
    return { posts, bookMessages, years, home: good(COUNTRY, d.home), visited: d.visited.map(c => good(COUNTRY, c)), trips, photos, regions, split, covers, leftOut: (d.leftOut ?? []).map(id => good(ID, id)) };
  } catch { throw new Error(BROKEN); }
}

/** Adds a backup to what's already here. Nothing here is removed or replaced. Returns the new state and the photos to add. */
export function mergeBackup(state, photos, b) {
  const empty = !state.trips.some(t => !t.demo) && !state.visited.length;
  const tripIds = new Set(state.trips.map(t => t.id)), photoIds = new Set(photos.map(p => p.id));
  const busy = state.trips.some(t => !t.endedAt && !t.demo);
  const last = id => Math.max(0, ...b.photos.filter(p => p.tripId === id).map(p => p.at));
  // Only one trip can be under way, and the one on this phone wins.
  const trips = b.trips.filter(t => !tripIds.has(t.id)).map(t => busy && !t.endedAt ? { ...t, endedAt: Math.max(t.landedAt, last(t.id)) } : t);
  const regions = { ...state.regions }, split = { ...state.split };
  for (const code in b.regions) regions[code] = { ...b.regions[code], ...regions[code] };
  for (const code in b.split) split[code] ??= b.split[code];
  const years = { ...state.years };
  for (const code in b.years) years[code] = [...new Set([...(years[code] ?? []), ...b.years[code]])];
  const open = trips.findLast(t => !t.endedAt);
  return {
    state: { ...state, years, home: empty ? b.home : state.home, current: open ? open.code : state.current, regions, split, covers: { ...b.covers, ...state.covers }, posts: { ...b.posts, ...state.posts }, bookMessages: { ...b.bookMessages, ...state.bookMessages },
      leftOut: [...new Set([...(state.leftOut ?? []), ...b.leftOut.filter(id => !photoIds.has(id))])],
      visited: [...new Set([...state.visited, ...b.visited])], trips: [...state.trips, ...trips].sort((x, y) => x.landedAt - y.landedAt) },
    photos: b.photos.filter(p => !photoIds.has(p.id)),
  };
}
