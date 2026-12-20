import { expect, test } from 'vitest';
import { cacheNameFor, isOwnCache } from '../../src/pwa/cacheNames';

test('cache names stay in their lane', () => {
  expect(cacheNameFor('0.1.0')).toBe('almanac-v0-1-0');
  expect(isOwnCache('almanac-v0-1-0')).toBe(true);
  expect(isOwnCache('wealth-os-v1-23-4-1')).toBe(false);
  expect(isOwnCache('workbox-precache-v2')).toBe(false);
});
