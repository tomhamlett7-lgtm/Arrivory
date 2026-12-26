import { newTracker, arrive, pretendArrival, changeHome, yearDumps, daysUntilOpen, delayText, flag, readBorders, countryAt } from './logic.js';
import { drawScene, drawPoster } from './pictures.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
const names = new Intl.DisplayNames(['en-GB'], { type: 'region' });
const countryName = code => { try { return names.of(code) || code; } catch { return code; } };
const niceDate = at => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const totals = d => `${plural(d.countries.length, 'country', 'countries')}, ${plural(d.photos.length, 'photo', 'photos')}`;
const stamp = p => `<span class="stamp"><span><b>${esc(countryName(p.code))}</b>${niceDate(p.at)}</span></span>`;

// Saving. Everything lives in this browser's own database.

let db = null, tracker = newTracker(), photos = [], problem = '', where = '';

const request = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });

async function openStore() {
  const open = indexedDB.open('travels', 1);
  open.onupgradeneeded = () => {
    open.result.createObjectStore('photos', { keyPath: 'id' });
    open.result.createObjectStore('state');
  };
  db = await request(open);
  const t = db.transaction(['photos', 'state']);
  const [saved, state] = await Promise.all([request(t.objectStore('photos').getAll()), request(t.objectStore('state').get('tracker'))]);
  photos = saved;
  if (state) tracker = { ...tracker, ...state };
}

/** Runs one all-or-nothing write. Rejects if the browser couldn't save it. */
function write(change) {
  if (!db) return Promise.resolve();
  return new Promise((ok, no) => {
    const t = db.transaction(['photos', 'state'], 'readwrite');
    t.oncomplete = () => ok();
    t.onerror = t.onabort = () => no(t.error || new Error('The browser stopped the save'));
    t.objectStore('state').put(tracker, 'tracker');
    change?.(t.objectStore('photos'));
  });
}

async function saveState() {
  try { await write(); } catch { problem = "Your browser couldn't save that change."; }
}

const urls = new Map();
function photoUrl(p, part = 'photo') {
  const key = p.id + part;
  if (!urls.has(key)) urls.set(key, URL.createObjectURL(new Blob([p[part]], { type: 'image/jpeg' })));
  return urls.get(key);
}
function forgetUrls(p) {
  for (const key of [p.id + 'photo', p.id + 'selfie']) {
    if (urls.has(key)) { URL.revokeObjectURL(urls.get(key)); urls.delete(key); }
  }
}

// Photos

function loadImage(src) {
  return new Promise((ok, no) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => no(new Error('unreadable'));
    img.src = src;
  });
}

const toJpeg = canvas => new Promise((ok, no) =>
  canvas.toBlob(b => b ? b.arrayBuffer().then(ok, no) : no(new Error('empty')), 'image/jpeg', 0.84));

/** Shrinks a photo to a sensible size. This also drops hidden details such as its GPS position. */
async function shrink(file) {
  const src = URL.createObjectURL(file);
  try {
    const img = await loadImage(src);
    const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    return await toJpeg(canvas);
  } finally { URL.revokeObjectURL(src); }
}

// Finding your country

let bordersReady = null;
const borders = () => bordersReady ||= fetch('borders.json')
  .then(r => { if (!r.ok) throw new Error('missing'); return r.json(); })
  .then(readBorders)
  .catch(e => { bordersReady = null; throw e; });

let checking = false;
function checkCountry() {
  if (checking) return;
  if (!navigator.geolocation) { where = "This browser can't share its location."; return render(); }
  checking = true; where = 'Checking your country…'; render();
  const done = text => { checking = false; where = text; render(); };
  navigator.geolocation.getCurrentPosition(async pos => {
    try {
      const code = countryAt(await borders(), pos.coords.latitude, pos.coords.longitude);
      if (!code) return done("You don't seem to be in a country right now.");
      arrive(tracker, code, Date.now(), newId());
      tracker.locationOn = true;
      await saveState();
      done(`You're in ${countryName(code)}`);
    } catch { done("Couldn't load the country map. Check your connection and try again."); }
  }, async err => {
    if (err.code === 1) {
      tracker.locationOn = false;
      await saveState();
      done('Location is blocked for this page, but you can still pretend to land.');
    } else done("Couldn't find your location. Try again in a moment.");
  }, { enableHighAccuracy: false, timeout: 20000, maximumAge: 0 });
}

