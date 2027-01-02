import { completionIn, yearsIn, addPastTrip, editedPost, WINDOW_HOURS, newState, activeTrip, arrive, windowAt, photoOnDay, dayOf, sectionsOf, timeLeft, yearsOf, tripsOf, daysUntilOpen, formatsFor, completion, CONTINENTS, flag, readBorders, countryAt, setRegion, reachRegion, regionProgress, citiesToRegions, splitRegions, settleSplit, TERRITORIES } from './logic.js';
import { data, openStore, write, photoUrl, forgetUrls, loadImage, loadPhoto, fullPicture, putExtra, removePhoto, toBlob, toJpeg, shrink, shrinkTo, scaled } from './store.js';
import { FORMATS, BACKS, FONTS, loadFont, drawPost, drawCrop, spaceOf, drawScore as paintScore } from './pictures.js';
import { STICKERS, stickerPicture } from './stickers.js';
import { drawMap, countryView, aroundView } from './map.js';
import { account, accountsOn, sendCode, signIn, setOffers, finishAccount, signOut, deleteAccount, OFFERS } from './account.js';
import { pagesOf, drawPage, makePdf } from './book.js';
import { takenAt, placeIn } from './uploads.js';
import { packBackup, readBackup, mergeBackup } from './backup.js';
import { stamp, stampPicture, outline } from './stamps.js';

// Change this and version.json together with every release, so open apps know to update.
const VERSION = '2027-01-02.10';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
const names = new Intl.DisplayNames(['en-GB'], { type: 'region' });
const countryName = code => { try { return names.of(code) || code; } catch { return code; } };
const show = (at, options) => new Date(at).toLocaleString('en-GB', options);
const clock = at => show(at, { hour: '2-digit', minute: '2-digit' });
const shortDate = at => show(at, { day: 'numeric', month: 'short' });
const longDate = at => show(at, { day: 'numeric', month: 'long', year: 'numeric' });
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const countries = n => plural(n, 'country', 'countries');
const dayWord = at => {
  const days = Math.round((new Date(at).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5);
  return days === 0 ? 'today' : days === 1 ? 'tomorrow' : days === -1 ? 'yesterday' : `on ${shortDate(at)}`;
};
let lastError = '';
addEventListener('error', e => { lastError = `${e.message} (${(e.filename || '').split('/').pop()}:${e.lineno})`; });
addEventListener('unhandledrejection', e => { lastError = String(e.reason?.message ?? e.reason); });

const cross = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>';

// The app's address. It moved here from GitHub Pages, and the old copy stays up so people can bring their photos across.
const LIVE = 'https://arrivory.pages.dev/';
const isLive = location.href.startsWith(LIVE), isOld = location.hostname.endsWith('.github.io');
const canStream = !!navigator.mediaDevices?.getUserMedia;
let problem = '', where = '', checking = false;

async function save(change, message = "Your browser couldn't save that change.") {
  try { await write(change); problem = ''; return true; } catch { problem = message; return false; }
}

/** Earlier versions had practice trips and a sample year. Clears them for good, and leaves real trips and photos alone. */
async function clearPractice() {
  const s = data.state, gone = s.trips.filter(t => t.demo), ids = new Set(gone.map(t => t.id)), old = data.photos.filter(p => p.sample || ids.has(p.tripId));
  if (!gone.length && !old.length) return;
  s.trips = s.trips.filter(t => !t.demo);
  data.photos = data.photos.filter(p => !old.includes(p));
  for (const key in s.covers) if (old.some(p => p.id === s.covers[key])) delete s.covers[key];
  // Region ticks made on a practice trip go too, unless you've really been to that country.
  const real = completion(s).visited;
  for (const { code } of gone) if (!real.has(code)) delete s.regions[code];
  try { await write(store => old.forEach(p => store.delete(p.id))); } catch { /* tries again next time */ }
}

// Finding your country

let bordersReady = null;
const borders = () => bordersReady ||= fetch('borders.json')
  .then(r => { if (!r.ok) throw new Error('missing'); return r.json(); })
  .then(readBorders)
  .catch(e => { bordersReady = null; throw e; });

// The names of every country's regions. Empty until the file has loaded, and the app works without it.
let regions = {}, headings = {}, regionsReady = null;
const getJson = url => fetch(url).then(r => { if (!r.ok) throw new Error('missing'); return r.json(); });
const loadRegions = () => regionsReady ||= Promise.all([getJson('regions.json'), getJson('region-headings.json')]).then(async ([list, heads]) => {
  regions = list; headings = heads;
  if (splitRegions(data.state, regions, headings)) await save();
}).catch(() => { regionsReady = null; });
const progress = code => regionProgress(data.state, code, regions[code]);

/** The outlines of one country's regions, or null if it isn't split into any. */
let shapesReady = null;
const outlines = {};
async function regionShapes(code) {
  await loadRegions();
  if (!regions[code]) return null;
  const all = await (shapesReady ||= getJson('region-shapes.json').catch(e => { shapesReady = null; throw e; }));
  return outlines[code] ||= readBorders(all[code].shapes, all[code].per);
}

function checkCountry() {
  if (checking) return;
  if (!navigator.geolocation) { where = "This browser can't share its location."; return renderToday(); }
  checking = true; where = 'Checking your country…'; renderToday();
  const done = text => { checking = false; where = text; render(); };
  navigator.geolocation.getCurrentPosition(async pos => {
    try {
      const code = countryAt(await borders(), pos.coords.latitude, pos.coords.longitude);
      if (!code) return done("You don't seem to be in a country right now.");
      arrive(data.state, code, Date.now(), newId());
      data.state.locationOn = true;
      // A rough position could be in the region next door, so it doesn't count.
      const shapes = pos.coords.accuracy <= 10000 ? await regionShapes(code).catch(() => null) : null;
      const region = shapes && countryAt(shapes, pos.coords.latitude, pos.coords.longitude);
      const reached = region && reachRegion(data.state, code, region);
      await save();
      done(`You're in ${region ? region + ', ' : ''}${countryName(code)}${reached ? '. Region ticked off.' : ''}`);
    } catch { done("Couldn't load the country map. Check your connection."); }
  }, async err => {
    if (err.code === 1) {
      data.state.locationOn = false;
      await save();
      done('Location is blocked for this page. Allow it in your phone\'s settings, or set your country by hand.');
    } else done("Couldn't find your location. Try again in a moment.");
  }, { enableHighAccuracy: false, timeout: 20000, maximumAge: 0 });
}

// Only keyboards get the focus ring.
document.addEventListener('keydown', e => { if (e.key === 'Tab' || e.key.startsWith('Arrow')) document.documentElement.classList.add('keys'); }, true);
document.addEventListener('pointerdown', () => document.documentElement.classList.remove('keys'), true);

// Tabs

const TABS = ['today', 'diary', 'recap', 'world'];
const tab = () => TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'today';

const draw = t => ({ today: renderToday, diary: renderDiary, recap: renderRecap, world: renderWorld })[t]();
function markTab() {
  for (const a of document.querySelectorAll('nav a')) a.hash === '#' + tab() ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
}
function render() {
  const now = tab();
  endSwipe();
  for (const t of TABS) $(t).hidden = t !== now;
  markTab();
  draw(now);
}
addEventListener('hashchange', () => { render(); scrollTo(0, 0); readChallenge(); });
const go = t => { if (tab() === t) render(); else location.hash = t; };

document.addEventListener('visibilitychange', () => endSwipe());
// Swiping between tabs. The next tab sits beside this one and follows your finger.

let swipe = null;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
/** Photo rows and sliders keep their own sideways drag. */
function dragsSideways(el) {
  for (; el && el !== document.body; el = el.parentElement) {
    if (el.matches('input, textarea')) return true;
    if (el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true;
  }
  return false;
}
/** Tidies up after a swipe, straight away if it's still sliding. */
function endSwipe() {
  const s = swipe;
  swipe = null;
  if (!s?.on) return;
  clearTimeout(s.timer);
  document.documentElement.classList.remove('swiping');
  for (const t of TABS) { $(t).removeAttribute('style'); $(t).hidden = t !== tab(); }
  if (s.moved) scrollTo(0, 0);
}
/** Puts the tab on the side you're swiping towards next to this one. */
function bringIn(s, side) {
  if (s.side === side) return;
  if (s.next) { $(s.next).hidden = true; $(s.next).removeAttribute('style'); }
  s.side = side;
  s.next = TABS[TABS.indexOf(s.from) + side];
  if (!s.next || calm.matches) return;
  const here = $(s.from), there = $(s.next);
  Object.assign(there.style, { position: 'absolute', top: `${here.offsetTop + scrollY}px`, left: `${here.offsetLeft}px`, width: `${here.offsetWidth}px` });
  there.hidden = false;
  draw(s.next);
}
function slideTo(s, x) {
  $(s.from).style.transform = `translateX(${x}px)`;
  if (s.next) $(s.next).style.transform = `translateX(${x + s.side * innerWidth}px)`;
}
const pages = document.querySelector('main');
pages.addEventListener('touchstart', e => {
  const t = e.touches[0];
  if (swipe?.on) endSwipe();
  // The edges of the screen belong to the phone's own back swipe.
  swipe = e.touches.length > 1 || t.clientX < 24 || t.clientX > innerWidth - 24 || visualViewport?.scale > 1.01 || dragsSideways(e.target) ? null
    : { from: tab(), x: t.clientX, y: t.clientY, last: [[e.timeStamp, t.clientX]] };
}, { passive: true });
pages.addEventListener('touchmove', e => {
  const s = swipe, t = e.touches[0];
  if (!s || s.done) return;
  if (e.touches.length > 1) return endSwipe();
  const x = t.clientX - s.x, y = t.clientY - s.y;
  if (!s.on) {
    if (Math.hypot(x, y) < 10) return;
    if (Math.abs(x) < Math.abs(y) * 1.3) { swipe = null; return; } // scrolling the page
    s.on = true;
    s.start = x;
    document.documentElement.classList.add('swiping');
  }
  if (e.cancelable) e.preventDefault();
  s.last = [...s.last.filter(l => e.timeStamp - l[0] < 100), [e.timeStamp, t.clientX]];
  s.by = x - s.start;
  if (s.by) bringIn(s, s.by < 0 ? 1 : -1);
  if (!calm.matches) slideTo(s, s.next ? s.by : s.by / 4); // it gives a little at the first and last tab
}, { passive: false });
function letGo(e) {
  const s = swipe;
  if (!s || s.done) return;
  if (!s.on) { swipe = null; return; }
  if (e.cancelable) e.preventDefault(); // so the swipe isn't also a tap
  const [then, from] = s.last[0], [now, to] = s.last.at(-1), speed = e.timeStamp - now < 80 && now > then ? (to - from) / (now - then) : 0;
  const far = Math.abs(s.by) > innerWidth * .35, flick = Math.abs(speed) > .35 && Math.abs(s.by) > 24;
  const turn = e.type === 'touchend' && s.next && (flick ? speed * s.side < 0 : far);
  if (calm.matches) { const to = s.next; endSwipe(); if (turn) go(to); return; }
  s.done = true;
  s.moved = turn;
  if (turn) { history.pushState(null, '', '#' + s.next); markTab(); }
  for (const t of [s.from, s.next]) if (t) $(t).style.transition = 'transform .28s cubic-bezier(.2,.8,.3,1)';
  slideTo(s, turn ? -s.side * innerWidth : 0);
  s.timer = setTimeout(endSwipe, 290);
}
pages.addEventListener('touchend', letGo);
pages.addEventListener('touchcancel', letGo);

// Today

const view = `<svg viewBox="0 0 400 230" role="img" aria-label="A coastline seen from a plane" stroke="none"><defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f9be0"/><stop offset="1" stop-color="#d9f0fb"/></linearGradient></defs>
<g stroke="none"><path fill="url(#g1)" d="M0 0h400v140H0z"/><circle cx="318" cy="52" r="20" fill="#fff6d8"/><path fill="#fff" opacity=".9" d="M40 82q18-24 44-10 18-22 42-2 26-4 30 18H34z"/>
<path fill="#1484b8" d="M0 122h400v108H0z"/><path fill="#5bb8c9" d="M150 230q30-54 118-58t132-34v92z"/><path fill="#f6dca6" d="M184 230q30-40 104-44t112-34v78z"/><path fill="#64a860" d="M222 230q30-28 88-30t90-34v64z"/><path fill="#3f8a4c" d="M290 230q40-20 110-36v36z"/><path fill="#86a5a0" d="M250 122q40-26 80-14 34-14 70 0v14z"/>
<path fill="#f4f6f8" d="M0 214L206 96l20 2L96 230H0z"/><path fill="#cfd6dd" d="M0 214L206 96l7 1L30 230H0z"/><path fill="#ff453a" d="M206 96l10-26 14 1-4 27z"/></g></svg>`;

function renderToday() {
  const now = Date.now(), trip = activeTrip(data.state), s = data.state;
  const movedCard = isOld ? movedTip() : '', tip = isOld ? '' : installTip();
  const top = `<div class="top"><h1>Today</h1><button class="gear" data-do="settings" aria-label="Settings"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.500"/><circle cx="8" cy="17" r="2.500"/></svg></button></div>
    ${problem ? `<p class="problem" role="alert">${esc(problem)}</p>` : ''}${movedCard}`;
  const place = `<ul class="list"><li><button class="row" data-do="check" ${checking ? 'disabled' : ''}><span>${s.locationOn ? 'Check my country' : 'Turn on location'}<small role="status">${esc(where || (s.locationOn ? 'Checked each time you open the app' : 'So the app knows when you land'))}</small></span><span class="chev"></span></button></li></ul>`;
  const manual = '<li><button class="row" data-do="where"><span>Set my country by hand<small>For when location is off or wrong</small></span><span class="chev"></span></button></li></ul>';
  if (!trip) {
    const setUp = s.ready || s.locationOn || s.trips.length || s.visited.length;
    const back = allTrips(true).find(t => t.trip.endedAt && now - t.trip.endedAt < 30 * 864e5);
    const ready = back ? `<ul class="list">${back.photos.length ? `<li><button class="row" data-do="trip-recap" data-trip="${esc(back.trip.id)}"><span>Your ${esc(tripTitle(back))} recap is ready<small>Turn it into a post</small></span><span class="chev"></span></button></li>` : ''}
      <li><button class="row" data-do="album" data-trip="${esc(back.trip.id)}"><span>Add photos from ${esc(tripTitle(back))}<small>Then pick your best ones</small></span><span class="chev"></span></button></li></ul>` : '';
    $('today').innerHTML = `${top}${tip}${ready}<div class="card welcome">${view}<div><h2>${setUp ? 'Ready for your next trip' : 'Welcome to Arrivory'}</h2>
      <p class="dim">Your trip starts when you land in a new country and open Arrivory. You'll have ${WINDOW_HOURS} hours to take a photo, and the window opens again at the same time each day you're there.</p></div></div>
      ${setUp ? '' : `<h3>Set up</h3><ul class="list"><li><label class="row" for="setup-home">Home country<select id="setup-home">${countryOptions(s.home)}</select></label></li></ul>`}
      ${place.replace('</ul>', manual)}
      <h3>Not going anywhere yet?</h3>
      <ul class="list"><li><button class="row" data-do="past"><span>Been on a trip? Add your photos<small>From this year, last year or any other</small></span><span class="chev"></span></button></li>
      <li><button class="row" data-do="score"><span>What's your world score?<small>Tick your countries, then challenge a friend</small></span><span class="chev"></span></button></li></ul>`;
    return;
  }
  const w = windowAt(trip, now), photo = photoOnDay(trip, data.photos, w.day), left = w.closes - now;
  const round = 2 * Math.PI * 92, part = Math.max(0.004, left / (WINDOW_HOURS * 36e5));
  const next = `Your next photo opens ${dayWord(w.next)} at ${clock(w.next)}`;
  let middle;
  if (photo) {
    middle = `<button class="photo" data-open="${esc(photo.id)}" aria-label="Open today's photo"><img src="${photoUrl(photo)}" alt="">${photo.selfie ? `<img class="selfie" src="${photoUrl(photo, 'selfie')}" alt="">` : ''}</button><div><h2>Day ${w.day} is done</h2><p class="dim">${next}.</p></div>`;
  } else if (w.open) {
    middle = `<div class="ring" role="timer" aria-label="${timeLeft(left)} left"><svg viewBox="0 0 200 200" aria-hidden="true"><circle class="track" cx="100" cy="100" r="92"/><circle class="left" cx="100" cy="100" r="92" stroke-dasharray="${part * round} ${round}"/></svg><div><b>${timeLeft(left)}</b><span>left today</span></div></div>
      <p class="dim">Take one photo before ${clock(w.closes)}${dayWord(w.closes) === 'today' ? '' : ' ' + dayWord(w.closes)}.</p>
      ${canStream ? `<button class="big" data-do="camera">Take today's photo</button>` : `<label for="file-main" class="big" tabindex="0" role="button">Take today's photo</label>`}<label for="file-library" class="plain" tabindex="0" role="button">Choose from library</label>`;
  } else {
    middle = `<div class="ring"><svg viewBox="0 0 200 200" aria-hidden="true"><circle class="track" cx="100" cy="100" r="92"/></svg><div><b class="off">Closed</b><span>day ${w.day} missed</span></div></div><p class="dim">${next}.</p>`;
  }
  const days = Array.from({ length: w.day }, (_, i) => i + 1).slice(-30).map(d => {
    const p = photoOnDay(trip, data.photos, d);
    return `<div class="${d === w.day ? 'today' : ''}"><i>${p ? `<img src="${photoUrl(p)}" alt="Photo taken">` : d === w.day && w.open ? '' : '<span aria-label="Missed">–</span>'}</i>Day ${d}</div>`;
  }).join('');
  const mine = data.photos.some(p => p.tripId === trip.id);
  $('today').innerHTML = `${top}<div class="card now"><div><h2>${flag(trip.code)} ${esc(countryName(trip.code))}</h2><p class="dim">Day ${w.day}</p></div>${middle}</div>
    ${w.day > 1 ? `<div class="card"><h2>This trip</h2><div class="days" id="days">${days}</div></div>` : ''}
    <ul class="list"><li><button class="row" data-do="landing"><span>Landed</span><span class="end chev">${shortDate(trip.landedAt)}, ${clock(trip.landedAt)}</span></button></li>
    ${regions[trip.code] ? `<li><button class="row" data-do="regions"><span>Regions explored</span><span class="end chev">${progress(trip.code).have} of ${progress(trip.code).total}</span></button></li>` : ''}
    <li><button class="row" data-do="album" data-trip="${esc(trip.id)}"><span>Trip photos<small>Add more from your library and pick the best</small></span><span class="chev"></span></button></li>
    ${mine ? `<li><button class="row" data-do="trip-recap" data-trip="${esc(trip.id)}"><span>Make a post from this trip</span><span class="chev"></span></button></li>` : ''}
    ${mine ? '' : '<li><button class="row red" data-do="passing">Just passing through</button></li>'}</ul>
    ${place.replace('</ul>', manual)}${tip}`;
  if ($('days')) $('days').scrollLeft = 1e6;
}

// Trips need an account. The map and the score don't.
const NEEDS_ACCOUNT = ['check', 'where', 'camera', 'album', 'past'];
$('today').addEventListener('click', async e => {
  const b = e.target.closest('button'), trip = activeTrip(data.state), picker = e.target.closest('label[for^=file-]');
  if ((picker || NEEDS_ACCOUNT.includes(b?.dataset.do)) && accountsOn() && !account()) {
    e.preventDefault();
    return openAccount(() => b?.isConnected ? b.click() : document.querySelector(`[data-do="${b?.dataset.do}"]`)?.click());
  }
  if (!b) return;
  if (b.dataset.open) return openDetail(data.photos.find(p => p.id === b.dataset.open));
  const act = b.dataset.do;
  if (act === 'settings') { showBackupDate(); showAccount(); $('settings').showModal(); $('settings').scrollTop = 0; }
  if (act === 'check') checkCountry();
  if (act === 'score') openPlaces();
  if (act === 'where') { $('where-country').value = data.state.current ?? data.state.home; $('where').showModal(); }
  if (act === 'install') { const ask = installPrompt; installPrompt = null; ask.prompt(); await ask.userChoice; render(); }
  if (act === 'move-backup') $('backup').click();
  if (act === 'hide-tip') { data.state.tipHidden = true; await save(); render(); }
  if (act === 'camera') openCamera();
  if (act === 'trip-recap') openTripRecap(b.dataset.trip);
  if (act === 'album') openAlbum(b.dataset.trip);
  if (act === 'past') openPast();
  if (act === 'landing') openLanding(trip);
  if (act === 'regions') openStamp(trip.code);
  if (act === 'passing') { data.state.trips = data.state.trips.filter(t => t !== trip); await save(); render(); }
});
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('label[role=button]')) { e.preventDefault(); e.target.click(); } });

