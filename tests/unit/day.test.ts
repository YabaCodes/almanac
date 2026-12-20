import { describe, expect, test } from 'vitest';
import { addDays, dayOfYear, daysInYear, formatDay, localDay, localTime, wallClockDay, weekday } from '../../src/domain/day';

describe('localDay', () => {
  test('before 04:00 belongs to the previous day', () => {
    expect(localDay(new Date('2027-01-01T17:30:00Z'), 'Asia/Taipei')).toBe('2027-01-01'); // 01:30 on 2 Jan
    expect(localDay(new Date('2027-01-01T20:00:00Z'), 'Asia/Taipei')).toBe('2027-01-02'); // 04:00 exactly
    expect(localDay(new Date('2027-01-01T17:30:00Z'), 'Asia/Taipei', 0)).toBe('2027-01-02');
  });
  test('the day is the day where it was lived', () => {
    const at = new Date('2027-04-02T19:30:00Z');
    expect(localDay(at, 'Asia/Tokyo')).toBe('2027-04-03'); // 04:30 Tokyo
    expect(localDay(at, 'Asia/Taipei')).toBe('2027-04-02'); // 03:30 Taipei
    expect(localDay(new Date('2027-06-15T01:00:00Z'), 'Europe/Lisbon')).toBe('2027-06-14'); // 02:00 WEST
    expect(localDay(new Date('2027-03-28T02:30:00Z'), 'Europe/Lisbon')).toBe('2027-03-27'); // DST morning, 03:30
  });
});

describe('wallClockDay', () => {
  test("a local wall-clock time (a photo's capture time) belongs to its day by the same rollover rule", () => {
    expect(wallClockDay('2026-12-20T01:30:00', 4)).toEqual({ day: '2026-12-19', time: '01:30' }); // Saturday night
    expect(wallClockDay('2026-12-20T03:59:59', 4)).toEqual({ day: '2026-12-19', time: '03:59' });
    expect(wallClockDay('2026-12-20T04:00:00', 4)).toEqual({ day: '2026-12-20', time: '04:00' });
    expect(wallClockDay('2026-12-19T18:42:07', 4)).toEqual({ day: '2026-12-19', time: '18:42' });
    expect(wallClockDay('2027-01-01T02:00:00', 4)).toEqual({ day: '2026-12-31', time: '02:00' });
    expect(wallClockDay('2026-12-20T01:30:00', 0)).toEqual({ day: '2026-12-20', time: '01:30' });
  });
});

describe('date maths', () => {
  test('date maths', () => {
    expect(addDays('2027-12-31', 1)).toBe('2028-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
    expect(weekday('2027-01-01')).toBe(5);
    expect(dayOfYear('2027-09-14')).toBe(257);
    expect([daysInYear(2027), daysInYear(2028)]).toEqual([365, 366]);
    expect(formatDay('2027-09-14', 'long')).toBe('14 September');
    expect(formatDay('2027-09-14', 'short')).toBe('Tue 14 Sep');
    expect(localTime(new Date('2027-01-01T17:30:00Z'), 'Asia/Taipei')).toBe('01:30');
  });
});

import { weekdayName } from '../../src/domain/day';
describe('weekdayName', () => {
  test('full English weekday names', () => {
    expect(weekdayName('2027-09-14')).toBe('Tuesday');
    expect(weekdayName('2027-01-03')).toBe('Sunday');
  });
});
