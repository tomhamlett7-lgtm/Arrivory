// The world map on the World tab, drawn from the same borders used to find your country.
export function drawMap(canvas, rings, visited, colours) {
  const w = canvas.clientWidth, top = 84, bottom = -57;
  if (!w) return;
  const k = w / 360, h = (top - bottom) * k * 1.15, dpr = Math.min(3, devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  canvas.style.height = h + 'px';
  const c = canvas.getContext('2d');
  c.scale(dpr, dpr);
  const land = new Path2D(), been = new Path2D(), size = {};
  for (const r of rings) {
    if (r.code === 'AQ') continue;
    const area = (r.e - r.w) * (r.n - r.s);
    if (visited.has(r.code) && !(size[r.code]?.area > area)) size[r.code] = { area, x: (r.w + r.e) / 2, y: (r.s + r.n) / 2 };
    if (area * k * k < 0.5) continue;
    const path = visited.has(r.code) ? been : land;
    let px = -99, py = -99;
    r.pts.forEach(([lon, lat], i) => {
      const x = (lon + 180) * k, y = (top - lat) * k * 1.15;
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
    c.beginPath(); c.arc((s.x + 180) * k, (top - s.y) * k * 1.15, 2.4, 0, 7); c.fill();
  }
}
