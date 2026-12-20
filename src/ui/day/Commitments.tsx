import { useRef, useState } from 'preact/hooks';
import { moveCommitment, setCommitmentStatus } from '../../data/repo';
import { commitmentOf, dueLabel } from '../../domain/commitments';
import type { Entry } from '../../domain/types';
import { Sheet } from '../common/Sheet';
import { showToast } from '../common/Toast';

const SWIPE_PX = 80;

/** A commitment write that failed: say so (nothing changed on screen). */
function saveFailed(err: unknown): void {
  console.error('Almanac could not save a commitment', err);
  showToast("Couldn't save");
}

/**
 * Commitments for one day: Kept / Move on each open one, by button or by a horizontal swipe; tapping the text
 * opens it for editing (`onOpen`).
 */
export function Commitments({ entries, day, today, onOpen }: {
  entries: Entry[]; day: string; today: string; onOpen: (e: Entry) => void;
}) {
  const [moving, setMoving] = useState<Entry | null>(null);
  const [moveTo, setMoveTo] = useState('');
  const origin = useRef<{ id: string; pointerId: number; x: number; y: number } | null>(null);
  if (entries.length === 0) return null;

  function keep(e: Entry) {
    const was = commitmentOf(e)!.dueDay;
    setCommitmentStatus(e.id, 'kept', today).then(
      () => showToast('Kept', { label: 'Undo', run: () => { moveCommitment(e.id, was).catch(saveFailed); } }),
      saveFailed,
    );
  }

  function openMove(e: Entry) {
    const due = commitmentOf(e)!.dueDay;
    setMoveTo(due > today ? due : today);
    setMoving(e);
  }

  async function saveMove() {
    if (!moving || moveTo < today || !/^\d{4}-\d{2}-\d{2}$/.test(moveTo)) return;
    try {
      await moveCommitment(moving.id, moveTo);
    } catch (err) {
      saveFailed(err); // the sheet stays open to try again
      return;
    }
    showToast(`Moved to ${dueLabel(moveTo, today)}`);
    setMoving(null);
  }

  function swipeEnd(e: Entry, x: number, y: number) {
    const o = origin.current;
    origin.current = null;
    if (!o || o.id !== e.id) return;
    const dx = x - o.x;
    if (Math.abs(dx) <= SWIPE_PX || Math.abs(dx) < 2 * Math.abs(y - o.y)) return;
    if (dx > 0) keep(e);
    else openMove(e);
  }

  return (
    <section aria-label="Commitments" class="commitments">
      <div class="section-head">
        <h2>Commitments</h2>
        <span>{entries.length === 1 ? '1 commitment' : `${entries.length} commitments`}</span>
      </div>
      <ul class="entry-list">
        {entries.map((e) => {
          const c = commitmentOf(e)!;
          const overdue = c.status === 'open' && c.dueDay < today;
          const due = `Due ${dueLabel(c.dueDay, today)}`;
          const meta = overdue ? `Overdue · ${due}` : day === today ? due : `${due} · ${c.status === 'open' ? 'Open' : c.status === 'kept' ? 'Kept' : 'Released'}`;
          return (
            <li
              key={e.id} class={`card commitment${overdue ? ' commitment-overdue' : ''}`} data-testid="commitment"
              onPointerDown={(ev) => { if (c.status === 'open' && ev.pointerType === 'touch' && origin.current === null) origin.current = { id: e.id, pointerId: ev.pointerId, x: ev.clientX, y: ev.clientY }; }}
              onPointerUp={(ev) => { if (ev.pointerType === 'touch' && ev.pointerId === origin.current?.pointerId) swipeEnd(e, ev.clientX, ev.clientY); }}
              onPointerCancel={(ev) => { if (ev.pointerId === origin.current?.pointerId) origin.current = null; }}
            >
              <button type="button" class="commitment-body commitment-open" onClick={() => onOpen(e)}>
                <span class="entry-text">{e.text}</span>
                <span class="entry-meta">{meta}{c.to !== 'self' && !e.people.includes(c.to) ? ` · To ${c.to}` : ''}</span>
              </button>
              {c.status === 'open' && (
                <div class="commitment-actions">
                  <button type="button" class="btn btn-quiet" onClick={() => keep(e)}>Kept</button>
                  <button type="button" class="btn btn-quiet" onClick={() => openMove(e)}>Move</button>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <Sheet open={moving !== null} onClose={() => setMoving(null)} title="Move commitment">
        {moving && (
          <form class="habit-form" onSubmit={(ev) => { ev.preventDefault(); void saveMove(); }}>
            <p class="muted">{moving.text}</p>
            <div class="field">
              <label for="move-date">New due day</label>
              <input id="move-date" type="date" min={today} value={moveTo} onInput={(ev) => setMoveTo(ev.currentTarget.value)} />
            </div>
            <div class="form-actions">
              <button type="button" class="btn btn-quiet" onClick={() => setMoving(null)}>Cancel</button>
              <button type="submit" class="btn btn-primary" disabled={moveTo < today || moveTo === ''}>Save</button>
            </div>
          </form>
        )}
      </Sheet>
    </section>
  );
}
