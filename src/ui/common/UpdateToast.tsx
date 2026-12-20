import { useEffect, useState } from 'preact/hooks';

let pending: (() => void) | null = null;
const listeners = new Set<(apply: (() => void) | null) => void>();

/** Called by the service-worker registration when a new version is waiting. */
export function offerUpdate(apply: () => void): void {
  pending = apply;
  for (const l of [...listeners]) l(apply);
}

/** Stays until tapped: an update the user hasn't chosen yet must not vanish after 5 seconds. */
export function UpdateToast() {
  const [apply, setApply] = useState<(() => void) | null>(pending);
  useEffect(() => {
    listeners.add(setApply);
    setApply(pending);
    return () => { listeners.delete(setApply); };
  }, []);
  if (!apply) return null;
  return (
    <div class="toast-host update-toast-host">
      <div class="toast">
        <button type="button" class="toast-action" onClick={() => apply()}>Update ready, tap to refresh</button>
      </div>
    </div>
  );
}
