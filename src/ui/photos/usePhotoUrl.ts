import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'preact/hooks';
import { db } from '../../data/db';
import { loadPhoto } from '../../sync';

/**
 * An object URL for JPEG bytes, revoked when the bytes go away, the key changes or the component unmounts.
 * `key` names the picture: photo bytes never change under one key, so a fresh copy of the same bytes (a re-read
 * row) keeps the URL it has instead of decoding the picture again. A URL is only ever returned for the key it was
 * made for.
 */
export function useBytesUrl(bytes: ArrayBuffer | null | undefined, key: string): string | null {
  const latest = useRef(bytes);
  latest.current = bytes;
  const present = bytes != null;
  const [made, setMade] = useState<{ key: string; url: string } | null>(null);
  useEffect(() => {
    const b = latest.current;
    if (!b) {
      setMade(null);
      return;
    }
    const url = URL.createObjectURL(new Blob([b], { type: 'image/jpeg' }));
    setMade({ key, url });
    return () => URL.revokeObjectURL(url);
  }, [key, present]);
  return present && made !== null && made.key === key ? made.url : null;
}

/**
 * The photo's thumbnail or full image as an object URL; null while loading or if absent.
 * A thumbnail reads only `photos`; the full image reads only `photoFull`. When this device doesn't have the
 * bytes, they are downloaded (signed in only) into IndexedDB, and this query picks them up from there. A photo
 * the server couldn't give yet (another device hasn't uploaded it) is asked for again after each finished sync.
 */
export function usePhotoUrl(photoId: string, entryId: string, variant: 'thumb' | 'full'): string | null {
  const result = useLiveQuery(async () => {
    const bytes = variant === 'full'
      ? (await db.photoFull.get(photoId))?.bytes ?? null
      : (await db.photos.get(photoId))?.thumb ?? null;
    // Only a miss watches the last sync time, so a shown photo never re-reads on a sync.
    const syncedAt = bytes === null ? (await db.meta.get('lastSyncedAt'))?.value ?? null : null;
    return { id: photoId, variant, bytes, syncedAt };
  }, [photoId, variant]);
  // useLiveQuery keeps its previous result while a new query runs: never take another photo's bytes for this one.
  const mine = result !== undefined && result.id === photoId && result.variant === variant ? result : null;
  const missing = mine !== null && mine.bytes === null;
  const syncedAt = mine?.syncedAt;
  useEffect(() => {
    if (!missing) return;
    // Nothing to do with the answer: stored bytes reach this hook through the live query above.
    loadPhoto(photoId, entryId, variant).catch(() => null);
  }, [missing, photoId, entryId, variant, syncedAt]);
  return useBytesUrl(mine?.bytes ?? null, `${photoId}:${variant}`);
}
