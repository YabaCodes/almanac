import type { Habit } from '../../domain/types';
import { Icon } from '../common/Icon';
import { iconName } from '../habits/options';
import { takesNumber, usePress } from './usePress';

const R = 24;
const CIRC = 2 * Math.PI * R;

interface Props {
  habit: Habit;
  fill: number;
  done: boolean;
  meta: string;
  onTap: () => void;
  onHold: () => void;
}

export function HabitRing({ habit, fill, done, meta, onTap, onHold }: Props) {
  const { pressing, handlers } = usePress(onTap, onHold, takesNumber(habit.kind));
  return (
    <button
      type="button"
      class="ring-btn"
      data-pressing={pressing}
      aria-pressed={done}
      aria-label={`${habit.name}: ${done ? 'done' : 'not done'}${habit.kind === 'streak' ? `, ${meta}` : ''}`}
      {...handlers}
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