// Home screen

const plane = `<svg viewBox="0 0 300 390" role="img" aria-label="View of a coastline through a plane window">
<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4fb3d1"/><stop offset="1" stop-color="#ffe0c2"/></linearGradient>
<linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c8aa3"/><stop offset="1" stop-color="#0b5670"/></linearGradient>
<clipPath id="pane"><rect x="42" y="42" width="216" height="306" rx="96"/></clipPath></defs>
<rect x="4" y="4" width="292" height="382" rx="132" fill="#6b1730"/><rect x="18" y="18" width="264" height="354" rx="120" fill="#ffeee1"/>
<rect x="30" y="30" width="240" height="330" rx="108" fill="#e3c3b0"/>
<g clip-path="url(#pane)"><rect x="42" y="42" width="216" height="306" fill="url(#sky)"/><circle cx="196" cy="118" r="26" fill="#fff4d6"/>
<path d="M30 196q30-34 62-16 20-30 54-8 34-8 40 24z" fill="#fff" opacity=".85"/>
<path d="M42 214h216v140H42z" fill="url(#sea)"/><path d="M150 214q24-30 52-22 26-22 64-8v44h-120z" fill="#7a9a5b"/><path d="M200 214q20-18 66-14v24h-70z" fill="#567b48"/>
<path d="M42 262q60-22 96 12 34 34 126 22v60H42z" fill="#f4cf9b"/><path d="M42 278q56-16 88 12 40 34 134 22v44H42z" fill="#8bab63"/>
<path d="M36 352L176 236l22 0-60 116z" fill="#f7f1ea"/><path d="M36 352L176 236l6 0L70 352z" fill="#d3c2ba"/><path d="M176 236l8-26 14 0 0 26z" fill="#ff7a5c"/></g>
<path d="M66 128q4-60 62-72" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".55"/></svg>`;

function render() {
  const now = Date.now(), years = yearDumps(photos);
  const status = where || (tracker.locationOn ? '' : `Home: ${countryName(tracker.home)}`);
  $('home').innerHTML = `
    ${problem ? `<p class="problem" role="alert">${esc(problem)}</p>` : ''}
    <div class="status"><span role="status">${esc(status)}</span><button id="check" ${checking ? 'disabled' : ''}>${tracker.locationOn ? 'Check again' : 'Turn on location'}</button></div>
    ${tracker.waiting.map(p => `<section class="landed"><div class="flag">${flag(p.code)}</div>
      <h2>You've landed in ${esc(countryName(p.code))}</h2><p>${esc(delayText(p.at, now)) === 'Taken on time' ? 'Just now' : `Arrived ${niceDate(p.at)}`}. Take a photo of wherever you are.</p>
      <button class="big" data-take="${esc(p.id)}">Take your photo</button><button class="link" data-skip="${esc(p.id)}">Skip this one</button></section>`).join('')}
    ${!photos.length && !tracker.waiting.length ? `<section class="hero">${plane}<h2>Your trips start here</h2>
      <p>Open Passport Diary when you reach a new country and it will ask you for one photo.</p>
      <div><button class="big" data-samples>See it with sample trips</button><button class="big quiet" data-settings>Pretend to land somewhere</button></div></section>` : ''}
    ${years.map(d => { const days = daysUntilOpen(d.year, now); return `<section class="year"><div><h2>${d.year}</h2><p>${totals(d)}</p></div>
      <button class="big" data-play="${d.year}">${days ? 'Preview your year dump' : 'Play your year dump'}</button>
      ${days ? `<p class="small">Opens in ${plural(days, 'day', 'days')}, on 31 December. The early preview is for the demo.</p>` : ''}
      <div class="grid">${[...d.photos].reverse().map(p => `<button class="tile" data-open="${esc(p.id)}" aria-label="${esc(countryName(p.code))}, ${niceDate(p.at)}">
        <img src="${photoUrl(p)}" alt="">${p.sample ? '<span class="tag">Sample</span>' : ''}${stamp(p)}</button>`).join('')}</div></section>`; }).join('')}`;
  $('samples').textContent = photos.some(p => p.sample) ? 'Reset sample trips' : 'Add five sample trips';
  $('clear-samples').hidden = !photos.some(p => p.sample);
}

