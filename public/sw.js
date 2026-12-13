// Service worker – Java 6 (PWA dhe offline)
const CACHE = 'autoshkolla-v4';
const THEORY = ['shenjat-e-rrezikut', 'shenjat-e-ndalimit', 'perparesia', 'siguria'].map((s) => `/teoria/${s}`);
const TESTS = ['shenjat', 'perparesia', 'siguria', 'provim'].map((t) => `/teoria/test/${t}`);
const PRECACHE = ['/offline', '/teoria', ...THEORY, ...TESTS, '/manifest.webmanifest', '/icon.svg'];
// Faqet e paneleve nuk ruhen kurrë në cache (të dhëna private të biznesit)
const NEVER_CACHE = ['/admin', '/instruktori', '/hyr', '/ftesa', '/api/', '/rezervimet', '/profili', '/oraret', '/verifiko', '/rivendos', '/harrova-fjalekalimin'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      // Një nga një, që një gabim të mos e prishë instalimin
      Promise.all(PRECACHE.map((url) => cache.add(url).catch(() => null))),
    ),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // API dhe auth: gjithmonë nga rrjeti (offline-in e menaxhon aplikacioni me localStorage)
  if (NEVER_CACHE.some((p) => url.pathname.startsWith(p))) return;
  // Ballina shfaq të dhëna të llogarisë; krahasim i saktë, që '/' të mos përjashtojë çdo faqe
  if (url.pathname === '/') return;

  // Skedarët statikë: nga cache së pari
  if (url.pathname.startsWith('/_next/static/') || url.pathname === '/icon.svg') {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((res) => {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(request, copy));
            return res;
          }),
      ),
    );
    return;
  }

  // Faqet: nga rrjeti së pari, pastaj cache, pastaj /offline
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const noStore = (res.headers.get('Cache-Control') || '').includes('no-store');
          if (res.ok && !noStore) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(request, copy));
          }
          return res;
        })
        .catch(async () => (await caches.match(request)) || (await caches.match('/offline'))),
    );
  }
});

// Kliko njoftimin → hap rezervimet
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow('/rezervimet'));
});

// Dalja nga llogaria: aplikacioni kërkon fshirjen e cache-it privat
self.addEventListener('message', (event) => {
  if (event.data === 'clear-private') {
    event.waitUntil(caches.delete(CACHE).then(() => caches.open(CACHE)).then((c) =>
      Promise.all(PRECACHE.map((u) => c.add(u).catch(() => null)))));
  }
});
