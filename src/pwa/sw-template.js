/* Almanac service worker. build-sw.mjs replaces the __TOKENS__ below after `vite build`.
   CACHE is unique per build (almanac-v<version>-<build hash>). Cache names and the prefix test mirror
   src/pwa/cacheNames.ts (the worker is a classic script). */
const CACHE = '__CACHE__';
const PRECACHE = __PRECACHE__;
const CACHE_PREFIX = 'almanac-';
const BASE = '/almanac/';
const isOwnCache = (name) => name.startsWith(CACHE_PREFIX);

self.addEventListener('install', (event) => {
  // No skipWaiting here: a new version waits until the user taps "Update ready".
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(PRECACHE.map((url) =>
        fetch(new Request(url, { cache: 'reload' })).then((res) => {
          if (!res.ok) throw new Error(`precache ${url}: ${res.status}`);
          return cache.put(url, res);
        })))),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((n) => isOwnCache(n) && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(BASE)) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      caches.open(CACHE).then((cache) => cache.match(BASE + 'index.html'))
        .then((hit) => hit || fetch(req)),
    );
    return;
  }
  if (!PRECACHE.includes(url.pathname)) return; // not ours to answer: straight to the network
  event.respondWith(
    caches.open(CACHE).then((cache) => cache.match(url.pathname))
      .then((hit) => hit || fetch(req)),
  );
});
