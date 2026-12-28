/**
 * The service worker from src/pwa/sw-template.js, run against an in-memory CacheStorage and network.
 * Other apps on the shared origin delete every cache but their own when they update; these tests pin
 * how Almanac's worker refills its own cache and that it never touches anyone else's.
 */
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const ORIGIN = 'https://yabacodes.github.io';
const CACHE = 'almanac-v0-1-0-abcdef12';
const PRECACHE = ['/almanac/index.html', '/almanac/assets/index-1.js', '/almanac/assets/index-1.css', '/almanac/assets/engine-1.js'];

type Listener = (event: Record<string, unknown>) => void;
interface Net { [path: string]: number }

const pathOf = (k: unknown) => new URL(typeof k === 'string' ? k : (k as { url: string }).url, ORIGIN).pathname;

function loadWorker(net: Net = {}) {
  const store = new Map<string, Map<string, Response>>();
  const fetched: { path: string; cache?: string }[] = [];
  let offline = false;
  const cacheFor = (map: Map<string, Response>) => ({
    match: async (k: unknown) => map.get(pathOf(k))?.clone(),
    put: async (k: unknown, res: Response) => { map.set(pathOf(k), res); },
  });
  const caches = {
    open: async (name: string) => {
      if (!store.has(name)) store.set(name, new Map());
      return cacheFor(store.get(name)!);
    },
    keys: async () => [...store.keys()],
    delete: async (name: string) => store.delete(name),
  };
  const fetch = async (req: { url: string; cache?: string }) => {
    const path = pathOf(req);
    fetched.push({ path, cache: req.cache });
    if (offline) throw new TypeError('Failed to fetch');
    const status = net[path] ?? 404;
    return new Response(status === 200 ? `network ${path}` : 'nope', { status });
  };
  const RequestShim = function (url: string, init?: RequestInit) { return new Request(new URL(url, ORIGIN), init); };
  const listeners: Record<string, Listener> = {};
  const self = {
    addEventListener: (type: string, fn: Listener) => { listeners[type] = fn; },
    location: { origin: ORIGIN },
    skipWaiting: () => {},
    clients: { claim: async () => {} },
  };
  const src = readFileSync('src/pwa/sw-template.js', 'utf8')
    .replace('__CACHE__', CACHE)
    .replace('__PRECACHE__', JSON.stringify(PRECACHE));
  new Function('self', 'caches', 'fetch', 'Request', src)(self, caches, fetch, RequestShim);

  const waits: Promise<unknown>[] = [];
  async function message(data: unknown) {
    listeners.message({ data, waitUntil: (p: Promise<unknown>) => { waits.push(p); } });
    await Promise.all(waits);
  }
  /** A GET for `path`; resolves to the worker's response, or null when it lets the request through. */
  async function request(path: string, mode = 'no-cors'): Promise<Response | null> {
    let answer: Promise<Response> | null = null;
    listeners.fetch({
      request: { method: 'GET', url: ORIGIN + path, mode },
      respondWith: (p: Promise<Response>) => { answer = p; },
      waitUntil: (p: Promise<unknown>) => { waits.push(p); },
    });
    const res = answer ? await answer : null;
    await Promise.all(waits);
    return res;
  }
  const put = (name: string, path: string, body: string) => {
    if (!store.has(name)) store.set(name, new Map());
    store.get(name)!.set(path, new Response(body));
  };
  const body = (name: string, path: string) => store.get(name)?.get(path)?.clone().text();
  /** The worker takes over: what it does with the caches it finds. */
  async function activate() {
    listeners.activate({ waitUntil: (p: Promise<unknown>) => { waits.push(p); } });
    await Promise.all(waits);
  }
  return { store, fetched, message, request, put, body, activate, goOffline: () => { offline = true; } };
}

const allOk = Object.fromEntries(PRECACHE.map((p) => [p, 200]));

test('REPAIR re-adds only the precached files that are missing, fresh from the network', async () => {
  const w = loadWorker(allOk);
  w.put(CACHE, '/almanac/index.html', 'cached index');
  w.put(CACHE, '/almanac/assets/index-1.js', 'cached js');
  await w.message({ type: 'REPAIR' });
  expect(w.fetched).toEqual([
    { path: '/almanac/assets/index-1.css', cache: 'reload' },
    { path: '/almanac/assets/engine-1.js', cache: 'reload' },
  ]);
  expect(await w.body(CACHE, '/almanac/index.html')).toBe('cached index');
  expect(await w.body(CACHE, '/almanac/assets/engine-1.js')).toBe('network /almanac/assets/engine-1.js');
});