$('today').addEventListener('change', async e => {
  if (e.target.id !== 'setup-home') return;
  data.state.home = $('home-country').value = e.target.value;
  data.state.ready = true;
  await save(); render();
});
$('where-save').onclick = async () => {
  const s = data.state, code = $('where-country').value;
  // Lets you start a trip here again after removing it with Just passing through.
  if (code === s.current && !s.trips.some(t => t.code === code && !t.endedAt)) s.current = null;
  arrive(s, code, Date.now(), newId());
  data.state.ready = true; where = '';
  await save(); $('where').close(); render(); scrollTo(0, 0);
};

// Putting the app on the Home Screen

let installPrompt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; if (tab() === 'today' && !document.querySelector('dialog[open]')) renderToday(); });
const agent = navigator.userAgent;
const isApple = /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1);
const isInstalled = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const insideApp = /Instagram|FBAN|FBAV|FB_IAB|Snapchat|musical_ly|TikTok|BytedanceWebview|LinkedInApp/i.test(agent);

const hasRealData = () => data.state.visited.length > 0 || data.state.trips.length > 0;

/** Shown on the old address only. Photos belong to the address they were taken on, so they have to be carried over. */
function movedTip() {
  const link = `<a class="big" href="${LIVE}" target="_blank" rel="noopener">Open the new Arrivory</a>`, app = isApple ? 'Safari' : 'your browser';
  if (!hasRealData()) return `<div class="card"><h2>Arrivory has moved</h2><p>Its new address is ${LIVE.replace(/^https:|\//g, '')}. Use that one from now on, and delete this copy.</p>${link}</div>`;
  const done = data.state.backedUp;
  return `<div class="card"><h2>Arrivory has moved</h2><p>Your trips and photos need to come with you. It takes about a minute.</p>
    <ol class="steps"><li>Back up here${isApple ? ' and choose Save to Files' : ''}.</li><li>Open ${LIVE.replace(/^https:|\//g, '')} in ${app} and add it to your Home Screen.</li><li>In the new app, open Settings, tap Restore from a backup and pick the file.</li><li>Check your photos are there, then delete this copy.</li></ol>
    <button class="big${done ? ' soft' : ''}" data-do="move-backup">${done ? 'Back up again' : 'Back up my trips and photos'}</button><p class="dim" id="move-status" role="status">${done ? `Last backed up ${longDate(done)}, ${clock(done)}. Anything you add here after that needs a new backup.` : ''}</p>${done ? link : ''}</div>`;
}

/** Safari and the Home Screen app keep separate photos on an iPhone, so people need this before their first trip. */
function installTip() {
  const s = data.state;
  if (isInstalled() || window.top !== window || !(isApple || /Android/.test(agent))) return '';
  if (insideApp) return `<div class="card"><h2>Open this in ${isApple ? 'Safari' : 'Chrome'}</h2><p>You're inside another app, where photos and location may not work. Open its menu and choose to open the page in your browser.</p></div>`;
  if (s.tipHidden) return '';
  const used = s.visited.length || s.trips.length;
  return `<div class="card"><h2>${isApple ? 'First, add' : 'Add'} Arrivory to your Home Screen</h2>
    ${isApple ? `<ol class="steps"><li>Tap Share. It may be inside the ••• menu.</li><li>Choose Add to Home Screen. Leave Open as Web App on if you see it.</li><li>Open Arrivory from its new icon.</li></ol><p class="dim">Do this before you start. The Home Screen app keeps its own photos, separate from Safari, and Safari can clear them after a week without a visit.${used ? ' To move what you have here, back it up in Settings and restore it in the new app.' : ''}</p>`
      : installPrompt ? '<button class="big" data-do="install">Add to Home Screen</button>' : '<p class="dim">Open your browser menu and choose Add to Home screen, so it opens like any other app.</p>'}
    <button class="plain" data-do="hide-tip">Not now</button></div>`;
}

function openLanding(trip) {
  const d = new Date(trip.landedAt - new Date(trip.landedAt).getTimezoneOffset() * 60000);
  $('landing-time').value = d.toISOString().slice(0, 16);
  $('landing-problem').textContent = '';
  $('landing').showModal();
  $('landing-save').onclick = async () => {
    const at = new Date($('landing-time').value).getTime();
    if (!at) $('landing-problem').textContent = 'Choose a date and time.';
    else if (at > Date.now()) $('landing-problem').textContent = "The landing time can't be in the future.";
    else { trip.landedAt = at; await save(); $('landing').close(); render(); }
  };
}

document.addEventListener('click', e => { if (e.target.closest('[data-close]')) e.target.closest('dialog').close(); });

// Taking a photo

let shots = null, previews = [];


// Closing the sheet lets go of the pictures, saved or not.
$('capture').addEventListener('close', () => { previews.forEach(URL.revokeObjectURL); previews = []; shots = null; $('shot').innerHTML = ''; });

function startShots(trip, at) {
  shots = { tripId: trip.id, code: trip.code, at };
  $('caption').value = '';
  $('capture-title').textContent = `${countryName(trip.code)}, day ${windowAt(trip, at).day}`;
}

function showShots() {
  previews.forEach(URL.revokeObjectURL);
  previews = [shots.photo, shots.selfie].filter(Boolean).map(b => URL.createObjectURL(new Blob([b], { type: 'image/jpeg' })));
  $('shot').innerHTML = `<img src="${previews[0]}" alt="Your photo">${shots.selfie ? `<img class="selfie" src="${previews[1]}" alt="Your selfie">` : ''}`;
  $('selfie-label').textContent = shots.selfie ? 'Retake selfie' : 'Add a selfie';
}

for (const [id, part] of [['file-main', 'photo'], ['file-library', 'photo'], ['file-selfie', 'selfie']]) {
  $(id).addEventListener('change', async e => {
    const file = e.target.files[0], open = $('capture').open, trip = activeTrip(data.state);
    e.target.value = '';
    if ($('camera').open) $('camera').close();
    if (!file || (!trip && !open)) return;
    try {
      const picture = await shrink(file);
      if (!open) {
        // The day counts from when you opened the camera, so running over by a moment is fine.
        startShots(trip, file.lastModified > trip.landedAt && id === 'file-main' ? Math.min(Date.now(), file.lastModified) : Date.now());
      }
      if (!shots) return;
      shots[part] = picture;
      $('capture-problem').textContent = '';
      showShots();
      if (!open) $('capture').showModal();
    } catch {
      const message = "That photo couldn't be opened. Try another one.";
      if (open) $('capture-problem').textContent = message; else { problem = message; renderToday(); }
    }
  });
}

// The camera. iPhone browsers only run one camera at a time, so one tap takes the back photo, then switches and takes the selfie.

let stream = null, cameraTurn = 0, cameraFrom = 0;
const wait = ms => new Promise(ok => setTimeout(ok, ms));
const stopCamera = () => { stream?.getTracks().forEach(t => t.stop()); stream = null; $('viewfinder').srcObject = null; };

/** Starts one camera. Returns false if the camera was closed while it was starting. */
async function startCamera(facingMode, turn) {
  stopCamera();
  const got = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: facingMode }, width: { ideal: 1920 }, height: { ideal: 1440 } } });
  if (turn !== cameraTurn) { got.getTracks().forEach(t => t.stop()); return false; }
  stream = got;
  const video = $('viewfinder');
  video.classList.toggle('mirror', facingMode === 'user');
  video.srcObject = got;
  await video.play();
  for (let i = 0; i < 50 && !video.videoWidth; i++) await wait(50);
  if (!video.videoWidth) throw new Error('no picture');
  return turn === cameraTurn;
}

