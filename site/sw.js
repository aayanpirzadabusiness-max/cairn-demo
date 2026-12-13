/* CAIRN offline support: after one visit with signal, the whole demo opens with none.
   Caches the page, its offline files, the map library, label fonts and the overview map pack;
   street-level packs are cached as each area is viewed. */
const CACHE = 'cairn-v3';
const GLYPHS = ['Plex Medium', 'Plex SemiBold'].flatMap((f) => ['0-255', '256-511', '8192-8447'].map((r) => './data/glyphs/' + encodeURIComponent(f) + '/' + r + '.pbf'));
// Map packs beyond the overview are cached as each area is first viewed, so revisited areas open offline.
const CORE = ['./', './index.html', './manifest.json', './img/relief.webp', './data/map/index.json'].concat(GLYPHS);
const LIB = ['https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js', 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE).then(() => Promise.all(LIB.map((u) => fetch(u, { mode: 'cors' }).then((r) => r.ok && c.put(u, r)).catch(() => {}))))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put('./index.html', copy)); return r; }).catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => { if (r.ok && (req.url.startsWith(self.location.origin) || req.url.includes('unpkg.com/maplibre-gl'))) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return r; })));
});
