// Passport-style stamps for countries and regions. Each one carries the outline of its place, and always gets the same
// frame, colour and tilt, worked out from its code or name.
// They're our own designs, not copies of any country's real stamp.

const SHAPES = [
  s => `<circle cx="80" cy="80" r="${74 - s}"/>`,
  s => `<rect x="${5 + s}" y="${20 + s}" width="${150 - 2 * s}" height="${120 - 2 * s}" rx="${16 - s}"/>`,
  s => `<ellipse cx="80" cy="80" rx="${76 - s}" ry="${60 - s}"/>`,
  s => `<path d="M${40 + s * .6} ${16 + s}H${120 - s * .6}L${157 - s * 1.15} 80L${120 - s * .6} ${144 - s}H${40 + s * .6}L${3 + s * 1.15} 80z"/>`,
  s => `<path d="M${46 + s * .4} ${8 + s}H${114 - s * .4}L${152 - s} ${46 + s * .4}V${114 - s * .4}L${114 - s * .4} ${152 - s}H${46 + s * .4}L${8 + s} ${114 - s * .4}V${46 + s * .4}z"/>`,
  s => { // a scalloped edge
    const r = 66 - s, points = Array.from({ length: 16 }, (_, i) => [80 + r * Math.cos(i * Math.PI / 8), 80 + r * Math.sin(i * Math.PI / 8)].map(n => n.toFixed(1)));
    return `<path d="M${points[0]}${points.slice(1).concat([points[0]]).map(p => `A${(r * .2).toFixed(1)} ${(r * .2).toFixed(1)} 0 0 1 ${p}`).join('')}z"/>`;
  },
  s => `<path d="M${22 + s} ${152 - s}V${72 + s * .2}A${58 - s} ${64 - s} 0 0 1 ${138 - s} ${72 + s * .2}V${152 - s}z"/>`, // an arch
  s => `<path d="M80 ${6 + s}Q${108 - s * .5} ${20 + s} ${146 - s} ${20 + s}V${90 - s * .3}Q${146 - s} ${134 - s} 80 ${156 - s * 1.2}Q${14 + s} ${134 - s} ${14 + s} ${90 - s * .3}V${20 + s}Q${52 + s * .5} ${20 + s} 80 ${6 + s}z"/>`, // a shield
  s => `<path d="M${18 + s} ${14 + s}H${142 - s}V${66 - s * .4}A14 14 0 0 0 ${142 - s} ${94 + s * .4}V${146 - s}H${18 + s}V${94 + s * .4}A14 14 0 0 0 ${18 + s} ${66 - s * .4}z"/>`, // a ticket
  s => `<path d="M${Array.from({ length: 56 }, (_, i) => { const r = (i % 2 ? 68 : 75) - s, a = i * Math.PI / 28; return `${(80 + r * Math.cos(a)).toFixed(1)} ${(80 + r * Math.sin(a)).toFixed(1)}`; }).join('L')}z"/>`, // a sunburst
  s => s ? `<rect x="${17 + s}" y="${11 + s}" width="${126 - 2 * s}" height="${138 - 2 * s}"/>` : teeth(17, 11, 9, 10, 14), // a postage stamp
  s => `<rect x="${12 + s}" y="${12 + s}" width="${136 - 2 * s}" height="${136 - 2 * s}" rx="${34 - s}"/>`
];

/** A rectangle with a perforated edge, `across` by `down` bites of size `d`. */
function teeth(x, y, across, down, d) {
  const r = d * .3, flat = (d - 2 * r) / 2, side = (n, h, v) => Array(n).fill(`l${h * flat} ${v * flat}a${r} ${r} 0 0 0 ${h * 2 * r} ${v * 2 * r}l${h * flat} ${v * flat}`).join('');
  return `<path d="M${x} ${y}${side(across, 1, 0)}${side(down, 0, 1)}${side(across, -1, 0)}${side(down, 0, -1)}z"/>`;
}
// The room for the name, and for the small line under it, in each shape.
const WIDTH = [112, 122, 116, 112, 118, 100, 96, 106, 90, 108, 104, 114];
const NOTE = [84, 120, 88, 92, 98, 76, 96, 84, 104, 84, 104, 112];
const INKS = 6;

/** The same number every time for the same words. */
function hash(words) {
  let h = 2166136261;
  for (const c of words) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13;
  return h >>> 0;
}
const inkOf = key => (hash(key) >>> 8) % INKS;
const esc = s => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/** Splits a long name over two lines, as evenly as its words allow. */
function lines(name) {
  if (name.length <= 11 || !/[ –-]/.test(name)) return [name];
  const words = name.match(/[^ –-]*[ –-]?/g).filter(Boolean);
  let best = [name], size = name.length;
  for (let i = 1; i < words.length; i++) {
    const pair = [words.slice(0, i).join('').trim(), words.slice(i).join('').trim()], longest = Math.max(...pair.map(l => l.length));
    if (longest < size) { size = longest; best = pair; }
  }
  return best;
}

