// Online immer die neueste Fassung, offline die zuletzt geladene.
const CACHE = 'marble-attaq';
const FILES = ['./', 'style.css', 'core.js', 'levels.js', 'scene.js', 'galton.js', 'sound.js', 'game.js', 'three.module.min.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'fonts/lilita-one-latin-400-normal.woff2', 'fonts/nunito-latin-600-normal.woff2', 'fonts/nunito-latin-800-normal.woff2'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' }))))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const q = e.request; if (q.method !== 'GET' || new URL(q.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try { const r = await fetch(q.url, { cache: 'no-cache' }); if (r.ok) e.waitUntil(c.put(q.url, r.clone())); return r; }
    catch { return (await c.match(q.url, { ignoreSearch: true })) || (q.mode === 'navigate' && await c.match('./')) || Response.error(); }
  })());
});
