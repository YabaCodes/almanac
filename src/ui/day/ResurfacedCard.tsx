import { addDays } from '../../domain/day';
import type { Entry } from '../../domain/types';
import { hrefFor } from '../../router';
import { usePhotoUrl } from '../photos/usePhotoUrl';

function Thumb({ id, entryId }: { id: string; entryId: string }) {
  const url = usePhotoUrl(id, entryId, 'thumb');
  return url ? <img src={url} alt="" /> : null;
}

/** A moment from a week or a month ago; tapping opens that day. */
export function ResurfacedCard({ entry, today }: { entry: Entry; today: string }) {
  const title = entry.day === addDays(today, -7) ? 'A week ago' : 'A month ago';
  const first = entry.photoIds[0];
  return (
    <section aria-label={title} class="resurfaced">
      <a class="card resurfaced-card" href={hrefFor({ name: 'day', day: entry.day })}>
        {first && <span class="photo-thumb"><Thumb id={first} entryId={entry.id} /></span>}
        <span class="resurfaced-body">
          <span class="resurfaced-title">{title}</span>
          {entry.text !== '' && <span class="entry-text">{entry.text}</span>}
        </span>
      </a>
    </section>
  );
}
