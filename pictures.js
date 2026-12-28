// Drawn pictures: the sample trips and the Instagram formats.

const tools = c => {
  const x = c.getContext('2d');
  return {
    x,
    sky: (a, b, to = 1200) => { const g = x.createLinearGradient(0, 0, 0, to); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, 900, 1200); },
    shape: (colour, path) => { x.fillStyle = colour; x.fill(new Path2D(path)); },
    disc: (colour, cx, cy, r) => { x.fillStyle = colour; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); }
  };
};

const scenes = {
  beach({ sky, shape, disc }) {
    sky('#5cc0e0', '#fde6c8', 620); disc('#fff3cf', 690, 210, 78);
    shape('#c98a68', 'M0 560Q160 470 330 520T620 560V640H0z');
    shape('#1592a8', 'M0 560H900V900H0z'); shape('#54c1c0', 'M0 760Q300 700 520 770T900 750V960H0z');
    shape('#fff', 'M0 838Q280 776 520 842T900 818V850Q700 850 520 874T0 868z');
    shape('#f3cd94', 'M0 862Q280 800 520 868T900 844V1200H0z'); shape('#e2b475', 'M0 1090Q400 1010 900 1110V1200H0z');
    shape('#d9a868', 'M240 1050a150 26 0 1 0 300 0a150 26 0 1 0 -300 0z'); shape('#7b4a2c', 'M352 780h12l20 276h-14z');
    shape('#e8523f', 'M170 850Q210 690 350 700Q510 700 550 832Q360 770 170 850z'); shape('#fff0e2', 'M262 816Q290 716 350 700Q400 720 430 796Q340 780 262 816z');
  },
  hills({ sky, shape, disc, x }) {
    sky('#f7a35c', '#ffe9c4', 760); disc('#fff6da', 270, 330, 92);
    shape('#d9a877', 'M0 560Q200 450 420 530T900 480V1200H0z'); shape('#b39a55', 'M0 680Q260 540 520 650T900 600V1200H0z');
    shape('#7f8f3f', 'M0 860Q340 660 640 790T900 760V1200H0z'); shape('#f0dcae', 'M610 1200Q520 1010 640 900Q700 840 640 782L656 784Q740 850 700 920Q640 1030 800 1200z');
    shape('#4d6a30', 'M0 1000Q260 860 470 1010T720 1200H0z');
    for (const [a, b, h] of [[560, 790, 190], [600, 800, 230], [650, 806, 170], [740, 800, 210]]) { x.fillStyle = '#24401f'; x.beginPath(); x.ellipse(a, b - h / 2, 18, h / 2, 0, 0, 7); x.fill(); }
    shape('#f4e3cd', 'M770 700h96v80h-96z'); shape('#b8492f', 'M758 704l60-44 60 44z');
  },
  fjord({ sky, shape, disc }) {
    sky('#8a7bbd', '#ffc7a0', 700); disc('#fff0c9', 470, 566, 62);
    shape('#9a8fb8', 'M0 420L160 300 330 470 420 620H0z'); shape('#8579a8', 'M900 380L720 280 600 460 520 620H900z');
    shape('#4b4a78', 'M0 360L110 260 250 520 380 660H0z'); shape('#3d3c68', 'M900 460L800 330 660 560 560 660H900z');
    shape('#e98f7a', 'M0 640H900V1200H0z'); shape('#4a4f80', 'M0 640H390Q260 820 0 900z'); shape('#3b4070', 'M900 640H550Q660 860 900 960z');
    shape('#ffe2b5', 'M440 650h64l24 60h-110zM400 740h150l20 26H380zM360 810h220l16 24H340z');
    shape('#23264d', 'M0 1020Q240 960 420 1080T760 1200H0z'); shape('#b5382f', 'M100 940h130v90H100z'); shape('#2a1c35', 'M88 946l78-62 78 62z'); shape('#ffd98a', 'M146 966h34v32h-34z');
  },
  island({ sky, shape, disc, x }) {
    sky('#2f93cf', '#cdeaf0', 700); shape('#6c86a8', 'M430 560Q600 460 900 540V620H430z');
    shape('#0d6ea8', 'M0 600H900V1200H0z'); shape('#2b8fc0', 'M0 760Q420 700 900 780V840Q420 760 0 820z');
    shape('#b98a66', 'M0 520Q180 560 300 760T620 1200H0z');
    for (const [a, b, w, h] of [[0, 560, 150, 170], [120, 660, 150, 160], [30, 760, 190, 200], [230, 830, 150, 170], [120, 940, 220, 260], [350, 1020, 170, 180]]) {
      x.fillStyle = '#fff'; x.fillRect(a, b, w, h); x.fillStyle = '#d6e2ee'; x.fillRect(a + w * .72, b, w * .28, h); x.fillStyle = '#2465a8'; x.fillRect(a + w * .22, b + h * .4, w * .2, h * .32);
    }
    shape('#fff', 'M150 660a72 72 0 0 1 144 0z'); disc('#1c62ad', 222, 640, 64); shape('#fff', 'M150 650h144v30H150z');
    shape('#fff', 'M660 850l0-130 80 130z'); shape('#f3ece4', 'M610 862h170l-28 30h-120z');
    disc('#e0457b', 40, 1160, 70); disc('#f0679a', 100, 1190, 60); disc('#c9316a', 0, 1110, 48);
  },
  peaks({ sky, shape }) {
    sky('#6fb0e6', '#e9f4fb', 760);
    shape('#a3b9d4', 'M0 640L170 420 300 540 440 360 640 640V800H0z'); shape('#5f7ba3', 'M250 820L590 210 900 700V820z'); shape('#48638b', 'M590 210L640 480 580 640 700 820H900V700z');
    shape('#fff', 'M590 210L446 468l58-34 36 60 52-54 44 44 30-28 84 34z'); shape('#dbe6f2', 'M590 210l28 244 18 30 30-28 84 34z');
    shape('#2f5d44', 'M0 760Q240 700 480 780T900 740V960H0z'); shape('#2a7f98', 'M0 880H900V1060H0z'); shape('#7fc0cc', 'M180 930h420l-60 14H240zM420 986h330l-40 12H470z');
    shape('#6da04b', 'M0 1030Q400 960 900 1050V1200H0z'); shape('#d8402f', 'M90 1010h470q40 0 50 62H90z'); shape('#fff', 'M120 1024h70v24h-70zM210 1024h70v24h-70zM300 1024h70v24h-70zM390 1024h70v24h-70zM480 1024h70v24h-70z'); shape('#3b2a2a', 'M60 1072h600v10H60z');
  }
};

