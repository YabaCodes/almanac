import type { ComponentChildren } from 'preact';
import { useId, useLayoutEffect, useRef } from 'preact/hooks';
import { Icon } from './Icon';

interface SheetProps {
  open: boolean; onClose: () => void; title: string; children: ComponentChildren;
  /** False keeps the sheet open on a backdrop tap (Escape and the close button still close it). */
  dismissOnBackdrop?: boolean;
}

/** Bottom sheet on a native modal <dialog>: focus is trapped, Escape and a backdrop tap close it. */
export function Sheet({ open, onClose, title, children, dismissOnBackdrop = true }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useLayoutEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      class="sheet"
      aria-labelledby={titleId}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (dismissOnBackdrop && e.target === ref.current) onClose(); }}
    >
      {open && (
        <div class="sheet-body">
          <header class="sheet-head">
            <h2 id={titleId}>{title}</h2>
            <button type="button" class="icon-btn" aria-label="Close" onClick={onClose}>
              <Icon name="X" size={22} />
            </button>
          </header>
          {children}
        </div>
      )}
    </dialog>
  );
}
