import { useState } from 'preact/hooks';
import { addPrep, removePrep, restorePrep, togglePrep } from '../../data/repo';
import { TripError, type TripPrep } from '../../domain/trips';
import { Icon } from '../common/Icon';
import { Sheet } from '../common/Sheet';
import { showToast } from '../common/Toast';
import { dateRange, KIND_LABEL, type AtlasTrip } from './atlasModel';

/** One trip opened: its note and a prep checklist you add to, tick and remove from. Dates and kind go through the trip sheet. */
export function TripDossier({ trip, year, onClose, onEdit }: {
  trip: AtlasTrip | null; year: number; onClose: () => void; onEdit: (id: string) => void;
}) {
  return (
    <Sheet open={trip !== null} onClose={onClose} title={trip?.name ?? 'Trip'}>
      {trip && <Body trip={trip} year={year} onEdit={onEdit} />}
    </Sheet>
  );
}

const failed = Symbol('failed');

function Body({ trip, year, onEdit }: { trip: AtlasTrip; year: number; onEdit: (id: string) => void }) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  // The toast sits behind this modal sheet, so the Undo is offered here as well.
  const [removed, setRemoved] = useState<{ item: TripPrep; index: number } | null>(null);
  const done = trip.prep.filter((p) => p.done).length;

  /** Runs one checklist write (each reads the stored list inside its transaction); `failed` when it did not save. */
  async function attempt<T>(run: () => Promise<T>): Promise<T | typeof failed> {
    try { const value = await run(); setError(null); return value; }
    catch (err) {
      if (err instanceof TripError) setError(err.message);
      else { console.error('prep save failed', err); setError("Couldn't save the checklist."); }
      return failed;
    }
  }
  async function add() {
    const t = text.trim();
    if (t === '') return;
    if ((await attempt(() => addPrep(trip.id, t))) !== failed) setText(''); // a failed save keeps what was typed
  }
  async function remove(item: TripPrep) {
    const r = await attempt(() => removePrep(trip.id, item.id));
    if (r === failed || r === null) return; // not saved (the error shows), or already gone
    setRemoved(r);
    // After the dossier closes a failed Undo reaches the app's "Couldn't save" toast.
    showToast('Prep item removed', { label: 'Undo', run: () => { void restorePrep(trip.id, r.item, r.index); } });
  }

  return (
    <div class="atlas-dossier">
      <p class="kicker">{KIND_LABEL[trip.kind]}</p>
      <p class="atlas-dossier-dates">{dateRange(trip.startDay, trip.endDay, year)} · {trip.days}d</p>
      {trip.note && <p class="atlas-dossier-note">{trip.note}</p>}

      <h3 class="atlas-dossier-h">Prep <span aria-live="polite">{done}/{trip.prep.length}</span></h3>
      {trip.prep.length === 0 && <p class="empty atlas-dossier-empty">No prep items yet.</p>}
      <ul class="atlas-prep">
        {trip.prep.map((p) => (
          <li key={p.id} class="atlas-prep-row">
            <label class="atlas-prep-check">
              <input type="checkbox" checked={p.done}
                onChange={() => void attempt(() => togglePrep(trip.id, p.id))} />
              <span data-done={p.done}>{p.text}</span>
            </label>
            <button type="button" class="icon-btn" aria-label={`Remove ${p.text}`} onClick={() => void remove(p)}>
              <Icon name="X" size={20} />
            </button>
          </li>
        ))}
      </ul>
      <form class="atlas-prep-add" onSubmit={(e) => { e.preventDefault(); void add(); }}>
        <input type="text" aria-label="New prep item" placeholder="Add a prep item" value={text}
          onInput={(e) => setText(e.currentTarget.value)} />
        <button type="submit" class="btn">Add item</button>
      </form>
      {removed && (
        <p class="atlas-removed" role="status">
          {removed.item.text} removed
          <button type="button" class="btn btn-quiet" onClick={() => { setRemoved(null); void attempt(() => restorePrep(trip.id, removed.item, removed.index)); }}>Undo</button>
        </p>
      )}
      {error && <p class="field-error" role="alert">{error}</p>}
      <div class="form-actions">
        <span />
        <button type="button" class="btn" onClick={() => onEdit(trip.id)}>Edit trip</button>
      </div>
    </div>
  );
}