/** `later` flips the scene and warms the light, for a second day in the same place. */
export function drawScene(name, later = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 900; canvas.height = 1200;
  const t = tools(canvas);
  if (later) { t.x.translate(900, 0); t.x.scale(-1, 1); }
  scenes[name](t);
  if (later) { t.x.globalCompositeOperation = 'multiply'; t.x.fillStyle = '#ffc9a3'; t.x.fillRect(0, 0, 900, 1200); }
  return canvas;
}

// Instagram formats, for a year or for one trip. Each takes { title, count, about, card: [big, small], items } and returns its pictures.
// An item is { label, small, img, selfie }: one country in a year, or one day of a trip.

const FONT = '-apple-system, "SF Pro Display", system-ui, "Helvetica Neue", Arial, sans-serif';
const countryCount = n => `${n} ${n === 1 ? 'country' : 'countries'}`;

function page(w, h, scale) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
  const x = canvas.getContext('2d');
  x.scale(scale, scale);
  x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
  return { canvas, x };
}

function cover(x, img, px, py, w, h, radius = 0) {
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight), iw = img.naturalWidth * s, ih = img.naturalHeight * s;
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

function tiles(x, items, px, py, w, h, gap, radius) {
  const n = items.length, cols = n <= 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : n <= 20 ? 4 : 6;
  const rows = Math.ceil(n / cols), th = (h - gap * (rows - 1)) / rows;
  items.forEach((c, i) => {
    const row = Math.floor(i / cols), inRow = Math.min(cols, n - row * cols), tw = (w - gap * (inRow - 1)) / inRow;
    const tx = px + (i % cols) * (tw + gap), ty = py + row * (th + gap);
    cover(x, c.img, tx, ty, tw, th, radius);
    x.save(); x.beginPath(); x.roundRect(tx, ty, tw, th, radius); x.clip();
    const g = x.createLinearGradient(0, ty + th - 120, 0, ty + th);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.65)');
    x.fillStyle = g; x.fillRect(tx, ty + th - 120, tw, 120); x.restore();
    text(x, c.label, tx + 18, ty + th - 22, cols > 3 ? 24 : 32, 600, tw - 36);
  });
}

function photoPage(c, big, small, scale) {
  const { canvas, x } = page(1080, 1350, scale);
  cover(x, c.img, 0, 0, 1080, 1350); shade(x, 1080, 1350, 850);
  if (c.selfie) {
    x.fillStyle = '#000'; x.beginPath(); x.roundRect(48, 48, 312, 412, 42); x.fill();
    cover(x, c.selfie, 54, 54, 300, 400, 36);
  }
  text(x, big, 64, 1218, 104, 700, 950); text(x, small, 68, 1284, 42, 500, 950);
  return canvas;
}

export const FORMATS = {
  postcard: { name: 'Postcard', about: 'One full photo for your feed',
    draw: (d, s = 1) => [photoPage(d.items[0], ...d.card, s)] },
  grid: { name: 'Grid', about: 'Everything in one feed post',
    draw: (d, s = 1) => {
      const { canvas, x } = page(1080, 1350, s);
      x.textAlign = 'right'; text(x, d.count, 1036, 152, 48, 600, 500);
      const used = x.measureText(d.count).width; x.textAlign = 'left';
      text(x, d.title, 44, 158, 140, 800, 952 - used);
      tiles(x, d.items, 24, 200, 1032, 1126, 14, 28);
      return [canvas];
    } },
  carousel: { name: 'Carousel', about: 'Swipe through, one at a time',
    draw: (d, s = 1, first = false) => {
      // Instagram allows 20 pictures in one post: the front page and up to 19 more.
      const shown = d.items.slice(0, 19), { canvas, x } = page(1080, 1350, s);
      cover(x, shown[0].img, 0, 0, 1080, 1350); x.fillStyle = 'rgba(0,0,0,.38)'; x.fillRect(0, 0, 1080, 1350);
      text(x, d.title, 56, 700, 380, 800, 970);
      text(x, d.about, 68, 790, 56, 600, 940);
      return first ? [canvas] : [canvas, ...shown.map((c, i) => photoPage(c, c.label, c.small ?? `${i + 1} of ${shown.length}`, s))];
    } },
  story: { name: 'Story', about: 'Full screen, for your story',
    draw: (d, s = 1) => {
      const { canvas, x } = page(1080, 1920, s);
      text(x, d.title, 56, 420, 250, 800, 960);
      text(x, d.count, 66, 500, 58, 600, 940);
      // Instagram covers the top and bottom of a story with its own buttons, so keep clear of them.
      tiles(x, d.items, 56, 560, 968, 1040, 16, 32);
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
