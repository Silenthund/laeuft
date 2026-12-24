/* Läuft. – Service Worker: macht die App offline nutzbar.
   Bei jeder neuen Version VERSION erhöhen, damit iPhones die neuen Dateien laden. Dieselbe Nummer steht in app.js, index.html und style.css. */
const VERSION = 'laeuft-v1.6.0';
const ASSETS = ['./', './index.html', './style.css', './app.js', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png', './bigshoulders-800.woff2', './bigshoulders-900.woff2'];

// Eine neue Version kommt ganz oder gar nicht: erst alles frisch holen ('reload' umgeht den Zwischenspeicher des Browsers), dann prüfen, dann ablegen.
// Fehlt eine der neuen Dateien auf dem Server, bricht die Installation ab: Die App bleibt bei der alten Version und versucht es beim nächsten Öffnen wieder
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const files = await Promise.all(ASSETS.map(async u => { const r = await fetch(u, { cache: 'reload' }); if (!r.ok) throw new Error(`${u}: ${r.status}`); return [u, r]; }));
    const v = VERSION.replace('laeuft-v', ''), marks = { './app.js': `APP_VERSION = '${v}'`, './index.html': `data-version="${v}"`, './style.css': `Läuft. ${v} –` };
    for (const [u, r] of files) if (marks[u] && !(await r.clone().text()).includes(marks[u])) throw new Error(`${u} gehört zu einer anderen Version`);
    const c = await caches.open(VERSION);
    await Promise.all(files.map(([u, r]) => c.put(u, r)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(caches.match('./index.html').then(r => r || fetch(req)));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(r => r || fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  })));
});

// Versuch „Vibration“: Tippen auf eine Mitteilung holt die App nach vorn
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => (l.length ? l[0].focus() : self.clients.openWindow('./'))));
});
