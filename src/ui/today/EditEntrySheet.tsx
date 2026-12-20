import { useEffect, useState } from 'preact/hooks';
import { useLiveQuery } from 'dexie-react-hooks';
import { listRecentPlaces, softDeleteEntry, undoDelete, updateEntry } from '../../data/repo';
import type { Entry, Place } from '../../domain/types';
import { PlacePicker } from '../places/PlacePicker';
import { Sheet } from '../common/Sheet';
import { showToast } from '../common/Toast';

const TITLES: Partial<Record<Entry['type'], string>> = { moment: 'Edit moment', commitment: 'Edit commitment' };

/** Edits a note, moment or commitment's text (everything else on it is kept); Delete is a soft delete with Undo. */
export function EditEntrySheet({ entry, onClose }: { entry: Entry | null; onClose: () => void }) {
  const [text, setText] = useState('');
  const [place, setPlace] = useState<Place | null>(null);
  const [picking, setPicking] = useState(false);
  const recent = useLiveQuery(() => listRecentPlaces(), [], []);
  useEffect(() => { setText(entry?.text ?? ''); setPlace(entry?.place ?? null); setPicking(false); }, [entry?.id]);

  async function save() {
    if (!entry) return;
    const next = text.trim();
    const patch: { text?: string; place?: Place | null } = {};
    if (next && next !== entry.text) patch.text = next;
    if (JSON.stringify(place) !== JSON.stringify(entry.place)) patch.place = place;
    if (patch.text !== undefined || 'place' in patch) await updateEntry(entry.id, patch);
    onClose();
  }

  async function remove() {
    if (!entry) return;
    const id = entry.id;
    await softDeleteEntry(id);
    onClose();
    showToast('Deleted', { label: 'Undo', run: () => { void undoDelete(id); } });
  }

  return (
    <Sheet open={entry !== null} onClose={onClose} title={(entry && TITLES[entry.type]) ?? 'Edit note'}>
      {entry && (
        <form class="habit-form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <div class="field">
            <label for="entry-text">Text</label>
            <input id="entry-text" type="text" value={text} onInput={(e) => setText(e.currentTarget.value)} />
          </div>
          <div class="field">
            <span class="field-label">Place</span>
            <div class="edit-place">
              {place && <span class="edit-place-name">📍 {place.name}</span>}
              <button type="button" class="btn" onClick={() => setPicking(true)}>{place ? 'Change place' : 'Add place'}</button>
              {place && <button type="button" class="btn btn-quiet" onClick={() => setPlace(null)}>Remove place</button>}
            </div>
          </div>
          <div class="form-actions">
            <button type="button" class="btn btn-quiet" onClick={() => void remove()}>Delete</button>
            <button type="submit" class="btn btn-primary" disabled={text.trim() === '' && entry.photoIds.length === 0}>Save</button>
          </div>
        </form>
      )}
      <PlacePicker open={picking} onClose={() => setPicking(false)} recent={recent} onPick={(p) => { setPlace(p); setPicking(false); }} />
    </Sheet>
  );
}
