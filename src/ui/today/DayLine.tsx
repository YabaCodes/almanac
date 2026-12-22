import {usePreview} from './preview';
import { useEffect, useRef, useState } from 'preact/hooks';
import { createEntry, softDeleteEntry, undoDelete, updateEntry } from '../../data/repo';
import { currentTz, localTime } from '../../domain/day';
import type { Entry } from '../../domain/types';
import { showToast } from '../common/Toast';

/** True in the evening, from 18:00 until the day ends at the rollover hour. */
function eveningAt(now: Date, rolloverHour: number): boolean {
  const t = localTime(now, currentTz());
  const dayEnds = `${String(rolloverHour).padStart(2, '0')}:00`;
  return t >= '18:00' || t < dayEnds;
}

/** Whether it is evening by the rollover hour, checked every 30 s. */
export function useEvening(rollover: number): boolean {
  const [evening, setEvening] = useState(() => eveningAt(new Date(), rollover));
  useEffect(() => {
    setEvening(eveningAt(new Date(), rollover));
    const t = setInterval(() => setEvening(eveningAt(new Date(), rollover)), 30_000);
    return () => clearInterval(t);
  }, [rollover]);
  return evening;
}

/**
 * The day line's input: follows the stored line, and saves what was typed on blur, Enter, the app being hidden
 * and unmount (the rollover replaces the line), one write after another, so a line never doubles or gets lost.
 * Clearing it deletes the line, with Undo.
 */
export function useDayLine(day: string, entry: Entry | undefined) {
  const draft=usePreview();
  const saved = entry?.text ?? '';
  const [text, setText] = useState(saved);
  const focused = useRef(false);
  // Commits run from blur, Enter, the app being hidden and unmount, so they read refs, not render state.
  const typed = useRef(saved);
  const written = useRef<string | null>(saved); // the stored text, as far as this line knows; null = unknown
  const id = useRef(entry?.id);
  const queue = useRef<Promise<void>>(Promise.resolve());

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
    if(draft)return;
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
      showToast('Couldn’t save your day line. Check device storage and try again.');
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

  return {
    type: 'text', enterkeyhint: 'done', autocomplete: 'off', value: text,
    onFocus: () => { focused.current = true; },
    onInput: (e: Event) => {
      const v = (e.currentTarget as HTMLInputElement).value;
      setText(v);
      typed.current = v;
    },
    onBlur: () => { focused.current = false; commit(); },
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key !== 'Enter') return;
      if (e.isComposing || e.keyCode === 229) return; // confirming an IME candidate, not the line
      (e.currentTarget as HTMLInputElement).blur();
    },
  } as const;
}

/** The Day view's line: "How was today?" in the evening on today, else "One line about today" / "…this day". */
export function DayLine({ day, isToday = true, entry, rollover }: { day: string; isToday?: boolean; entry: Entry | undefined; rollover: number }) {
  const evening = useEvening(rollover);
  const input = useDayLine(day, entry);
  const label = !isToday ? 'One line about this day' : evening ? 'How was today?' : 'One line about today';
  return (
    <section class="card dayline" aria-label="Day line">
      <label for="dayline-input" class="dayline-label">{label}</label>
      <input id="dayline-input" {...input} />
    </section>
  );
}
