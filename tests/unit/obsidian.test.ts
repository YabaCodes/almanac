import { expect, test } from 'vitest';
import { dailyNote, snakeCase } from '../../src/domain/obsidian';
import type { Entry, Habit } from '../../src/domain/types';

const T = '2027-01-05T00:00:00.000Z';
const habit = (id: string, name: string, kind: Habit['kind'], target: number | null, sort: number, over: Partial<Habit> = {}): Habit => ({
  id, name, icon: 'leaf', color: null, kind, target, unit: null, sort, archivedAt: null, createdAt: T, updatedAt: T, deletedAt: null, ...over,
});
let n = 0;
const entry = (over: Partial<Entry>): Entry => ({
  id: `e${n++}`, type: 'note', day: '2027-01-05', time: null, tz: 'Asia/Taipei', text: '', tags: [], people: [], place: null,
  photoIds: [], goalIds: [], habitId: null, value: null, extra: {}, createdAt: T, updatedAt: T, deletedAt: null, ...over,
});
const check = (habitId: string, value: number, kind: string, target: number | null) =>
  entry({ type: 'habit_check', habitId, value, extra: { kind, target } });

const habits = [
  habit('h1', 'Read', 'done', null, 1),
  habit('h2', 'Water', 'count', 8, 2),
  habit('h3', 'No sugar', 'streak', null, 3),
  habit('h4', 'Old one', 'done', null, 4, { archivedAt: T }),
];
const entries = [
  check('h1', 1, 'done', null), check('h2', 6, 'count', 8), check('h3', 0, 'streak', null),
  entry({ text: 'Walk by the river', time: '18:00' }),
  entry({ type: 'moment', text: 'Coffee with a friend', time: '09:30' }),
  entry({ text: 'Quiet day', extra: { dayLine: true } }),
  entry({ text: 'another day', day: '2027-01-04' }),
  entry({ text: 'deleted', deletedAt: T }),
];

test('a full day', () => {
  expect(dailyNote({ day: '2027-01-05', habits, entries, checkin: { mood: 4, energy: 3 } })).toBe([
    '---', 'type: daily', 'date: 2027-01-05', 'mood: 4', 'energy: 3', 'read: true', 'water: 6', 'no_sugar: false',
    'highlight: "Quiet day"', 'tags: [daily, y2027]', '---', '', '# 2027-01-05', '', '## Moment of the Day', '', 'Quiet day', '',
    '## Logged Entries', '', '- Coffee with a friend', '- Walk by the river', '',
  ].join('\n'));
});

test('no check-in leaves mood and energy out; an empty day is still a valid note', () => {
  expect(dailyNote({ day: '2027-01-05', habits: [habits[0]], entries: [], checkin: null })).toBe([
    '---', 'type: daily', 'date: 2027-01-05', 'read: false', 'highlight: ""', 'tags: [daily, y2027]', '---', '', '# 2027-01-05', '',
    '## Moment of the Day', '', '## Logged Entries', '', '',
  ].join('\n'));
});

test('quotes and backslashes in the day line are escaped in the front matter', () => {
  const out = dailyNote({
    day: '2027-01-05', habits: [], checkin: null,
    entries: [entry({ text: 'She said "hi" \\ bye', extra: { dayLine: true } })],
  });
  expect(out).toContain('highlight: "She said \\"hi\\" \\\\ bye"');
  expect(out).toContain('\n\nShe said "hi" \\ bye\n');
});

test('habit keys are snake_case and never collide', () => {
  expect(snakeCase('No  Sugar!')).toBe('no_sugar');
  expect(snakeCase('!!')).toBe('habit');
  const out = dailyNote({
    day: '2027-01-05', checkin: null, entries: [],
    habits: [habit('a', 'Walk', 'done', null, 1), habit('b', 'walk', 'done', null, 2), habit('c', 'Date', 'done', null, 3)],
  });
  expect(out).toContain('walk: false\nwalk_2: false\ndate_2: false');
});

test('keys keep letters and digits of any script; ß becomes ss; Latin accents drop', () => {
  expect(snakeCase('喝水')).toBe('喝水');
  expect(snakeCase('學中文 2')).toBe('學中文_2');
  expect(snakeCase('ውሃ መጠጣት')).toBe('ውሃ_መጠጣት');
  expect(snakeCase('Straße')).toBe('strasse');
  expect(snakeCase('Crème brûlée')).toBe('creme_brulee');
  expect(snakeCase('한국어 공부')).toBe('한국어_공부');
  const out = dailyNote({
    day: '2027-01-05', checkin: null, entries: [],
    habits: [habit('a', '喝水', 'done', null, 1), habit('b', 'ጸሎት', 'done', null, 2), habit('c', '學中文', 'done', null, 3)],
  });
  expect(out).toContain('喝水: false\nጸሎት: false\n學中文: false');
});
