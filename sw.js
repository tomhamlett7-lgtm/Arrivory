// Keeps the app working without signal: the newest version when online, the saved copy when not.
const NAME = 'arrivory';
const FILES = ['./', 'style.css', 'app.js', 'logic.js', 'store.js', 'backup.js', 'account.js', 'book.js', 'uploads.js', 'map.js', 'stamps.js', 'pictures.js', 'stickers.js', 'fonts/elegant.woff2', 'fonts/hand.woff2', 'fonts/tall.woff2', 'fonts/type.woff2', 'fonts/retro.woff2', 'borders.json', 'regions.json', 'region-headings.json', 'region-shapes.json', 'manifest.webmanifest', 'icon-180.png'];

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' }))))); });
self.addEventListener('activate', e => e.waitUntil(Promise.all([self.clients.claim(), caches.delete('travels'), caches.delete('passport-diary-2')])));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  // GitHub tells browsers to keep files for 10 minutes. 'no-cache' asks if there's a newer one every time.
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (!r.ok) return r;
    const copy = r.clone(), headers = new Headers(r.headers);
    e.waitUntil(caches.open(NAME).then(c => c.put(e.request, copy)));
    // The page has its own short-term memory too, and would skip this file for 10 minutes without this.
    headers.set('cache-control', 'no-cache');
    return new Response(r.body, { status: r.status, statusText: r.statusText, headers });
  }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
});
