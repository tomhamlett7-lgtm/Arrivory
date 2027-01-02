// Extra photos from your own library. They sit beside the timed daily photos and never count as one.

/** When a photo was taken, from the details the camera hides in the file. Null if they aren't there. Takes the start of the file.
 * With `asShown`, the time zone is left out, so 8am in Tokyo stays 8am on that day wherever this phone is now. */
export function takenAt(buffer, asShown = false) {
  const bytes = new Uint8Array(buffer), view = new DataView(buffer);
  for (let i = 0; i + 14 < bytes.length; i++) {
    // "Exif", two zeros, then II or MM for which way round the numbers are.
    if (bytes[i] !== 69 || bytes[i + 1] !== 120 || bytes[i + 2] !== 105 || bytes[i + 3] !== 102 || bytes[i + 4] || bytes[i + 5]) continue;
    const start = i + 6, little = bytes[start] === 73;
    try {
      if (view.getUint16(start + 2, little) !== 42) continue;
      const entries = at => Array.from({ length: view.getUint16(start + at, little) }, (_, n) => start + at + 2 + n * 12);
      const find = (list, tag) => list.find(e => view.getUint16(e, little) === tag);
      const words = e => {
        const size = view.getUint32(e + 4, little), from = size > 4 ? start + view.getUint32(e + 8, little) : e + 8;
        return String.fromCharCode(...bytes.subarray(from, from + Math.min(size, 40))).replace(/\0.*$/s, '').trim();
      };
      const details = find(entries(view.getUint32(start + 4, little)), 0x8769);
      if (!details) return null;
      const list = entries(view.getUint32(details + 8, little)), date = find(list, 0x9003), zone = find(list, 0x9011);
      const d = date && words(date).match(/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)$/);
      if (!d) return null;
      const offset = zone && !asShown ? words(zone) : '';
      return new Date(`${d[1]}-${d[2]}-${d[3]}T${d[4]}:${d[5]}:${d[6]}${/^[+-]\d\d:\d\d$/.test(offset) ? offset : ''}`).getTime() || null;
    } catch { return null; }
  }
  return null;
}

/** Where a photo belongs in a trip. One with no date, or a date outside the trip, goes at the end and is marked as undated. */
export function placeIn(trip, taken, modified, now) {
  const DAY = 864e5, end = trip.endedAt ?? now, fits = at => at && at >= trip.landedAt - DAY && at <= Math.min(now, end + DAY);
  if (fits(taken)) return { at: taken };
  // A file's own date only helps if it isn't just the moment it was picked.
  if (!taken && fits(modified) && modified < now - 6e5) return { at: modified };
  return { at: Math.max(trip.landedAt, Math.min(now, end)), undated: true };
}
