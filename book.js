// Travel books: A5 pages drawn at print size, and a PDF made from them on the phone.
// Laid out for Prodigi's softcover book: one PDF of single pages, front cover first and back cover last, no bleed or crop
// marks, 10mm kept clear at the edges, and an even number of inside pages, 20 or more.

const W = 1748, H = 2480, SAFE = 150, FEWEST = 20; // A5 at 300 dots per inch
const FONT = '-apple-system, "SF Pro Display", system-ui, "Helvetica Neue", Arial, sans-serif';
const INK = '#15203a', DIM = '#6b7080', PAPER = '#fbf4e4';

function text(x, words, px, py, size, weight, colour, max = W - 2 * SAFE) {
  x.fillStyle = colour;
  do { x.font = `${weight} ${size}px ${FONT}`; size -= 4; } while (size > 30 && x.measureText(words).width > max);
  x.fillText(words, px, py);
}

/** Splits words into as many lines as they need. */
function linesOf(x, words, size, weight, max = W - 2 * SAFE) {
  x.font = `${weight} ${size}px ${FONT}`;
  const lines = [''];
  for (const word of words.split(/\s+/)) {
    const next = `${lines.at(-1)} ${word}`.trim();
    if (x.measureText(next).width <= max || !lines.at(-1)) lines[lines.length - 1] = next; else lines.push(word);
  }
  return lines;
}

/** Draws text over those lines. Returns where the next line would go. */
function wrap(x, words, px, py, size, weight, colour, max = W - 2 * SAFE) {
  const lines = linesOf(x, words, size, weight, max);
  x.fillStyle = colour;
  for (const line of lines) { x.fillText(line, px, py, max); py += size * 1.3; }
  return py;
}

function cover(x, img, px, py, w, h, radius = 0) {
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight), iw = img.naturalWidth * s, ih = img.naturalHeight * s;
  x.save(); x.beginPath(); x.roundRect(px, py, w, h, radius); x.clip();
  x.drawImage(img, px + (w - iw) / 2, py + (h - ih) / 2, iw, ih); x.restore();
}

function shade(x, from) {
  const g = x.createLinearGradient(0, from, 0, H);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.75)');
  x.fillStyle = g; x.fillRect(0, from, W, H - from);
}

const paper = (x, colour = '#fff') => { x.fillStyle = colour; x.fillRect(0, 0, W, H); };

const PAGES = {
  async front(x, b, load) {
    cover(x, await load(b.cover), 0, 0, W, H); shade(x, 1300);
    text(x, b.title, SAFE, 2130, 230, 800, '#fff');
    text(x, b.subtitle, SAFE + 6, 2260, 78, 500, '#fff');
  },
  async title(x, b, load) {
    paper(x, PAPER);
    // One big stamp for a trip. A year gets up to nine, in rows.
    const n = b.stamps.length, across = n < 3 ? n : n === 4 ? 2 : 3, down = Math.ceil(n / across), size = n === 1 ? 860 : Math.min(560, 1050 / down);
    for (const [i, src] of b.stamps.entries()) {
      const row = Math.floor(i / across), inRow = Math.min(across, n - row * across);
      x.drawImage(await load(src), W / 2 + (i % across - inRow / 2) * size, 860 + (row - down / 2) * size, size, size);
    }
    x.textAlign = 'center';
    text(x, b.title, W / 2, 1530, 180, 800, INK);
    text(x, b.subtitle, W / 2, 1640, 68, 500, DIM);
    if (b.message) wrap(x, b.message, W / 2, 1900, 66, 500, INK, 1200);
  },
  async map(x, b) {
    paper(x);
    text(x, b.mapTitle, SAFE, 330, 110, 700, INK);
    const map = b.drawMap(W - 2 * SAFE, 1650);
    if (map) x.drawImage(map, SAFE, 460 + Math.max(0, (1650 - map.height) / 2));
  },
  async facts(x, b) {
    paper(x, PAPER);
    b.facts.forEach(([number, words], i) => {
      const y = 640 + i * 420;
      text(x, String(number), SAFE, y, 260, 800, INK);
      text(x, words, SAFE + 8, y + 95, 68, 500, DIM);
    });
  },
  /** Opens a day. */
  async day(x, b, load, { day: p }) {
    paper(x);
    text(x, p.heading, SAFE, 380, 170, 800, INK);
    text(x, [p.date, p.photos.length > 1 && `${p.photos.length} photos`].filter(Boolean).join(', '), SAFE + 6, 490, 64, 500, DIM);
    let y = 700;
    if (p.caption) y = wrap(x, p.caption, SAFE, y, 92, 600, INK) + 60;
    if (p.selfie) { const w = Math.min(1000, (H - SAFE - y) * .75); cover(x, await load(p.selfie), SAFE, H - SAFE - w / .75, w, w / .75, 40); }
    else if (b.outline) {
      x.save(); x.translate(W / 2, 1700); x.scale(14, 14); x.fillStyle = '#efe4cb'; x.fill(new Path2D(b.outline), 'evenodd'); x.restore();
    }
  },
  async photo(x, b, load, { photo: p, caption, date }) {
    const img = await load(p.photo), high = W * img.naturalHeight / img.naturalWidth, wide = img.naturalWidth > img.naturalHeight * 1.05;
    // A wide photo is shown whole, across the page, instead of losing its sides.
    if (wide) { paper(x); x.drawImage(img, 0, (H - high) / 2, W, high); } else cover(x, img, 0, 0, W, H);
    if (!caption && !date) return;
    if (!wide) shade(x, 1650);
    const y = wide ? (H + high) / 2 + (date ? 130 : 40) : H - SAFE - 30 - (caption ? linesOf(x, caption, 66, 500).length * 86 : 0);
    if (date) text(x, date, SAFE, y, 58, 600, wide ? DIM : '#fff');
    if (caption) wrap(x, caption, SAFE, y + 90, 66, 500, wide ? INK : '#fff');
  },
  async place(x, b, load, { place: s }) {
    paper(x, PAPER);
    x.drawImage(await load(s.stamp), W / 2 - 560, 500, 1120, 1120);
    x.textAlign = 'center';
    text(x, s.name, W / 2, 1880, 170, 800, INK);
    text(x, s.note, W / 2, 1990, 66, 500, DIM);
  },
  async notes(x) {
    paper(x);
    text(x, 'Notes', SAFE, 330, 110, 700, INK);
    x.fillStyle = '#d9dce3';
    for (let y = 560; y < H - SAFE; y += 130) x.fillRect(SAFE, y, W - 2 * SAFE, 3);
  },
  async back(x, b) {
    paper(x, PAPER);
    x.textAlign = 'center';
    text(x, 'Made with Arrivory', W / 2, H - 260, 58, 600, DIM);
  }
};