/** The current picture, cut to the 3:4 shape seen on screen. */
function grab() {
  const video = $('viewfinder'), w = video.videoWidth, h = video.videoHeight, cw = Math.min(w, h * 3 / 4), ch = cw * 4 / 3;
  const canvas = document.createElement('canvas'), scale = Math.min(1, 2400 / ch);
  canvas.width = Math.round(cw * scale); canvas.height = Math.round(ch * scale);
  canvas.getContext('2d').drawImage(video, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function cameraFailed(e) {
  stopCamera();
  $('camera-text').textContent = e?.name === 'NotAllowedError' ? "Arrivory isn't allowed to use the camera. Allow it in your browser's settings, or use your phone's own camera." : "The camera didn't open. Use your phone's own camera instead.";
  $('shutter').hidden = true; $('camera-other').hidden = false;
}

async function openCamera() {
  const turn = ++cameraTurn;
  cameraFrom = Date.now();
  $('first-shot').replaceChildren();
  $('camera-text').textContent = 'One tap takes both: this photo, then your selfie.';
  $('shutter').hidden = false; $('shutter').disabled = true; $('camera-other').hidden = true;
  if (!$('camera').open) $('camera').showModal();
  try { if (await startCamera('environment', turn)) $('shutter').disabled = false; } catch (e) { if (turn === cameraTurn) cameraFailed(e); }
}

$('shutter').onclick = async () => {
  const turn = cameraTurn, text = $('camera-text');
  $('shutter').disabled = true;
  try {
    const front = grab(); // what's in front of you
    $('first-shot').replaceChildren(front);
    text.textContent = 'Now you…';
    let me = null;
    try {
      if (!await startCamera('user', turn)) return;
      for (const n of [2, 1]) { text.textContent = `Now you… ${n}`; await wait(800); if (turn !== cameraTurn) return; }
      me = grab();
    } catch { if (turn !== cameraTurn) return; }
    const [photo, selfie] = [await toJpeg(front), me && await toJpeg(me)], trip = activeTrip(data.state);
    if (turn !== cameraTurn || (!trip && !$('capture').open)) return;
    if (!$('capture').open) startShots(trip, cameraFrom);
    Object.assign(shots, { photo, selfie });
    $('capture-problem').textContent = me ? '' : "The front camera didn't open. Tap Add a selfie to take it yourself.";
    showShots();
    if (!$('capture').open) $('capture').showModal();
    $('camera').close();
  } catch (e) { if (turn === cameraTurn) cameraFailed(e); }
};
$('retake').onclick = () => canStream ? openCamera() : $('file-main').click();
// Closing it, or leaving the app, switches the camera off.
$('camera').addEventListener('close', () => { cameraTurn++; stopCamera(); $('first-shot').replaceChildren(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && $('camera').open) $('camera').close(); });

$('save').addEventListener('click', async () => {
  const button = $('save');
  if (button.disabled) return;
  button.disabled = true;
  const photo = { id: newId(), tripId: shots.tripId, code: shots.code, at: shots.at, caption: $('caption').value.trim(), photo: shots.photo, selfie: shots.selfie || null };
  try {
    await write(store => store.put(photo));
    data.photos.push(photo);
    navigator.storage?.persist?.().catch(() => {});
    $('capture').close();
    render();
  } catch { $('capture-problem').textContent = "Your photo couldn't be saved. Your phone may be low on space."; }
  button.disabled = false;
});

// Diary

const dateOf = (p, as = longDate) => p.undated ? 'Added by you' : as(p.at);
/** Marks the timed daily photos, once there are others to tell them apart from. */
const timed = p => p.extra || !data.photos.some(x => x.extra) ? '' : '<i class="timed"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/></svg></i>';
const tile = (p, extra = '', on = false) => `<button class="tile${on ? ' on' : ''}" data-open="${esc(p.id)}" aria-label="${esc(countryName(p.code))}, ${dateOf(p)}${p.extra ? '' : ', daily photo'}${on ? ', chosen' : ''}"><img src="${photoUrl(p)}" alt="" loading="lazy" decoding="async">${timed(p)}${extra}</button>`;

function renderDiary() {
  const years = yearsOf(data.photos, data.state.covers);
  $('diary').innerHTML = `<div class="top"><h1>Diary</h1></div>${years.length ? '' : `<div class="card"><h2>Been on a trip?</h2><p class="dim">Add your photos from this year, last year or any other. New trips land here too, one photo a day.</p><button class="big" data-album>Add your photos</button></div>`}
    ${years.length ? '<button class="big soft" data-album>Add trip photos</button>' : ''}
    ${years.map(y => `<h2>${y.year}</h2>${[...y.countries].reverse().map(c => `<div class="head"><h3>${flag(c.code)} ${esc(countryName(c.code))}</h3><span class="dim">${plural(c.photos.length, 'photo')}</span></div>
      <div class="grid">${c.photos.map(p => tile(p, `<span>${dateOf(p, shortDate)}</span>`)).join('')}</div>`).join('')}`).join('')}
    ${data.photos.some(p => p.extra) ? '<p class="note">The clock marks your timed daily photos.</p>' : ''}`;
}
$('diary').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (b?.dataset.open) openDetail(data.photos.find(p => p.id === b.dataset.open));
  if (b && 'album' in b.dataset) openAlbum();
});

const fullUrl = async p => URL.createObjectURL(new Blob([await fullPicture(p)], { type: 'image/jpeg' }));

function openDetail(p) {
  const trip = data.state.trips.find(t => t.id === p.tripId);
  $('detail').innerHTML = `<header><span></span><h2>${esc(countryName(p.code))}</h2><button data-close class="strong">Done</button></header>
    <div class="photo${p.wide ? ' wide' : ''}"><img src="${photoUrl(p)}" alt="${esc(p.caption || countryName(p.code))}">${p.selfie ? `<img class="selfie" src="${photoUrl(p, 'selfie')}" alt="Your selfie">` : ''}</div>
    <ul class="list">${p.extra ? `<li><input id="detail-words" maxlength="120" autocomplete="off" placeholder="Add a caption" aria-label="Caption" value="${esc(p.caption)}"></li>` : p.caption ? `<li><div class="row" id="detail-caption">${esc(p.caption)}</div></li>` : ''}
      <li><div class="row"><span>${p.undated ? 'No date' : longDate(p.at)}</span><span class="end">${p.undated ? '' : `${trip ? `Day ${dayOf(trip, p)}, ` : ''}${clock(p.at)}`}</span></div></li><li><div class="row dim">${p.extra ? 'Added from your library' : 'Timed daily photo'}</div></li></ul>
    <ul class="list"><li><button class="row red" id="delete">Delete photo</button></li></ul>`;
  if (p.extra) {
    const img = $('detail').querySelector('img');
    fullUrl(p).then(src => { img.onload = () => URL.revokeObjectURL(src); img.src = src; }).catch(() => { /* the small copy stays */ });
    $('detail-words').onchange = async e => { p.caption = e.target.value.trim(); await save(store => store.put(p)); };
  }
  $('delete').onclick = async e => {
    if (!e.target.dataset.sure) { e.target.dataset.sure = 1; e.target.textContent = 'Tap again to delete it for good'; return; }
    try {
      await removePhoto(p);
      data.photos = data.photos.filter(x => x.id !== p.id);
      forgetUrls(p);
      $('detail').close(); render();
    } catch { e.target.textContent = "Couldn't delete it. Tap to try again"; }
  };
  $('detail').showModal();
}

// Extra photos, and picking your best. A photo is one of your best unless it's in `leftOut`, and added ones start in there.

const THUMB = 480, isFull = e => e?.name === 'QuotaExceededError';
let albumTrip = null, adding = false;

function openAlbum(id = null) {
  const trips = allTrips(true);
  albumTrip = trips.find(t => t.trip.id === id)?.trip.id ?? trips[0]?.trip.id;
  if (!albumTrip) return openPast();
  drawAlbum();
  if (!adding) albumStatus('');
  if (!$('album').open) $('album').showModal();
  $('album').scrollTop = 0;
}

let lastChosen = false, dateWatch = 0;
function openPast() {
  const d = new Date(), today = new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  $('past-country').innerHTML = `<option value="">Choose</option>${countryOptions('')}`;
  $('past-from').value = $('past-to').value = $('past-problem').textContent = '';
  $('past-from').max = $('past-to').max = today;
  lastChosen = false;
  showDates();
  $('past').showModal();
  clearInterval(dateWatch); dateWatch = setInterval(showDates, 300); // an iPhone's date picker doesn't always say when it fills a date in
}
/** Writes both dates from what the fields really hold. The last day follows the first until it's been chosen itself. */
function showDates() {
  const from = $('past-from'), to = $('past-to');
  if (from.value && (!lastChosen || (to.value && to.value < from.value)) && to.value !== from.value && document.activeElement !== to) to.value = from.value;
  for (const x of [from, to]) {
    const text = x.value ? longDate(new Date(x.value + 'T12:00')) : 'Choose';
    if ($(x.id + '-text').textContent !== text) $(x.id + '-text').textContent = text;
  }
}
for (const type of ['input', 'change', 'focusout']) $('past').addEventListener(type, e => {
  if (type !== 'focusout') { $('past-problem').textContent = ''; if (e.target === $('past-to')) lastChosen = true; }
  showDates();
});
$('past').addEventListener('close', () => clearInterval(dateWatch));
$('past-save').onclick = async () => {
  const trip = addPastTrip(data.state, $('past-country').value, $('past-from').value, $('past-to').value, Date.now(), newId());
  if (trip.problem) { $('past-problem').textContent = trip.problem; return; }
  data.state.ready = true;
  await save();
  $('past').close();
  openAlbum(trip.id);
};
const albumStatus = text => { if ($('album-status')) $('album-status').textContent = text; };

function drawAlbum() {
  const trips = allTrips(true), t = trips.find(x => x.trip.id === albumTrip), out = new Set(data.state.leftOut), said = $('album-status')?.textContent ?? '';
  if (!t) return;
  const best = t.photos.filter(p => !out.has(p.id)).length, cell = p => `<button class="tile${out.has(p.id) ? '' : ' on'}" data-best="${esc(p.id)}" aria-pressed="${!out.has(p.id)}" aria-label="${dateOf(p)}${p.caption ? `, ${esc(p.caption)}` : ''}"><img src="${photoUrl(p)}" alt="" loading="lazy" decoding="async"><span>${p.undated ? '' : shortDate(p.at)}</span></button>`;
  const group = (name, about, list) => list.length ? `<div class="head"><h3>${name}</h3><span class="dim">${about}</span></div><div class="grid">${list.map(cell).join('')}</div>` : '';
  $('album-body').innerHTML = `<ul class="list"><li><label class="row" for="album-trip">Trip<select id="album-trip" class="tint">${trips.map(x => `<option value="${esc(x.trip.id)}" ${x === t ? 'selected' : ''}>${esc(tripTitle(x))}</option>`).join('')}</select></label></li>
      <li><button class="row tint" data-past>Add a past trip</button></li></ul>
    <label for="file-extra" class="big${adding ? ' busy' : ''}" tabindex="0" role="button">Add photos from your library</label>
    <p id="album-status" class="dim" role="status">${esc(said)}</p>
    ${t.photos.length ? `<div><h2 id="album-count">${best} of ${t.photos.length} picked</h2><p class="dim">Tap your best ones. They go in your recap and travel book.</p></div>` : '<p class="dim">Photos you add stay on this phone, like the rest. Your timed daily photo carries on as normal.</p>'}
    ${group('Daily photos', 'Timed', t.photos.filter(p => !p.extra))}${group('Added by you', 'From your library', t.photos.filter(p => p.extra))}
    ${t.photos.length ? '<p class="note">To see one full size, caption it or delete it, open it in your Diary.</p>' : t.trip.endedAt && !adding ? '<ul class="list"><li><button class="row red" data-remove>Remove this trip</button></li></ul>' : ''}`;
}

$('album-body').addEventListener('change', e => { if (e.target.id === 'album-trip') { albumTrip = e.target.value; if (!adding) albumStatus(''); drawAlbum(); } });
$('album-body').addEventListener('click', async e => {
  if (e.target.closest('[data-past]')) return openPast();
  if (e.target.closest('[data-remove]')) { // only offered while the trip has no photos
    data.state.trips = data.state.trips.filter(t => t.id !== albumTrip);
    await save();
    return data.state.trips.length ? openAlbum() : $('album').close();
  }
  const b = e.target.closest('[data-best]');
  if (!b) return;
  const id = b.dataset.best, s = data.state, out = s.leftOut ?? [], on = out.includes(id);
  s.leftOut = on ? out.filter(x => x !== id) : [...out, id];
  // Only what changed is redrawn, so the page doesn't jump.
  b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
  const mine = data.photos.filter(p => p.tripId === albumTrip);
  $('album-count').textContent = `${mine.filter(p => !s.leftOut.includes(p.id)).length} of ${mine.length} picked`;
  await save();
  if (problem) albumStatus(problem);
});
$('album').addEventListener('close', render);

$('file-extra').addEventListener('change', async e => {
  const files = [...e.target.files], trip = data.state.trips.find(t => t.id === albumTrip);
  e.target.value = '';
  if (!files.length || !trip || adding) return;
  adding = true;
  navigator.storage?.persist?.().catch(() => {});
  // A trip added by hand starts at midnight on this phone's clock, so its photos go by the time on their own clock.
  const byHand = new Date(trip.landedAt).toTimeString().startsWith('00:00:00') && trip.landedAt % 6e4 === 0;
  let added = 0, again = 0, unread = 0, undated = 0, full = false;
  for (const [i, file] of files.entries()) {
    if (!data.state.trips.includes(trip)) break; // everything was deleted meanwhile
    albumStatus(`Adding ${i + 1} of ${files.length}…`);
    try {
      const details = await file.slice(0, 524288).arrayBuffer(), taken = takenAt(details), source = `${file.size}-${taken ?? file.name}`;
      if (data.photos.some(p => p.tripId === trip.id && p.source === source)) { again++; continue; }
      const { pictures: [photo, thumb], wide } = await shrinkTo(file, [2400, THUMB]);
      const p = { id: newId(), tripId: trip.id, code: trip.code, ...placeIn(trip, byHand ? takenAt(details, true) : taken, file.lastModified, Date.now()), caption: '', selfie: null, extra: true, wide, source, thumb };
      const before = data.state.leftOut;
      data.state.leftOut = [...(before ?? []), p.id];
      try { await putExtra(p, photo); } catch (err) { data.state.leftOut = before; throw err; }
      data.photos.push(p);
      added++; if (p.undated) undated++;
      if ($('album').open && albumTrip === trip.id && added % 6 === 0) drawAlbum();
    } catch (err) { if (isFull(err)) { full = true; break; } unread++; }
  }
  adding = false;
  drawAlbum();
  albumStatus([(added || !again) && `${plural(added, 'photo')} added.`, undated && `${undated} had no date from this trip, so ${undated === 1 ? "it's" : "they're"} at the end.`, again && `${again} ${again === 1 ? 'was' : 'were'} already here.`,
    unread && `${unread} couldn't be opened.`, full && 'Your phone is low on space, so the rest were left out.'].filter(Boolean).join(' '));
  if (!$('album').open) render();
});

// Recap

let recapView = 'years', recapYear = null, recapTrip = null, selfies = true, format = null, made = null, making = 0, showing = null;

const allTrips = (empty = false) => tripsOf(data.state.trips, data.photos, empty);
const tripTitle = t => t.again ? `${countryName(t.code)}, ${show(t.trip.landedAt, { month: 'short', year: 'numeric' })}` : `${countryName(t.code)} ${t.year}`;
const dayLabel = p => p.undated ? 'Added' : `Day ${tripDay(p)}`;
const tripDay = p => dayOf(data.state.trips.find(t => t.id === p.tripId), p);
const chosen = t => { const on = t.photos.filter(p => !data.state.leftOut?.includes(p.id)); return on.length ? on : t.photos.slice(0, 1); };
/** Years made from the best photos of each trip. */
const bestYears = () => yearsOf(allTrips().flatMap(chosen), data.state.covers);

/** What the player and the formats need, for a year or for a trip. Pictures are loaded later. */
function yearPost(y) {
  const about = `${countries(y.countries.length)}, ${plural(y.photos.length, 'photo')}`, first = y.countries[0];
  return { title: String(y.year), file: String(y.year), about, count: countries(y.countries.length), photos: y.photos, flags: y.countries.map(c => flag(c.code)).join(' '),
    card: [`${flag(first.code)} ${countryName(first.code)}`, String(y.year)], key: String(y.year), words: n => ({ count: countries(n), about: countries(n) }), items: y.countries.map(c => ({ key: c.code, label: `${flag(c.code)} ${countryName(c.code)}`, photo: c.cover })) };
}
function tripPost(t) {
  const on = chosen(t), dated = on.filter(p => !p.undated), from = shortDate(dated[0]?.at ?? t.trip.landedAt), to = shortDate(dated.at(-1)?.at ?? t.trip.endedAt ?? Date.now()), title = tripTitle(t);
  return { title, file: title.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-'), about: plural(on.length, 'photo'), count: from === to ? from : `${from} to ${to}`, photos: on, flags: flag(t.code),
    card: [`${flag(t.code)} ${title}`, on[0].caption || (on[0].undated ? from : longDate(on[0].at))], key: t.trip.id, words: n => ({ about: plural(n, 'photo') }), items: on.map(p => ({ key: p.id, label: p.undated ? title : dayLabel(p), small: p.caption || (p.undated ? '' : longDate(p.at)), photo: p, withSelfie: selfies && !!p.selfie })) };
}

function openTripRecap(id) { recapView = 'trips'; recapTrip = id; format = null; go('recap'); scrollTo(0, 0); }

