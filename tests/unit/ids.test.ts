import { expect, test } from 'vitest';
import { newId } from '../../src/domain/ids';

test('ids are ULIDs in creation order', () => {
  const a = newId(), b = newId();
  expect(a).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
  expect(a < b).toBe(true);
});
