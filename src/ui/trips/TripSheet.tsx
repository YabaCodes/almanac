import { useState } from 'preact/hooks';
import { saveTrip, softDeleteEntry, undoDelete } from '../../data/repo';
import { tripSpan, TripError } from '../../domain/trips';
import type { Entry } from '../../domain/types';
import { Sheet } from '../common/Sheet';
import { showToast } from '../common/Toast';

/** A trip being added (`day` prefills both dates) or edited; null keeps the sheet closed. */
export type TripTarget = { trip: Entry } | { day: string } | null;

export function TripSheet({ target, onClose }: { target: TripTarget; onClose: () => void }) {
  const editing = target && 'trip' in target ? target.trip : null;
  return (
    <Sheet open={target !== null} onClose={onClose} title={editing ? 'Edit trip' : 'Add trip'}>
      {target && <TripForm key={'trip' in target ? target.trip.id : `new:${target.day}`} target={target} onClose={onClose} />}
    </Sheet>
  );
}

/** Its state starts from the target on mount (the sheet mounts it fresh on every open), so typing is never overwritten. */
function TripForm({ target, onClose }: { target: NonNullable<TripTarget>; onClose: () => void }) {
  const editing = 'trip' in target ? target.trip : null;
  const span = editing ? tripSpan(editing) : null;
  const first = editing ? (span?.startDay ?? editing.day) : (target as { day: string }).day;
  const [name, setName] = useState(editing?.text ?? '');
  const [startDay, setStartDay] = useState(first);
  const [endDay, setEndDay] = useState(editing ? (span?.endDay ?? first) : first);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    try {
      await saveTrip({ id: editing?.id, name, startDay, endDay });
      onClose();
    } catch (err) {
      if (err instanceof TripError) setError(err.message);
      else { console.error('trip save failed', err); setError("Couldn't save the trip."); }
    }
  }

  async function remove() {
    if (!editing) return;
    const id = editing.id;
    await softDeleteEntry(id);
    onClose();
    showToast('Trip deleted', { label: 'Undo', run: () => { void undoDelete(id); } });
  }

  return (
    <form class="habit-form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <div class="field">
        <label for="trip-name">Name</label>
        <input id="trip-name" type="text" value={name} onInput={(e) => { setName(e.currentTarget.value); setError(null); }} />
      </div>
      <div class="field-row">
        <div class="field">
          <label for="trip-start">First day</label>
          <input id="trip-start" type="date" value={startDay} onInput={(e) => { setStartDay(e.currentTarget.value); setError(null); }} />
        </div>
        <div class="field">
          <label for="trip-end">Last day</label>
          <input id="trip-end" type="date" value={endDay} aria-invalid={error ? 'true' : undefined} onInput={(e) => { setEndDay(e.currentTarget.value); setError(null); }} />
        </div>
      </div>
      {error && <p class="field-error" role="alert">{error}</p>}
      <div class="form-actions">
        {editing && <button type="button" class="btn btn-quiet" onClick={() => void remove()}>Delete</button>}
        <button type="submit" class="btn btn-primary">Save</button>
      </div>
    </form>
  );
}