function renderRecap() {
  const years = bestYears(), trips = allTrips(), isTrip = recapView === 'trips';
  const y = years.find(x => x.year === recapYear) || years[0], t = trips.find(x => x.trip.id === recapTrip) || trips[0];
  const picker = isTrip ? trips.length > 1 && `<select id="recap-trip" class="tint" aria-label="Trip">${trips.map(x => `<option value="${esc(x.trip.id)}" ${x === t ? 'selected' : ''}>${esc(tripTitle(x))}</option>`).join('')}</select>`
    : recapView === 'years' && years.length > 1 && `<select id="recap-year" class="tint" aria-label="Year">${years.map(x => `<option ${x === y ? 'selected' : ''}>${x.year}</option>`).join('')}</select>`;
  const top = `<div class="top"><h1>Recap</h1>${picker || ''}</div>
    <div class="switch" role="group" aria-label="Recap of"><button data-recap="years" aria-pressed="${recapView === 'years'}">Year</button><button data-recap="trips" aria-pressed="${isTrip}">Trips</button><button data-recap="books" aria-pressed="${recapView === 'books'}">Books</button></div>`;
  if (!y) {
    making++; showing = null;
    $('recap').innerHTML = `${top}<div class="card"><h2>${recapView === 'books' ? 'Your books go here' : isTrip ? 'Your trips go here' : 'Your year goes here'}</h2><p class="dim">${recapView === 'books' ? 'Add photos from a trip and it gets its own book, plus one for the whole year.' : isTrip ? `Take a photo on a trip and you can turn it into its own post, such as Spain ${new Date().getFullYear()}.` : 'On 31 December, pick a format and share your countries to Instagram.'}</p><button class="big soft" data-album>Add trip photos</button></div>`;
    return;
  }
  if (recapView === 'books') return renderBooks(top, years, trips);
  recapYear = y.year; recapTrip = t?.trip.id ?? null;
  showing = isTrip ? tripPost(t) : yearPost(y);
  const n = showing.items.length, options = formatsFor(n), days = daysUntilOpen(y.year, Date.now());
  if (!options.includes(format)) format = options[0];
  const note = isTrip ? (t.trip.endedAt ? '' : "You're still on this trip. New photos are added as you take them.") : days ? 'A preview for now. New photos are added until 31 December.' : '';
  const pick = (attribute, on, p, name, small) => `<button ${attribute} ${on === null ? '' : `aria-pressed="${on}"`}><span class="tile${on ? ' on' : ''}"><img src="${photoUrl(p)}" alt="" loading="lazy" decoding="async">${timed(p)}</span>${name}<br><span class="dim">${small}</span></button>`;
  const strip = isTrip ? t.photos.map(p => pick(`data-pick="${esc(p.id)}"`, showing.photos.includes(p), p, dayLabel(p), p.undated ? 'No date' : shortDate(p.at)))
    : y.countries.map(c => pick(`data-cover="${esc(c.code)}"`, null, c.cover, esc(countryName(c.code)), c.photos.length > 1 ? `1 of ${c.photos.length}` : 'Only photo'));
  $('recap').innerHTML = `${top}
    <div class="card"><div><h2>${isTrip ? `${flag(t.code)} ` : ''}${esc(showing.title)}${isTrip ? '' : ' recap'}</h2><p>${isTrip ? `${showing.count}, ` : ''}${showing.about}</p>${note ? `<p class="dim">${note}</p>` : ''}</div><button class="big soft" data-play>Play your ${isTrip ? 'trip' : 'year'}</button></div>
    <div class="card"><div><h2>Your photos</h2><p class="dim">${isTrip ? 'Tap the best ones to use them here and in your book.' : 'One for each country. Tap to change it.'}</p></div><div class="strip">${strip.join('')}</div>
      ${isTrip ? '<button class="big soft" data-album>Add or pick photos</button>' : ''}
      ${isTrip && showing.photos.some(p => p.selfie) ? `<button class="row" id="selfies" role="switch" aria-checked="${selfies}"><span>Show selfies<small>On the full-size photos</small></span><i class="toggle"></i></button>` : ''}</div>
    <div class="card"><div><h2>Pick a format</h2><p class="dim">These suit ${isTrip ? plural(n, 'photo') : countries(n)}.</p></div>
      <div class="formats">${options.map((f, i) => `<button data-format="${f}" aria-pressed="${f === format}"><span data-preview="${f}"></span><span>${FORMATS[f].name}<small>${i ? '' : 'Best fit'}</small></span></button>`).join('')}</div><button class="big soft" id="open-edit">Edit how it looks</button></div>
    <div class="card" id="result"></div>
    <div class="card"><div class="book-row"><div class="book-cover" id="book-cover"></div><div><h2>${isTrip ? 'Trip book' : `${y.year} travel book`}</h2><p class="dim">Your best photos from this ${isTrip ? 'trip' : 'year'}, laid out to print. Good as a gift${isTrip ? ' for whoever came with you' : ''}.</p></div></div><button class="big soft" id="open-book">Look inside</button></div>`;
  paintCover($('book-cover'), openRecap());
  makePictures(showing, options);
}

/** Every book there is to open, as covers. */
function renderBooks(top, years, trips) {
  making++; showing = null;
  const shelf = (name, list) => `<h2>${name}</h2><div class="shelf">${list.map(([key, title, photos]) => `<button data-book="${esc(key)}"><span class="book-cover"></span>${esc(title)}<small>${plural(photos, 'photo')}</small></button>`).join('')}</div>`;
  $('recap').innerHTML = `${top}<p class="dim">Tap a book to look inside. Each one uses the best photos you've picked.</p>
    ${shelf('Year books', years.map(y => [`year ${y.year}`, `${y.year} travel book`, y.photos.length]))}
    ${shelf('Trip books', trips.map(t => [`trip ${t.trip.id}`, tripTitle(t), chosen(t).length]))}
    <button class="big soft" data-album>Add trip photos</button>`;
  coverWatch?.disconnect();
  coverWatch = new IntersectionObserver(list => list.forEach(i => {
    if (!i.isIntersecting) return;
    coverWatch.unobserve(i.target);
    paintCover(i.target, i.target.parentElement.dataset.book);
  }), { rootMargin: '200px' });
  for (const el of $('recap').querySelectorAll('.book-cover')) coverWatch.observe(el);
}
let coverWatch = null;

async function makePictures(original, options) {
  const turn = ++making, edit = data.state.posts?.[original.key], post = editedPost(original, edit);
  showResult(null);
  try {
    const items = [];
    // One at a time and only as big as they'll be drawn, so a long trip doesn't run the phone out of memory.
    for (const i of post.items) {
      items.push({ ...i, img: scaled(await loadPhoto(i.photo), Math.min(2400, (items.length < 20 ? 1800 : 500) * (i.crop?.z ?? 1))), selfie: i.withSelfie ? await loadPhoto(i.photo, 'selfie') : null });
      if (turn !== making) return;
    }
    const d = { ...post, items }, stickers = await loadStickers(edit?.stickers?.[format] ?? []);
    await loadFont(edit?.font);
    if (turn !== making) return;
    for (const f of options) {
      const canvas = drawPost(f, { ...d, stickers: f === format ? stickers : await loadStickers(edit?.stickers?.[f] ?? []) }, 0.3, true)[0];
      if (turn !== making) return;
      if (f === 'carousel') canvas.className = 'stack';
      document.querySelector(`[data-preview="${f}"]`)?.replaceChildren(canvas);
    }
    const files = [];
    for (const canvas of drawPost(format, { ...d, stickers })) {
      files.push(new File([await toBlob(canvas)], `arrivory-${post.file}-${files.length + 1}.jpg`, { type: 'image/jpeg' }));
      if (turn !== making) return;
    }
    showResult(files);
  } catch { if (turn === making) showResult(null, true); }
}

function showResult(files, failed = false) {
  made?.urls.forEach(URL.revokeObjectURL);
  made = files && { files, urls: files.map(f => URL.createObjectURL(f)) };
  if (!$('result')) return;
  const share = files && navigator.canShare?.({ files }), many = files?.length > 1, edit = data.state.posts?.[showing.key], most = edit?.heading === false ? 20 : 19, over = format === 'carousel' && editedPost(showing, edit).items.length > most;
  $('result').innerHTML = `<div><h2>${FORMATS[format].name}</h2><p class="dim">${FORMATS[format].about}${many ? `, ${files.length} pictures` : ''}${over ? `. Instagram takes 20 at most, so this uses the first ${most}` : ''}</p></div>
    ${files ? `<div class="sheets">${made.urls.map((u, i) => `<img src="${u}" alt="Picture ${i + 1} of your ${esc(showing.title)} post">`).join('')}</div>` : `<p>${failed ? "The pictures couldn't be made. Pick the format again to retry." : 'Making your pictures…'}</p>`}
    ${!files ? '' : share ? `<button class="big" id="share">Share to Instagram</button><p class="dim">Choose Instagram in the share menu. ${many ? "If it won't take them all, tap Save Images there and pick them in Instagram." : "If it isn't listed, save the picture and post it from Instagram."}</p>`
      : `<p class="dim">Press and hold ${many ? 'each picture' : 'the picture'} to save it, then post it in Instagram.</p>`}`;
}

/** Redraws the recap without moving the page or the row of photos. */
function redrawRecap(focus) {
  const y = scrollY, x = document.querySelector('#recap .strip')?.scrollLeft ?? 0;
  renderRecap();
  document.querySelector('#recap .strip').scrollLeft = x;
  scrollTo(0, y);
  document.querySelector(focus)?.focus({ preventScroll: true });
}

$('recap').addEventListener('change', e => {
  if (e.target.id === 'recap-year') recapYear = +e.target.value; else if (e.target.id === 'recap-trip') recapTrip = e.target.value; else return;
  format = null; renderRecap();
});
$('recap').addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.recap) { recapView = b.dataset.recap; format = null; renderRecap(); document.querySelector(`[data-recap="${recapView}"]`).focus(); }
  if ('play' in b.dataset) play(showing);
  if (b.id === 'share') navigator.share({ files: made.files }).catch(() => {});
  if (b.id === 'open-book') openBook(openRecap());
  if (b.dataset.book) openBook(b.dataset.book);
  if (b.id === 'open-edit') openEdit();
  if (b.id === 'selfies') { selfies = !selfies; redrawRecap('#selfies'); }
  if ('album' in b.dataset) openAlbum(recapTrip);
  if (b.dataset.cover) openCover(bestYears().find(x => x.year === recapYear).countries.find(c => c.code === b.dataset.cover));
  if (b.dataset.pick) {
    const id = b.dataset.pick, s = data.state, out = s.leftOut ?? [];
    if (!out.includes(id) && showing.photos.length === 1) return; // a post needs one photo
    s.leftOut = out.includes(id) ? out.filter(x => x !== id) : [...out, id];
    redrawRecap(`[data-pick="${id}"]`);
    await save();
  }
  if (b.dataset.format) {
    format = b.dataset.format;
    for (const f of document.querySelectorAll('[data-format]')) f.setAttribute('aria-pressed', f === b);
    makePictures(showing, formatsFor(showing.items.length));
  }
});

// Editing a post. Changes are kept for each trip or year, and every format uses them.

let editShots = null, editPicked = null, editTurn = 0, editTab = 'style', editSticker = null;
const postEdit = () => (data.state.posts ??= {})[showing.key] ??= {};
const stickersOf = () => data.state.posts?.[showing.key]?.stickers?.[format] ?? [];

