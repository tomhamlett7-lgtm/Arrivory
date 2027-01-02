// The Instagram formats and the score card, drawn as pictures.

// Instagram formats, for a year or for one trip. Each takes { title, count, about, card: [big, small], items } and returns its pictures.
// An item is { label, small, img, selfie }: one country in a year, or one day of a trip.
// `look` is { back, heading, labels }: a colour from BACKS, and whether to write the title and the words on the photos.

/** Backgrounds to choose from, with the colour for words on top. */
export const BACKS = { black: ['Black', '#000', '#fff'], white: ['White', '#fff', '#15203a'], cream: ['Cream', '#fbf4e4', '#15203a'], navy: ['Navy', '#14315c', '#fff'], green: ['Green', '#1f4d3a', '#fff'], coral: ['Coral', '#d9503f', '#fff'] };
const backOf = d => Object.hasOwn(BACKS, d.look?.back ?? '') ? BACKS[d.look.back] : BACKS.black;

const FONT = '-apple-system, "SF Pro Display", system-ui, "Helvetica Neue", Arial, sans-serif';
/** Fonts to choose from: the name, the family set up in style.css, and how much to scale it so they all look the same size. */
export const FONTS = { clean: ['Clean', FONT, 1], elegant: ['Elegant', '"Arrivory elegant"', .95], hand: ['Handwritten', '"Arrivory hand"', 1.25], tall: ['Tall', '"Arrivory tall"', 1.15], type: ['Typewriter', '"Arrivory type"', .85], retro: ['Retro', '"Arrivory retro"', .82] };
const fontOf = id => Object.hasOwn(FONTS, id ?? '') ? FONTS[id] : FONTS.clean;
/** Has to finish before drawing with a font, or the words come out in the normal one. */
export const loadFont = id => fontOf(id) === FONTS.clean ? Promise.resolve() : document.fonts.load(`700 40px ${fontOf(id)[1]}`).catch(() => {});
let face = FONTS.clean;
const countryCount = n => `${n} ${n === 1 ? 'country' : 'countries'}`;

function page(w, h, scale, back = '#000') {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
  const x = canvas.getContext('2d');
  x.scale(scale, scale);
  x.fillStyle = back; x.fillRect(0, 0, w, h);
  return { canvas, x };
}

// Pictures arrive as images or as canvases, which name their size differently.
const sizeOf = img => [img.naturalWidth ?? img.width, img.naturalHeight ?? img.height];

/** Fills a space with a picture. A crop is { x, y, z }: where to look, from 0 to 1 each way, and how far to zoom in. So one crop suits any shape of space. */
function cover(x, img, px, py, w, h, radius = 0, crop = null) {
  const { x: cx, y: cy, z } = crop ?? { x: .5, y: .5, z: 1 }, [nw, nh] = sizeOf(img), s = Math.max(w / nw, h / nh) * z, iw = nw * s, ih = nh * s;
  x.save(); x.beginPath(); x.roundRect(px, py, w, h, radius); x.clip();
  x.drawImage(img, px + (w - iw) * cx, py + (h - ih) * cy, iw, ih); x.restore();
}

function shade(x, w, h, from) {
  const g = x.createLinearGradient(0, from, 0, h);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.78)');
  x.fillStyle = g; x.fillRect(0, from, w, h - from);
}

function text(x, words, px, py, size, weight, max, colour = '#fff') {
  x.fillStyle = colour; size *= face[2];
  do { x.font = `${weight} ${size}px ${face[1]}, ${FONT}`; size -= 2; } while (size > 14 && x.measureText(words).width > max);
  x.fillText(words, px, py);
}

const columns = n => n <= 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : n <= 20 ? 4 : 6;
/** The place of each of `n` tiles, as [x, y, width, height]. */
function places(n, [px, py, w, h, gap]) {
  const cols = columns(n), rows = Math.ceil(n / cols), th = (h - gap * (rows - 1)) / rows;
  return Array.from({ length: n }, (_, i) => {
    const row = Math.floor(i / cols), inRow = Math.min(cols, n - row * cols), tw = (w - gap * (inRow - 1)) / inRow;
    return [px + (i % cols) * (tw + gap), py + row * (th + gap), tw, th];
  });
}
// Where the tiles go in each format, with and without a title above them.
const AREAS = { grid: [[24, 200, 1032, 1126, 14], [24, 24, 1032, 1302, 14]], story: [[56, 560, 968, 1040, 16], [56, 280, 968, 1320, 16]] };
const areaOf = (format, d) => AREAS[format][(d.look?.heading ?? true) ? 0 : 1];

