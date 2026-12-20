/** Almanac shares its web address with other apps, so every cache it owns carries this prefix. */
export const CACHE_PREFIX = 'almanac-';

/**
 * ('0.1.0', '1a2b3c4d') → 'almanac-v0-1-0-1a2b3c4d'. The build hash (8 hex digits of a hash of the
 * precache list and index.html, computed by scripts/build-sw.mjs with the same rule) gives every
 * build its own cache, so a deploy without a version bump never writes into the cache the running
 * worker serves.
 */
export function cacheNameFor(version: string, buildHash: string): string {
  return `${CACHE_PREFIX}v${version.replace(/\./g, '-')}-${buildHash}`;
}

/** True only for caches Almanac made; clean-up must never touch any other name. */
export function isOwnCache(name: string): boolean {
  return name.startsWith(CACHE_PREFIX);
}