/** A sticker's picture address: a drawn one, or one of this person's own stamps. Null if it can't be drawn. */
function stickerSrc(id) {
  if (!id.startsWith('stamp:')) return stickerPicture(id);
  const key = id.slice(6), code = key.slice(0, 2), name = key.slice(3);
  if (!CODES.includes(code)) return null;
  return name ? stampPicture(key, name.replace(/ \(.*/, ''), countryName(code).toUpperCase(), art[key], false, '#fbf4e4') : stampPicture(code, countryName(code), stampNote(code, firstLandings()), art[code], finished(code), '#fbf4e4');
}
/** The stickers on a post, with their pictures loaded. */
async function loadStickers(list) {
  const codes = [...new Set(list.filter(s => s.id.startsWith('stamp:')).map(s => s.id.slice(6, 8)))], load = remember();
  if (codes.length) { await loadRegions(); await loadArt(codes); }
  return Promise.all(list.map(async s => { const src = stickerSrc(s.id); return { ...s, img: src && await load(src).catch(() => null) }; }));
}

async function openEdit() {
  const turn = ++editTurn, codes = [...new Set(showing.photos.map(p => p.code))];
  editShots = new Map(); editPicked = editSticker = null; editTab = 'style';
  drawEdit();
  $('edit').showModal(); $('edit').scrollTop = 0;
  // Small copies are enough here. The full-size pictures are made after Done.
  for (const i of showing.items) {
    try {
      const shot = { img: scaled(await loadImage(photoUrl(i.photo)), 700), selfie: i.withSelfie ? await loadImage(photoUrl(i.photo, 'selfie')) : null };
      if (turn !== editTurn) return;
      editShots.set(i.key, shot);
    } catch { /* drawn without it */ }
  }
  await loadFont(data.state.posts?.[showing.key]?.font);
  if (turn === editTurn) drawPreview();
  await loadRegions().catch(() => {}); await loadArt(codes);
  if (turn === editTurn) drawEdit(); // now with the outlines on the stamps
}

function drawPreview() {
  if (!editShots) return;
  const d = editedPost(showing, data.state.posts?.[showing.key]), items = d.items.filter(i => editShots.has(i.key)).map(i => ({ ...i, ...editShots.get(i.key) })), box = $('edit-preview');
  if (items.length < d.items.length) return; // still loading
  const x = box.scrollLeft, list = stickersOf();
  box.replaceChildren(...drawPost(format, { ...d, items }, .45).map(canvas => {
    const sheet = document.createElement('div');
    sheet.className = 'sheet'; sheet.dataset.on = canvas.dataset.on;
    sheet.append(canvas);
    // Stickers are separate here so they can be dragged. They're drawn into the finished pictures.
    list.forEach((s, n) => {
      const src = s.on === canvas.dataset.on && stickerSrc(s.id);
      if (!src) return;
      const b = Object.assign(document.createElement('button'), { className: n === editSticker ? 'picked' : '' });
      b.dataset.sticker = n; b.setAttribute('aria-label', `${stickerName(s.id)} sticker. Use the arrow keys to move it.`);
      b.append(Object.assign(new Image(), { src, alt: '' }));
      placeSticker(b, s); sheet.append(b);
    });
    return sheet;
  }));
  box.scrollLeft = x;
}
const stickerName = id => id.startsWith('stamp:') ? `${id.slice(9) || countryName(id.slice(6, 8))} stamp` : STICKERS.find(([x]) => x === id)?.[1] ?? '';
function placeSticker(b, s) {
  b.style.left = `${s.x * 100}%`; b.style.top = `${s.y * 100}%`; b.style.width = `${s.size * 100}%`;
  b.style.setProperty('--turn', `${s.turn}deg`);
}

const styleTab = (e, d, card) => {
  const toggle = (name, on, words, small) => `<li><button class="row" role="switch" data-toggle="${name}" aria-checked="${on}"><span>${words}<small>${small}</small></span><i class="toggle"></i></button></li>`;
  const back = e.back ?? 'black', font = e.font ?? 'clean', full = format === 'grid' || format === 'story' || d.items.some(i => i.photo.wide && !i.crop);
  return `<h3>Font</h3><div class="faces">${Object.entries(FONTS).map(([id, [name, family]]) => `<button data-font="${id}" aria-pressed="${id === font}" style='font-family:${family}'>${name}</button>`).join('')}</div>
    <ul class="list">${toggle('heading', d.look.heading, card ? 'Show the words' : 'Show the title', card ? 'On the photo' : format === 'carousel' ? 'On its own front picture' : 'Above the photos')}${card ? '' : toggle('labels', d.look.labels, 'Words on the photos', recapView === 'trips' ? 'The day, and captions on full-size photos' : 'The country names')}</ul>
    ${full ? `<h3>Background</h3><div class="swatches">${Object.entries(BACKS).map(([id, [name, colour]]) => `<button data-back="${id}" aria-pressed="${id === back}" aria-label="${name}" style="background:${colour}"></button>`).join('')}</div>` : ''}`;
};

function photosTab(e, d) {
  const hidden = new Set(e.hidden), order = [...d.items.filter(i => !hidden.has(i.key)), ...showing.items.filter(i => hidden.has(i.key))], one = order.length === 1;
  if (one) editPicked = order[0].key;
  const at = order.findIndex(i => i.key === editPicked), out = hidden.has(editPicked), live = order.length - hidden.size;
  const crop = `<button data-crop ${at < 0 || out ? 'disabled' : ''}>Crop</button>`;
  return `<div><h3>Your photos</h3><p class="dim">${one ? 'Choose which part of it shows.' : 'Tap a photo, then crop or move it. The first one leads.'}</p></div>
      <div class="strip">${order.map((i, n) => `<button data-item="${esc(i.key)}" class="${i.key === editPicked ? 'picked' : ''}" aria-pressed="${i.key === editPicked}" aria-label="${hidden.has(i.key) ? 'Left out' : `Photo ${n + 1}`}, ${esc(i.label)}"><span class="tile${hidden.has(i.key) ? ' out' : ''}"><img src="${photoUrl(i.photo)}" alt="" decoding="async"></span></button>`).join('')}</div>
      ${one ? `<div class="three">${crop}</div>` : `<div class="three four"><button data-move="-1" ${at < 1 || out ? 'disabled' : ''}>Move left</button><button data-move="1" ${at < 0 || out || at >= live - 1 ? 'disabled' : ''}>Move right</button>${crop}<button data-hide ${at < 0 || (!out && live < 2) ? 'disabled' : ''}>${out ? 'Put back' : 'Leave out'}</button></div>
      <p class="note">This only changes the post. Your book, your picks and the photos themselves stay as they are.</p>`}`;
}

function stickersTab() {
  const s = stickersOf()[editSticker], codes = [...new Set(showing.photos.map(p => p.code))];
  const stamps = codes.flatMap(c => [`stamp:${c}`, ...explored(c).map(n => `stamp:${c}/${n}`)]);
  const shelf = (ids, kind = '') => `<div class="stickers ${kind}">${ids.map(id => `<button data-add="${esc(id)}" aria-label="Add ${esc(stickerName(id))}"><img src="${esc(stickerSrc(id))}" alt=""></button>`).join('')}</div>`;
  const drawn = STICKERS.map(([id]) => id);
  return `${s ? `<ul class="list"><li><label class="row" for="sticker-size">Size<input id="sticker-size" type="range" min="0.06" max="0.9" step="0.01" value="${s.size}"></label></li>
      <li><label class="row" for="sticker-turn">Turn<input id="sticker-turn" type="range" min="-180" max="180" step="1" value="${s.turn}"></label></li><li><button class="row red" data-remove-sticker>Remove this sticker</button></li></ul>`
    : `<p class="dim">Tap a sticker to add it, then drag it into place on the picture above.${format === 'carousel' ? ' It goes on the picture in the middle.' : ''}</p>`}
    <h3>Your stamps</h3>${shelf(stamps, 'tall-ones')}${stamps.length === codes.length ? '<p class="note">Tick the regions you explored in World to get their stamps here too.</p>' : ''}
    <h3>Stickers</h3>${shelf(drawn.filter(id => id.startsWith('art:')))}${shelf(drawn.filter(id => id.startsWith('say:')), 'wide-ones')}`;
}

/** The controls. Only the ones that change this format are shown. */
function drawEdit() {
  const e = data.state.posts?.[showing.key] ?? {}, d = editedPost(showing, e), card = format === 'postcard';
  const usual = editedPost(showing, { hidden: e.hidden }), names = card ? usual.card : [usual.title, format === 'carousel' ? usual.about : usual.count];
  for (const [id, words, normal] of [['edit-name', e.title, names[0]], ['edit-line', e.line, names[1]]]) { $(id).value = words ?? ''; $(id).placeholder = normal; $(id).disabled = !d.look.heading; }
  $('edit-words').hidden = editTab !== 'style';
  for (const b of $('edit').querySelectorAll('[data-tab]')) b.setAttribute('aria-pressed', b.dataset.tab === editTab);
  const x = $('edit-body').querySelector('.strip')?.scrollLeft ?? 0;
  $('edit-body').innerHTML = `${editTab === 'style' ? styleTab(e, d, card) : editTab === 'photos' ? photosTab(e, d) : stickersTab()}
    <ul class="list"><li><button class="row red" data-reset>Undo all my changes</button></li></ul>`;
  if ($('edit-body').querySelector('.strip')) $('edit-body').querySelector('.strip').scrollLeft = x;
  drawPreview();
}

for (const [id, name] of [['edit-name', 'title'], ['edit-line', 'line']]) {
  $(id).addEventListener('input', () => { postEdit()[name] = $(id).value.trim(); drawPreview(); });
  $(id).addEventListener('change', () => save());
}
$('edit').addEventListener('click', e => {
  const b = e.target.closest('[data-tab]');
  if (!b) return;
  editTab = b.dataset.tab; if (editTab !== 'stickers') editSticker = null;
  drawEdit(); $('edit').scrollTop = 0;
});
$('edit-body').addEventListener('click', async ev => {
  const b = ev.target.closest('button'), e = b && postEdit();
  if (!b) return;
  const shown = () => editedPost(showing, e).items.map(i => i.key);
  let again = '';
  if ('crop' in b.dataset) return openCrop();
  if (b.dataset.toggle) { const name = b.dataset.toggle; e[name] = e[name] === false; again = `[data-toggle=${name}]`; }
  if (b.dataset.back) { e.back = b.dataset.back; again = `[data-back=${e.back}]`; }
  if (b.dataset.font) { e.font = b.dataset.font; again = `[data-font=${e.font}]`; await loadFont(e.font); if (!editShots) return; }
  if (b.dataset.item) { editPicked = b.dataset.item; again = `[data-item="${CSS.escape(editPicked)}"]`; }
  if (b.dataset.move) {
    const list = shown(), at = list.indexOf(editPicked), to = at + +b.dataset.move;
    [list[at], list[to]] = [list[to], list[at]];
    e.order = list; again = `[data-move="${b.dataset.move}"]`;
  }
  if ('hide' in b.dataset) { const list = e.hidden ?? []; e.hidden = list.includes(editPicked) ? list.filter(k => k !== editPicked) : [...list, editPicked]; again = '[data-hide]'; }
  if (b.dataset.add) {
    const list = (e.stickers ??= {})[format] ??= [], id = b.dataset.add, sheets = [...$('edit-preview').children], middle = innerWidth / 2;
    if (!sheets.length || list.length >= 40) return;
    const gap = el => { const r = el.getBoundingClientRect(); return Math.abs((r.left + r.right) / 2 - middle); }, on = sheets.reduce((best, el) => gap(el) < gap(best) ? el : best).dataset.on;
    const step = list.filter(s => s.on === on).length % 5 * .07; // so a second one doesn't land exactly on the first
    editSticker = list.push({ id, on, x: .36 + step, y: .36 + step, size: id.startsWith('art:') ? .22 : id.startsWith('say:') ? .5 : .36, turn: 0 }) - 1;
  }
  if ('removeSticker' in b.dataset) { stickersOf().splice(editSticker, 1); editSticker = null; }
  if ('reset' in b.dataset) { delete data.state.posts[showing.key]; editPicked = editSticker = null; again = '[data-reset]'; }
  drawEdit();
  if (again) $('edit-body').querySelector(again)?.focus({ preventScroll: true });
  if (b.dataset.move) $('edit-body').querySelector('.picked')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  if (b.dataset.add) $('edit').scrollTop = 0; // back to its size and turn
  if (!b.dataset.item) await save();
});
$('edit-body').addEventListener('input', e => {
  const s = stickersOf()[editSticker], name = { 'sticker-size': 'size', 'sticker-turn': 'turn' }[e.target.id];
  if (!s || !name) return;
  s[name] = +e.target.value;
  placeSticker($('edit-preview').querySelector(`[data-sticker="${editSticker}"]`), s);
});
$('edit-body').addEventListener('change', e => { if (e.target.type === 'range') save(); });

const inside = n => Math.max(0, Math.min(1, n));
$('edit-preview').addEventListener('pointerdown', e => {
  const b = e.target.closest('[data-sticker]');
  if (!b) return;
  e.preventDefault();
  const n = +b.dataset.sticker, s = stickersOf()[n], box = b.parentElement.getBoundingClientRect(), from = [e.clientX, e.clientY, s.x, s.y];
  b.setPointerCapture(e.pointerId);
  const move = m => { if (m.pointerId !== e.pointerId) return; s.x = inside(from[2] + (m.clientX - from[0]) / box.width); s.y = inside(from[3] + (m.clientY - from[1]) / box.height); placeSticker(b, s); };
  const end = async () => { b.removeEventListener('pointermove', move); b.removeEventListener('pointerup', end); b.removeEventListener('pointercancel', end); if (!editShots) return; pickSticker(n); await save(); };
  b.addEventListener('pointermove', move); b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end);
});
function pickSticker(n) { editSticker = n; editTab = 'stickers'; drawEdit(); $('edit-preview').querySelector(`[data-sticker="${n}"]`)?.focus({ preventScroll: true }); }
$('edit-preview').addEventListener('keydown', async e => {
  const b = e.target.closest('[data-sticker]'), by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (!b) return;
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); return pickSticker(+b.dataset.sticker); }
  if (!by) return;
  e.preventDefault();
  const s = stickersOf()[b.dataset.sticker];
  s.x = inside(s.x + by[0] * .02); s.y = inside(s.y + by[1] * .02);
  placeSticker(b, s); await save();
});
$('edit').addEventListener('close', () => { if (!editShots) return; editTurn++; editShots = null; $('edit-preview').replaceChildren(); redrawRecap('#open-edit'); });

// Cropping. Only where to look and how far in are kept, never a changed photo, so it fits every format and can be undone.

let cropping = null;
async function openCrop() {
  const d = editedPost(showing, postEdit()), at = d.items.findIndex(i => i.key === editPicked), item = d.items[at];
  if (!item) return;
  const [w, h] = spaceOf(format, d, at), k = 700 / Math.max(w, h), mine = cropping = { item, w: w * k, h: h * k, crop: { x: .5, y: .5, z: 1, ...item.crop }, img: null, fingers: new Map() };
  $('crop-frame').replaceChildren(); $('crop-zoom').value = mine.crop.z;
  $('crop-reset').textContent = item.photo.wide ? 'Show the whole photo' : 'Undo this crop';
  $('crop-save').disabled = true;
  $('crop').showModal();
  try { mine.img = scaled(await loadPhoto(item.photo), 1600); } catch { mine.img = editShots?.get(item.key)?.img ?? null; }
  if (cropping !== mine || !mine.img) return;
  $('crop-save').disabled = false;
  drawCropping();
}
function drawCropping() {
  if (!cropping?.img) return;
  $('crop-zoom').value = cropping.crop.z;
  $('crop-frame').replaceChildren(drawCrop(cropping.img, cropping.w, cropping.h, cropping.crop));
}
$('crop-zoom').oninput = () => { if (cropping) { cropping.crop.z = +$('crop-zoom').value; drawCropping(); } };
$('crop-frame').addEventListener('pointerdown', e => { if (!cropping?.img) return; e.preventDefault(); $('crop-frame').setPointerCapture(e.pointerId); cropping.fingers.set(e.pointerId, [e.clientX, e.clientY]); });
$('crop-frame').addEventListener('pointermove', e => {
  const c = cropping, was = c?.fingers.get(e.pointerId);
  if (!was || !c.img) return;
  const spread = () => { const [a, b] = [...c.fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); }, two = c.fingers.size === 2, before = two && spread();
  c.fingers.set(e.pointerId, [e.clientX, e.clientY]);
  if (two) c.crop.z = Math.max(1, Math.min(3, c.crop.z * spread() / (before || 1)));
  else {
    // How much of the photo is hidden each way decides how far a drag moves it.
    const box = $('crop-frame').firstChild.getBoundingClientRect(), s = Math.max(box.width / c.img.width, box.height / c.img.height) * c.crop.z;
    const spareX = c.img.width * s - box.width, spareY = c.img.height * s - box.height;
    if (spareX > 1) c.crop.x = inside(c.crop.x - (e.clientX - was[0]) / spareX);
    if (spareY > 1) c.crop.y = inside(c.crop.y - (e.clientY - was[1]) / spareY);
  }
  drawCropping();
});
for (const type of ['pointerup', 'pointercancel']) $('crop-frame').addEventListener(type, e => cropping?.fingers.delete(e.pointerId));
async function keepCrop(crop) {
  const e = postEdit(), id = cropping.item.photo.id;
  e.crops = { ...e.crops, [id]: crop };
  if (!crop) delete e.crops[id];
  $('crop').close(); drawEdit();
  await save();
}
$('crop-save').onclick = () => keepCrop(cropping.crop);
$('crop-reset').onclick = () => keepCrop(null);
$('crop').addEventListener('close', () => { cropping = null; $('crop-frame').replaceChildren(); });

function openCover(c) {
  $('cover-title').textContent = countryName(c.code);
  $('cover-grid').innerHTML = c.photos.map(p => tile(p, `<span>${dateOf(p, shortDate)}</span>`, p === c.cover)).join('');
  $('cover-more').hidden = data.photos.filter(p => p.code === c.code && new Date(p.at).getFullYear() === recapYear).length === c.photos.length;
  if (!$('cover').open) $('cover').showModal();
}
$('cover-grid').addEventListener('click', async e => {
  const p = data.photos.find(x => x.id === e.target.closest('button')?.dataset.open);
  if (!p) return;
  data.state.covers[`${recapYear}-${p.code}`] = p.id;
  await save();
  openCover(bestYears().find(x => x.year === recapYear).countries.find(c => c.code === p.code));
  renderRecap();
});

