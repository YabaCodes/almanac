import { useEffect, useRef, useState } from 'preact/hooks';
import { createEntry, softDeleteEntry, updateEntry } from '../../data/repo';
import { currentTz, localTime } from '../../domain/day';
import type { Entry } from '../../domain/types';

function labelNow(): string {
  return localTime(new Date(), currentTz()) < '18:00' ? 'One line about today' : 'How was today?';
}

export function DayLine({ day, entry }: { day: string; entry: Entry | undefined }) {
  const [label, setLabel] = useState(labelNow);
  const saved = entry?.text ?? '';
  const [text, setText] = useState(saved);
  const focused = useRef(false);

  useEffect(() => {
    const t = setInterval(() => setLabel(labelNow()), 30_000);
    return () => clearInterval(t);
  }, []);
  // Follow the stored value (first load, other-device sync) unless the user is typing.
  useEffect(() => { if (!focused.current) setText(saved); }, [saved]);

  async function commit() {
    const next = text.trim();
    if (next === saved) return;
    if (entry) {
      if (next === '') await softDeleteEntry(entry.id);
      else await updateEntry(entry.id, { text: next });
    } else if (next !== '') {
      await createEntry({ type: 'note', text: next, day, extra: { dayLine: true } });
    }
  }

  return (
    <section class="card dayline" aria-label="Day line">
      <label for="dayline-input" class="dayline-label">{label}</label>
      <input
        id="dayline-input" type="text" enterkeyhint="done" autocomplete="off" value={text}
        onFocus={() => { focused.current = true; }}
        onInput={(e) => setText(e.currentTarget.value)}
        onBlur={() => { focused.current = false; void commit(); }}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
      />
    </section>
  );
}
