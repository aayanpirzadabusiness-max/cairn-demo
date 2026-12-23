/* CAIRN offline support: after one visit with signal, the whole demo opens with none.
   Caches the page, its offline files, the 3D vehicle library, the map library, label fonts and the overview map pack;
   street-level packs are cached as each area is viewed. */
const CACHE = 'cairn-v14';
// Map packs beyond the overview are cached as each area is first viewed, so revisited areas open offline.
const CORE = ['./', './index.html', './manifest.json', './vendor/cairn3d.js', './img/ops.webp', './img/ops-p.webp', './img/dawn.webp', './img/dawn-p.webp', './img/yard.webp', './img/yard-p.webp', './data/map/index.json', './data/land/index.json'].concat(['./data/glyphs.json', './data/signal.json', './data/roads.json']);
// The other pictures and the 3D vehicles follow quietly once the page itself is safe.
const V = ['unit', 'rigid', 'tanker', 'tipper', 'trailer', 'van', 'pickup', 'car', 'tractor', 'tele'];
const LATER = ['./img/north.webp', './img/west.webp', './img/line.webp', './img/yard-day.webp', './img/yard-p-day.webp', './img/line-day.webp'].concat(V.concat(['t-steer', 't-drive', 't-van', 't-farm']).map((v) => './vendor/veh/' + v + '.json'), V.flatMap((v) => ['white', 'navy', 'forest', 'graphite', 'cream', 'teal'].map((c) => './img/v/' + v + '-' + c + '.webp')));
const LIB = ['https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js', 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css'];
self.addEventListener('install', (e) => {
  // the lit land: the whole Highlands from far out goes in with the page; nearer pictures follow quietly, then as each area is viewed
  const land = (c, re) => c.match('./data/land/index.json').then((r) => r.json()).then((j) => Promise.all(Object.keys(j.p).filter((n) => re.test(n)).map((n) => c.add('./data/land/' + n + '.webp?v=' + j.v).catch(() => {}))));
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE).then(() => land(c, /^(far|d8|n8)/)).then(() => { LATER.reduce((q, u) => q.then(() => c.add(u).catch(() => {})), Promise.resolve()).then(() => land(c, /^(d9|n9)/)); }).then(() => Promise.all(LIB.map((u) => fetch(u, { mode: 'cors' }).then((r) => r.ok && c.put(u, r)).catch(() => {}))))).then(() => self.skipWaiting()));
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