$('home').addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.id === 'check') checkCountry();
  else if (b.dataset.take) openCapture(tracker.waiting.find(p => p.id === b.dataset.take));
  else if (b.dataset.skip) { tracker.waiting = tracker.waiting.filter(p => p.id !== b.dataset.skip); await saveState(); render(); }
  else if (b.dataset.open) openDetail(photos.find(p => p.id === b.dataset.open));
  else if (b.dataset.play) playDump(yearDumps(photos).find(d => d.year === +b.dataset.play));
  else if ('samples' in b.dataset) addSamples();
  else if ('settings' in b.dataset) $('settings').showModal();
});

document.addEventListener('click', e => { if (e.target.closest('[data-close]')) e.target.closest('dialog').close(); });

// Taking a photo

let prompt = null, shots = {}, previews = [];

function openCapture(p) {
  prompt = p; shots = {};
  $('capture-title').textContent = `${countryName(p.code)} ${flag(p.code)}`;
  $('caption').value = ''; $('capture-problem').textContent = '';
  showShots();
  $('capture').showModal();
}

function showShots() {
  previews.forEach(URL.revokeObjectURL);
  previews = [shots.photo, shots.selfie].filter(Boolean).map(b => URL.createObjectURL(new Blob([b], { type: 'image/jpeg' })));
  const has = !!shots.photo;
  $('shot').hidden = $('caption-label').hidden = $('save').hidden = $('take-selfie').hidden = !has;
  $('shot-hint').hidden = has;
  $('shot').innerHTML = has ? `<img src="${previews[0]}" alt="Your photo">${shots.selfie ? `<img class="selfie" src="${previews[1]}" alt="Your selfie">` : ''}` : '';
  $('take-main').className = has ? 'link file' : 'big file';
  $('take-main').firstElementChild.textContent = has ? 'Retake photo' : 'Take your photo';
  $('take-selfie').firstElementChild.textContent = shots.selfie ? 'Retake selfie' : 'Add a selfie';
}

for (const [id, part] of [['file-main', 'photo'], ['file-library', 'photo'], ['file-selfie', 'selfie']]) {
  $(id).addEventListener('change', async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const asked = prompt;
    try {
      const data = await shrink(file);
      if (prompt !== asked) return;
      shots[part] = data;
      $('capture-problem').textContent = '';
      showShots();
    } catch { $('capture-problem').textContent = "That photo couldn't be opened. Try another one."; }
  });
}

$('save').addEventListener('click', async () => {
  const button = $('save');
  if (button.disabled) return;
  button.disabled = true;
  const photo = { id: newId(), code: prompt.code, at: Date.now(), arrived: prompt.at, caption: $('caption').value.trim(), photo: shots.photo, selfie: shots.selfie || null, sample: false };
  const before = tracker.waiting;
  tracker.waiting = before.filter(p => p.id !== prompt.id);
  try {
    await write(store => store.put(photo));
    photos.push(photo);
    navigator.storage?.persist?.().catch(() => {});
    $('capture').close();
    render();
  } catch {
    tracker.waiting = before;
    $('capture-problem').textContent = "Your photo couldn't be saved. Your phone may be low on space.";
  } finally { button.disabled = false; }
});

