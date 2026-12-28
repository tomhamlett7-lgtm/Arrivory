// Maps drawn from the same outlines used to find where you are: the world, and each country's regions.

const WORLD = { west: -180, east: 180, top: 84, bottom: -57, tall: 1.15 };
const area = r => (r.e - r.w) * (r.n - r.s);

/** The part of the map a country needs: the main piece of every region. Its far-off specks don't count, or they'd shrink everything else. */
export function countryView(rings) {
  const biggest = Math.max(...rings.map(area)), main = rings.find(r => area(r) === biggest);
  // A country that crosses the 180° line appears twice, so stay on the side of its biggest piece.
  const chief = {};
  for (const r of rings) if (!(chief[r.code] && area(chief[r.code]) >= area(r))) chief[r.code] = r;
  const fit = rings.filter(r => (r === chief[r.code] || area(r) > biggest * 0.004) && Math.abs((r.w + r.e) / 2 - (main.w + main.e) / 2) < 120);
  const west = Math.min(...fit.map(r => r.w)), east = Math.max(...fit.map(r => r.e)), bottom = Math.min(...fit.map(r => r.s)), top = Math.max(...fit.map(r => r.n));
  const x = (east - west) * .02, y = (top - bottom) * .02;
  return { west: west - x, east: east + x, top: top + y, bottom: bottom - y, tall: Math.min(3, 1 / Math.cos((top + bottom) / 2 * Math.PI / 180)), max: 300 };
}

/** The part of the world around the countries in `codes`, filling a space `ratio` times as tall as it is wide where it can. */
export function aroundView(rings, codes, ratio) {
  const chief = {};
  for (const r of rings) if (codes.has(r.code) && !(chief[r.code] && area(chief[r.code]) >= area(r))) chief[r.code] = r;
  const list = Object.values(chief);
  if (!list.length) return WORLD;
  let west = Math.min(...list.map(r => r.w)) - 8, east = Math.max(...list.map(r => r.e)) + 8, bottom = Math.min(...list.map(r => r.s)) - 6, top = Math.max(...list.map(r => r.n)) + 6;
  if (east - west > 200) return WORLD;
  const tall = Math.min(2, 1 / Math.cos((top + bottom) / 2 * Math.PI / 180)), wide = Math.max(east - west, (top - bottom) * tall / ratio), high = wide * ratio / tall;
  const x = (east + west) / 2, y = (top + bottom) / 2;
  return { west: x - wide / 2, east: x + wide / 2, top: Math.min(WORLD.top, y + high / 2), bottom: Math.max(WORLD.bottom, y - high / 2), tall };
}

export function drawMap(canvas, rings, visited, colours, { west, east, top, bottom, tall, max = Infinity, width } = WORLD) {
  const w = width ?? canvas.clientWidth; // a width is given when the map is for print
  if (!w) return;
  const k = Math.min(w / (east - west), max / ((top - bottom) * tall)), h = (top - bottom) * k * tall, left = (w - (east - west) * k) / 2, dpr = width ? 1 : Math.min(3, devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  canvas.style.height = h + 'px';
  const c = canvas.getContext('2d');
  c.scale(dpr, dpr);
  const land = new Path2D(), been = new Path2D(), size = {};
  for (const r of rings) {
    if (r.code === 'AQ') continue;
    const big = area(r);
    if (visited.has(r.code) && !(size[r.code]?.area > big)) size[r.code] = { area: big, x: (r.w + r.e) / 2, y: (r.s + r.n) / 2 };
    if (big * k * k < 0.5) continue;
    const path = visited.has(r.code) ? been : land;
    let px = -99, py = -99;
    r.pts.forEach(([lon, lat], i) => {
      const x = left + (lon - west) * k, y = (top - lat) * k * tall;
      if (i && Math.abs(x - px) + Math.abs(y - py) < 0.4) return;
      i ? path.lineTo(x, y) : path.moveTo(x, y);
      px = x; py = y;
    });
    path.closePath();
  }
  c.lineWidth = 0.5; c.strokeStyle = colours.card; c.lineJoin = 'round';
  c.fillStyle = colours.land; c.fill(land, 'evenodd'); c.stroke(land);
  c.fillStyle = colours.tint; c.fill(been, 'evenodd'); c.stroke(been);
  // Small countries would be lost, so mark them with a dot.
  for (const s of Object.values(size)) {
    if (s.area * k * k > 14) continue;
    c.beginPath(); c.arc(left + (s.x - west) * k, (top - s.y) * k * tall, 2.4, 0, 7); c.fill();
  }
}
