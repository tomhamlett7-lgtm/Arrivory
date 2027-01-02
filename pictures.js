// The Instagram formats and the score card, drawn as pictures.

// Instagram formats, for a year or for one trip. Each takes { title, count, about, card: [big, small], items } and returns its pictures.
// An item is { label, small, img, selfie }: one country in a year, or one day of a trip.
// `look` is { back, heading, labels }: a colour from BACKS, and whether to write the title and the words on the photos.

/** Backgrounds to choose from, with the colour for words on top. */
export const BACKS = { black: ['Black', '#000', '#fff'], white: ['White', '#fff', '#15203a'], cream: ['Cream', '#fbf4e4', '#15203a'], navy: ['Navy', '#14315c', '#fff'], green: ['Green', '#1f4d3a', '#fff'], coral: ['Coral', '#d9503f', '#fff'] };
const backOf = d => Object.hasOwn(BACKS, d.look?.back ?? '') ? BACKS[d.look.back] : BACKS.black;

const FONT = '-apple-system, "SF Pro Display", system-ui, "Helvetica Neue", Arial, sans-serif';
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

function cover(x, img, px, py, w, h, radius = 0) {
  const [nw, nh] = sizeOf(img), s = Math.max(w / nw, h / nh), iw = nw * s, ih = nh * s;
  x.save(); x.beginPath(); x.roundRect(px, py, w, h, radius); x.clip();
  x.drawImage(img, px + (w - iw) / 2, py + (h - ih) / 2, iw, ih); x.restore();
}

function shade(x, w, h, from) {
  const g = x.createLinearGradient(0, from, 0, h);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.78)');
  x.fillStyle = g; x.fillRect(0, from, w, h - from);
}

function text(x, words, px, py, size, weight, max, colour = '#fff') {
  x.fillStyle = colour;
  do { x.font = `${weight} ${size}px ${FONT}`; size -= 2; } while (size > 14 && x.measureText(words).width > max);
  x.fillText(words, px, py);
}

function tiles(x, items, px, py, w, h, gap, radius, labels = true) {
  const n = items.length, cols = n <= 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : n <= 20 ? 4 : 6;
  const rows = Math.ceil(n / cols), th = (h - gap * (rows - 1)) / rows;
  items.forEach((c, i) => {
    const row = Math.floor(i / cols), inRow = Math.min(cols, n - row * cols), tw = (w - gap * (inRow - 1)) / inRow;
    const tx = px + (i % cols) * (tw + gap), ty = py + row * (th + gap);
    cover(x, c.img, tx, ty, tw, th, radius);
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
  const [w, h] = sizeOf(c.img), wide = w > h * 1.05;
  // A wide photo is shown whole instead of losing its sides.
  if (wide) x.drawImage(c.img, 0, Math.max(0, (words ? 560 : 675) - 540 * h / w), 1080, 1080 * h / w);
  else { cover(x, c.img, 0, 0, 1080, 1350); if (words) shade(x, 1080, 1350, 850); }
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
      tiles(x, d.items, 24, heading ? 200 : 24, 1032, heading ? 1126 : 1302, 14, 28, d.look?.labels);
      return [canvas];
    } },
  carousel: { name: 'Carousel', about: 'Swipe through, one at a time',
    draw: (d, s = 1, first = false) => {
      // Instagram allows 20 pictures in one post: the front page and up to 19 more.
      const heading = d.look?.heading ?? true, shown = d.items.slice(0, heading ? 19 : 20);
      const pages = list => list.map((c, i) => photoPage(c, c.label, c.small ?? `${i + 1} of ${shown.length}`, s, backOf(d), d.look?.labels));
      if (!heading) return pages(first ? shown.slice(0, 1) : shown); // no title, so no front page
      const { canvas, x } = page(1080, 1350, s);
      cover(x, shown[0].img, 0, 0, 1080, 1350); x.fillStyle = 'rgba(0,0,0,.38)'; x.fillRect(0, 0, 1080, 1350);
      text(x, d.title, 56, 700, 380, 800, 970);
      text(x, d.about, 68, 790, 56, 600, 940);
      return first ? [canvas] : [canvas, ...pages(shown)];
    } },
  story: { name: 'Story', about: 'Full screen, for your story',
    draw: (d, s = 1) => {
      const [, back, ink] = backOf(d), { canvas, x } = page(1080, 1920, s, back), heading = d.look?.heading ?? true;
      if (heading) { text(x, d.title, 56, 420, 250, 800, 960, ink); text(x, d.count, 66, 500, 58, 600, 940, ink); }
      // Instagram covers the top and bottom of a story with its own buttons, so keep clear of them.
      tiles(x, d.items, 56, heading ? 560 : 280, 968, heading ? 1040 : 1320, 16, 32, d.look?.labels);
      return [canvas];
    } }
};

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
