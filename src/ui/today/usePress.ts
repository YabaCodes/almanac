import { useRef, useState } from 'preact/hooks';

const HOLD_MS = 500;
const MOVE_PX = 10;

/**
 * Tap and long-press on one button: a press held 500 ms without moving runs `onHold` (and swallows the click
 * that follows); anything else is a tap. With `holdable` false every press is a tap.
 */
export function usePress(onTap: () => void, onHold: () => void, holdable: boolean) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const start = useRef<{ x: number; y: number } | null>(null);
  const held = useRef(false);
  const [pressing, setPressing] = useState(false);

  function cancel() {
    clearTimeout(timer.current);
    start.current = null;
    setPressing(false);
  }

  return {
    pressing,
    handlers: {
      onPointerDown: (e: PointerEvent) => {
        held.current = false;
        if (!holdable) return;
        start.current = { x: e.clientX, y: e.clientY };
        setPressing(true);
        timer.current = setTimeout(() => {
          held.current = true;
          setPressing(false);
          onHold();
        }, HOLD_MS);
      },
      onPointerMove: (e: PointerEvent) => {
        const s = start.current;
        if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > MOVE_PX) cancel();
      },
      onPointerUp: cancel,
      onPointerLeave: cancel,
      onPointerCancel: cancel,
      onContextMenu: (e: Event) => e.preventDefault(),
      onClick: () => {
        if (held.current) { held.current = false; return; }
        onTap();
      },
    },
  };
}

/** Counters take a typed number on a long press; done and streak habits are only ever tapped. */
export const takesNumber = (kind: string) => kind === 'count' || kind === 'minutes';
