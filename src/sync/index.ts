/** The only way into sync: a lazy chunk, so supabase-js stays out of the launch bundle. */
import type { PhotoVariant } from './photos';

export const loadSync = () => import('./engine');
export type SyncModule = typeof import('./engine');

/**
 * Downloads a photo this device doesn't have (its thumbnail or full image) and stores it in IndexedDB, where
 * screens reading it pick it up. Null when signed out, offline, or the server doesn't have it (yet).
 */
export async function loadPhoto(photoId: string, entryId: string, variant: PhotoVariant): Promise<ArrayBuffer | null> {
  return (await loadSync()).loadPhoto(photoId, entryId, variant);
}
