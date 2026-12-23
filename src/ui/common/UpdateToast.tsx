import { useEffect, useState } from 'preact/hooks';

// `apply` is held inside an object: Preact's setState/useState call a bare function argument as an updater.
interface Pending { fn: () => void }

let pending: Pending | null = null;
const listeners = new Set<(p: Pending | null) => void>();

/** Called by the service-worker registration when a new version is waiting. */
export function offerUpdate(apply: () => void): void {
  pending = { fn: apply };
  for (const l of [...listeners]) l(pending);
}

/** The waiting update's `apply`, or null when this copy is the newest one loaded. For screens that show their own control. */
export function useUpdate(): (() => void) | null {
  const [offer, setOffer] = useState<Pending | null>(pending);
  useEffect(() => {
    listeners.add(setOffer);
    setOffer(pending);
    return () => { listeners.delete(setOffer); };
  }, []);
  return offer ? offer.fn : null;
}

/** Stays until tapped: an update the user hasn't chosen yet must not vanish after 5 seconds. */
export function UpdateToast() {
  const [offer, setOffer] = useState<Pending | null>(pending);
  useEffect(() => {
    listeners.add(setOffer);
    setOffer(pending);
    return () => { listeners.delete(setOffer); };
  }, []);
  if (!offer) return null;
  return (
    <div class="toast-host update-toast-host">
      <div class="toast">
        <button type="button" class="toast-action" onClick={() => offer.fn()}>Update ready, tap to refresh</button>
      </div>
    </div>
  );
}
