import { Sheet } from '../common/Sheet';
import { usePhotoUrl } from './usePhotoUrl';

function FullImage({ id }: { id: string }) {
  const full = usePhotoUrl(id, 'full');
  const thumb = usePhotoUrl(id, 'thumb');
  const src = full ?? thumb;
  return <div class="photo-view">{src && <img src={src} alt="" />}</div>;
}

/** One photo, full size (the thumbnail until or unless the full image is on this device). */
export function PhotoViewer({ photoId, onClose }: { photoId: string | null; onClose: () => void }) {
  return (
    <Sheet open={photoId !== null} onClose={onClose} title="Photo">
      {photoId && <FullImage key={photoId} id={photoId} />}
    </Sheet>
  );
}