// One photo

function openDetail(p) {
  $('detail').innerHTML = `<div class="bar"><h2>${esc(countryName(p.code))}</h2><button class="round" data-close aria-label="Close">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="photo"><img src="${photoUrl(p)}" alt="${esc(p.caption || countryName(p.code))}">${p.selfie ? `<img class="selfie" src="${photoUrl(p, 'selfie')}" alt="Your selfie">` : ''}</div>
    ${p.caption ? `<h3>${esc(p.caption)}</h3>` : ''}<p>${niceDate(p.at)}. ${delayText(p.arrived, p.at)}.</p>
    <button class="link" id="delete">Delete photo</button>`;
  $('delete').onclick = async e => {
    if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = 'Tap again to delete it for good'; return; }
    try {
      await write(store => store.delete(p.id));
      photos = photos.filter(x => x.id !== p.id);
      forgetUrls(p);
      $('detail').close(); render();
    } catch { e.target.textContent = "Couldn't delete it. Tap to try again"; }
  };
  $('detail').showModal();
}

// Year dump

let timer = 0, dump = null, page = 0, poster = null;

async function playDump(d) {
  dump = d; page = 0; poster = null;
  $('dump').showModal();
  showPage();
  try {
    // The poster holds nine photos, spread evenly across the year.
    const count = Math.min(9, d.photos.length);
    const chosen = Array.from({ length: count }, (_, i) => d.photos[Math.floor(i * d.photos.length / count)]);
    const images = await Promise.all(chosen.map(async p => ({ img: await loadImage(photoUrl(p)), flag: flag(p.code) })));
    await document.fonts.load('900 100px Gabarito');
    const canvas = drawPoster(d.year, totals(d), images);
    const file = new File([await toJpeg(canvas)], `passport-diary-${d.year}.jpg`, { type: 'image/jpeg' });
    if (dump !== d) return;
    poster = { file, url: URL.createObjectURL(file) };
    if (page === d.photos.length + 1) showPage();
  } catch { if (dump === d) { poster = { failed: true }; if (page === d.photos.length + 1) showPage(); } }
}

function showPage() {
  clearTimeout(timer);
  const last = dump.photos.length + 1;
  let slide;
  if (page === 0) {
    slide = `<div class="slide intro"><strong>${dump.year}</strong><b>${totals(dump)}</b><span>${dump.countries.map(flag).join(' ')}</span></div>`;
  } else if (page < last) {
    const p = dump.photos[page - 1];
    slide = `<div class="slide"><img class="full" src="${photoUrl(p)}" alt="${esc(p.caption || countryName(p.code))}"><div class="words">
      ${p.selfie ? `<img class="selfie" src="${photoUrl(p, 'selfie')}" alt="Your selfie">` : ''}${stamp(p)}${p.caption ? `<p>${esc(p.caption)}</p>` : ''}</div></div>`;
  } else {
    const canShare = poster?.file && navigator.canShare?.({ files: [poster.file] });
    slide = `<div class="slide end">${poster?.url ? `<img src="${poster.url}" alt="Poster of your ${dump.year} trips">` : `<p>${poster?.failed ? "The poster couldn't be made." : 'Making your poster…'}</p>`}
      ${canShare ? '<button class="big" id="share">Share or save the poster</button>' : poster?.url ? '<p class="small">Press and hold the poster to save it.</p>' : ''}
      <button class="link" id="again">Watch again</button></div>`;
  }
  $('dump').innerHTML = `<div class="stage"><div class="bars">${Array.from({ length: last + 1 }, (_, i) => `<i class="${i < page ? 'done' : i === page ? (page === last ? 'done' : 'now') : ''}"></i>`).join('')}</div>
    ${slide}${page < last ? '<button class="tap" aria-label="Previous"></button><button class="tap next" aria-label="Next"></button>' : ''}
    <button class="round" data-close aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>`;
  if (page < last) timer = setTimeout(() => turn(1), 4000);
}

