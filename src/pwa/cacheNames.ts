/** Almanac shares its web address with other apps, so every cache it owns carries this prefix. */
export const CACHE_PREFIX = 'almanac-';

/** '0.1.0' → 'almanac-v0-1-0'. */
export function cacheNameFor(version: string): string {
  return `${CACHE_PREFIX}v${version.replace(/\./g, '-')}`;
}

/** True only for caches Almanac made; clean-up must never touch any other name. */
export function isOwnCache(name: string): boolean {
  return name.startsWith(CACHE_PREFIX);
}
