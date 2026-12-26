// Passport-style stamps. Each country always gets the same shape, colour and tilt, worked out from its code.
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
  }
];
const WIDTH = [116, 122, 118, 116, 118, 106];
const INKS = 6;

const hash = code => (code.charCodeAt(0) * 31 + code.charCodeAt(1) * 17) >>> 0;
const esc = s => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/** Splits a long name over two lines, as evenly as its words allow. */
function lines(name) {
  if (name.length <= 11 || !name.includes(' ')) return [name];
  const words = name.split(' ');
  let best = [name], size = name.length;
  for (let i = 1; i < words.length; i++) {
    const pair = [words.slice(0, i).join(' '), words.slice(i).join(' ')], longest = Math.max(...pair.map(l => l.length));
    if (longest < size) { size = longest; best = pair; }
  }
  return best;
}

/** `note` is the small line at the bottom, such as the date. Leave it out for a stamp not collected yet. */
export function stamp(code, name, note) {
  const h = hash(code), kind = h % SHAPES.length, tilt = note ? h % 15 - 7 : 0, text = lines(name);
  const size = Math.min(text.length > 1 && note ? 20 : 27, WIDTH[kind] / (Math.max(...text.map(l => l.length)) * .6)), step = size * 1.08;
  const middle = note ? (text.length > 1 ? 83 : 86) : 80, top = middle - (text.length - 1) * step / 2 + size * .34;
  return `<svg class="stamp${note ? ` ink${(h * 7 >> 4) % INKS}` : ' blank'}" viewBox="0 0 160 160" aria-hidden="true"><g transform="rotate(${tilt} 80 80)">
    <g class="edge">${SHAPES[kind](0)}</g>${note ? `<g class="inner">${SHAPES[kind](7)}</g>
    <path class="solid" transform="translate(80 45) rotate(45) scale(1.05)" d="M0-11c1.500 0 2 2 2 4v4l9 6v2.500L2 3v5l3 2.500V12l-5-1.500L-5 12v-1.500L-2 8V3l-9 2.500V3l9-6v-4c0-2 .5-4 2-4z"/>` : ''}
    ${text.map((l, i) => `<text x="80" y="${(top + i * step).toFixed(1)}" font-size="${size.toFixed(1)}">${esc(l)}</text>`).join('')}
    ${note ? `<text class="when" x="80" y="${kind === 5 ? 118 : 123}" font-size="${kind === 5 ? 11.5 : 13}">${esc(note)}</text>` : ''}</g></svg>`;
}

const LIGHT = ['#1f4fbf', '#b3261e', '#176b3a', '#6a35a8', '#0b6b78', '#9a4a00'];

/** The same stamp as a picture address, with its styles built in, for drawing on a card. */
export function stampPicture(code, name, note) {
  const colour = LIGHT[(hash(code) * 7 >> 4) % INKS];
  const svg = stamp(code, name, note).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" ')
    .replace('>', `><style>.edge>*{fill:none;stroke:${colour};stroke-width:3.4}.inner>*{fill:none;stroke:${colour};stroke-width:1.2;stroke-dasharray:3 2.6}.solid,text{fill:${colour}}text{text-anchor:middle;font:800 20px -apple-system,system-ui,"Helvetica Neue",Arial,sans-serif}</style>`)
    .replace(/font-size="([\d.]+)"/g, 'style="font-size:$1px"');
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}
