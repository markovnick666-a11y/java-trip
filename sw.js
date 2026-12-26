const V = 'v16', SHELL = 'shell-' + V, MEDIA = 'media-2';
const FILES = ['./', 'index.html', 'app.css', 'data.js', 'plan.js', 'app.js', 'guide.js', 'log.js', 'drive.js', 'cloud.js', 'lib/firebase-app-compat.js', 'lib/firebase-auth-compat.js', 'manifest.webmanifest', 'icons/splash.webp', 'icons/icon-192.png?3', 'icons/icon-512.png?3', 'fonts/text-cyrillic.woff2', 'fonts/text-latin.woff2', 'fonts/cond-cyrillic.woff2', 'fonts/cond-latin.woff2', 'lib/maplibre-gl.js', 'lib/maplibre-gl.css'];
self.addEventListener('install', e => e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => /^(shell|media)-/.test(n) && n !== SHELL && n !== MEDIA).map(n => caches.delete(n)))).then(() => self.clients.claim())));
// фото: не больше двух запросов сразу, на отказ сервера повтор с паузой
let busy = 0; const line = [], going = {};
const queued = url => going[url] ? going[url].then(x => x.clone()) : (going[url] = (async () => {
  if (busy >= 2) await new Promise(ok => line.push(ok)); else busy++;
  try {
    for (let n = 0; ; n++) {
      const x = await fetch(url, { mode: 'cors', credentials: 'omit' });
      if (x.ok || n === 3 || x.status === 404) return x;
      await new Promise(ok => setTimeout(ok, 1500 * 2 ** n));
    }
  } finally { delete going[url]; const next = line.shift(); if (next) next(); else busy--; }
})()).then(x => x.clone());
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (u.origin === location.origin) {   // своё: сначала сеть, без неё копия
    e.respondWith(fetch(r.url, { cache: 'no-cache' }).then(x => { if (x.ok) { const y = x.clone(); caches.open(SHELL).then(c => c.put(r, y)); } return x; }).catch(() => caches.match(r, { ignoreSearch: true }).then(x => x || caches.match('index.html'))));
  } else if (u.hostname === 'upload.wikimedia.org' || u.hostname === 'tiles.openfreemap.org') {   // фото и карта: сначала копия
    e.respondWith(caches.open(MEDIA).then(async c => { const hit = await c.match(r.url); if (hit) return hit; const x = await (u.hostname === 'upload.wikimedia.org' ? queued(r.url) : fetch(r)); if (x.ok) c.put(r.url, x.clone()); return x; }));
  }
});