function tiles(x, items, area, radius, labels = true) {
  const cols = columns(items.length), spots = places(items.length, area);
  items.forEach((c, i) => {
    const [tx, ty, tw, th] = spots[i];
    cover(x, c.img, tx, ty, tw, th, radius, c.crop);
    if (!labels) return;
    x.save(); x.beginPath(); x.roundRect(tx, ty, tw, th, radius); x.clip();
    const g = x.createLinearGradient(0, ty + th - 120, 0, ty + th);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.65)');
    x.fillStyle = g; x.fillRect(tx, ty + th - 120, tw, 120); x.restore();
    text(x, c.label, tx + 18, ty + th - 22, cols > 3 ? 24 : 32, 600, tw - 36);
  });
}

function photoPage(c, big, small, scale, [, back, ink], words = true) {
  const { canvas, x } = page(1080, 1350, scale, back);
  const [w, h] = sizeOf(c.img), wide = w > h * 1.05 && !c.crop;
  // A wide photo is shown whole instead of losing its sides, unless it's been cropped to fill the page.
  if (wide) x.drawImage(c.img, 0, Math.max(0, (words ? 560 : 675) - 540 * h / w), 1080, 1080 * h / w);
  else { cover(x, c.img, 0, 0, 1080, 1350, 0, c.crop); if (words) shade(x, 1080, 1350, 850); }
  if (c.selfie) {
    x.fillStyle = '#000'; x.beginPath(); x.roundRect(48, 48, 312, 412, 42); x.fill();
    cover(x, c.selfie, 54, 54, 300, 400, 36);
  }
  // On a wide photo the words are on the background, not on the picture.
  if (words) { const colour = wide ? ink : '#fff'; text(x, big, 64, 1218, 104, 700, 950, colour); text(x, small, 68, 1284, 42, 500, 950, colour); }
  return canvas;
}

export const FORMATS = {
  postcard: { name: 'Postcard', about: 'One full photo for your feed',
    draw: (d, s = 1) => [photoPage(d.items[0], ...d.card, s, backOf(d), d.look?.heading)] },
  grid: { name: 'Grid', about: 'Everything in one feed post',
    draw: (d, s = 1) => {
      const [, back, ink] = backOf(d), { canvas, x } = page(1080, 1350, s, back), heading = d.look?.heading ?? true;
      if (heading) {
        x.textAlign = 'right'; text(x, d.count, 1036, 152, 48, 600, 500, ink);
        const used = x.measureText(d.count).width; x.textAlign = 'left';
        text(x, d.title, 44, 158, 140, 800, 952 - used, ink);
      }
      tiles(x, d.items, areaOf('grid', d), 28, d.look?.labels);
      return [canvas];
    } },
  carousel: { name: 'Carousel', about: 'Swipe through, one at a time',
    draw: (d, s = 1, first = false) => {
      // Instagram allows 20 pictures in one post: the front page and up to 19 more.
      const heading = d.look?.heading ?? true, shown = d.items.slice(0, heading ? 19 : 20);
      const pages = list => list.map((c, i) => photoPage(c, c.label, c.small ?? `${i + 1} of ${shown.length}`, s, backOf(d), d.look?.labels));
      if (!heading) return pages(first ? shown.slice(0, 1) : shown); // no title, so no front page
      const { canvas, x } = page(1080, 1350, s);
      cover(x, shown[0].img, 0, 0, 1080, 1350, 0, shown[0].crop); x.fillStyle = 'rgba(0,0,0,.38)'; x.fillRect(0, 0, 1080, 1350);
      text(x, d.title, 56, 700, 380, 800, 970);
      text(x, d.about, 68, 790, 56, 600, 940);
      return first ? [canvas] : [canvas, ...pages(shown)];
    } },
  story: { name: 'Story', about: 'Full screen, for your story',
    draw: (d, s = 1) => {
      const [, back, ink] = backOf(d), { canvas, x } = page(1080, 1920, s, back), heading = d.look?.heading ?? true;
      if (heading) { text(x, d.title, 56, 420, 250, 800, 960, ink); text(x, d.count, 66, 500, 58, 600, 940, ink); }
      // Instagram covers the top and bottom of a story with its own buttons, so keep clear of them.
      tiles(x, d.items, areaOf('story', d), 32, d.look?.labels);
      return [canvas];
    } }
};