let timer = 0, playing = null, slide = 0;
function play(post) { playing = post; slide = 0; $('play').showModal(); showSlide(); }
function showSlide() {
  clearTimeout(timer);
  const last = playing.photos.length + 1, p = playing.photos[slide - 1];
  const inner = slide === 0 ? `<div class="slide intro"><strong${playing.title.length > 4 ? ' class="long"' : ''}>${esc(playing.title)}</strong><p>${playing.about}</p><span>${playing.flags}</span></div>`
    : slide === last ? `<div class="slide intro"><h1>That was ${esc(playing.title)}</h1><p>Now turn it into a post.</p><br><button class="big" data-close>Pick a format</button><button class="plain" id="again">Watch again</button></div>`
    : `<div class="slide"><img src="${photoUrl(p)}" alt=""${p.wide ? ' class="wide"' : ''}><div class="words">${p.selfie ? `<img class="selfie" src="${photoUrl(p, 'selfie')}" alt="Your selfie">` : ''}<b>${flag(p.code)} ${esc(countryName(p.code))}</b>${p.undated ? '' : `<span>${longDate(p.at)}</span>`}${p.caption ? `<span>${esc(p.caption)}</span>` : ''}</div></div>`;
  $('play').innerHTML = `<div class="stage"><div class="bars">${Array.from({ length: last + 1 }, (_, i) => `<i class="${i < slide || slide === last ? 'done' : i === slide ? 'on' : ''}"></i>`).join('')}</div>${inner}
    ${slide < last ? '<button class="tap" aria-label="Previous"></button><button class="tap next" aria-label="Next"></button>' : '<button class="tap edge" aria-label="Previous"></button>'}<button class="gear" data-close aria-label="Close">${cross}</button></div>`;
  if (p?.extra) {
    const img = $('play').querySelector('.slide>img');
    fullUrl(p).then(src => { img.onload = () => URL.revokeObjectURL(src); img.src = src; }).catch(() => { /* the small copy stays */ });
  }
  if (slide < last) timer = setTimeout(() => turnSlide(1), 4000);
}
function turnSlide(by) {
  const to = Math.max(0, Math.min(playing.photos.length + 1, slide + by));
  if (to !== slide) { slide = to; showSlide(); }
}
$('play').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (b?.classList.contains('tap')) turnSlide(b.classList.contains('next') ? 1 : -1);
  if (b?.id === 'again') { slide = 0; showSlide(); }
});
let swipeFrom = null;
$('play').addEventListener('touchstart', e => { swipeFrom = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true });
$('play').addEventListener('touchend', e => {
  if (!swipeFrom || !playing) return;
  const x = e.changedTouches[0].clientX - swipeFrom.x, y = e.changedTouches[0].clientY - swipeFrom.y;
  swipeFrom = null;
  // Stop the swipe from counting as a tap too.
  if (Math.abs(x) > 45 && Math.abs(x) > Math.abs(y) * 1.5) { e.preventDefault(); turnSlide(x > 0 ? -1 : 1); }
});
$('play').addEventListener('keydown', e => { if (e.key === 'ArrowRight') turnSlide(1); if (e.key === 'ArrowLeft') turnSlide(-1); });
$('play').addEventListener('close', () => { clearTimeout(timer); playing = null; $('play').innerHTML = ''; });

// World

let library = 'map', worldYear = null; // null is all time

/** When you first landed in each country. */
function firstLandings() {
  const first = {};
  for (const t of data.state.trips) first[t.code] = Math.min(first[t.code] ?? Infinity, t.landedAt);
  return first;
}

const worldNow = () => worldYear ? completionIn(data.state, worldYear, Date.now()) : completion(data.state);
const yearOptions = taken => Array.from({ length: 80 }, (_, i) => new Date().getFullYear() - i).filter(y => !taken.includes(y)).map(y => `<option>${y}</option>`).join('');
const yearPicker = (code, words, taken = []) => `<select class="tint" data-year-for="${code}" aria-label="Add a year for ${esc(countryName(code))}"><option value="">${words}</option>${yearOptions(taken)}</select>`;
/** Adds the year just picked for a country. */
async function addYear(select) {
  const code = select.dataset.yearFor, year = +select.value, years = data.state.years ??= {};
  if (!year) return false;
  years[code] = [...new Set([...(years[code] ?? []), year])];
  await save();
  return true;
}

function renderWorld() {
  const thisYear = new Date().getFullYear(), c = worldNow(), all = worldYear ? completion(data.state) : c, first = firstLandings();
  const top = `<div class="top"><h1>World completion</h1></div>
    <div class="switch" role="group" aria-label="View"><button data-library="map" aria-pressed="${library === 'map'}">Map</button><button data-library="stamps" aria-pressed="${library === 'stamps'}">Stamps</button></div>`;
  const add = `<button class="big" id="open-score">Share my ${worldYear && library === 'map' ? 'All Time ' : ''}score</button><button class="big soft" id="add-places">${worldYear && library === 'map' ? `Add countries from ${worldYear}` : "Add countries you've visited"}</button>`;
  if (library === 'stamps') {
    $('world').innerHTML = top + stampLibrary(all, first) + add;
    loadArt([...all.visited]).then(isNew => { if (isNew && !$('world').hidden && library === 'stamps') renderWorld(); });
    return;
  }
  // In a year, countries are dated by the landing in that year.
  const landed = worldYear ? Object.fromEntries(data.state.trips.filter(t => new Date(t.landedAt).getFullYear() === worldYear).sort((a, b) => b.landedAt - a.landedAt).map(t => [t.code, t.landedAt])) : first;
  const ticked = worldYear ? 0 : [...c.visited].reduce((n, code) => n + progress(code).have, 0);
  const list = [...c.visited].sort((a, b) => (b === data.state.home) - (a === data.state.home) || (landed[b] ?? 0) - (landed[a] ?? 0) || countryName(a).localeCompare(countryName(b)));
  const arrow = (by, name, path, off) => `<button data-year-by="${by}" aria-label="${name}" ${off ? 'disabled' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg></button>`;
  const empty = worldYear && !list.length, last = empty && completionIn(data.state, worldYear - 1, Date.now()).visited.size;
  $('world').innerHTML = `${top}
    <div class="switch" role="group" aria-label="Map of"><button data-when="all" aria-pressed="${!worldYear}">All Time</button><button data-when="year" aria-pressed="${!!worldYear}">${!worldYear || worldYear === thisYear ? 'This Year' : worldYear}</button></div>
    <div class="card">${worldYear ? `<div class="stepper">${arrow(-1, 'Year before', 'M15 5l-7 7 7 7', worldYear <= Math.min(c.first, thisYear - 1))}<b role="status">${worldYear}</b>${arrow(1, 'Year after', 'M9 5l7 7-7 7', worldYear >= thisYear)}</div>` : ''}
      <div class="score"><b>${percentText(c)}</b><span class="dim">${c.have} of ${c.total} countries${worldYear ? ` in ${worldYear}` : ''}</span></div><canvas id="map" role="img" aria-label="World map with the countries you've visited${worldYear ? ` in ${worldYear}` : ''} filled in"></canvas>
      ${empty ? `<p class="dim">${worldYear === thisYear ? `Nothing in ${worldYear} yet. Your map fills in as you land in new places.` : `Nothing in ${worldYear}. Been somewhere that year? Add the trip.`}</p>${last ? `<button class="big soft" data-year-by="-1">See ${worldYear - 1}</button>` : ''}<button class="big soft" id="world-past">Add a past trip</button>` : ''}</div>
    ${worldYear && c.undated.length ? `<h3>No year yet</h3><ul class="list">${c.undated.sort((a, b) => countryName(a).localeCompare(countryName(b))).map(code => `<li><label class="row"><span>${flag(code)} ${esc(countryName(code))}</span>${yearPicker(code, 'Add year')}</label></li>`).join('')}</ul><p class="note">You ticked these by hand, so they only count in All Time until you add a year.</p>` : ''}
    ${add}
    ${empty ? '' : `<h3>Continents</h3><ul class="list">${c.continents.map(k => `<li><div class="bar-row"><div><span>${k.name}</span><span class="dim">${k.have} of ${k.total}</span></div><div class="meter"><i style="width:${k.have / k.total * 100}%"></i></div></div></li>`).join('')}</ul>
    <div class="head"><h3>${worldYear ? `Your ${worldYear}` : 'Your countries'}</h3>${ticked ? `<span class="dim">${plural(ticked, 'region')} explored</span>` : ''}</div>
    <ul class="list">${list.map(code => {
      const p = progress(code), when = landed[code] ? show(landed[code], { month: 'short', year: 'numeric' }) : worldYear ? String(worldYear) : code === data.state.home ? 'Home' : data.state.years?.[code]?.length ? yearsIn(data.state, code, Date.now()).join(', ') : 'Added';
      return `<li><button class="row" data-stamp="${code}"><span>${flag(code)} ${esc(countryName(code))}<small>${code === data.state.home && !worldYear ? 'Home' : when}${p.total ? `, ${p.have} of ${plural(p.total, 'region')}` : ''}${data.state.split?.[code] ? `<b class="tint"> ${data.state.split[code].length} to update</b>` : ''}</small></span><span class="end chev">${p.total ? `${p.percent}%` : ''}</span></button></li>`;
    }).join('')}</ul>
    <p class="note">Tap a country to tick off its regions. They don't change your world score.</p>`}
    <p class="note">${worldYear ? `Your home country isn't counted in a single year. ` : ''}The 195 are the members of the United Nations, plus Vatican City and Palestine.${c.territories.length ? ` ${c.territories.map(countryName).map(esc).join(', ')} ${c.territories.length === 1 ? "isn't" : "aren't"} on that list, so ${c.territories.length === 1 ? "it's" : "they're"} shown but not counted.` : ''}</p>`;
  paintMap();
}
$('world').addEventListener('change', async e => {
  if (!e.target.dataset.yearFor || !await addYear(e.target)) return;
  const y = scrollY; renderWorld(); scrollTo(0, y);
});
const stampNote = (code, first) => code === data.state.home ? 'HOME' : first[code] ? show(first[code], { day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase() : 'VISITED';

// The outlines drawn on stamps, worked out once from the same files as the maps.
const art = {};
const NORTH = { US: 50, NO: 72 }; // leaves out Alaska and Svalbard, which would shrink the rest
let countryArt = false;

/** Gets the outlines for every country, and for the regions of the countries in `codes`. Returns true if any are new. */
async function loadArt(codes = []) {
  let isNew = false;
  if (!countryArt) try {
    const by = Object.groupBy ? Object.groupBy(await borders(), r => r.code) : (await borders()).reduce((o, r) => ((o[r.code] ||= []).push(r), o), {});
    for (const code of CODES) art[code] = by[code] ? outline(by[code].filter(r => r.n < (NORTH[code] ?? 90))) : '';
    countryArt = isNew = true;
  } catch { /* the stamps show a plane instead */ }
  for (const code of codes) {
    if (!progress(code).have || art[code + '/']) continue;
    const shapes = await regionShapes(code).catch(() => null);
    if (!shapes) continue;
    for (const name of regions[code]) art[`${code}/${name}`] = outline(shapes.filter(r => r.code === name));
    art[code + '/'] = isNew = true;
  }
  return isNew;
}

const finished = code => progress(code).total > 0 && progress(code).percent === 100;
const countryStamp = (code, note) => stamp(code, countryName(code), note && finished(code) ? 'COMPLETED' : note, art[code], !!note && finished(code));
// A bracketed hint such as (Corfu, Zante) is too long for a stamp.
const regionStamp = (code, name) => stamp(`${code}/${name}`, name.replace(/ \(.*/, ''), countryName(code).toUpperCase(), art[`${code}/${name}`]);
const explored = code => (regions[code] ?? []).filter(n => data.state.regions[code]?.[n]);
const regionStamps = code => `<div class="stamps">${explored(code).map(n => `<div role="img" aria-label="${esc(n)} stamp">${regionStamp(code, n)}</div>`).join('')}</div>`;

function stampLibrary(c, first) {
  const group = (name, codes) => {
    const got = codes.filter(x => c.visited.has(x)).sort((a, b) => (first[a] ?? 0) - (first[b] ?? 0)), missing = codes.filter(x => !c.visited.has(x)).sort((a, b) => countryName(a).localeCompare(countryName(b), 'en-GB'));
    return { got: got.length, html: `<div class="card"><div class="head"><h2>${name}</h2><span class="dim">${missing.length ? `${got.length} of ${codes.length}` : 'Complete'}</span></div>
      ${got.length ? `<div class="stamps">${got.map(x => `<button data-stamp="${x}" aria-label="${esc(countryName(x))} stamp${regions[x] ? `, ${progress(x).percent}% of regions explored` : ''}">${countryStamp(x, stampNote(x, first))}${regionMeter(x)}</button>`).join('')}</div>` : '<p class="dim">No stamps yet.</p>'}
      ${missing.length ? `<details data-group="${name}" ${openGroups.has(name) ? 'open' : ''}><summary>${missing.length} still to collect</summary><div class="stamps small">${missing.map(x => `<div role="img" aria-label="${esc(countryName(x))}, not collected">${countryStamp(x)}</div>`).join('')}</div></details>` : ''}</div>` };
  };
  const groups = Object.entries(CONTINENTS).map(([name, codes]) => group(name, codes)).sort((a, b) => (b.got > 0) - (a.got > 0));
  const withRegions = [...c.visited].filter(x => progress(x).have).sort((a, b) => progress(b).have - progress(a).have), count = withRegions.reduce((n, x) => n + progress(x).have, 0), gold = withRegions.filter(finished).length;
  return `<div class="card score"><b>${c.have}</b><span class="dim">of ${c.total} country stamps${count ? `, ${plural(count, 'region stamp')}` : ''}${gold ? `, ${gold} gold` : ''}</span><div class="meter"><i style="width:${c.percent}%"></i></div></div>
    ${groups.map(g => g.html).join('')}${c.territories.length ? group('Bonus stamps', c.territories).html.replace('Complete', 'Not part of the 195') : ''}
    <h3>Region stamps</h3>
    ${withRegions.map(x => `<div class="card"><button class="head" data-stamp="${x}"><h2>${flag(x)} ${esc(countryName(x))}</h2><span class="dim">${progress(x).have} of ${progress(x).total}</span></button>${regionStamps(x)}</div>`).join('') || '<div class="card"><p class="dim">Tap a country stamp and tick a region to collect its stamp. Collect them all and the country turns gold.</p></div>'}`;
}

const regionMeter = code => { const p = progress(code); return p.total ? `<div class="meter"><i class="${p.percent === 100 ? 'full' : ''}" style="width:${p.percent}%"></i></div>` : ''; };

const openGroups = new Set();
$('world').addEventListener('toggle', e => { const name = e.target.dataset.group; if (name) e.target.open ? openGroups.add(name) : openGroups.delete(name); }, true);

const regionScore = (code, p) => `<b>${p.percent}%</b><span class="dim">${p.percent === 100 ? 'Every region explored' : `${p.have} of ${plural(p.total, 'region')} explored`}</span>${regionMeter(code)}`;

function regionCard(code) {
  const p = progress(code), mine = data.state.regions[code] ?? {};
  if (!p.total) return '';
  const asked = data.state.split?.[code] ?? [];
  const chips = names => `<div class="chips">${names.map(name => `<button class="chip" data-region="${esc(name)}" aria-pressed="${!!mine[name]}">${esc(name)}</button>`).join('')}</div>`;
  return `<div class="card regions"><div class="score" role="status">${regionScore(code, p)}</div>
    <canvas id="region-map" role="img" aria-label="Map of ${esc(countryName(code))} with the regions you've explored filled in"></canvas>
    ${headings[code] ? Object.entries(headings[code]).sort(([a], [b]) => asked.includes(b) - asked.includes(a)).map(([heading, names]) => `<h3>${esc(heading)}</h3>
      ${asked.includes(heading) ? `<div class="asked"><p>You'd ticked ${esc(heading)} before it was split up. Tap the parts you've been to.</p><button class="tint" data-settle="${esc(heading)}">Dismiss</button></div>` : ''}${chips(names)}`).join('') : chips(regions[code])}
    <p class="dim">Tap each region you've explored.${data.state.locationOn ? ' Open the app while you\'re in one and it\'s ticked for you.' : ''}</p></div>
    <div id="region-stamps"></div>`;
}

let stampOpen = null;
$('stamp').addEventListener('click', async e => {
  const b = e.target.closest('[data-region], [data-settle]'), code = stampOpen;
  if (!b) return;
  if (b.dataset.settle) { settleSplit(data.state, code, headings, b.dataset.settle); b.parentElement.remove(); await save(); return; }
  const on = b.getAttribute('aria-pressed') !== 'true', p = (setRegion(data.state, code, b.dataset.region, on), progress(code));
  b.setAttribute('aria-pressed', on);
  $('stamp').querySelector('.regions .score').innerHTML = regionScore(code, p);
  paintRegions();
  paintStamps();
  await save();
});

/** Redraws the stamps on the open country: its own, which turns gold when every region is done, and one for each region. */
async function paintStamps() {
  const code = stampOpen;
  const draw = () => {
    if (code !== stampOpen || !$('region-stamps')) return;
    const have = explored(code).length;
    $('stamp').querySelector('.one').innerHTML = countryStamp(code, stampNote(code, firstLandings()));
    $('region-stamps').innerHTML = have ? `<div class="card"><div class="head"><h2>Region stamps</h2><span class="dim">${have} of ${regions[code].length}</span></div>${regionStamps(code)}${finished(code) ? '' : '<p class="dim">Collect every region to turn the country stamp gold.</p>'}</div>` : '';
  };
  draw();
  if (await loadArt([code])) draw();
}

async function paintRegions() {
  const code = stampOpen;
  try {
    const shapes = await regionShapes(code), map = $('region-map');
    if (!shapes || !map || code !== stampOpen) return;
    drawMap(map, shapes, new Set(regions[code].filter(n => data.state.regions[code]?.[n])), mapColours(map), countryView(shapes));
  } catch { $('region-map')?.remove(); }
}
// Redraws what's behind the sheet, and puts you back where you were.
$('stamp').addEventListener('close', () => {
  const y = scrollY, from = stampOpen;
  if (settleSplit(data.state, from, headings)) save();
  render();
  scrollTo(0, y);
  document.querySelector(`#${tab()} [data-stamp="${from}"], #${tab()} [data-do=regions]`)?.focus({ preventScroll: true });
});

