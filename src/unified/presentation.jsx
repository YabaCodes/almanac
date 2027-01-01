import { useRef, useState } from "preact/hooks";

// Presentation choices live outside both the sync queue and the export.
// Never put goal titles, financial amounts or other record contents here.
export function usePresentation(owner) {
  const key = "almanac:appearance:" + owner;
  const [prefs, setPrefs] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(key)) || {};
    } catch {
      return {};
    }
  });
  function update(changes) {
    const next = { ...prefs, ...changes };
    setPrefs(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // Private browsing can make preferences session-only.
    }
  }
  return [prefs, update];
}

export function QuickButton({ direct, more, children }) {
  const timer = useRef(),
    held = useRef(false);
  const cancel = () => clearTimeout(timer.current);
  return (
    <button
      type="button"
      class="v-round holdAdd"
      aria-label="Quick add"
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        held.current = false;
        timer.current = setTimeout(() => {
          held.current = true;
          more();
        }, 480);
      }}
      onPointerUp={cancel}
      onPointerCancel={cancel}
      onPointerLeave={cancel}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => {
        if (!e.detail || e.shiftKey) more();
        else if (!held.current) direct();
      }}
    >
      {children}
    </button>
  );
}

// Start on the handle/title only. Scrollable content, controls and the
// canvas keep their own pointer gestures, including 3D rotation.
export function useSheetDismiss(uid, enabled, leave, inner) {
  const dirty = useRef(),
    drag = useRef(),
    outside = useRef();
  function close(e) {
    e?.preventDefault();
    if (inner.current) {
      inner.current();
      return false;
    }
    if (
      enabled &&
      dirty.current?.isConnected &&
      !window.confirm("Discard unsaved changes?")
    )
      return;
    dirty.current = null;
    leave();
    return true;
  }
  function off(e) {
    const r = e.currentTarget.getBoundingClientRect();
    return (
      e.target === e.currentTarget &&
      (e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom)
    );
  }
  function stop(e) {
    if (drag.current?.id !== e.pointerId) return;
    delete e.currentTarget.dataset.dragging;
    e.currentTarget.style.removeProperty("--pull");
    drag.current = null;
  }
  return [
    close,
    !enabled
      ? {}
      : {
          onInputCapture(e) {
            if (e.target.closest("form"))
              dirty.current = e.target.closest("form");
          },
          onPointerDown(e) {
            if (!e.isPrimary || e.button !== 0) return;
            outside.current = off(e) ? e.pointerId : null;
            if (!e.target.closest(".sheethead") || e.target.closest("button"))
              return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = {
              id: e.pointerId,
              y: e.clientY,
              uid,
              still: matchMedia("(prefers-reduced-motion: reduce)").matches,
            };
          },
          onPointerMove(e) {
            const d = drag.current;
            if (d?.id === e.pointerId && !d.still) {
              e.currentTarget.dataset.dragging = "";
              e.currentTarget.style.setProperty(
                "--pull",
                Math.max(0, e.clientY - d.y) + "px",
              );
            }
          },
          onPointerUp(e) {
            const d = drag.current;
            const dismiss =
              (outside.current === e.pointerId && off(e)) ||
              (d?.id === e.pointerId && d.uid === uid && e.clientY - d.y > 72);
            if (dismiss && close(e)) {
              // Hold the last drag offset until the closing transition owns
              // the transform. Lost pointer capture must not snap it back.
              drag.current = null;
            } else stop(e);
            outside.current = null;
          },
          onPointerCancel: stop,
          onLostPointerCapture: stop,
        },
  ];
}
