import { describe, expect, it } from 'vitest';
import { hrefFor, parseRoute } from '../../src/router';

describe('parseRoute', () => {
  it('reads a day', () => {
    expect(parseRoute('#/day/2026-12-19')).toEqual({ name: 'day', day: '2026-12-19' });
  });
  it('falls back to today for an invalid day or unknown path', () => {
    expect(parseRoute('#/day/2026-02-30')).toEqual({ name: 'today' });
    expect(parseRoute('#/day/banana')).toEqual({ name: 'today' });
    expect(parseRoute('#/nowhere')).toEqual({ name: 'today' });
    expect(parseRoute('')).toEqual({ name: 'today' });
  });
  it('reads a month', () => {
    expect(parseRoute('#/month/2027-01')).toEqual({ name: 'month', month: '2027-01' });
    expect(parseRoute('#/month/2027-13')).toEqual({ name: 'today' });
  });
  it('reads the plain screens', () => {
    expect(parseRoute('#/year')).toEqual({ name: 'year' });
    expect(parseRoute('#/habits')).toEqual({ name: 'habits' });
    expect(parseRoute('#/settings')).toEqual({ name: 'settings' });
    expect(parseRoute('#/atlas')).toEqual({ name: 'atlas' });
    expect(parseRoute('#/goals')).toEqual({ name: 'goals' });
  });
});

describe('hrefFor', () => {
  it('builds hashes', () => {
    expect(hrefFor({ name: 'day', day: '2026-12-19' })).toBe('#/day/2026-12-19');
    expect(hrefFor({ name: 'month', month: '2026-12' })).toBe('#/month/2026-12');
    expect(hrefFor({ name: 'year' })).toBe('#/year');
  });
});

it('keeps preview dates separate from writable day routes', () => {
  const path = '#/preview/2027-01-03';
  expect(parseRoute(path)).toEqual({ name: 'preview', day: '2027-01-03' });
  expect(hrefFor(parseRoute(path))).toBe(path);
  for (const invalid of ['2027-02-29', '2026-12-31', '2027-01-02/extra'])
    expect(parseRoute('#/preview/' + invalid)).toEqual({ name: 'today' });
});
