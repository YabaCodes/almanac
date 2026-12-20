import { useRef, useState } from 'preact/hooks';
import type { Habit } from '../../domain/types';
import { Icon } from '../common/Icon';
import { iconName } from '../habits/options';

const R = 24;
const CIRC = 2 * Math.PI * R;
const HOLD_MS = 500;
const MOVE_PX = 10;

interface Props {
  habit: Habit;
  fill: number;
  done: boolean;
  meta: string;
  onTap: () => void;
  onHold: () => void;
}

export function HabitRing({ habit, fill, done, meta, onTap, onHold }: Props) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const start = useRef<{ x: number; y: number } | null>(null);
  const held = useRef(false);
  const [pressing, setPressing] = useState(false);
  const holdable = habit.kind !== 'done';

  function cancel() {
    clearTimeout(timer.current);
    start.current = null;
    setPressing(false);
  }

  return (
    <button
      type="button"
      class="ring-btn"
      data-pressing={pressing}
      aria-pressed={done}
      aria-label={`${habit.name}: ${done ? 'done' : 'not done'}`}
      onPointerDown={(e) => {
        held.current = false;
        if (!holdable) return;
        start.current = { x: e.clientX, y: e.clientY };
        setPressing(true);
        timer.current = setTimeout(() => {
          held.current = true;
          setPressing(false);
          onHold();
        }, HOLD_MS);
      }}
      onPointerMove={(e) => {
        const s = start.current;
        if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > MOVE_PX) cancel();
      }}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        if (held.current) { held.current = false; return; }
        onTap();
      }}
    >
      <span class="ring">
        <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true">
          <circle class="ring-track" cx="28" cy="28" r={R} />
          <circle
            class="ring-arc" cx="28" cy="28" r={R}
            stroke-dasharray={CIRC} stroke-dashoffset={CIRC * (1 - Math.min(1, Math.max(0, fill)))}
            transform="rotate(-90 28 28)"
          />
        </svg>
        <span class="ring-icon" data-done={done}><Icon name={iconName(habit.icon)} size={22} /></span>
      </span>
      <span class="ring-name">{habit.name}</span>
      <span class="ring-meta">{meta}</span>
    </button>
  );
}
