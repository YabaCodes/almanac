import { expect, test } from 'vitest';
import { cacheNameFor, isOwnCache } from '../../src/pwa/cacheNames';

test('cache names stay in their lane', () => {
  expect(isOwnCache('almanac-v0-1-0-1a2b3c4d')).toBe(true);
  expect(isOwnCache('almanac-v0-1-0')).toBe(true); // a 0.1.0 worker from before build hashes: still ours to clean up
  expect(isOwnCache('wealth-os-v1-23-4-1')).toBe(false);
  expect(isOwnCache('workbox-precache-v2')).toBe(false);
});

test('each build gets its own cache, named by version and build hash', () => {
  expect(cacheNameFor('0.1.0', '1a2b3c4d')).toBe('almanac-v0-1-0-1a2b3c4d');
  expect(cacheNameFor('0.1.0', '9f8e7d6c')).not.toBe(cacheNameFor('0.1.0', '1a2b3c4d'));
  expect(isOwnCache(cacheNameFor('0.1.1', '00000000'))).toBe(true);
});
