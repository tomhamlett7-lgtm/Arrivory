// Stickers for posts, all drawn for Arrivory. Country and region stamps are stickers too, and come from stamps.js.

const star = Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 18 : 40, a = i * Math.PI / 5 - Math.PI / 2; return `${(50 + r * Math.cos(a)).toFixed(1)} ${(52 + r * Math.sin(a)).toFixed(1)}`; }).join('L');
const rays = Array.from({ length: 8 }, (_, i) => `<path transform="rotate(${i * 45} 50 50)" fill="#f59e0b" d="M46 8h8l-1.500 13h-5z"/>`).join('');

const DRAWN = {
  plane: ['Plane', '<path transform="translate(50 50) rotate(45) scale(3.300)" fill="#1f6fe5" d="M0-11c1.500 0 2 2 2 4v4l9 6v2.500L2 3v5l3 2.500V12l-5-1.500L-5 12v-1.500L-2 8V3l-9 2.500V3l9-6v-4c0-2 .5-4 2-4z"/>'],
  sun: ['Sun', `${rays}<circle cx="50" cy="50" r="23" fill="#fbbf24"/>`],
  palm: ['Palm tree', '<path fill="#9a6234" d="M47 42h7c-1 18 2 32 7 46H45c3-15 4-30 2-46z"/><path fill="#1e9e5a" d="M50 42C40 30 24 30 12 44c12-5 24-5 38-2zM50 42C60 30 76 30 88 44c-12-5-24-5-38-2zM50 42C36 38 24 48 22 64c8-12 16-18 28-22zM50 42c14-4 26 6 28 22-8-12-16-18-28-22zM50 42C42 30 42 18 54 8c2 12 2 22-4 34z"/>'],
  heart: ['Heart', '<path fill="#e5484d" d="M50 86C22 65 12 50 12 36a19 19 0 0 1 38-6 19 19 0 0 1 38 6c0 14-10 29-38 50z"/>'],
  star: ['Star', `<path fill="#fbbf24" d="M${star}z"/>`],
  camera: ['Camera', '<path fill="#33415c" d="M20 32h14l6-10h20l6 10h14a8 8 0 0 1 8 8v32a8 8 0 0 1-8 8H20a8 8 0 0 1-8-8V40a8 8 0 0 1 8-8z"/><circle cx="50" cy="55" r="17" fill="#dfe7f5"/><circle cx="50" cy="55" r="10" fill="#1f6fe5"/>'],
  pin: ['Map pin', '<path fill="#e5484d" d="M50 92C27 63 20 52 20 38a30 30 0 0 1 60 0c0 14-7 25-30 54z"/><circle cx="50" cy="38" r="11" fill="#fff"/>'],
  wave: ['Waves', '<circle cx="50" cy="50" r="40" fill="#38bdf8"/><path fill="#0b6fb8" d="M10.500 56q10-10 20 0t20 0 20 0 19 0A40 40 0 0 1 10.500 56z"/><path fill="#fff" d="M14 47q9-9 18 0t18 0 18 0 18 0v5q-9 9-18 0t-18 0-18 0-18 0z"/>'],
  icecream: ['Ice cream', '<path fill="#d99a4e" d="M29 48h42L50 93z"/><circle cx="50" cy="33" r="24" fill="#f9a8c4"/><path fill="#f9a8c4" d="M24 40h52v6q-6 9-13 0-6.500 9-13 0-6.500 9-13 0-7 9-13 0z"/><circle cx="58" cy="14" r="6" fill="#e5484d"/>'],
  suitcase: ['Suitcase', '<path fill="#33415c" d="M36 28V16a6 6 0 0 1 6-6h16a6 6 0 0 1 6 6v12h-7V17H43v11z"/><rect x="18" y="26" width="64" height="58" rx="9" fill="#f97316"/><path fill="#c2500a" d="M32 26h7v58h-7zM61 26h7v58h-7z"/>']
};
const SAYINGS = ['Take me back', 'Out of office', 'Wish you were here', 'Best trip ever'];
const COLOURS = ['#e5484d', '#1f6fe5', '#1f4d3a', '#f59e0b'];

const address = (w, h, inside) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * 4}" height="${h * 4}">${inside}</svg>`);

/** Every drawn sticker, as [id, name]. */
export const STICKERS = [...Object.entries(DRAWN).map(([id, [name]]) => [`art:${id}`, name]), ...SAYINGS.map((words, i) => [`say:${i}`, words])];

/** A drawn sticker as a picture address, with a white edge like one that's been cut out. Null if there's no such sticker. */
export function stickerPicture(id) {
  const [kind, name] = id.split(':');
  if (kind === 'art' && Object.hasOwn(DRAWN, name)) {
    const shapes = DRAWN[name][1];
    return address(112, 112, `<style>.edge *{fill:#fff;stroke:#fff;stroke-width:9px;stroke-linejoin:round}.edge [transform*=scale]{stroke-width:2.700px}</style><g transform="translate(6 6)"><g class="edge">${shapes}</g>${shapes}</g>`);
  }
  if (kind === 'say' && SAYINGS[name]) {
    const words = SAYINGS[name], w = words.length * 11 + 36;
    return address(w, 48, `<rect x="1" y="1" width="${w - 2}" height="46" rx="23" fill="#fff"/><rect x="4" y="4" width="${w - 8}" height="40" rx="20" fill="${COLOURS[name]}"/><text x="${w / 2}" y="31" text-anchor="middle" textLength="${w - 38}" lengthAdjust="spacingAndGlyphs" fill="#fff" style="font:800 20px -apple-system,system-ui,'Helvetica Neue',Arial,sans-serif">${words}</text>`);
  }
  return null;
}
