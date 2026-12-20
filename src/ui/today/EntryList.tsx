import { useState } from 'preact/hooks';
import type { Entry } from '../../domain/types';
import { PhotoStrip } from '../photos/PhotoStrip';
import { PhotoViewer, type PhotoRef } from '../photos/PhotoViewer';

/** A day's notes and moments, each opening the edit sheet. `bare` leaves out the section and its heading (Today's card has its own). */
export function EntryList({ entries: all, heading, onOpen, bare = false }: { entries: Entry[]; heading: string; onOpen: (e: Entry) => void; bare?: boolean }) {
  const [viewing, setViewing] = useState<PhotoRef | null>(null);
  const entries = all.filter((e) => e.type === 'note' || e.type === 'moment'); // reviews are never listed
  if (entries.length === 0) return null;
  const list = (
    <>
      <ul class="entry-list">
        {entries.map((e) => (
          <li key={e.id}>
            <div class="card entry-card">
              <button type="button" class="entry-open" onClick={() => onOpen(e)}>
                {e.text !== '' && <span class="entry-text">{e.text}</span>}
                <span class="entry-meta">{e.time ?? ''} · {e.type === 'moment' ? 'Moment' : 'Note'}{e.place ? ` · ${e.place.name}` : ''}</span>
              </button>
              <PhotoStrip entryId={e.id} photoIds={e.photoIds} onOpen={(id) => setViewing({ id, entryId: e.id })} />
            </div>
          </li>
        ))}
      </ul>
      <PhotoViewer photo={viewing} onClose={() => setViewing(null)} />
    </>
  );
  if (bare) return list;
  return (
    <section aria-label="Notes and moments" class="entries">
      <div class="section-head">
        <h2>{heading}</h2>
        <span>{entries.length === 1 ? '1 entry' : `${entries.length} entries`}</span>
      </div>
      {list}
    </section>
  );
}
