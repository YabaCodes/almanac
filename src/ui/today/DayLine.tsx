import { useEffect, useRef, useState } from 'preact/hooks';
import { createEntry, softDeleteEntry, undoDelete, updateEntry } from '../../data/repo';
import { currentTz, localTime } from '../../domain/day';
import type { Entry } from '../../domain/types';
import { showToast } from '../common/Toast';

/** "How was today?" in the evening, from 18:00 until the day ends at the rollover hour; else the daytime prompt. */
function labelAt(now: Date, rolloverHour: number): string {
  const t = localTime(now, currentTz());
  const dayEnds = `${String(rolloverHour).padStart(2, '0')}:00`;
  return t >= '18:00' || t < dayEnds ? 'How was today?' : 'One line about today';
}

export function DayLine({ day, isToday = true, entry, rollover }: { day: string; isToday?: boolean; entry: Entry | undefined; rollover: number }) {
  const [label, setLabel] = useState(() => labelAt(new Date(), rollover));
  const saved = entry?.text ?? '';
  const [text, setText] = useState(saved);
  const focused = useRef(false);
  // Commits run from blur, Enter, the app being hidden and unmount, so they read refs, not render state.
  const typed = useRef(saved);
  const written = useRef<string | null>(saved); // the stored text, as far as this line knows; null = unknown
  const id = useRef(entry?.id);
  const queue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    setLabel(labelAt(new Date(), rollover));
    const t = setInterval(() => setLabel(labelAt(new Date(), rollover)), 30_000);
    return () => clearInterval(t);
  }, [rollover]);
  useEffect(() => { id.current = entry?.id; }, [entry?.id]);
  // Follow the stored value (first load, other-device sync) unless the user is typing.
  useEffect(() => {
    written.current = saved;
    if (!focused.current) {
      setText(saved);
      typed.current = saved;
    }
  }, [saved]);

  /** Saves the typed text if it differs from what is stored. Writes run one after another, so a line never doubles. */
  function commit(): void {
    const next = typed.current.trim();
    if (next === written.current) return;
    written.current = next;
    queue.current = queue.current.then(async () => {
      const current = id.current;
      if (current) {
        if (next === '') {
          await softDeleteEntry(current);
          id.current = undefined;
          showToast('Deleted', { label: 'Undo', run: () => { void undoDelete(current); } });
        } else {
          await updateEntry(current, { text: next });
        }
      } else if (next !== '') {
        id.current = (await createEntry({ type: 'note', text: next, day, extra: { dayLine: true } })).id;
      }
    }).catch((err: unknown) => {
      written.current = null; // unknown now: the next commit writes again
      console.error('Almanac day line not saved', err);
    });
  }

  // Typed text must survive the app being suspended (a call, an app switch) and the line being
  // replaced (the rollover remounts it): save on hide and on unmount, not only on blur.
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === 'hidden') commit(); };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      commit();
    };
  }, []);

  return (
    <section class="card dayline" aria-label="Day line">
      <label for="dayline-input" class="dayline-label">{isToday ? label : 'One line about this day'}</label>
      <input
        id="dayline-input" type="text" enterkeyhint="done" autocomplete="off" value={text}
        onFocus={() => { focused.current = true; }}
        onInput={(e) => { setText(e.currentTarget.value); typed.current = e.currentTarget.value; }}
        onBlur={() => { focused.current = false; commit(); }}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return;
          if (e.isComposing || e.keyCode === 229) return; // confirming an IME candidate, not the line
          e.currentTarget.blur();
        }}
      />
    </section>
  );
}
