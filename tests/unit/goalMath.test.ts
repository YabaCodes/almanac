import { describe, expect, test } from 'vitest';
import { compact, obligationDone, obligationSlots, quarterMarks, savedPercent } from '../../src/ui/goals/goalMath';

describe('goal math', () => {
  test('quarterMarks are cumulative quarters of the target', () => {
    expect(quarterMarks(1000)).toEqual([250, 500, 750, 1000]);
    expect(quarterMarks(10)).toEqual([2.5, 5, 7.5, 10]);
  });
  test('savedPercent holds to 0–100 and never divides by zero', () => {
    expect(savedPercent(0, 100)).toBe(0);
    expect(savedPercent(50, 100)).toBe(50);
    expect(savedPercent(250, 100)).toBe(100);
    expect(savedPercent(-5, 100)).toBe(0);
    expect(savedPercent(5, 0)).toBe(0);
  });
  test('compact', () => {
    expect(compact(75000)).toBe('75k');
    expect(compact(12500)).toBe('12.5k');
    expect(compact(800)).toBe('800');
  });
  test('obligation slots: twelve months or six pairs keyed by the first month', () => {
    const m = obligationSlots(2027, 1);
    expect(m).toHaveLength(12);
    expect(m.map((s) => s.short).join('')).toBe('JFMAMJJASOND');
    expect(m[0].key).toBe('2027-01');
    const p = obligationSlots(2027, 2);
    expect(p.map((s) => s.key)).toEqual(['2027-01', '2027-03', '2027-05', '2027-07', '2027-09', '2027-11']);
    expect(p[0].short).toBe('Jan–Feb');
  });
  test('obligationDone counts only this year\'s slots (a pair\'s second month does not count)', () => {
    expect(obligationDone({ '2027-01': true, '2027-02': true, '2026-03': true, '2027-04': false }, 2027, 1)).toBe(2);
    expect(obligationDone({ '2027-01': true, '2027-02': true, '2027-03': true }, 2027, 2)).toBe(2);
  });
});
