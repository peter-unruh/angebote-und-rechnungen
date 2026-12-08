/* Service Worker für „Angebote & Rechnungen“: macht das Programm offline nutzbar.
   Er speichert nur die Programmdateien. Deine Daten liegen im Browser-Speicher und werden hier nicht angefasst.
   Bei einer neuen Version den Namen in CACHE anpassen, z. B. 'angebote-rechnungen-3.5', und die Nummer in version.json. */
const CACHE = 'angebote-rechnungen-3.4';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png', './impressum.html'];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(FILES.map((f) => c.add(new Request(f, { cache: 'reload' })).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* Erst im Netz nachsehen, damit Updates sofort ankommen. Offline oder nach 4 Sekunden ohne Antwort kommt die gespeicherte Fassung.
   Die Seite selbst wird dabei immer beim Server nachgefragt (nicht aus dem Browser-Zwischenspeicher), version.json gar nicht gespeichert. */
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (/\/version\.json$/.test(url.pathname)) return;
  const page = req.mode === 'navigate' || /\/(index\.html)?$/.test(url.pathname);
  const key = page ? url.origin + url.pathname : req;
  e.respondWith(new Promise((resolve) => {
    let done = false;
    const finish = (r) => { if (!done && r) { done = true; resolve(r); } };
    const fromCache = () => caches.match(key, { ignoreSearch: true })
      .then((r) => r || (page ? caches.match('./index.html') : undefined));
    const timer = setTimeout(() => fromCache().then(finish), 4000);
    const net = page
      ? fetch(url.href, { cache: 'no-cache', credentials: 'same-origin' }).then((r) => (r.redirected ? fetch(req) : r))
      : fetch(req);
    net.then((res) => {
      clearTimeout(timer);
      if (res && res.ok && !res.redirected) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(key, copy)); }
      finish(res);
    }).catch(() => {
      clearTimeout(timer);
      fromCache().then((r) => { finish(r || Response.error()); });
    });
  }));
});
