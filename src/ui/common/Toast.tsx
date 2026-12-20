import { useEffect, useState } from 'preact/hooks';

interface ToastItem { id: number; message: string; action?: { label: string; run: () => void } }

let current: ToastItem | null = null;
let nextId = 1;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<(t: ToastItem | null) => void>();

function publish(t: ToastItem | null): void {
  current = t;
  for (const l of [...listeners]) l(t);
}

/** Shows one toast for 5 seconds; a newer toast replaces it. */
export function showToast(message: string, action?: { label: string; run: () => void }): void {
  clearTimeout(timer);
  publish({ id: nextId++, message, action });
  timer = setTimeout(() => publish(null), 5000);
}

function dismiss(): void {
  clearTimeout(timer);
  publish(null);
}

/** Mount once, in the app shell. */
export function ToastHost() {
  const [toast, setToast] = useState<ToastItem | null>(current);
  useEffect(() => {
    listeners.add(setToast);
    return () => { listeners.delete(setToast); };
  }, []);
  return (
    <div class="toast-host" role="status" aria-live="polite">
      {toast && (
        <div class="toast" key={toast.id}>
          <span>{toast.message}</span>
          {toast.action && (
            <button type="button" class="toast-action" onClick={() => { toast.action!.run(); dismiss(); }}>
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
