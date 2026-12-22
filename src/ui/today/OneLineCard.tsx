import {usePreview} from './preview';
import { useRef, useState } from 'preact/hooks';
import { createEntry } from '../../data/repo';
import { formatDay } from '../../domain/day';
import { parseQuickAdd } from '../../domain/quickadd';
import type { Entry } from '../../domain/types';
import { dayChip } from '../capture/CaptureSheet';
import { showToast } from '../common/Toast';
import { useDayLine, useEvening } from './DayLine';

/**
 * One line about today: the day line (saved as it is in the Day view: on blur, Enter, hide and the rollover),
 * the lines of the two days before, and the capture line that sorts a thought into a note or moment.
 */
export function OneLineCard({ today, entry, past, rollover }: {
  today: string; entry: Entry | undefined; past: { day: string; text: string }[]; rollover: number;
}) {
  const draft=usePreview();
  const line = useDayLine(today, entry);
  const evening = useEvening(rollover);
  const [text, setText] = useState('');
  const [hint, setHint] = useState('');
  const inFlight = useRef(false);

  async function sort() {
    const parsed = parseQuickAdd(text, today);
    if (!parsed) { setHint(text.trim() === '' ? '' : 'Add a few words to save'); return; }
    if(draft){setHint('Preview only · Nothing saved');return;}
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const { type, text: body, day, tags, people } = parsed;
      await createEntry({ type, text: body, day, tags, people });
      showToast(`Saved to ${dayChip(day, today)}`);
      setText('');
      setHint('');
    } catch {
      setHint("Couldn't save. Your text is still here.");
    } finally {
      inFlight.current = false;
    }
  }

  return (
    <section class="card t-card t-oneline" aria-label="Day line">
      <div class="t-row">
        <label class="kicker t-flat" for="dayline-input">One line about today</label>
        <span class="t-mono-note">{draft?'Preview only':'Auto-saves'}</span>
      </div>
      <input
        id="dayline-input" class="t-input"
        placeholder={evening ? 'How was today?' : 'What is worth remembering about today?'}
        {...line}
      />
      {past.length > 0 && (
        <ul class="t-past" aria-label="The days before">
          {past.map((p) => (
            <li key={p.day}><strong>{formatDay(p.day, 'short').split(' ').slice(0, 2).join(' ')}</strong> · {p.text}</li>
          ))}
        </ul>
      )}
      <form class="t-capture" onSubmit={(e) => { e.preventDefault(); void sort(); }}>
        <input
          class="t-input t-capture-input" type="text" enterkeyhint="send" autocomplete="off" autocapitalize="sentences"
          aria-label="Clear your head" placeholder="Clear your head: e.g. dinner with @family #home" value={text}
          onInput={(e) => { setText(e.currentTarget.value); setHint(''); }}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault(); // submitted here, so a composing Enter never saves
            if (e.isComposing || e.keyCode === 229) return;
            void sort();
          }}
        />
        <button type="submit" class="t-btn t-btn-blue t-sort">Sort it →</button>
      </form>
      <p class="t-hint" aria-live="polite">{hint}</p>
    </section>
  );
}
