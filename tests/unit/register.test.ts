import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { registerServiceWorker } from '../../src/pwa/register';

const MIN = 60_000;
let doc: EventTarget & { visibilityState: 'visible' | 'hidden' };
let reg: { waiting: null; installing: null; active: { postMessage: ReturnType<typeof vi.fn> }; addEventListener: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn> };

async function flush(): Promise<void> {
  for (let i = 0; i < 10; i++) await Promise.resolve();
}

function show(state: 'visible' | 'hidden') {
  doc.visibilityState = state;
  doc.dispatchEvent(new Event('visibilitychange'));
}

beforeEach(() => {
  vi.stubEnv('DEV', false);
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-01-05T00:00:00Z'));
  reg = {
    waiting: null, installing: null, active: { postMessage: vi.fn() }, addEventListener: vi.fn(),
    update: vi.fn(async () => {}),
  };
  const serviceWorker = { register: vi.fn(async () => reg), ready: Promise.resolve(reg), controller: null, addEventListener: vi.fn() };
  vi.stubGlobal('navigator', { serviceWorker, onLine: true });
  doc = Object.assign(new EventTarget(), { visibilityState: 'visible' as 'visible' | 'hidden' });
  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', { location: { reload: vi.fn() } });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

test('a resumed app checks for a new version, at most once every 10 minutes', async () => {
  registerServiceWorker(() => {});
  await flush();
  expect(reg.update).not.toHaveBeenCalled(); // registering just checked

  vi.setSystemTime(Date.now() + 5 * MIN);
  show('hidden'); show('visible');
  expect(reg.update).not.toHaveBeenCalled();

  vi.setSystemTime(Date.now() + 6 * MIN); // 11 minutes after launch
  show('hidden'); show('visible');
  expect(reg.update).toHaveBeenCalledTimes(1);

  vi.setSystemTime(Date.now() + 4 * MIN);
  show('hidden'); show('visible');
  expect(reg.update).toHaveBeenCalledTimes(1);

  vi.setSystemTime(Date.now() + 7 * MIN);
  show('hidden');
  expect(reg.update).toHaveBeenCalledTimes(1); // hiding never checks
  show('visible');
  expect(reg.update).toHaveBeenCalledTimes(2);
});

test('a failed check (offline) is not an unhandled error', async () => {
  reg.update.mockRejectedValue(new TypeError('Failed to fetch'));
  registerServiceWorker(() => {});
  await flush();
  vi.setSystemTime(Date.now() + 11 * MIN);
  show('visible');
  await flush();
  expect(reg.update).toHaveBeenCalledTimes(1);
});

test('every load while online asks the active worker to repair its cache', async () => {
  registerServiceWorker(() => {});
  await flush();
  expect(reg.active.postMessage).toHaveBeenCalledWith({ type: 'REPAIR' });
});

/** A registration whose events really fire, and a worker whose state changes can be played back. */
function liveRegistration() {
  const target = new EventTarget();
  const live = Object.assign(target, {
    waiting: null as unknown, installing: null as unknown, active: { postMessage: vi.fn() }, update: vi.fn(async () => {}),
  });
  const sw = (navigator as unknown as { serviceWorker: { register: ReturnType<typeof vi.fn>; controller: unknown } }).serviceWorker;
  sw.register.mockResolvedValue(live);
  const worker = Object.assign(new EventTarget(), { state: 'installing', postMessage: vi.fn() });
  return { live, sw, worker };
}

test('the very first install is never announced as an update, even if the page is claimed before "installed" arrives', async () => {
  const { live, sw, worker } = liveRegistration();
  const onUpdateReady = vi.fn();
  registerServiceWorker(onUpdateReady);
  await flush();

  live.installing = worker; // first install: nothing controls the page yet
  live.dispatchEvent(new Event('updatefound'));
  // WebKit can deliver the state change late, after the new worker has activated and claimed the page.
  sw.controller = worker;
  live.installing = null; live.active = worker as never;
  worker.state = 'installed';
  worker.dispatchEvent(new Event('statechange'));
  expect(onUpdateReady).not.toHaveBeenCalled();
});

test('a new version found while an older one controls the page is announced once it is waiting', async () => {
  const { live, sw, worker } = liveRegistration();
  sw.controller = { state: 'activated' };
  const onUpdateReady = vi.fn();
  registerServiceWorker(onUpdateReady);
  await flush();

  live.installing = worker;
  live.dispatchEvent(new Event('updatefound'));
  live.installing = null; live.waiting = worker;
  worker.state = 'installed';
  worker.dispatchEvent(new Event('statechange'));
  expect(onUpdateReady).toHaveBeenCalledTimes(1);
});