/** The years on a country's sheet. Ones from trips are fixed, and ones added by hand can be tapped off. */
function yearsRow(code) {
  const years = yearsIn(data.state, code, Date.now()), fromTrips = yearsIn({ ...data.state, years: {} }, code, Date.now());
  return `<label class="row"><span>Years visited<small>${years.length ? years.join(', ') : 'Add one to put it on that year\'s map'}</small></span>${yearPicker(code, 'Add year', years)}</label>
    ${years.some(y => !fromTrips.includes(y)) ? `<div class="chips">${years.filter(y => !fromTrips.includes(y)).map(y => `<button class="chip" data-drop-year="${y}" aria-label="Remove ${y}">${y} ✕</button>`).join('')}</div>` : ''}`;
}
$('stamp').addEventListener('change', async e => { if (e.target.dataset.yearFor && await addYear(e.target)) $('stamp-years').innerHTML = yearsRow(stampOpen); });
$('stamp').addEventListener('click', async e => {
  const year = +e.target.closest('[data-drop-year]')?.dataset.dropYear;
  if (!year) return;
  data.state.years[stampOpen] = data.state.years[stampOpen].filter(y => y !== year);
  $('stamp-years').innerHTML = yearsRow(stampOpen);
  await save();
});

function openStamp(code) {
  stampOpen = code;
  const first = firstLandings(), trips = data.state.trips.filter(t => t.code === code), mine = data.photos.filter(p => p.code === code).sort((a, b) => a.at - b.at);
  $('stamp').innerHTML = `<header><span></span><h2>${flag(code)} ${esc(countryName(code))}</h2><button data-close class="strong">Done</button></header>
    <div class="card one">${countryStamp(code, stampNote(code, first))}</div>
    ${regionCard(code)}
    <ul class="list"><li><div class="row"><span>${code === data.state.home ? 'Home country' : first[code] ? 'First landed' : 'Added by you'}</span><span class="end">${first[code] ? longDate(first[code]) : ''}</span></div></li>
      ${trips.length ? `<li><div class="row"><span>Trips</span><span class="end">${trips.length}</span></div></li>` : ''}${code === data.state.home ? '' : `<li id="stamp-years">${yearsRow(code)}</li>`}</ul>
    ${mine.length ? `<div class="grid">${mine.map(p => `<div class="tile"><img src="${photoUrl(p)}" alt="${esc(p.caption || dateOf(p))}" loading="lazy" decoding="async">${timed(p)}<span>${dateOf(p, shortDate)}</span></div>`).join('')}</div>` : ''}`;
  $('stamp').showModal();
  $('stamp').scrollTop = 0;
  paintRegions();
  paintStamps();
}

function mapColours(canvas) {
  const css = getComputedStyle(canvas), pick = name => { canvas.style.color = `var(${name})`; return css.color; };
  return { land: pick('--land'), tint: pick('--tint'), card: pick('--card') };
}

async function paintMap() {
  try {
    const rings = await borders();
    if (!$('map')) return;
    drawMap($('map'), rings, worldNow().visited, mapColours($('map')));
  } catch { $('map')?.replaceWith(Object.assign(document.createElement('p'), { className: 'dim', textContent: "The map couldn't load. Check your connection." })); }
}
const repaint = () => { if (tab() === 'world' && library === 'map') paintMap(); if ($('stamp').open) paintRegions(); };
addEventListener('resize', repaint);
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', repaint);
const themeWatch = new MutationObserver(repaint);
themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

const CODES = [...Object.values(CONTINENTS).flat(), ...TERRITORIES].sort((a, b) => countryName(a).localeCompare(countryName(b), 'en-GB'));

const countryOptions = home => CODES.map(c => `<option value="${c}" ${c === home ? 'selected' : ''}>${flag(c)} ${esc(countryName(c))}</option>`).join('');

// The countries UK travellers visit most often come first, so most people can finish in a few taps.
const POPULAR = 'ES FR IT PT GR TR IE NL DE BE CH AT PL CZ HR CY MT DK SE NO IS US CA MX AE EG MA TH IN AU'.split(' ');

const myScore = () => completion(data.state);
const percentText = c => `${c.percent.toFixed(c.percent > 0 && c.percent < 10 ? 1 : 0)}%`;

function renderPlaces() {
  const q = $('places-search').value.trim().toLowerCase(), c = placesYear ? completionIn(data.state, placesYear, Date.now()) : myScore();
  const fixed = new Set([data.state.home, ...data.state.trips.map(t => t.code).filter(x => !placesYear || yearsIn({ ...data.state, years: {} }, x, Date.now()).includes(placesYear))]);
  const chip = x => `<button class="chip" data-code="${x}" aria-pressed="${c.visited.has(x)}" ${fixed.has(x) ? 'disabled' : ''}>${flag(x)} ${esc(countryName(x))}</button>`;
  const group = (name, codes) => codes.length ? `<h3>${name}</h3><div class="chips">${codes.map(chip).join('')}</div>` : '';
  const byName = codes => [...codes].sort((a, b) => countryName(a).localeCompare(countryName(b), 'en-GB')), rest = codes => byName(codes.filter(x => !POPULAR.includes(x)));
  $('places-list').innerHTML = q
    ? group('Results', CODES.filter(x => countryName(x).toLowerCase().includes(q))) || '<p class="dim">No match.</p>'
    : group('Popular', POPULAR) + Object.entries(CONTINENTS).map(([name, codes]) => group(name, rest(codes))).join('') + group('Territories', rest(TERRITORIES));
  $('places-total').textContent = `${countries(c.have)}, ${percentText(c)} of the world${placesYear ? ` in ${placesYear}` : ''}`;
}

let placesYear = null; // opened from a year's map, so the ticks are for that year
function openPlaces(year = null) {
  placesYear = year;
  $('places-note').hidden = !year;
  $('places-note').textContent = `Countries you tick go on your ${year} map and count in All Time too.`;
  $('places-title').textContent = year ? `Where did you go in ${year}?` : 'Where have you been?';
  $('places-search').value = '';
  $('places-home').value = data.state.home;
  $('challenge').hidden = !toBeat;
  $('challenge').textContent = toBeat ? `Your friend has been to ${countries(toBeat)}. Tick yours and see if you can beat them.` : '';
  renderPlaces();
  if (!$('places').open) $('places').showModal();
  $('places').scrollTop = 0;
}

$('world').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (b?.id === 'add-places') openPlaces(library === 'map' ? worldYear : null);
  if (b?.id === 'open-score') openScore();
  if (b?.dataset.stamp) openStamp(b.dataset.stamp);
  if (b?.id === 'world-past') openPast();
  if (b?.dataset.when) { worldYear = b.dataset.when === 'all' ? null : new Date().getFullYear(); renderWorld(); document.querySelector(`[data-when="${b.dataset.when}"]`).focus(); }
  if (b?.dataset.yearBy) { const by = b.dataset.yearBy, y = scrollY; worldYear += +by; renderWorld(); scrollTo(0, y); document.querySelector(`.stepper [data-year-by="${by}"]`).focus({ preventScroll: true }); }
  if (b?.dataset.library) { library = b.dataset.library; renderWorld(); document.querySelector(`[data-library="${library}"]`).focus(); }
});
$('places-search').addEventListener('input', renderPlaces);
$('places-home').addEventListener('change', async e => {
  data.state.home = $('home-country').value = e.target.value;
  renderPlaces(); render();
  await save();
});
$('places-list').addEventListener('click', async e => {
  const code = e.target.closest('button')?.dataset.code, s = data.state;
  if (!code) return;
  if (placesYear) { // only changes that year, and a country with a year always counts in All Time
    const had = s.years?.[code] ?? [];
    (s.years ??= {})[code] = had.includes(placesYear) ? had.filter(y => y !== placesYear) : [...had, placesYear];
  } else if (myScore().visited.has(code)) { s.visited = s.visited.filter(c => c !== code); if (s.years) delete s.years[code]; }
  else s.visited = [...s.visited, code];
  renderPlaces();
  document.querySelector(`[data-code="${code}"]`)?.focus({ preventScroll: true });
  if (tab() === 'world') renderWorld();
  await save();
});
$('see-score').onclick = () => { $('places').close(); openScore(); };

// Beat my score

async function drawScore(d) {
  await loadRegions();
  await loadArt();
  // Home first, then a spread of the rest. The card has room for 20.
  const list = [...d.codes].sort((a, b) => b.home - a.home), shown = list.slice(0, 20);
  const stamps = await Promise.all(shown.map(x => loadImage(stampPicture(x.code, x.name, finished(x.code) ? 'COMPLETED' : x.home ? 'HOME' : 'VISITED', art[x.code], finished(x.code)))));
  return paintScore({ ...d, stamps, more: list.length - shown.length });
}

let toBeat = 0, card = null;

/** Friends arrive on a link ending #beat-14. #score opens the picker with nobody to beat. */
function readChallenge() {
  const match = location.hash.match(/^#(?:score|beat-(\d{1,3}))$/);
  if (!match) return;
  toBeat = Math.min(195, +match[1] || 0);
  history.replaceState(null, '', '#world');
  render();
  openPlaces();
}

async function openScore() {
  const c = myScore(), diff = c.have - toBeat;
  $('score-title').textContent = !toBeat ? 'Your world score' : diff > 0 ? `You win, ${c.have} to ${toBeat}` : diff === 0 ? `It's a draw at ${c.have}` : `${countries(-diff)} behind`;
  $('score-body').innerHTML = '<p class="dim">Making your card…</p>';
  $('score').showModal();
  try {
    const canvas = await drawScore({ percent: percentText(c), have: c.have, codes: [...c.visited].map(x => ({ code: x, name: countryName(x), home: x === data.state.home })), address: isLive ? LIVE.replace('https://', '').replace(/\/$/, '') : '' });
    const file = new File([await toBlob(canvas)], 'arrivory-score.jpg', { type: 'image/jpeg' });
    if (card) URL.revokeObjectURL(card.url);
    card = { file, url: URL.createObjectURL(file), have: c.have };
    const share = navigator.canShare?.({ files: [file] });
    $('score-body').innerHTML = `<img class="score-card" src="${card.url}" alt="${percentText(c)} of the world completed, ${countries(c.have)}. Beat my score.">
      ${share ? '<button class="big" id="share-card">Share my card</button>' : '<p class="dim">Press and hold the card to save it.</p>'}
      ${isLive ? '<button class="big soft" id="share-link">Send a challenge link</button><p class="dim">For a Story, add a link sticker and paste your challenge link. Friends see the score to beat.</p>' : '<p class="dim">Challenge links switch on when Arrivory is live on its own web address.</p>'}
      <button class="plain" id="edit-score">Change my countries</button>`;
  } catch { $('score-body').innerHTML = '<p>The card couldn\'t be made. Close this and try again.</p>'; }
}
$('score').addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (b?.id === 'share-card') navigator.share({ files: [card.file] }).catch(() => {});
  if (b?.id === 'edit-score') { $('score').close(); openPlaces(); }
  if (b?.id === 'share-link') {
    const url = `${LIVE}#beat-${card.have}`, text = `I've been to ${countries(card.have)}. Beat my score:`;
    // Not awaited: Safari only opens the share menu straight after a tap.
    navigator.clipboard?.writeText(url).then(() => { b.textContent = 'Link copied'; }, () => {});
    if (navigator.share) navigator.share({ text, url }).catch(() => {});
  }
});

// Travel books

let book = null, bookTurn = 0, bookFile = null;
/** Loads a picture from its address, or from a function that fetches it at full size. */
const openPicture = src => typeof src === 'function' ? src() : loadImage(src);
const remember = (memo = new Map()) => src => { if (!memo.has(src)) memo.set(src, openPicture(src)); return memo.get(src); };

/** Books are known by a key, such as "year 2026" or "trip " and its id. */
const openRecap = () => recapView === 'trips' ? `trip ${recapTrip}` : `year ${recapYear}`;
function findBook(key) {
  const [kind, id] = key.split(' '), isTrip = kind === 'trip', t = isTrip && allTrips().find(x => x.trip.id === id), y = !isTrip && bestYears().find(x => x.year === +id);
  return { isTrip, t, y, post: isTrip ? tripPost(t) : yearPost(y) };
}
const frontOf = ({ isTrip, y, post }) => ({ title: post.title, subtitle: isTrip ? post.count : post.about, cover: () => loadPhoto(isTrip ? post.photos[0] : y.countries[0].cover) });

/** Everything a book needs. */
async function planBook(which) {
  const found = findBook(which), { isTrip, t, y, post } = found;
  await loadRegions();
  const codes = isTrip ? [t.code] : y.countries.map(c => c.code), first = firstLandings();
  await loadArt(codes);
  const key = post.key;
  const picStamp = code => stampPicture(code, countryName(code), stampNote(code, first), art[code], finished(code));
  const page = p => ({ photo: () => loadPhoto(p), selfie: p.selfie ? photoUrl(p, 'selfie') : null, caption: p.caption });
  const sections = list => data.state.trips.filter(x => list.some(p => p.tripId === x.id)).flatMap(x => sectionsOf(x, list.filter(p => p.tripId === x.id)))
    .map(s => ({ heading: s.day ? `Day ${s.day}` : `More from ${countryName(s.photos[0].code)}`, date: s.day ? longDate(s.at) : '', photos: s.photos.map(page) }));
  const shapes = isTrip ? await regionShapes(t.code).catch(() => null) : await borders().catch(() => null);
  const mine = isTrip ? new Set(explored(t.code)) : new Set(codes), colours = { land: '#d9dce3', tint: '#1f4fbf', card: '#fff' };
  const days = isTrip ? Math.max(1, ...post.photos.filter(p => !p.undated).map(tripDay)) : post.photos.length;
  return { key, isTrip, ...frontOf(found), message: data.state.bookMessages?.[key] ?? '',
    stamps: codes.slice(0, 9).map(picStamp), outline: isTrip ? art[t.code] : '',
    mapTitle: isTrip ? countryName(t.code) : `Places in ${y.year}`,
    drawMap: (width, max) => {
      if (!shapes) return null;
      const canvas = document.createElement('canvas'), view = isTrip ? countryView(shapes) : aroundView(shapes, mine, max / width);
      drawMap(canvas, isTrip ? shapes : shapes.filter(r => r.code !== 'AQ'), mine, colours, { ...view, width, max });
      return canvas;
    },
    facts: isTrip ? [[days, days === 1 ? 'day' : 'days'], [post.photos.length, post.photos.length === 1 ? 'photo' : 'photos'], ...(mine.size ? [[mine.size, mine.size === 1 ? 'region explored' : 'regions explored']] : [])]
      : [[codes.length, codes.length === 1 ? 'country' : 'countries'], [post.photos.length, post.photos.length === 1 ? 'photo' : 'photos'], [percentText(completion(data.state)), 'of the world so far']],
    places: isTrip ? [{ days: sections(post.photos) }] : y.countries.map(c => ({ name: countryName(c.code), note: plural(c.photos.length, 'photo'), stamp: picStamp(c.code), days: sections(c.photos) })) };
}

