/** A Home Screen app resumed from the background never reloads, so it looks for a new version itself, this often at most. */
const UPDATE_CHECK_MS = 10 * 60_000;

/**
 * Registers the service worker and reports when a new version is waiting.
 * `onUpdateReady(apply)` gets an `apply` that activates the waiting worker and reloads once.
 */
export function registerServiceWorker(onUpdateReady: (apply: () => void) => void): void {
  if (import.meta.env.DEV || !('serviceWorker' in navigator)) return;
  const sw = navigator.serviceWorker;

  let applying = false;
  let reloaded = false;
  sw.addEventListener('controllerchange', () => {
    if (!applying || reloaded) return; // only a tap on the toast may reload the page, and only once
    reloaded = true;
    window.location.reload();
  });

  const announce = (worker: ServiceWorker) =>
    onUpdateReady(() => {
      applying = true;
      worker.postMessage({ type: 'SKIP_WAITING' });
    });

  const base = import.meta.env.BASE_URL;
  // Other apps on this origin may have deleted Almanac's cache when they updated: on every load while
  // online, ask the active worker to put back whatever is missing.
  if (navigator.onLine !== false) {
    void sw.ready.then((reg) => reg.active?.postMessage({ type: 'REPAIR' }));
  }
  sw.register(`${base}sw.js`, { scope: base }).then((reg) => {
    let lastCheck = Date.now(); // registering just checked
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible' || Date.now() - lastCheck < UPDATE_CHECK_MS) return;
      lastCheck = Date.now();
      reg.update().catch(() => { /* offline: the next resume tries again */ });
    });
    if (reg.waiting && sw.controller) announce(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const installing = reg.installing;
      // Only a worker that arrives while an older one controls the page is an update. The first install
      // is not, even when WebKit delivers its "installed" state after it has already claimed the page.
      if (!installing || !sw.controller) return;
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed' && reg.waiting === installing) announce(installing);
      });
    });
  }).catch((err) => console.warn('Almanac service worker unavailable', err));
}

/**
 * Asks the server for a newer version now. True when one was found: it is then downloading or waiting,
 * and `onUpdateReady` fires once it can be applied. Rejects when the check could not be made (offline).
 */
export async function checkForUpdate(): Promise<boolean> {
  if (import.meta.env.DEV || !('serviceWorker' in navigator)) return false;
  const reg = await navigator.serviceWorker.getRegistration(import.meta.env.BASE_URL);
  if (!reg) return false;
  await reg.update();
  return !!(reg.installing || reg.waiting);
}
