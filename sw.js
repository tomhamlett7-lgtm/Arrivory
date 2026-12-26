// Keeps the app working without signal: the newest version when online, the saved copy when not.
const NAME = 'arrivory';
const FILES = ['./', 'style.css', 'app.js', 'logic.js', 'store.js', 'map.js', 'stamps.js', 'pictures.js', 'borders.json', 'regions.json', 'region-shapes.json', 'manifest.webmanifest', 'icon-180.png'];

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => e.waitUntil(Promise.all([self.clients.claim(), caches.delete('travels'), caches.delete('passport-diary-2')])));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(NAME).then(c => c.put(e.request, copy))); }
    return r;
  }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
});
