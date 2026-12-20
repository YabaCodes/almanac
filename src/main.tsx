import { modern } from './layout';
import { render } from 'preact';
import { App } from './app';
import { registerServiceWorker } from './pwa/register';
import { loadSync } from './sync';
import { offerUpdate } from './ui/common/UpdateToast';
import { onUnhandledRejection } from './ui/common/saveErrors';
import './styles/tokens.css';
import './styles/base.css';

// Taps that fire a write and move on (water, rings, chips, ticks) report a failed save here.
window.addEventListener('unhandledrejection', onUnhandledRejection);
async function mount() {
  const root = document.getElementById('app')!;
  if (!modern) return render(<App />, root);
  try {
    const { layout } = await import('./showcase/pages');
    render(<App layout={layout} />, root);
  } catch (error) {
    console.error(error);
    root.textContent =
      'Could not load Almanac. Reconnect and reload. Your local records are still on this device.';
  }
}
void mount();
registerServiceWorker(offerUpdate);

// Sync, and supabase-js with it, loads only after the first render, when the main thread is free.
const startSync = () => {
  loadSync()
    .then((m) => m.startAutoSync())
    .catch((err) => console.warn('Almanac sync unavailable', err));
};
if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(startSync, { timeout: 3000 });
else setTimeout(startSync, 1000);
