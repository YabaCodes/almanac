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
      'Could not load Tessera. Reconnect and reload. Your local records are still on this device.';
  }
}

registerServiceWorker(offerUpdate);

// Sync, and supabase-js with it, loads only after the first render, when the main thread is free.
const startSync = () => {
  loadSync()
    .then((m) => m.startAutoSync())
    .catch((err) => console.warn('Almanac sync unavailable', err));
};
async function boot() {
  const search = new URLSearchParams(location.search);
  const explicit = search.has('unified');
  const original = search.has('original');
  let cached = false;
  try { cached = !!localStorage.getItem('almanac-auth'); } catch { /* denied storage */ }
  if (!original && (explicit || cached)) {
    // @ts-expect-error The lazy unified Preact surface is implemented in JSX.
    const { launch } = await import('./unified/launch.jsx');
    if (await launch(document.getElementById('app')!, explicit)) return;
  }
  const root = document.getElementById('app')!;
  root.replaceChildren();
  await mount();
  if (!original && !cached) {
    const { getClient } = await loadSync();
    const client = getClient();
    client?.auth.onAuthStateChange((event, session) => {
      if (event !== 'SIGNED_IN' || !session) return;
      setTimeout(async () => {
        const { data } = await client.from('almanac_workspaces').select('revision')
          .eq('user_id', session.user.id).maybeSingle();
        if (data && (await client.auth.getSession()).data.session?.user.id === session.user.id)
          location.replace(location.pathname + '?unified=1');
      }, 0);
    });
  }
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(startSync, { timeout: 3000 });
  else setTimeout(startSync, 1000);
}
void boot().catch(() => {
  document.getElementById('app')!.textContent = 'Tessera could not open. Reconnect and reload to try again.';
});
