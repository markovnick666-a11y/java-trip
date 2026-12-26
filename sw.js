const V = 'v1', SHELL = 'shell-' + V, MEDIA = 'media-1';
const FILES = ['./', 'index.html', 'app.css', 'data.js', 'plan.js', 'app.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'fonts/text-cyrillic.woff2', 'fonts/text-latin.woff2', 'fonts/cond-cyrillic.woff2', 'fonts/cond-latin.woff2', 'lib/maplibre-gl.js', 'lib/maplibre-gl.css'];
self.addEventListener('install', e => e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== SHELL && n !== MEDIA).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (u.origin === location.origin) {   // своё: сначала сеть, без неё копия
    e.respondWith(fetch(r).then(x => { if (x.ok) { const y = x.clone(); caches.open(SHELL).then(c => c.put(r, y)); } return x; }).catch(() => caches.match(r, { ignoreSearch: true }).then(x => x || caches.match('index.html'))));
  } else if (u.hostname === 'commons.wikimedia.org' || u.hostname === 'tiles.openfreemap.org') {   // фото и карта: сначала копия
    e.respondWith(caches.open(MEDIA).then(async c => { const hit = await c.match(r.url); if (hit) return hit; const x = await fetch(r); if (x.ok || x.type === 'opaque') c.put(r.url, x.clone()); return x; }));
  }
});
