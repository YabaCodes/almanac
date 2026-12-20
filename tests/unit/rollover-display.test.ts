import { expect, test } from 'vitest';
import { displayRollover } from '../../src/ui/settings/SettingsScreen';

test('stored rollover values outside 0–6 display as 4', () => {
  expect([0, 3, 6, 7, -1, 2.5, 'x', null].map(displayRollover)).toEqual([0, 3, 6, 4, 4, 4, 4, 4]);
});
