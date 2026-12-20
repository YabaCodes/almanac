import { MAX_PHOTOS } from '../../photos/process';
import { usePhotoUrl } from './usePhotoUrl';

/** One photo's thumbnail (nothing until it is on this device). */
export function PhotoThumb({ id, entryId }: { id: string; entryId: string }) {
  const url = usePhotoUrl(id, entryId, 'thumb');
  return url ? <img src={url} alt="" /> : null;
}

/** A moment's photos as a row of thumbnails (at most four); each opens the viewer. */
export function PhotoStrip({ entryId, photoIds, onOpen }: {
  entryId: string; photoIds: string[]; onOpen: (photoId: string) => void;
}) {
  const shown = photoIds.slice(0, MAX_PHOTOS);
  if (shown.length === 0) return null;
  return (
    <ul class="photo-strip">
      {shown.map((id, i) => (
        <li key={id}>
          <button
            type="button" class="photo-thumb" onClick={() => onOpen(id)}
            aria-label={shown.length === 1 ? 'Open photo' : `Open photo ${i + 1} of ${shown.length}`}
          >
            <PhotoThumb id={id} entryId={entryId} />
          </button>
        </li>
      ))}
    </ul>
  );
}