test('REPAIR rebuilds a cache another app deleted, keeps only good responses, deletes nothing, touches no other cache', async () => {
  const w = loadWorker({ ...allOk, '/almanac/assets/index-1.css': 503 });
  w.put('wealth-os-v1', '/wealth-os/index.html', 'theirs');
  w.put(CACHE, '/almanac/leftover.js', 'not in the precache list');
  await w.message({ type: 'REPAIR' });
  expect([...w.store.get(CACHE)!.keys()].sort()).toEqual([
    '/almanac/assets/engine-1.js', '/almanac/assets/index-1.js', '/almanac/index.html', '/almanac/leftover.js',
  ]);
  expect([...w.store.keys()].sort()).toEqual([CACHE, 'wealth-os-v1']);
  expect(await w.body('wealth-os-v1', '/wealth-os/index.html')).toBe('theirs');
});

test('REPAIR offline changes nothing and does not throw', async () => {
  const w = loadWorker(allOk);
  w.goOffline();
  await w.message({ type: 'REPAIR' });
  expect(w.store.get(CACHE)?.size ?? 0).toBe(0);
});

test('a precached file missing from the cache is fetched and put back; the next request is served offline', async () => {
  const w = loadWorker(allOk);
  const res = await w.request('/almanac/assets/index-1.js');
  expect(await res!.text()).toBe('network /almanac/assets/index-1.js');
  expect(await w.body(CACHE, '/almanac/assets/index-1.js')).toBe('network /almanac/assets/index-1.js');
  w.goOffline();
  expect(await (await w.request('/almanac/assets/index-1.js'))!.text()).toBe('network /almanac/assets/index-1.js');
});

test('a failed response is passed on but not cached; paths outside the precache list are left alone', async () => {
  const w = loadWorker({ ...allOk, '/almanac/assets/index-1.css': 500 });
  expect((await w.request('/almanac/assets/index-1.css'))!.status).toBe(500);
  expect(w.store.get(CACHE)?.has('/almanac/assets/index-1.css') ?? false).toBe(false);
  expect(await w.request('/almanac/other.js')).toBeNull();
  expect(await w.request('/wealth-os/index.html')).toBeNull();
});

test('a navigation whose index.html is gone is answered from the network and index.html is put back', async () => {
  const w = loadWorker({ ...allOk, '/almanac/': 200 });
  const res = await w.request('/almanac/', 'navigate');
  expect(await res!.text()).toBe('network /almanac/');
  expect(await w.body(CACHE, '/almanac/index.html')).toBe('network /almanac/');
  w.goOffline();
  expect(await (await w.request('/almanac/', 'navigate'))!.text()).toBe('network /almanac/');
});

test('a demo file is fetched once, kept in a cache of its own, and then served offline', async () => {
  const clip = '/almanac/demos/clips/lat-pulldown-male.bin';
  const w = loadWorker({ ...allOk, [clip]: 200 });
  expect(await (await w.request(clip))!.text()).toBe('network ' + clip);
  expect(await w.body('almanac-demos-1', clip)).toBe('network ' + clip);
  // Not in the build's own cache, which is replaced with every build.
  expect(w.store.get(CACHE)?.has(clip) ?? false).toBe(false);
  w.goOffline();
  expect(await (await w.request(clip))!.text()).toBe('network ' + clip);
  expect(w.fetched.filter((f) => f.path === clip)).toHaveLength(1);
});

test('a demo file that fails to download is not kept', async () => {
  const w = loadWorker(allOk);
  expect((await w.request('/almanac/demos/clips/missing-male.bin'))!.status).toBe(404);
  expect(w.store.get('almanac-demos-1')?.size ?? 0).toBe(0);
});

test('a new build clears the caches of earlier builds, but keeps the demos and other apps\' caches', async () => {
  const w = loadWorker(allOk);
  w.put('almanac-v0-0-9-11111111', '/almanac/index.html', 'an earlier build');
  w.put('almanac-demos-1', '/almanac/demos/skins/male.jpg', 'a demo file');
  w.put('wealth-os-v1', '/wealth-os/index.html', 'theirs');
  await w.activate();
  expect([...w.store.keys()].sort()).toEqual(['almanac-demos-1', 'wealth-os-v1']);
});
