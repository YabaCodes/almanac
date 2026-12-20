import { useEffect, useRef, useState } from 'preact/hooks';
import { createEntry } from '../../data/repo';
import { addDays, formatDay } from '../../domain/day';
import { dueLabel } from '../../domain/commitments';
import { parseQuickAdd } from '../../domain/quickadd';
import { Sheet } from '../common/Sheet';
import { showToast } from '../common/Toast';
import { useToday } from '../hooks';

function dayChip(day: string, today: string): string {
  if (day === today) return 'Today';
  if (day === addDays(today, -1)) return 'Yesterday';
  if (day === addDays(today, 1)) return 'Tomorrow';
  return formatDay(day, 'short');
}

/** The centre + sheet: one line becomes a note or a moment. Nothing typed is ever lost to a stray tap. */
export function CaptureSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const today = useToday();
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const inFlight = useRef(false);
  const input = useRef<HTMLInputElement>(null);

  const parsed = parseQuickAdd(text, today);
  const hasText = text.trim() !== '';

  useEffect(() => {
    if (!open) return;
    // The dialog opens in the parent's effect, after this one: focus once it is showing.
    const t = setTimeout(() => input.current?.focus(), 0);
    return () => clearTimeout(t);
  }, [open]);

  function close() {
    setText('');
    setFailed(false);
    onClose();
  }

  async function save() {
    if (!parsed || inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    setFailed(false);
    try {
      const { type, text: body, day, tags, people } = parsed;
      if (type === 'commitment' && parsed.dueDay !== null) {
        const to = parsed.to ?? 'self';
        await createEntry({ type, text: body, day, tags, people, extra: { to, dueDay: parsed.dueDay, status: 'open', closedOn: null } });
        showToast(`Saved: due ${dueLabel(parsed.dueDay, today)}`);
      } else {
        await createEntry({ type, text: body, day, tags, people });
        showToast(`Saved to ${dayChip(day, today)}`);
      }
      setText('');
      onClose();
    } catch {
      setFailed(true);
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} onClose={close} title="New entry" dismissOnBackdrop={!hasText}>
      <form class="habit-form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <div class="field">
          <label for="capture-text">What happened?</label>
          <input
            id="capture-text" ref={input} type="text" autofocus enterkeyhint="done"
            autocomplete="off" autocapitalize="sentences" value={text}
            onInput={(e) => setText(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              e.preventDefault(); // we submit ourselves, so a composing Enter can never save
              if (e.isComposing || e.keyCode === 229) return;
              void save();
            }}
          />
        </div>
        <div class="capture-preview" data-testid="capture-preview" aria-live="polite">
          {parsed && (
            <>
              <span class="chip chip-strong">{parsed.type === 'moment' ? 'Moment' : parsed.type === 'commitment' ? 'Commitment' : 'Note'}</span>
              {parsed.type === 'commitment' ? (
                <>
                  <span class="chip">Due {dueLabel(parsed.dueDay ?? today, today)}</span>
                  <span class="chip">To {parsed.to}</span>
                </>
              ) : (
                <span class="chip">{dayChip(parsed.day, today)}</span>
              )}
              {parsed.people.map((p) => <span class="chip" key={`p-${p}`}>@{p}</span>)}
              {parsed.tags.map((t) => <span class="chip" key={`t-${t}`}>#{t}</span>)}
            </>
          )}
        </div>
        <p class="capture-hint" aria-live="polite">
          {failed ? "Couldn't save. Your text is still here." : hasText && !parsed ? 'Add a few words to save' : ''}
        </p>
        <div class="form-actions">
          <button type="button" class="btn btn-quiet" onClick={close}>Cancel</button>
          <button type="submit" class="btn btn-primary" disabled={!parsed || saving}>Save</button>
        </div>
      </form>
    </Sheet>
  );
}
