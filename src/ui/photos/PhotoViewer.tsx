import { Sheet } from '../common/Sheet';
import { usePhotoUrl } from './usePhotoUrl';

function FullImage({ id, entryId }: { id: string; entryId: string }) {
  const full = usePhotoUrl(id, entryId, 'full');
  const thumb = usePhotoUrl(id, entryId, 'thumb');
  const src = full ?? thumb;
  return <div class="photo-view">{src && <img src={src} alt="" />}</div>;
}

/** A photo and the entry it belongs to. */
export interface PhotoRef { id: string; entryId: string }

/** One photo, full size (the thumbnail until or unless the full image is on this device). */
export function PhotoViewer({ photo, onClose }: { photo: PhotoRef | null; onClose: () => void }) {
  return (
    <Sheet open={photo !== null} onClose={onClose} title="Photo">
      {photo && <FullImage key={photo.id} id={photo.id} entryId={photo.entryId} />}
    </Sheet>
  );
}
