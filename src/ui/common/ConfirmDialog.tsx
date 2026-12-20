import { useEffect, useId, useRef } from 'preact/hooks';

interface ConfirmProps {
  open: boolean; message: string; confirmLabel: string; onConfirm: () => void; onCancel: () => void;
  /** The safe choice's label; 'Cancel' unless given. */
  cancelLabel?: string;
}

/** Accessible confirmation: a modal alertdialog; focus starts on the safe choice, Escape picks it. */
export function ConfirmDialog({ open, message, confirmLabel, onConfirm, onCancel, cancelLabel = 'Cancel' }: ConfirmProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const msgId = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      role="alertdialog"
      class="confirm"
      aria-describedby={msgId}
      aria-label="Please confirm"
      onCancel={(e) => { e.preventDefault(); onCancel(); }}
    >
      {open && (
        <div class="confirm-body">
          <p id={msgId}>{message}</p>
          <div class="confirm-actions">
            <button type="button" class="btn" autofocus onClick={onCancel}>{cancelLabel}</button>
            <button type="button" class="btn btn-primary" onClick={onConfirm}>{confirmLabel}</button>
          </div>
        </div>
      )}
    </dialog>
  );
}
