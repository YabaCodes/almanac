/* Almanac service worker. build-sw.mjs replaces the __TOKENS__ below after `vite build`.
   CACHE is unique per build (almanac-v<version>-<build hash>). Cache names and the prefix test mirror
   src/pwa/cacheNames.ts (the worker is a classic script). */
const CACHE = '__CACHE__';
const PRECACHE = __PRECACHE__;
const CACHE_PREFIX = 'almanac-';
const BASE = '/almanac/';
/* The 3D exercise demos: about 30 MB of files that are not precached. Each is kept the first time
   it is asked for, in a cache of its own that outlives a new build. The number changes only when
   the demo files themselves do. */
const DEMOS = 'almanac-demos-1';
const DEMO_PATH = BASE + 'demos/';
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

/**
 * Other apps on this origin may delete every cache but their own when they update. Re-adds each
 * precached file missing from CACHE, fresh from the network; keeps only good responses and never
 * deletes anything. The page asks for this on every load while online.
 */
function repair() {
  return caches.open(CACHE).then((cache) =>
    Promise.all(PRECACHE.map((url) =>
      cache.match(url).then((hit) => hit || fetch(new Request(url, { cache: 'reload' })).then((res) => {
        if (res.ok) return cache.put(url, res);
      })).catch(() => { /* offline or failed: the next load tries again */ }))));
}

/** Answers from the network and, if the response is good, puts it back into CACHE under `key`. */
function refill(cache, req, key) {
  return fetch(req).then((res) => {
    if (!res.ok || res.redirected) return res;
    return cache.put(key, res.clone()).then(() => res, () => res);
  });
}

self.addEventListener('message', (event) => {
  const type = event.data && event.data.type;
  if (type === 'SKIP_WAITING') self.skipWaiting();
  else if (type === 'REPAIR') event.waitUntil(repair());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((n) => isOwnCache(n) && n !== CACHE && n !== DEMOS).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(BASE)) return;

  if (req.mode === 'navigate') {
    // The app is one page with hash routes: a navigation to it is index.html, put back if it went missing.
    const isApp = url.pathname === BASE || url.pathname === BASE + 'index.html';
    event.respondWith(
      caches.open(CACHE).then((cache) => cache.match(BASE + 'index.html')
        .then((hit) => hit || (isApp ? refill(cache, req, BASE + 'index.html') : fetch(req)))),
    );
    return;
  }
  if (url.pathname.startsWith(DEMO_PATH)) {
    // A demo file: from its cache, or from the network once and kept from then on.
    event.respondWith(
      caches.open(DEMOS).then((cache) => cache.match(url.pathname)
        .then((hit) => hit || refill(cache, req, url.pathname))),
    );
    return;
  }
  if (!PRECACHE.includes(url.pathname)) return; // not ours to answer: straight to the network
  event.respondWith(
    caches.open(CACHE).then((cache) => cache.match(url.pathname)
      .then((hit) => hit || refill(cache, req, url.pathname))),
  );
});