/**
 * Draws a post in someone's font, with their stickers on top. A sticker is { on, img, x, y, size, turn }: the picture it's on, its middle
 * as a share of that picture, its width as a share of the picture's, and degrees. Every picture says what it is in `dataset.on`.
 */
export function drawPost(format, d, scale = 1, first = false) {
  face = fontOf(d.look?.font);
  try {
    const pages = FORMATS[format].draw(d, scale, first), heading = d.look?.heading ?? true;
    const names = format === 'carousel' ? [...(heading ? ['front'] : []), ...d.items.map(i => i.key)] : ['all'];
    pages.forEach((canvas, i) => {
      canvas.dataset.on = names[i];
      const x = canvas.getContext('2d');
      for (const s of d.stickers ?? []) {
        if (s.on !== names[i] || !s.img) continue;
        const [iw, ih] = sizeOf(s.img), w = s.size * canvas.width, h = w * ih / iw;
        x.setTransform(1, 0, 0, 1, s.x * canvas.width, s.y * canvas.height); x.rotate(s.turn * Math.PI / 180);
        x.drawImage(s.img, -w / 2, -h / 2, w, h);
      }
    });
    return pages;
  } finally { face = FONTS.clean; }
}

/** The shape of the space a photo fills, as [width, height]. */
export const spaceOf = (format, d, i) => AREAS[format] ? places(d.items.length, areaOf(format, d))[i].slice(2) : [1080, 1350];

/** One photo cropped to a shape, for choosing the crop. */
export function drawCrop(img, w, h, crop) {
  const { canvas, x } = page(w, h, 1);
  cover(x, img, 0, 0, w, h, 0, crop);
  return canvas;
}

/** The "Beat my score" card, sized for a Story. Keeps clear of the top and bottom, where Instagram puts its buttons. */
export function drawScore({ percent, have, stamps, more, address }) {
  const { canvas, x } = page(1080, 1920, 1);
  x.fillStyle = '#fbf4e4'; x.fillRect(0, 0, 1080, 1920);
  // Fine wavy lines, like the pages of a passport.
  x.strokeStyle = '#eadfc4'; x.lineWidth = 2;
  for (let y = -40; y < 1960; y += 22) {
    x.beginPath();
    for (let i = 0; i <= 1080; i += 20) x.lineTo(i, y + 16 * Math.sin(i / 90 + y / 130));
    x.stroke();
  }
  const ink = '#15203a';
  x.textAlign = 'center';
  text(x, percent, 540, 510, 290, 800, 960, ink);
  text(x, `of the world, ${countryCount(have)}`, 540, 600, 60, 700, 940, ink);
  const n = stamps.length, cols = n <= 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : n <= 16 ? 4 : 5, rows = Math.ceil(n / cols);
  const cell = Math.min(980 / cols, 700 / rows, 400), top = 640 + (700 - rows * cell) / 2;
  stamps.forEach((img, i) => {
    const row = Math.floor(i / cols), inRow = Math.min(cols, n - row * cols), size = cell * 1.02;
    x.drawImage(img, 540 + (i % cols - inRow / 2) * cell - (size - cell) / 2, top + row * cell - (size - cell) / 2, size, size);
  });
  if (more > 0) text(x, `and ${more} more`, 540, 1392, 42, 700, 900, ink);
  x.fillStyle = '#d9281e'; x.beginPath(); x.roundRect(190, 1420, 700, 132, 66); x.fill();
  text(x, 'Beat my score', 540, 1510, 72, 800, 620);
  text(x, address || 'Arrivory', 540, 1610, address ? 38 : 48, 700, 960, ink);
  return canvas;
}
