import { describe, expect, test } from 'vitest';
import { parseQuickAdd } from '../../src/domain/quickadd';

const T = '2027-03-10'; // a Wednesday

describe('parseQuickAdd', () => {
  test.each([
    ['slow day, good walk', { type: 'note', day: T, text: 'slow day, good walk', tags: [], people: [] }],
    ['#moment first snow', { type: 'moment', day: T, text: 'first snow' }],
    ['dinner #Moment', { type: 'moment', text: 'dinner' }],
    ['#family dinner', { type: 'note', text: '#family dinner', tags: ['family'] }],
    ['lunch with @Sam', { people: ['Sam'] }],
    ['#moment hike with @Sam yesterday', { type: 'moment', day: '2027-03-09', text: 'hike with @Sam', people: ['Sam'] }],
    ['today was great', { day: T, text: 'today was great' }],
    ['call home sun', { day: '2027-03-07', text: 'call home' }],
    ['plan the week tomorrow', { day: '2027-03-11', text: 'plan the week' }],
    ['call ! now', { type: 'note', day: T, text: 'call ! now', dueDay: null, to: null }],
    ['coffee with @Ábel', { people: ['Ábel'] }],
  ])('%s', (input, expected) => expect(parseQuickAdd(input, T)).toMatchObject(expected));

  test('month and day resolve to the most recent past date', () => {
    expect(parseQuickAdd('anniversary 3 jan', '2027-12-20')?.day).toBe('2027-01-03');
    expect(parseQuickAdd('anniversary jan 3', '2027-01-02')?.day).toBe('2026-01-03');
  });

  test('a ! line is a commitment with a forward due day', () => {
    expect(parseQuickAdd('!send trip photos to @Sam sun', '2026-12-17')).toMatchObject({
      type: 'commitment', day: '2026-12-17', dueDay: '2026-12-20', to: 'Sam', text: 'send trip photos to @Sam', people: ['Sam'],
    });
    expect(parseQuickAdd('!call mum fri', '2026-12-18')).toMatchObject({ dueDay: '2026-12-18', to: 'self', text: 'call mum' });
    expect(parseQuickAdd('!renew passport 3 jan', '2026-12-31')).toMatchObject({ dueDay: '2027-01-03', text: 'renew passport' });
    expect(parseQuickAdd('!renew passport jan 3', '2026-12-31')?.dueDay).toBe('2027-01-03');
    expect(parseQuickAdd('!pay rent tomorrow', '2026-12-17')?.dueDay).toBe('2026-12-18');
    expect(parseQuickAdd('!stretch', '2026-12-17')).toMatchObject({ dueDay: '2026-12-17', to: 'self' });
    expect(parseQuickAdd('! stretch today', '2026-12-17')).toMatchObject({ dueDay: '2026-12-17', text: 'stretch' });
    expect(parseQuickAdd('!mon', '2026-12-20')).toBeNull(); // Sunday; only a day word
    expect(parseQuickAdd('!call mon', '2026-12-20')?.dueDay).toBe('2026-12-21');
    expect(parseQuickAdd('!pay 29 feb', '2027-03-01')?.dueDay).toBe('2028-02-29');
  });

  test('yesterday is not a due day; it stays as text', () => {
    expect(parseQuickAdd('!thank Sam yesterday', '2026-12-17')).toMatchObject({
      dueDay: '2026-12-17', text: 'thank Sam yesterday',
    });
  });

  test('a lone ! saves nothing', () => {
    expect(parseQuickAdd('!', T)).toBeNull();
    expect(parseQuickAdd('!  ', T)).toBeNull();
    expect(parseQuickAdd('!tomorrow', T)).toBeNull();
  });

  test('nothing to save', () => {
    expect(parseQuickAdd('   ', T)).toBeNull();
    expect(parseQuickAdd('#moment', T)).toBeNull();
  });

  test('the same weekday as today means today', () => {
    expect(parseQuickAdd('gym Wednesday', T)).toMatchObject({ day: T, text: 'gym' });
    expect(parseQuickAdd('gym wed', T)).toMatchObject({ day: T, text: 'gym' });
  });

  test('weekday names and abbreviations, any case', () => {
    expect(parseQuickAdd('run MONDAY', T)?.day).toBe('2027-03-08');
    expect(parseQuickAdd('run Thu', T)?.day).toBe('2027-03-04');
    expect(parseQuickAdd('run saturday', T)?.day).toBe('2027-03-06');
  });

  test('impossible dates stay in the text', () => {
    expect(parseQuickAdd('invoice 31 feb', T)).toMatchObject({ day: T, text: 'invoice 31 feb' });
    expect(parseQuickAdd('invoice feb 30', T)).toMatchObject({ day: T, text: 'invoice feb 30' });
    expect(parseQuickAdd('invoice 0 jan', T)).toMatchObject({ day: T, text: 'invoice 0 jan' });
  });

  test('29 February finds the most recent leap day', () => {
    expect(parseQuickAdd('leap 29 feb', T)?.day).toBe('2024-02-29');
  });

  test('month words: full names, three letters, sept', () => {
    expect(parseQuickAdd('trip 14 September', T)?.day).toBe('2026-09-14');
    expect(parseQuickAdd('trip sept 14', T)?.day).toBe('2026-09-14');
    expect(parseQuickAdd('trip MAR 2', T)?.day).toBe('2027-03-02');
    expect(parseQuickAdd('trip 10 march', T)?.day).toBe(T);
    expect(parseQuickAdd('trip 11 march', T)?.day).toBe('2026-03-11');
  });

  test('a day word is read only from the end of the line', () => {
    expect(parseQuickAdd('yesterday was fine', T)).toMatchObject({ day: T, text: 'yesterday was fine' });
    expect(parseQuickAdd('sun 3 jan notes', T)).toMatchObject({ day: T, text: 'sun 3 jan notes' });
  });

  test('a trailing type tag is not a day word, wherever it sits', () => {
    expect(parseQuickAdd('walk yesterday #moment', T)).toMatchObject({ type: 'moment', day: '2027-03-09', text: 'walk' });
    expect(parseQuickAdd('walk #note yesterday', T)).toMatchObject({ type: 'note', day: '2027-03-09', text: 'walk' });
  });

  test('the last type token wins', () => {
    expect(parseQuickAdd('#moment #note hello', T)?.type).toBe('note');
    expect(parseQuickAdd('#note hello #MOMENT', T)?.type).toBe('moment');
  });

  test('tags: lowercased, de-duplicated, text unchanged', () => {
    const r = parseQuickAdd('#Family dinner #family #Work_1 #a-b', T);
    expect(r?.tags).toEqual(['family', 'work_1', 'a-b']);
    expect(r?.text).toBe('#Family dinner #family #Work_1 #a-b');
  });

  test('people: trailing punctuation is not part of the name, de-duplicated', () => {
    const r = parseQuickAdd('thanks @Sam, and @Ábel! @Sam? @sam.', T);
    expect(r?.people).toEqual(['Sam', 'Ábel', 'sam']);
    expect(r?.text).toBe('thanks @Sam, and @Ábel! @Sam? @sam.');
  });

  test('an email address is not a person', () => {
    expect(parseQuickAdd('write to a@b.com', T)?.people).toEqual([]);
  });

  test('spacing is kept; only gaps left by removed tokens collapse', () => {
    expect(parseQuickAdd('a  b   #moment   c  yesterday', T)?.text).toBe('a  b c');
    expect(parseQuickAdd('  #moment   hello  world  ', T)?.text).toBe('hello  world');
  });

  test('only a day word: null', () => {
    expect(parseQuickAdd('yesterday', T)).toBeNull();
    expect(parseQuickAdd('#note 3 jan', T)).toBeNull();
  });

  test('a day word plus a tag still saves', () => {
    expect(parseQuickAdd('#idea yesterday', T)).toMatchObject({ text: '#idea', tags: ['idea'], day: '2027-03-09' });
  });

  test.each(['constructor', 'toString', '__proto__', 'valueOf', 'hasOwnProperty'])(
    'a line ending in the object key %s is left alone',
    (word) => {
      expect(parseQuickAdd(`refactor the ${word}`, T)).toMatchObject({ day: T, text: `refactor the ${word}` });
      expect(parseQuickAdd(`3 ${word}`, T)).toMatchObject({ day: T, text: `3 ${word}` });
      expect(parseQuickAdd(`${word} 3`, T)).toMatchObject({ day: T, text: `${word} 3` });
    },
  );

  test('#moment with punctuation is a tag, not a type token', () => {
    expect(parseQuickAdd('#moment, hello', T)).toMatchObject({ type: 'note', text: '#moment, hello', tags: ['moment'] });
  });
});
