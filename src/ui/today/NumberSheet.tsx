import {usePreview} from './preview';
import { useState } from 'preact/hooks';
import { setHabitValue } from '../../data/repo';
import type { Habit } from '../../domain/types';
import { Sheet } from '../common/Sheet';

/** The form, mounted each time the sheet opens, so it starts from the stored value before anything is typed. */
function NumberForm({ habit, day, value, onClose }: { habit: Habit; day: string; value: number | null; onClose: () => void }) {
  const draft=usePreview();
  const [text, setText] = useState(value === null ? '' : String(value));

  async function save() {
    const t = text.trim();
    const n = Number(t);
    if (!Number.isFinite(n) || n < 0) return;
    const next=t==='' ? null : n;
    if(draft) draft.set(habit.id,next);
    else await setHabitValue(habit.id, day, next);
    onClose();
  }

  const label = habit.kind === 'minutes' ? 'Minutes' : habit.unit ? habit.unit[0].toUpperCase() + habit.unit.slice(1) : 'Count';
  return (
    <form class="habit-form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <div class="field">
        <label for="hold-value">{label}</label>
        <input
          id="hold-value" type="number" inputMode="decimal" min="0" step="any" value={text}
          onInput={(e) => setText(e.currentTarget.value)}
        />
      </div>
      <div class="form-actions">
        <button type="button" class="btn btn-quiet" onClick={onClose}>Cancel</button>
        <button type="submit" class="btn btn-primary">{draft?'Try value':'Save'}</button>
      </div>
    </form>
  );
}

/** Types a counter's number for a day (pages, minutes, cups, steps). Empty clears the day; below 0 is refused. */
export function NumberSheet({ habit, day, value, onClose }: {
  habit: Habit | null; day: string; value: number | null; onClose: () => void;
}) {
  return (
    <Sheet open={habit !== null} onClose={onClose} title={habit?.name ?? ''}>
      {habit && <NumberForm key={habit.id} habit={habit} day={day} value={value} onClose={onClose} />}
    </Sheet>
  );
}