function turn(by) {
  const to = Math.max(0, Math.min(dump.photos.length + 1, page + by));
  if (to !== page) { page = to; showPage(); }
}

$('dump').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.classList.contains('tap')) turn(b.classList.contains('next') ? 1 : -1);
  if (b.id === 'again') { page = 0; showPage(); }
  if (b.id === 'share') navigator.share({ files: [poster.file], title: `My ${dump.year} travels` }).catch(() => {});
});
$('dump').addEventListener('keydown', e => {
  if (e.key === 'ArrowRight') turn(1);
  if (e.key === 'ArrowLeft') turn(-1);
});
$('dump').addEventListener('close', () => {
  clearTimeout(timer);
  if (poster?.url) URL.revokeObjectURL(poster.url);
  dump = null; $('dump').innerHTML = '';
});

// Demo and settings

async function addSamples() {
  const year = new Date().getFullYear();
  const trips = [['ES', 1, 14, 'Off the plane, straight to the beach', 'beach'], ['IT', 3, 9, 'Hills for days', 'hills'], ['NO', 5, 21, 'Still light at midnight', 'fjord'],
    ['GR', 7, 3, 'First swim of the trip', 'island'], ['CH', 9, 18, 'Worth the early train', 'peaks']];
  try {
    const made = [];
    for (const [code, month, day, caption, scene] of trips) {
      const at = new Date(year, month, day, 15, 20).getTime();
      made.push({ id: newId(), code, at, arrived: at - day * 60000, caption, photo: await toJpeg(drawScene(scene)), selfie: null, sample: true });
    }
    const old = photos.filter(p => p.sample);
    await write(store => { old.forEach(p => store.delete(p.id)); made.forEach(p => store.put(p)); });
    old.forEach(forgetUrls);
    photos = [...photos.filter(p => !p.sample), ...made];
  } catch { problem = "The sample trips couldn't be added."; }
  $('settings').close(); render(); scrollTo(0, 0);
}

$('open-settings').onclick = () => $('settings').showModal();
$('samples').onclick = addSamples;
$('clear-samples').onclick = async () => {
  const old = photos.filter(p => p.sample);
  try {
    await write(store => old.forEach(p => store.delete(p.id)));
    photos = photos.filter(p => !p.sample); old.forEach(forgetUrls);
  } catch { problem = "The sample trips couldn't be removed."; }
  $('settings').close(); render();
};
$('land').onclick = async () => {
  pretendArrival(tracker, $('destination').value, Date.now(), newId());
  await saveState(); $('settings').close(); render(); scrollTo(0, 0);
};
$('home-country').onchange = async e => { changeHome(tracker, e.target.value); await saveState(); render(); };

// Start

const CODES = 'AD AE AF AG AI AL AM AO AR AT AU AW AZ BA BB BD BE BF BG BH BI BJ BM BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FO FR GA GB GD GE GG GH GI GL GM GN GQ GR GT GW GY HK HN HR HT HU ID IE IL IM IN IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MO MR MS MT MU MV MW MX MY MZ NA NC NE NG NI NL NO NP NR NZ OM PA PE PF PG PH PK PL PR PS PT PW PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TC TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WS XK YE ZA ZM ZW'.split(' ');
const options = CODES.map(c => [c, countryName(c)]).sort((a, b) => a[1].localeCompare(b[1], 'en-GB'))
  .map(([c, n]) => `<option value="${c}">${flag(c)} ${esc(n)}</option>`).join('');
$('destination').innerHTML = $('home-country').innerHTML = options;

try { await openStore(); } catch { problem = "This browser isn't letting Passport Diary save, so anything you add will go when you close the page."; }
$('home-country').value = tracker.home;
$('destination').value = 'ES';
render();
if (tracker.locationOn) checkCountry();

// Coming back to the app after a flight checks again.
document.addEventListener('visibilitychange', () => { if (!document.hidden && tracker.locationOn) checkCountry(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
