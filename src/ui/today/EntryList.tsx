import type { Entry } from '../../domain/types';

export function EntryList({ entries, heading, onOpen }: { entries: Entry[]; heading: string; onOpen: (e: Entry) => void }) {
  if (entries.length === 0) return null;
  return (
    <section aria-label="Notes and moments" class="entries">
      <div class="section-head">
        <h2>{heading}</h2>
        <span>{entries.length === 1 ? '1 entry' : `${entries.length} entries`}</span>
      </div>
      <ul class="entry-list">
        {entries.map((e) => (
          <li key={e.id}>
            <button type="button" class="card entry-card" onClick={() => onOpen(e)}>
              <span class="entry-text">{e.text}</span>
              <span class="entry-meta">{e.time ?? ''} · {e.type === 'moment' ? 'Moment' : 'Note'}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
