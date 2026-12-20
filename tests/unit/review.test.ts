import { beforeEach, expect, test } from 'vitest';
import { AlmanacDB } from '../../src/data/db';
import { createEntry, saveWeeklyReview } from '../../src/data/repo';
import { resurfaceFor, reviewCommitments, reviewHighlights, reviewWeekDue, weekStartOf } from '../../src/domain/review';
import type { Entry } from '../../src/domain/types';

let n = 0;
function e(over: Partial<Entry>): Entry {
  n++;
  return {
    id: `id${n}`, type: 'moment', day: '2026-12-20', time: null, tz: 'Asia/Taipei', text: `m${n}`, tags: [], people: [],
    place: null, photoIds: [], goalIds: [], habitId: null, value: null, extra: {},
    createdAt: `2026-12-01T00:00:${String(n).padStart(2, '0')}.000Z`, updatedAt: '2026-12-01T00:00:00.000Z', deletedAt: null, ...over,
  };
}
const review = (weekStart: string, over: Partial<Entry> = {}) =>
  e({ type: 'review', extra: { period: 'week', weekStart, answers: { wentWell: '', learned: '', next: '' } }, ...over });

test('weekStartOf gives the Monday', () => {
  expect(weekStartOf('2026-12-27')).toBe('2026-12-21'); // Sunday
  expect(weekStartOf('2026-12-21')).toBe('2026-12-21'); // Monday
  expect(weekStartOf('2026-12-23')).toBe('2026-12-21');
  expect(weekStartOf('2027-01-01')).toBe('2026-12-28');
});

test('reviewWeekDue: Sunday this week, Monday last week, otherwise nothing', () => {
  expect(reviewWeekDue('2026-12-27', [])).toBe('2026-12-21');
  expect(reviewWeekDue('2026-12-28', [])).toBe('2026-12-21');
  expect(reviewWeekDue('2026-12-29', [])).toBeNull();
  expect(reviewWeekDue('2026-12-26', [])).toBeNull();
});

test('reviewWeekDue is null once a live review for that week exists; a deleted one does not count', () => {
  expect(reviewWeekDue('2026-12-27', [review('2026-12-21')])).toBeNull();
  expect(reviewWeekDue('2026-12-28', [review('2026-12-21')])).toBeNull();
  expect(reviewWeekDue('2026-12-27', [review('2026-12-21', { deletedAt: '2026-12-27T01:00:00.000Z' })])).toBe('2026-12-21');
  expect(reviewWeekDue('2026-12-27', [review('2026-12-14')])).toBe('2026-12-21');
});

test('resurfaceFor prefers 7 days ago over a month ago', () => {
  const week = e({ day: '2026-12-20' }), month = e({ day: '2026-11-27' });
  expect(resurfaceFor('2026-12-27', [month, week])).toBe(week);
  expect(resurfaceFor('2026-12-27', [month])).toBe(month);
});

test('resurfaceFor has nothing from a month without that day, and ignores notes, deleted and other days', () => {
  expect(resurfaceFor('2027-03-31', [e({ day: '2027-02-28' }), e({ day: '2027-03-03' })])).toBeNull();
  expect(resurfaceFor('2026-12-27', [e({ day: '2026-12-20', type: 'note' })])).toBeNull();
  expect(resurfaceFor('2026-12-27', [e({ day: '2026-12-20', deletedAt: '2026-12-21T00:00:00.000Z' })])).toBeNull();
  expect(resurfaceFor('2026-12-27', [e({ day: '2026-12-19' })])).toBeNull();
  expect(resurfaceFor('2027-01-15', [e({ day: '2026-12-15' })])?.day).toBe('2026-12-15');
});

test('resurfaceFor picks a moment with photos, then the latest created', () => {
  const plain = e({ day: '2026-12-20', createdAt: '2026-12-20T09:00:00.000Z' });
  const old = e({ day: '2026-12-20', photoIds: ['p1'], createdAt: '2026-12-20T01:00:00.000Z' });
  const newer = e({ day: '2026-12-20', createdAt: '2026-12-20T12:00:00.000Z' });
  expect(resurfaceFor('2026-12-27', [plain, old, newer])).toBe(old);
  expect(resurfaceFor('2026-12-27', [plain, newer])).toBe(newer);
});

