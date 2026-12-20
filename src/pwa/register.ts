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
  sw.register(`${base}sw.js`, { scope: base }).then((reg) => {
    if (reg.waiting && sw.controller) announce(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const installing = reg.installing;
      if (!installing) return;
      installing.addEventListener('statechange', () => {
        if (installing.state === 'installed' && sw.controller) announce(installing);
      });
    });
  }).catch((err) => console.warn('Almanac service worker unavailable', err));
}