/**
 * Turns the outlines of a country or region into one small shape, `width` by `height`, centred on 0 0.
 * Keeps the biggest piece and what's near it, so France is France without its far-off islands.
 */
export function outline(rings, width = 84, height = 46) {
  const list = rings.map(r => {
    const flat = Math.cos((r.s + r.n) / 2 * Math.PI / 180);
    return { r, size: Math.abs(r.pts.reduce((n, [x, y], i) => { const [a, b] = r.pts[(i + 1) % r.pts.length]; return n + x * b - a * y; }, 0)) / 2 * flat };
  }).sort((a, b) => b.size - a.size);
  if (!list.length) return '';
  const main = list[0].r, flat = Math.cos((main.s + main.n) / 2 * Math.PI / 180), reach = Math.max(main.e - main.w, main.n - main.s) * .3;
  const near = list.filter(({ r, size }) => size >= list[0].size * .004 && r.w < main.e + reach && r.e > main.w - reach && r.s < main.n + reach && r.n > main.s - reach).map(l => l.r);
  const w = Math.min(...near.map(r => r.w)), e = Math.max(...near.map(r => r.e)), s = Math.min(...near.map(r => r.s)), n = Math.max(...near.map(r => r.n));
  const k = Math.min(width / ((e - w) * flat), height / (n - s));
  let points = 0;
  const path = near.map(r => {
    let px = 1e9, py = 1e9;
    const kept = [];
    for (const [lon, lat] of r.pts) {
      const x = (lon - (w + e) / 2) * flat * k, y = ((s + n) / 2 - lat) * k;
      if (Math.hypot(x - px, y - py) < .7) continue;
      kept.push(`${x.toFixed(1)} ${y.toFixed(1)}`); px = x; py = y;
    }
    if (kept.length < 3) return '';
    points += kept.length;
    return `M${kept.join('L')}z`;
  }).join('');
  // A speck such as Monaco has no shape at this scale, so it keeps the plane.
  return points < 4 || list[0].size < .002 ? '' : path;
}

const PLANE = '<path class="solid" transform="translate(80 AT) rotate(45) scale(1.5)" d="M0-11c1.500 0 2 2 2 4v4l9 6v2.500L2 3v5l3 2.500V12l-5-1.500L-5 12v-1.500L-2 8V3l-9 2.500V3l9-6v-4c0-2 .5-4 2-4z"/>';

/**
 * `key` settles the shape, colour and tilt. `note` is the small line at the bottom, such as the date; leave it out for
 * a stamp not collected yet. `art` is an outline. `gold` marks a country with every region explored.
 */
export function stamp(key, name, note, art = '', gold = false) {
  const h = hash(key), kind = h % SHAPES.length, tilt = note ? (h >>> 16) % 13 - 6 : 0, text = lines(name), two = text.length > 1;
  const size = Math.min(two ? 18 : 25, WIDTH[kind] / (Math.max(...text.map(l => l.length)) * .62)), step = size * 1.05;
  const last = two ? 107 : 105, art1 = two ? 49 : 56, scale = two ? .8 : 1, small = note && Math.min(12.5, NOTE[kind] / (note.length * .7));
  return `<svg class="stamp${gold ? ' gold' : note ? ` ink${inkOf(key)}` : ' blank'}" viewBox="0 0 160 160" aria-hidden="true"><g transform="rotate(${tilt} 80 80)">
    <g class="edge">${SHAPES[kind](0)}</g>${note ? `<g class="inner">${SHAPES[kind](6)}</g>` : ''}
    ${art ? `<path class="solid" fill-rule="evenodd" transform="translate(80 ${art1}) scale(${scale})" d="${art}"/>` : PLANE.replace('AT', art1 - 2)}
    ${text.map((l, i) => `<text x="80" y="${(last - (text.length - 1 - i) * step).toFixed(1)}" font-size="${size.toFixed(1)}">${esc(l)}</text>`).join('')}
    ${note ? `<text class="when" x="80" y="124" font-size="${small.toFixed(1)}">${esc(note)}</text>` : ''}</g></svg>`;
}

const LIGHT = ['#1f4fbf', '#b3261e', '#176b3a', '#6a35a8', '#0b6b78', '#9a4a00'];

/** The same stamp as a picture address, with its styles built in, for drawing on a card. `paper` fills it in, so it can be read on a photo. */
export function stampPicture(key, name, note, art, gold, paper = 'none') {
  const colour = gold ? '#8a6200' : LIGHT[inkOf(key)];
  const svg = stamp(key, name, note, art, gold).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" ')
    .replace('>', `><style>.edge>*{fill:${gold ? '#ffe9a8' : paper};stroke:${colour};stroke-width:${gold ? 5 : 3.4}}.inner>*{fill:none;stroke:${colour};stroke-width:1.2;stroke-dasharray:3 2.6}.solid,text{fill:${colour}}text{text-anchor:middle;font:800 20px -apple-system,system-ui,"Helvetica Neue",Arial,sans-serif}</style>`)
    .replace(/font-size="([\d.]+)"/g, 'style="font-size:$1px"');
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
