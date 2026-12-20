import { expect, test } from 'vitest';
import { planYear } from '../../src/domain/planYear';

test('the plan year is 2027 until the calendar passes it, then the calendar year', () => {
  expect(planYear('2026-12-20')).toBe(2027);
  expect(planYear('2027-06-01')).toBe(2027);
  expect(planYear('2028-01-01')).toBe(2028);
});
