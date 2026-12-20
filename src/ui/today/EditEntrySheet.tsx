import { useLayoutEffect, useState } from 'preact/hooks';
import { softDeleteEntry, undoDelete, updateEntry } from '../../data/repo';
import type { Entry } from '../../domain/types';
import { Sheet } from '../common/Sheet';
import { showToast } from '../common/Toast';

const TITLES: Partial<Record<Entry['type'], string>> = { moment: 'Edit moment', commitment: 'Edit commitment' };

/** Edits a note, moment or commitment's text (everything else on it is kept); Delete is a soft delete with Undo. */
export function EditEntrySheet({ entry, onClose }: { entry: Entry | null; onClose: () => void }) {
  const [text, setText] = useState('');
  useLayoutEffect(() => { setText(entry?.text ?? ''); }, [entry?.id]);

  async function save() {
    if (!entry) return;
    const next = text.trim();
    if (next && next !== entry.text) await updateEntry(entry.id, { text: next });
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
          <div class="form-actions">
            <button type="button" class="btn btn-quiet" onClick={() => void remove()}>Delete</button>
            <button type="submit" class="btn btn-primary" disabled={text.trim() === '' && entry.photoIds.length === 0}>Save</button>
          </div>
        </form>
      )}
    </Sheet>
  );
}
