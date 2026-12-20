import '../atlas/atlas.css';
import { useState } from 'preact/hooks';
import { saveTrip, softDeleteEntry, undoDelete } from '../../data/repo';
import { tripDetails, tripSpan, TripError, TRIP_KINDS, type TripKind } from '../../domain/trips';
import type { Entry } from '../../domain/types';
import { Sheet } from '../common/Sheet';
import { showToast } from '../common/Toast';

const KIND_NAME: Record<TripKind, string> = { work: 'Work', home: 'Home', trip: 'Trip' };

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
  const details = editing ? tripDetails(editing) : null;
  const [kind, setKind] = useState<TripKind>(details?.kind ?? 'trip');
  const [note, setNote] = useState(details?.note ?? '');
  const [error, setError] = useState<string | null>(null);

  async function save() {
    try {
      await saveTrip({ id: editing?.id, name, startDay, endDay, kind, note });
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
      <fieldset class="field">
        <legend>Kind</legend>
        <div class="trip-kinds">
          {TRIP_KINDS.map((k) => (
            <label key={k} class="seg-choice">
              <input type="radio" name="trip-kind" value={k} checked={kind === k} onChange={() => setKind(k)} />
              {KIND_NAME[k]}
            </label>
          ))}
        </div>
      </fieldset>
      <div class="field">
        <label for="trip-note">Note</label>
        <textarea id="trip-note" rows={3} value={note} onInput={(e) => setNote(e.currentTarget.value)} />
      </div>
      {error && <p class="field-error" role="alert">{error}</p>}
      <div class="form-actions">
        {editing && <button type="button" class="btn btn-quiet" onClick={() => void remove()}>Delete</button>}
        <button type="submit" class="btn btn-primary">Save</button>
      </div>
    </form>
  );
}