test('reviewHighlights picks up to four live moments with photos from the week, newest first', () => {
  const m = (day: string, time: string, photoIds: string[], over: Partial<Entry> = {}) => e({ day, time, photoIds, ...over });
  const mon = m('2026-12-21', '09:00', ['p1']);
  const tueEvening = m('2026-12-22', '18:00', ['p2', 'p3']);
  const tueMorning = m('2026-12-22', '08:00', ['p4']);
  const thu = m('2026-12-24', '12:00', ['p5']);
  const sat = m('2026-12-26', '07:30', ['p6']);
  const noPhoto = m('2026-12-27', '10:00', []);
  const deleted = m('2026-12-27', '12:00', ['p7'], { deletedAt: '2026-12-27T05:00:00.000Z' });
  const review = m('2026-12-27', '13:00', ['p8'], { type: 'review' });
  expect(reviewHighlights([mon, tueEvening, tueMorning, thu, sat, noPhoto, deleted, review]))
    .toEqual([sat, thu, tueEvening, tueMorning]);
  expect(reviewHighlights([noPhoto, mon])).toEqual([mon]);
  expect(reviewHighlights([noPhoto, deleted])).toEqual([]);
});

test('reviewCommitments: on its own Sunday the review leaves out what is due that Sunday; on Monday it is overdue and in', () => {
  const c = (dueDay: string, status = 'open') =>
    e({ type: 'commitment', day: '2026-12-21', extra: { to: 'self', dueDay, status, closedOn: null } });
  const early = c('2026-12-10'), sat = c('2026-12-26'), sun = c('2026-12-27'), mon = c('2026-12-28'), kept = c('2026-12-24', 'kept');
  const all = [sun, mon, kept, sat, early];
  expect(reviewCommitments(all, '2026-12-21', '2026-12-27')).toEqual([early, sat]);
  expect(reviewCommitments(all, '2026-12-21', '2026-12-28')).toEqual([early, sat, sun]);
});

let testDb: AlmanacDB;
beforeEach(() => { testDb = new AlmanacDB('almanac-test-' + crypto.randomUUID()); });
const at = new Date('2026-12-27T02:00:00Z'); // Sunday 10:00 in Taipei

test('saveWeeklyReview writes the review, carries and releases in one transaction, one outbox row per entry', async () => {
  const mk = (text: string) => createEntry(
    { type: 'commitment', text, day: '2026-12-22', extra: { to: 'self', dueDay: '2026-12-23', status: 'open', closedOn: null } },
    new Date('2026-12-22T02:00:00Z'), testDb);
  const carry = await mk('carry me'), release = await mk('release me');
  await testDb.outbox.clear();

  const answers = { wentWell: 'a', learned: 'b', next: 'c' };
  const r = await saveWeeklyReview({ weekStart: '2026-12-21', answers, carry: [carry.id], release: [release.id] }, at, testDb);

  expect(r).toMatchObject({ type: 'review', day: '2026-12-27', text: '', extra: { period: 'week', weekStart: '2026-12-21', answers } });
  expect(r.extra).toEqual({ period: 'week', weekStart: '2026-12-21', answers });
  expect((await testDb.entries.get(carry.id))!.extra).toEqual({ to: 'self', dueDay: '2026-12-28', status: 'open', closedOn: null });
  expect((await testDb.entries.get(release.id))!.extra).toEqual({ to: 'self', dueDay: '2026-12-23', status: 'released', closedOn: '2026-12-27' });
  const rows = (await testDb.outbox.toArray()).map((o) => o.rowId).sort();
  expect(rows).toEqual([r.id, carry.id, release.id].sort());
});

test('saveWeeklyReview rolls everything back when a commitment is missing', async () => {
  await expect(saveWeeklyReview(
    { weekStart: '2026-12-21', answers: { wentWell: '', learned: '', next: '' }, carry: ['nope'], release: [] }, at, testDb,
  )).rejects.toThrow();
  expect(await testDb.entries.count()).toBe(0);
  expect(await testDb.outbox.count()).toBe(0);
});