async function paintCover(el, which) {
  try { el.replaceChildren(await drawPage(frontOf(findBook(which)), { kind: 'front' }, openPicture, .2)); } catch { /* the card still works without its picture */ }
}

let bookWatch = null;
async function openBook(which) {
  const turn = ++bookTurn;
  bookFile = null;
  $('book-title').textContent = `${findBook(which).post.title} book`;
  $('book-pages').innerHTML = ''; $('book-about').textContent = 'Laying out your pages…'; $('book-status').textContent = '';
  $('book-make').textContent = 'Make the print file'; $('book-make').disabled = true;
  $('book').showModal(); $('book').scrollTop = 0;
  try { book = await planBook(which); } catch { $('book-about').textContent = "The book couldn't be laid out. Close this and try again."; return; }
  if (turn !== bookTurn) return;
  $('book-message').value = book.message;
  const pages = pagesOf(book), notes = pages.filter(p => p.kind === 'notes').length, photos = pages.filter(p => p.kind === 'photo').length;
  $('book-about').textContent = `A5 softcover, ${pages.length - 2} pages inside.${notes > 1 ? ` That's the smallest size, and ${plural(photos, 'photo')} won't fill it, so ${notes} pages are left for notes. Pick more to use them.` : pages.length > 302 ? ' Most printers stop at 300, so leave some photos out.' : ''}`;
  bookWatch?.disconnect();
  // Pages are drawn as they come into view, so a long book opens as fast as a short one.
  bookWatch = new IntersectionObserver(list => list.forEach(async i => {
    if (!i.isIntersecting || i.target.dataset.drawn) return;
    i.target.dataset.drawn = 1;
    try { const canvas = await drawPage(book, pages[i.target.dataset.page], openPicture, .3); i.target.replaceChildren(canvas); } catch { delete i.target.dataset.drawn; }
  }), { root: $('book-pages'), rootMargin: '0px 400px' });
  $('book-pages').innerHTML = pages.map((p, i) => `<div data-page="${i}" role="img" aria-label="${i === 0 ? 'Front cover' : i === pages.length - 1 ? 'Back cover' : `Page ${i}`}"></div>`).join('');
  for (const el of $('book-pages').children) bookWatch.observe(el);
  $('book-make').disabled = false;
}

$('book-message').addEventListener('change', async e => {
  if (!book) return;
  book.message = e.target.value.trim();
  (data.state.bookMessages ??= {})[book.key] = book.message;
  bookFile = null; $('book-make').textContent = 'Make the print file'; $('book-status').textContent = '';
  const el = $('book-pages').children[1];
  if (el) el.replaceChildren(await drawPage(book, { kind: 'title' }, openPicture, .3));
  await save();
});

$('book-make').onclick = async () => {
  if (bookFile) {
    // Straight after a tap, because Safari only opens the share menu then.
    if (isApple && navigator.canShare?.({ files: [bookFile] })) return navigator.share({ files: [bookFile] }).catch(() => {});
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(bookFile), download: bookFile.name });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    return;
  }
  const turn = bookTurn, b = { ...book }, pages = pagesOf(b), done = [], load = remember();
  $('book-make').disabled = true;
  try {
    for (const p of pages) {
      $('book-status').textContent = `Making page ${done.length + 1} of ${pages.length}…`;
      const canvas = await drawPage(b, p, p.kind === 'photo' || p.kind === 'day' ? openPicture : load);
      done.push({ jpeg: await toJpeg(canvas), w: canvas.width, h: canvas.height });
      canvas.width = canvas.height = 0; // hands the memory back before the next page
      if (turn !== bookTurn) return;
    }
    if (book.message !== b.message) throw new Error('changed');
    bookFile = new File(makePdf(done), `arrivory-${b.title.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-')}-book.pdf`, { type: 'application/pdf' });
    $('book-make').textContent = 'Save or send the file';
    $('book-status').textContent = `Ready, ${(bookFile.size / 1e6).toFixed(0) || 1} MB. You can't order a printed copy in the app yet, but any printer that takes an A5 PDF can print this.`;
  } catch { $('book-status').textContent = "The file couldn't be finished. Try again."; }
  $('book-make').disabled = false;
};
$('book').addEventListener('close', () => { bookTurn++; bookWatch?.disconnect(); $('book-pages').innerHTML = ''; book = bookFile = null; });

// Your account

let afterSignIn = null, accountEmail = '';
$('offers-words').textContent = OFFERS;

function openAccount(then) {
  afterSignIn = then;
  $('account-email').hidden = false; $('account-code').hidden = true;
  $('account-problem').textContent = ''; $('code').value = '';
  $('account').showModal();
}
function showAccount() {
  const me = accountsOn() && account();
  $('account-settings').hidden = !me;
  if (!me) return;
  $('account-who').textContent = me.email;
  $('account-offers').setAttribute('aria-checked', !!(me.unsaved ?? me.offers));
  $('account-status').textContent = '';
  $('delete-account').textContent = 'Delete my account'; delete $('delete-account').dataset.sure;
}
/** Runs one account step with its button switched off, and shows what went wrong. */
async function step(button, problemAt, work) {
  if (button.disabled) return;
  button.disabled = true; $(problemAt).textContent = '';
  try { await work(); } catch (e) { $(problemAt).textContent = e.message; if (problemAt === 'account-status' && !account()) $('account-settings').hidden = true; }
  button.disabled = false;
}
$('account-email').addEventListener('submit', e => {
  e.preventDefault();
  step(e.submitter ?? e.target.querySelector('.big'), 'account-problem', async () => {
    accountEmail = $('email').value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(accountEmail)) throw new Error("That email address doesn't look right.");
    await sendCode(accountEmail);
    $('sent-to').textContent = accountEmail;
    $('account-email').hidden = true; $('account-code').hidden = false; $('code').focus();
  });
});
$('account-code').addEventListener('submit', e => {
  e.preventDefault();
  step(e.target.querySelector('.big'), 'account-problem', async () => {
    const code = $('code').value.replace(/\D/g, '');
    if (code.length < 6) throw new Error('Type the whole code from the email.');
    await signIn(accountEmail, code, $('offers').checked);
    const then = afterSignIn;
    $('account').close();
    then?.();
  });
});
$('account-again').onclick = () => { $('account-email').hidden = false; $('account-code').hidden = true; $('code').value = ''; $('account-problem').textContent = ''; };
$('account').addEventListener('close', () => { afterSignIn = null; });
$('account-offers').onclick = e => step(e.currentTarget, 'account-status', async () => {
  const on = $('account-offers').getAttribute('aria-checked') !== 'true';
  await finishAccount(); await setOffers(on); showAccount();
  $('account-status').textContent = on ? 'Offers are on.' : "Offers are off. You won't get any more.";
});
$('sign-out').onclick = async () => { await signOut(); showAccount(); };
$('delete-account').onclick = e => {
  const b = e.currentTarget;
  if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to delete it for good'; $('account-status').textContent = 'This deletes your email from Arrivory. Photos on this phone stay.'; return; }
  step(b, 'account-status', async () => { await deleteAccount(); showAccount(); });
};
if (accountsOn()) finishAccount().catch(() => {});
if (location.hash === '#accounts' && !account()) openAccount(); // the testing link

// Your data

const setStatus = text => { $('data-status').textContent = text; if ($('move-status')) $('move-status').textContent = text; };
const showBackupDate = () => { $('backup-when').textContent = data.state.backedUp ? `Last backed up ${longDate(data.state.backedUp)}` : 'Never backed up'; };

let backupReady = null;
const forgetBackup = () => { backupReady = null; $('backup-name').textContent = 'Back up my trips and photos'; };

/** Extra photos are read one at a time, and handed to the browser as Blobs so it can keep them out of memory. */
async function packEverything() {
  const extras = data.photos.filter(p => p.extra).length, photos = [];
  let n = 0;
  for (const p of data.photos) {
    if (p.extra) { setStatus(`Getting your photos ready, ${++n} of ${extras}…`); photos.push({ ...p, photo: new Blob([await fullPicture(p)]) }); } else photos.push(p);
  }
  return packBackup(data.state, photos);
}

$('backup').onclick = async () => {
  const day = new Date().toLocaleDateString('en-CA'), share = isApple && navigator.canShare?.({ files: [new File(['1'], 'a.arrivory', { type: 'application/octet-stream' })] });
  let parts = backupReady;
  if (!parts && data.photos.some(p => p.extra)) {
    if ($('backup').disabled) return;
    $('backup').disabled = true;
    try { parts = await packEverything(); } catch { return setStatus("The backup couldn't be made. Try again."); } finally { $('backup').disabled = false; }
    if (share) { // Safari only opens the share menu straight after a tap, so it takes a second one.
      backupReady = parts;
      $('backup-name').textContent = 'Save or send the backup';
      return setStatus(isOld ? 'Your backup is ready. Tap Back up again to save it.' : 'Your backup is ready. Tap Save or send the backup.');
    }
  }
  const file = new File(parts ?? packBackup(data.state, data.photos), `arrivory-backup-${day}.arrivory`, { type: 'application/octet-stream' });
  try {
    // Nothing is awaited before this: Safari only opens the share menu straight after a tap.
    if (share) await navigator.share({ files: [file] });
    else {
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    }
  } catch (e) { return setStatus(e.name === 'AbortError' ? 'Backup cancelled.' : "The backup couldn't be made. Try again."); }
  forgetBackup();
  data.state.backedUp = Date.now();
  await save();
  showBackupDate();
  if (isOld) renderToday();
  else setStatus('Backup made. It has your photos in it, so only share it with people you trust.');
};

$('file-backup').addEventListener('change', async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  setStatus('Restoring…');
  const before = data.state;
  try {
    const { state, photos } = mergeBackup(before, data.photos, await readBackup(file)), daily = photos.filter(p => !p.extra), extras = photos.filter(p => p.extra);
    data.state = { ...state, ready: true };
    await write(store => daily.forEach(p => store.put(p)));
    data.photos.push(...daily);
    let added = 0, full = false;
    for (const { photo, selfie, ...p } of extras) {
      setStatus(`Restoring photos, ${added + 1} of ${extras.length}…`);
      try {
        const { pictures: [thumb] } = await shrinkTo(photo, [THUMB]), whole = { ...p, thumb };
        await putExtra(whole, await photo.arrayBuffer());
        data.photos.push(whole);
        added++;
      } catch (e) { if (isFull(e)) { full = true; break; } }
    }
    regionsReady = null; // checks the restored ticks against today's region names
    await loadRegions();
    $('home-country').value = data.state.home;
    setStatus(added < extras.length ? `${plural(daily.length + added, 'photo')} added, but ${extras.length - added} couldn't be${full ? ' because your phone is low on space. Free some up, then restore the same file again' : ' opened'}.`
      : `Restored. ${photos.length ? `${plural(photos.length, 'photo')} added.` : 'Every photo in it was already here.'}`);
    render();
  } catch (err) { data.state = before; setStatus(err.message.startsWith("That isn't") ? err.message : "The backup couldn't be saved here. Your phone may be low on space."); }
});

$('erase').onclick = async e => {
  const b = e.currentTarget;
  if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to delete every trip and photo'; return; }
  const before = data.state;
  data.state = newState();
  try {
    await write(store => store.clear());
    data.photos.forEach(forgetUrls);
    data.photos = [];
    where = ''; $('home-country').value = data.state.home;
    $('settings').close(); go('today'); scrollTo(0, 0);
  } catch { data.state = before; setStatus("That couldn't be deleted. Try again."); }
};
$('settings').addEventListener('close', () => { delete $('erase').dataset.sure; $('erase').textContent = 'Delete everything'; forgetBackup(); setStatus(''); });

$('send-feedback').onclick = async () => {
  const words = $('feedback').value.trim(), status = $('feedback-status');
  if (!words) { status.textContent = 'Write something first.'; $('feedback').focus(); return; }
  const text = `Arrivory feedback\n\n${words}\n\nVersion ${VERSION}, ${isInstalled() ? 'Home Screen app' : 'in the browser'}, location ${data.state.locationOn ? 'on' : 'off'}\n${agent}${lastError ? `\nLast error: ${lastError}` : ''}`;
  try {
    if (navigator.share) await navigator.share({ text });
    else { await navigator.clipboard.writeText(text); status.textContent = 'Copied. Paste it in a message to whoever sent you Arrivory.'; return; }
    $('feedback').value = '';
    status.textContent = 'Thank you.';
  } catch (e) { if (e.name !== 'AbortError') status.textContent = "That couldn't be shared. Copy your words and send them in a message instead."; }
};

// Settings

$('home-country').onchange = async e => { data.state.home = e.target.value; await save(); render(); };

// Start

$('version').textContent = `Arrivory version ${VERSION}`;
$('where-country').innerHTML = $('places-home').innerHTML = $('home-country').innerHTML = countryOptions();
try { await openStore(); } catch { problem = "This browser isn't letting Arrivory save, so anything you add will go when you close the page."; }
await clearPractice();
// Someone new on the old address goes straight to the new one, along with any challenge link they followed.
if (isOld && !hasRealData() && !isInstalled() && !problem) location.replace(LIVE + location.hash);
$('home-country').value = data.state.home;
if (data.state.cities) {
  // Ticks from the version that had cities. If the file doesn't load, they wait for next time.
  try { citiesToRegions(data.state, await getJson('city-regions.json')); await save(); } catch { /* still in data.state.cities */ }
}
render();
loadRegions().then(() => { if (tab() === 'world' || tab() === 'today' && activeTrip(data.state)) render(); });
readChallenge();
if (data.state.locationOn) checkCountry();
setInterval(() => { if (!document.hidden && !swipe?.on && tab() === 'today' && activeTrip(data.state) && !document.querySelector('dialog[open]')) renderToday(); }, 30000);

/** Reloads into a newer version if there is one. It never interrupts an open sheet or photos being added, and tries each version only once. */
async function update() {
  try {
    const { version } = await fetch('version.json', { cache: 'no-store' }).then(r => r.json());
    if (!version || version === VERSION || adding || document.querySelector('dialog[open]') || sessionStorage.getItem('tried') === version) return;
    sessionStorage.setItem('tried', version);
    location.reload();
  } catch { /* offline, so carry on with this one */ }
}
update();

// Coming back to the app after a flight checks again.
document.addEventListener('visibilitychange', () => { if (!document.hidden) { update(); if (data.state.locationOn) checkCountry(); else if (tab() === 'today') renderToday(); } });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