/**
 * The pages of a book, cover to cover. Each day is one section. In a trip it opens with its own page, then all its photos follow.
 * A year gets a page for each country instead, and the first photo of each day carries the date.
 */
export function pagesOf(b) {
  const inside = [{ kind: 'title' }, { kind: 'map' }, { kind: 'facts' }];
  for (const s of b.places) {
    if (!b.isTrip) inside.push({ kind: 'place', place: s });
    for (const day of s.days) {
      // A day with one photo has its caption on the opening page, where there's room.
      const alone = b.isTrip && day.photos.length === 1;
      if (b.isTrip) inside.push({ kind: 'day', day: { ...day, caption: alone ? day.photos[0].caption : '', selfie: day.photos.find(p => p.selfie)?.selfie } });
      day.photos.forEach((photo, i) => inside.push({ kind: 'photo', photo, caption: alone ? '' : photo.caption, date: b.isTrip || i ? '' : day.date }));
    }
  }
  while (inside.length < FEWEST || inside.length % 2) inside.push({ kind: 'notes' });
  return [{ kind: 'front' }, ...inside, { kind: 'back' }];
}

/** Draws one page. A scale of 1 is print size. */
export async function drawPage(b, page, load, scale = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
  const x = canvas.getContext('2d');
  x.scale(scale, scale);
  await PAGES[page.kind](x, b, load, page);
  return canvas;
}

/** Joins JPEG pages into a PDF of exact A5 pages. `pages` is a list of { jpeg: ArrayBuffer, w, h }. */
export function makePdf(pages) {
  const size = `${(148 / 25.4 * 72).toFixed(2)} ${(210 / 25.4 * 72).toFixed(2)}`, parts = [], starts = [];
  let at = 0;
  const add = part => { parts.push(part); at += typeof part === 'string' ? part.length : part.byteLength; }; // all the text is plain ASCII
  const object = (n, ...body) => { starts[n] = at; add(`${n} 0 obj\n`); body.forEach(add); add('\nendobj\n'); };
  add('%PDF-1.4\n');
  object(1, '<</Type/Catalog/Pages 2 0 R>>');
  object(2, `<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`);
  pages.forEach(({ jpeg, w, h }, i) => {
    const n = 3 + i * 3, draw = `q ${size.replace(' ', ' 0 0 ')} 0 0 cm /P Do Q`;
    object(n, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${size}]/Resources<</XObject<</P ${n + 1} 0 R>>>>/Contents ${n + 2} 0 R>>`);
    object(n + 1, `<</Type/XObject/Subtype/Image/Width ${w}/Height ${h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpeg.byteLength}>>\nstream\n`, jpeg, '\nendstream');
    object(n + 2, `<</Length ${draw.length}>>\nstream\n${draw}\nendstream`);
  });
  const table = at;
  add(`xref\n0 ${starts.length}\n0000000000 65535 f \n${starts.slice(1).map(s => `${String(s).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size ${starts.length}/Root 1 0 R>>\nstartxref\n${table}\n%%EOF\n`);
  return parts;
}
