// Saving. An extra photo is kept as two records: a small copy with its details, loaded when the app opens, and the full picture under
// '~' and its id, read only when it's needed. Otherwise hundreds of them would fill the phone's memory.
// Everything lives in this browser's own database. Its name stays "travels" so photos from the first version still load.
import { newState, upgrade } from './logic.js';

let db = null;
export const data = { state: newState(), photos: [] };

const request = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });

export async function openStore() {
  const open = indexedDB.open('travels', 1);
  open.onupgradeneeded = () => {
    open.result.createObjectStore('photos', { keyPath: 'id' });
    open.result.createObjectStore('state');
  };
  db = await request(open);
  const t = db.transaction(['photos', 'state']);
  const [photos, state] = await Promise.all([request(t.objectStore('photos').getAll(IDBKeyRange.upperBound('~', true))), request(t.objectStore('state').get('tracker'))]);
  data.photos = photos;
  if (state?.version !== 2) {
    data.state = upgrade(state, photos);
    if (state || photos.length) await write(store => photos.forEach(p => store.put(p)));
  } else data.state = state;
  data.state.regions ??= {}; // Not there in data saved before regions were added.
}

/** One all-or-nothing save of the trips, plus any photo changes. Rejects if the browser couldn't do it. */
export function write(change) {
  if (!db) return Promise.resolve();
  return new Promise((ok, no) => {
    const t = db.transaction(['photos', 'state'], 'readwrite');
    t.oncomplete = () => ok();
    t.onerror = t.onabort = () => no(t.error || new Error('The browser stopped the save'));
    t.objectStore('state').put(data.state, 'tracker');
    change?.(t.objectStore('photos'));
  });
}

/** An extra photo's full picture, as an ArrayBuffer. */
export async function fullPicture(p) {
  const record = await request(db.transaction('photos').objectStore('photos').get('~' + p.id));
  if (!record) throw new Error('missing');
  return record.photo;
}
/** Saves an extra photo with its full picture. */
export const putExtra = (p, photo) => write(store => { store.put(p); store.put({ id: '~' + p.id, photo }); });
export const removePhoto = p => write(store => { store.delete(p.id); store.delete('~' + p.id); });

const urls = new Map();
/** A photo's address for showing on screen. For an extra photo it's the small copy. */
export function photoUrl(p, part = 'photo') {
  const key = p.id + part;
  if (!urls.has(key)) urls.set(key, URL.createObjectURL(new Blob([p[part] ?? p.thumb], { type: 'image/jpeg' })));
  return urls.get(key);
}
export function forgetUrls(p) {
  for (const key of [p.id + 'photo', p.id + 'selfie']) {
    if (urls.has(key)) { URL.revokeObjectURL(urls.get(key)); urls.delete(key); }
  }
}

export function loadImage(src) {
  return new Promise((ok, no) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => no(new Error('unreadable'));
    img.src = src;
  });
}

/** A photo at full size, ready to draw. */
export async function loadPhoto(p, part = 'photo') {
  if (!p.extra) return loadImage(photoUrl(p, part));
  const src = URL.createObjectURL(new Blob([await fullPicture(p)], { type: 'image/jpeg' }));
  try { return await loadImage(src); } finally { URL.revokeObjectURL(src); }
}

/** Some browsers can leave toBlob waiting for a quiet moment, so after 0.4 seconds this makes the picture the slower way. */
export const toBlob = canvas => new Promise((ok, no) => {
  const late = setTimeout(() => {
    try {
      const bytes = atob(canvas.toDataURL('image/jpeg', 0.86).split(',')[1]);
      ok(new Blob([Uint8Array.from(bytes, c => c.charCodeAt(0))], { type: 'image/jpeg' }));
    } catch (e) { no(e); }
  }, 400);
  canvas.toBlob(b => { clearTimeout(late); b ? ok(b) : no(new Error('empty')); }, 'image/jpeg', 0.86);
});
export const toJpeg = async canvas => (await toBlob(canvas)).arrayBuffer();

/** Shrinks a photo to a sensible size, still sharp enough to print on an A5 page. This also drops hidden details such as its GPS position. */
export async function shrink(file) {
  return (await shrinkTo(file, [2400])).pictures[0];
}

/** Makes a copy of a photo at each size, and says if it's wider than it is tall. */
export async function shrinkTo(file, sizes) {
  const src = URL.createObjectURL(file);
  try {
    const img = await loadImage(src), pictures = [];
    for (const size of sizes) {
      const canvas = scaled(img, size);
      pictures.push(await toJpeg(canvas));
      canvas.width = canvas.height = 0; // hands the memory back
    }
    return { pictures, wide: img.naturalWidth > img.naturalHeight * 1.05 };
  } finally { URL.revokeObjectURL(src); }
}

/** A picture on a canvas, no longer than `size` on its longest side. */
export function scaled(img, size) {
  const scale = Math.min(1, size / Math.max(img.naturalWidth, img.naturalHeight)), canvas = document.createElement('canvas');
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}
