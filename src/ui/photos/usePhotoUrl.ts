import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'preact/hooks';
import { db } from '../../data/db';

/**
 * An object URL for JPEG bytes, revoked when the bytes go away or the component unmounts. `key` names the
 * picture: photo bytes never change under one key, so a fresh copy of the same bytes (a re-read row) keeps
 * the URL it has instead of decoding the picture again.
 */
export function useBytesUrl(bytes: ArrayBuffer | null | undefined, key: string): string | null {
  const latest = useRef(bytes);
  latest.current = bytes;
  const present = bytes != null;
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const b = latest.current;
    if (!b) {
      setUrl(null);
      return;
    }
    const made = URL.createObjectURL(new Blob([b], { type: 'image/jpeg' }));
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [key, present]);
  return url;
}

/** The photo's thumbnail or full image from this device, as an object URL; null while loading or if absent. */
export function usePhotoUrl(photoId: string, variant: 'thumb' | 'full'): string | null {
  const bytes = useLiveQuery(async () => (await db.photos.get(photoId))?.[variant] ?? null, [photoId, variant]);
  return useBytesUrl(bytes, `${photoId}:${variant}`);
}
