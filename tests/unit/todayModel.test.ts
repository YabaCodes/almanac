import { weeklyProgress } from '../../src/domain/weeklyProgress';
import { dayFraction } from '../../src/domain/scoring';
import { describe, expect, test } from 'vitest';
import {
  nextMilestone, percent, readiness, stepsHabit, streakHabits, todayModel, trailOf, waterHabit, type TodayInput,
} from '../../src/domain/todayModel';
import type { Entry, Habit, HabitKind, HabitSchedule, Plan, ScheduleRule } from '../../src/domain/types';

const TODAY = '2027-01-05'; // a Tuesday
// 14:00 in Taipei (the tests' zone) on 5 January.
const NOON = new Date('2027-01-05T06:00:00Z');

const habit = (id: string, sort: number, over: Partial<Habit> = {}): Habit => ({
  id, name: id, icon: 'sun', color: null, kind: 'done', target: null, unit: null, sort,
  archivedAt: null, createdAt: '', updatedAt: '', deletedAt: null, ...over,
});
const counter = (id: string, sort: number, target: number, unit: string | null = null, kind: HabitKind = 'count') =>
  habit(id, sort, { kind, target, unit });
const sched = (habitId: string, rule: ScheduleRule = { type: 'daily' }, from = '2026-12-01'): HabitSchedule => ({
  id: `s-${habitId}-${from}`, habitId, effectiveFrom: from, rule, createdAt: '', updatedAt: '', deletedAt: null,
});
let n = 0;
const entry = (over: Partial<Entry>): Entry => ({
  id: `e${n++}`, type: 'note', day: TODAY, time: '08:00', tz: 'Asia/Taipei', text: '', tags: [], people: [],
  place: null, photoIds: [], goalIds: [], habitId: null, value: null, extra: {},
  createdAt: '2027-01-01T00:00:00.000Z', updatedAt: '2027-01-01T00:00:00.000Z', deletedAt: null, ...over,
});
const check = (habitId: string, value: number, day = TODAY) => entry({ type: 'habit_check', habitId, value, day });
const checkin = (day = TODAY) => entry({ type: 'review', day, extra: { period: 'day', mood: 4, energy: 3 } });
const plan = (kind: Plan['kind'], title: string, data: Record<string, unknown>, over: Partial<Plan> = {}): Plan => ({
  id: `p${n++}`, kind, title, data, sort: 1, archivedAt: null, createdAt: '', updatedAt: '', deletedAt: null, ...over,
});
const block = (title: string, time: string, habitIds: string[] = [], extra: Partial<{ checkin: boolean; note: string }> = {}) =>
  plan('rhythm', title, { time, note: extra.note ?? '', habitIds, checkin: extra.checkin ?? false });
const trip = (text: string, startDay: string, endDay: string, over: Partial<Entry> = {}) =>
  entry({ type: 'trip', text, day: startDay, extra: { startDay, endDay, countries: [] }, ...over });

function input(over: Partial<TodayInput> = {}): TodayInput {
  return { today: TODAY, now: NOON, habits: [], schedules: [], entries: [], plans: [], trips: [], ...over };
}
/** Four daily done-kind habits a–d. */
const four = { habits: ['a', 'b', 'c', 'd'].map((id, i) => habit(id, i + 1)), schedules: ['a', 'b', 'c', 'd'].map((id) => sched(id)) };

describe('todayModel: the empty day', () => {
  test('no habits at all: a fresh start, no 0%, no next, nothing in the curve', () => {
    const m = todayModel(input());
    expect(m).toMatchObject({
      fraction: null, logged: false, done: 0, total: 0, headline: 'Fresh start.', emphasis: 'Nothing logged yet.', sentence: '',
      next: null, rhythm: [], nextTrip: null, savings: null,
    });
    expect(m.curve.week).toEqual([null, null, null, null, null, null, null]);
    expect(m.curve.month).toHaveLength(30);
    expect(m.curve.month.every((v) => v === null)).toBe(true);
    expect(m.curve.weekAvg).toBeNull();
  });

  test('habits but nothing logged yet: still a fresh start (never "momentum"), and the next habit is named', () => {
    const m = todayModel(input(four));
    expect(m).toMatchObject({ fraction: 0, logged: false, done: 0, total: 4, headline: 'Fresh start.', emphasis: 'Nothing logged yet.' });
    expect(m.sentence).toBe('Next: a.');
    expect(m.next).toEqual({ label: 'a', habitId: 'a' });
    expect(m.curve.week[6]).toBeNull(); // today has no point until something is logged
  });

  test('a check on a habit that does not count today is not "logged"', () => {
    const habits = [habit('a', 1), habit('gym', 2)];
    const schedules = [sched('a'), sched('gym', { type: 'weekdays', days: [1] })]; // Gym on Mondays; today is a Tuesday
    expect(todayModel(input({ habits, schedules, entries: [check('gym', 1)] })).logged).toBe(false);
  });

  test('a habit made today has no schedule before today: earlier days stay empty, not 0%', () => {
    const m = todayModel(input({ habits: [habit('a', 1)], schedules: [sched('a', { type: 'daily' }, TODAY)], entries: [check('a', 1)] }));
    expect(m.curve.week).toEqual([null, null, null, null, null, null, 1]);
    expect(m.curve.weekAvg).toBe(1);
  });
});

describe('todayModel: the headline bands', () => {
  test.each([
    [1, 'Warming up.', 'Readiness is 25%.'],
    [2, 'Steady momentum.', 'Readiness is 50%.'],
    [3, 'Steady momentum.', 'Readiness is 75%.'],
    [4, 'Day complete.', 'Readiness is 100%.'],
  ])('%i of 4 done', (k, headline, emphasis) => {
    const entries = ['a', 'b', 'c', 'd'].slice(0, k).map((id) => check(id, 1));
    const m = todayModel(input({ ...four, entries }));
    expect(m).toMatchObject({ done: k, total: 4, headline, emphasis, fraction: k / 4, logged: true });
  });

  test('the band edges: 40% is steady momentum, 80% is almost there', () => {
    const five = { habits: ['a', 'b', 'c', 'd', 'e'].map((id, i) => habit(id, i)), schedules: ['a', 'b', 'c', 'd', 'e'].map((id) => sched(id)) };
    expect(todayModel(input({ ...five, entries: [check('a', 1), check('b', 1)] })).headline).toBe('Steady momentum.');
    expect(todayModel(input({ ...five, entries: ['a', 'b', 'c', 'd'].map((id) => check(id, 1)) })).headline).toBe('Almost there.');
    expect(todayModel(input({ ...five, entries: [check('a', 1)] })).headline).toBe('Warming up.'); // 20%
  });

  test('only a slip logged: something is logged, so it is warming up at 0%', () => {
    const m = todayModel(input({ habits: [habit('s', 1, { kind: 'streak' })], schedules: [sched('s')], entries: [check('s', 0)] }));
    expect(m).toMatchObject({ fraction: 0, logged: true, headline: 'Warming up.', emphasis: 'Readiness is 0%.', done: 0, total: 1 });
  });
});

describe('todayModel: readiness counts partial counters', () => {
  test('half a counter is half a habit in the fraction, but not done in the count', () => {
    const habits = [habit('read', 1), counter('water', 2, 8, 'cups')];
    const m = todayModel(input({ habits, schedules: [sched('read'), sched('water')], entries: [check('read', 1), check('water', 4)] }));
    expect(m.fraction).toBe(0.75);
    expect([m.done, m.total]).toEqual([1, 2]);
    expect(m.emphasis).toBe('Readiness is 75%.');
  });

  test('a counter above its target counts as one whole habit, never more', () => {
    const m = todayModel(input({ habits: [counter('water', 1, 8, 'cups')], schedules: [sched('water')], entries: [check('water', 11)] }));
    expect(m.fraction).toBe(1);
  });

  test('a weekly habit counts only when done that day, as in the tile', () => {
    const habits = [habit('a', 1), habit('swim', 2)];
    const schedules = [sched('a'), sched('swim', { type: 'perWeek', times: 3 })];
    expect(readiness(TODAY, habits, schedules, [check('a', 1)])).toEqual({ fraction: 1, done: 1, total: 1, logged: 1 });
    expect(readiness(TODAY, habits, schedules, [check('swim', 1)])).toEqual({ fraction: 0.5, done: 1, total: 2, logged: 1 });
  });

  test('percent rounds down, so 99.5% never reads as a finished day', () => {
    expect(percent(0.995)).toBe(99);
    expect(percent(0.29)).toBe(29);
    expect(percent(2 / 3)).toBe(66);
    expect(percent(1)).toBe(100);
  });
});

describe('todayModel: the sentence and next', () => {
  test('up to two done names are banked, then the first open habit is next', () => {
    const habits = ['Read', 'Walk', 'Stretch', 'Journal'].map((id, i) => habit(id, i + 1));
    const schedules = habits.map((h) => sched(h.id));
    const entries = [check('Read', 1), check('Walk', 1), check('Stretch', 1)];
    const m = todayModel(input({ habits, schedules, entries }));
    expect(m.sentence).toBe('Read & Walk banked. Next: Journal.');
    expect(m.next).toEqual({ label: 'Journal', habitId: 'Journal' });
  });

  test('one done and nothing open: just the banked part', () => {
    const m = todayModel(input({ habits: [habit('Read', 1)], schedules: [sched('Read')], entries: [check('Read', 1)] }));
    expect(m.sentence).toBe('Read banked.');
    expect(m.next).toBeNull();
  });

  test('next is the first open rhythm block (in time order) before any open habit', () => {
    const habits = [habit('Read', 1), habit('Walk', 2), habit('Gym', 3)];
    const schedules = habits.map((h) => sched(h.id));
    const plans = [
      block('Evening', '18:00', ['Gym']),
      block('Morning', '06:30', ['Read']),
      block('Midday', '12:00', ['Walk']),
    ];
    const m = todayModel(input({ habits, schedules, plans, entries: [check('Read', 1)] }));
    expect(m.rhythm.map((r) => [r.plan.title, r.done, r.next])).toEqual([
      ['Morning', true, false], ['Midday', false, true], ['Evening', false, false],
    ]);
    expect(m.next).toEqual({ label: 'Midday', habitId: 'Walk' });
    expect(m.sentence).toBe('Read banked. Next: Midday.');
  });

  test('a check-in block is done only once the check-in is saved', () => {
    const plans = [block('Wind down', '21:30', [], { checkin: true })];
    const open = todayModel(input({ ...four, plans }));
    expect(open.rhythm[0]).toMatchObject({ done: false, next: true });
    expect(open.next).toEqual({ label: 'Wind down', habitId: null });
    const done = todayModel(input({ ...four, plans, entries: [checkin()] }));
    expect(done.rhythm[0]).toMatchObject({ done: true, next: false });
    expect(done.next).toEqual({ label: 'a', habitId: 'a' });
  });

  test('a block with nothing to tick is done once its time has passed; late-night blocks sort last', () => {
    const plans = [block('Late read', '00:30'), block('Focus', '09:30'), block('Dinner', '19:00')];
    const m = todayModel(input({ plans })); // 14:00
    expect(m.rhythm.map((r) => [r.plan.title, r.done, r.next])).toEqual([
      ['Focus', true, false], ['Dinner', false, true], ['Late read', false, false],
    ]);
    // 01:00 on 6 January is still 5 January by the 04:00 rollover: every block but none after 01:00 has passed.
    const late = todayModel(input({ plans, now: new Date('2027-01-05T17:00:00Z') }));
    expect(late.rhythm.map((r) => r.done)).toEqual([true, true, true]);
  });

  test('linked habits not due today do not hold a block open; archived and other plans are ignored', () => {
    const habits = [habit('Gym', 1), habit('Read', 2)];
    const schedules = [sched('Gym', { type: 'weekdays', days: [1, 3, 5] }), sched('Read')]; // Gym not on Tuesdays
    const plans = [
      block('Gym time', '06:00', ['Gym'], { checkin: false }),
      block('Old', '05:00', ['Read'], {}),
      plan('money', 'Fund', { target: 100, currency: 'USD', step: 10, saved: 0 }),
    ];
    plans[1].archivedAt = '2027-01-01T00:00:00.000Z';
    const m = todayModel(input({ habits, schedules, plans }));
    expect(m.rhythm.map((r) => r.plan.title)).toEqual(['Gym time']);
    expect(m.rhythm[0].done).toBe(true); // nothing due, 06:00 has passed at 14:00
    expect(m.next).toEqual({ label: 'Read', habitId: 'Read' });
  });
});

describe('todayModel: the consistency curve', () => {
  test('the week runs the seven days ending today, across the new year, partial counters included', () => {
    const habits = [habit('a', 1), counter('w', 2, 8, 'cups')];
    const schedules = [sched('a', { type: 'daily' }, '2026-12-30'), sched('w', { type: 'daily' }, '2026-12-30')];
    const entries = [
      check('a', 1, '2026-12-30'), check('w', 8, '2026-12-30'), // 1
      check('a', 1, '2026-12-31'), // 0.5
      // 1 January: nothing logged: 0
      check('w', 2, '2027-01-02'), // 0.125
      check('a', 1, '2027-01-03'), check('w', 4, '2027-01-03'), // 0.75
      check('a', 1, '2027-01-04'), check('w', 9, '2027-01-04'), // 1
      check('w', 6, TODAY), // 0.375
    ];
    const m = todayModel(input({ habits, schedules, entries }));
    expect(m.curve.week).toEqual([1, 0.5, 0, 0.125, 0.75, 1, 0.375]);
    expect(m.curve.weekAvg).toBeCloseTo((1 + 0.5 + 0 + 0.125 + 0.75 + 1 + 0.375) / 7);
    expect(m.curve.month).toHaveLength(30);
    expect(m.curve.month.slice(-7)).toEqual(m.curve.week);
    expect(m.curve.month.slice(0, 23).every((v) => v === null)).toBe(true); // before 30 December: no schedule
  });

  test('the average leaves out days with nothing scheduled', () => {
    const habits = [habit('a', 1)];
    const schedules = [sched('a', { type: 'weekdays', days: [1] })]; // Mondays only: 4 January
    const m = todayModel(input({ habits, schedules, entries: [check('a', 1, '2027-01-04')] }));
    expect(m.curve.week).toEqual([null, null, null, null, null, 1, null]);
    expect(m.curve.weekAvg).toBe(1);
  });

  test('an archived habit still counts on the days before its archive day', () => {
    const habits = [habit('a', 1, { archivedAt: '2027-01-05T01:00:00.000Z' })];
    const schedules = [sched('a'), sched('a', { type: 'none' }, TODAY)];
    const m = todayModel(input({ habits, schedules, entries: [check('a', 1, '2027-01-04')] }));
    expect(m.curve.week.slice(5)).toEqual([1, null]);
    expect(m.total).toBe(0);
  });
});

describe('todayModel: year, next trip and savings', () => {
  test('the share of the year', () => {
    expect(todayModel(input()).yearPct).toBeCloseTo((5 / 365) * 100);
    expect(todayModel(input({ today: '2027-12-31', now: new Date('2027-12-31T06:00:00Z') })).yearPct).toBe(100);
  });

  test('the next trip is the earliest one starting today or later, counted in days', () => {
    const trips = [
      trip('Past', '2026-12-20', '2026-12-24'),
      trip('Ongoing', '2027-01-03', '2027-01-08'),
      trip('Later', '2027-03-01', '2027-03-10'),
      trip('Soon', '2027-01-28', '2027-02-02'),
      trip('Broken', '2027-01-10', '2027-01-09'),
      trip('Gone', '2027-01-07', '2027-01-09', { deletedAt: '2027-01-01T00:00:00.000Z' }),
    ];
    expect(todayModel(input({ trips })).nextTrip).toEqual({ title: 'Soon', startDay: '2027-01-28', daysAway: 23 });
    expect(todayModel(input({ trips: [trip('Now', TODAY, TODAY)] })).nextTrip).toEqual({ title: 'Now', startDay: TODAY, daysAway: 0 });
    expect(todayModel(input({ trips: [trip('Past', '2026-12-20', '2026-12-24')] })).nextTrip).toBeNull();
  });

  test('savings: the first live money goal by sort, else null', () => {
    const money = (title: string, sort: number, over: Partial<Plan> = {}) =>
      plan('money', title, { target: 1000, currency: 'USD', step: 50, saved: 0 }, { sort, ...over });
    expect(todayModel(input({ plans: [block('B', '07:00')] })).savings).toBeNull();
    const plans = [money('Second', 2), money('Archived', 0, { archivedAt: '2027-01-01T00:00:00.000Z' }), money('First', 1)];
    expect(todayModel(input({ plans })).savings?.title).toBe('First');
  });
});

describe('the cards’ habits', () => {
  const habits = [
    habit('old-water', 0, { kind: 'count', target: 8, unit: 'cups', archivedAt: '2026-12-01T00:00:00.000Z' }),
    counter('minutes-cups', 1, 8, 'cups', 'minutes'),
    counter('Water', 2, 8, ' Cups '),
    counter('Water 2', 3, 10, 'cups'),
    counter('Steps', 4, 8000, 'steps'),
    habit('No sugar', 5, { kind: 'streak' }),
    habit('No phone', 6, { kind: 'streak', archivedAt: '2026-12-01T00:00:00.000Z' }),
  ];
  test('water is the first active count habit in cups; steps the first in steps; absent is null', () => {
    expect(waterHabit(habits)?.id).toBe('Water');
    expect(stepsHabit(habits)?.id).toBe('Steps');
    expect(waterHabit([habit('a', 1)])).toBeNull();
    expect(stepsHabit([])).toBeNull();
  });
  test('every active streak habit', () => {
    expect(streakHabits(habits).map((h) => h.id)).toEqual(['No sugar']);
  });
  test('a trail is the seven days ending today, oldest first', () => {
    const h = habit('Read', 1);
    const checks = [check('Read', 1, '2026-12-30'), check('Read', 1, '2027-01-02'), check('Read', 1, '2027-01-04'), check('Read', 1, TODAY)];
    expect(trailOf(h, checks, TODAY)).toEqual([true, false, false, true, false, true, true]);
  });
  test('the next streak milestone', () => {
    expect([0, 1, 6, 7, 13, 29, 30, 364, 365, 400].map(nextMilestone)).toEqual([7, 7, 7, 14, 14, 30, 60, 365, 730, 730]);
  });
});

test('an essential schedule only affects its own dates and lets rest days stay empty', () => {
  const habits = [habit('a',1),counter('b',2,5)];
  const schedules = [sched('b'),sched('a',{type:'weekdays',days:[2],essential:true},TODAY)];
  expect(readiness('2027-01-04',habits,schedules,[]).total).toBe(1);
  expect(readiness(TODAY,habits,schedules,[check('b',5)]).fraction).toBe(0);
  expect(readiness(TODAY,habits,schedules,[check('a',1)]).fraction).toBe(1);
  expect(readiness('2027-01-06',habits,schedules,[]).fraction).toBeNull();
});

test('rhythm blocks respect weekday and year filters', () => {
  const plans = [block('Daily','07:00'), ...[[2027,2],[2026,2],[2027,3]].map(([year,day]) =>
    plan('rhythm',year+'-'+day,{time:'08:00',note:'',checkin:false,habitIds:[],days:[day],year}))];
  expect(todayModel(input({plans})).rhythm.map(item=>item.plan.title)).toEqual(['Daily','2027-2']);
});

describe('weekly targets', () => {
  const activity = habit('activity', 2);
  const rules = [sched('activity', {type:'perWeek', times:5, minimum:4}, '2027-01-01')];
  const logs = ['03','04','05','05','06','07','08'].map(d=>check('activity',1,'2027-01-'+d));

  test('counts distinct local days, rolls over on Monday and skips future or deleted logs', () => {
    expect(weeklyProgress(activity,rules,logs,'2027-01-03')).toMatchObject({count:1,status:'Opening week'});
    expect(weeklyProgress(activity,rules,logs,'2027-01-07')).toMatchObject({count:4,status:'Minimum met'});
    expect(weeklyProgress(activity,rules,logs,'2027-01-08')).toMatchObject({count:5,status:'Target met'});
    expect(weeklyProgress(activity,rules,[...logs.slice(0,-1),{...logs[6],deletedAt:TODAY}],'2027-01-08')?.count).toBe(4);
    expect(weeklyProgress(activity,rules,logs,'2027-01-11')?.count).toBe(0);
  });
  test('a weekly minimum never changes a daily score', () => {
    for (const essential of [false,true]) {
      const schedules=[sched('a',{type:'daily',essential}),...rules];
      const habits=[habit('a',1),activity];
      expect(readiness(TODAY,habits,schedules,logs)).toMatchObject({done:0,total:1,fraction:0});
      expect(dayFraction(TODAY,habits,schedules,logs)).toBe(0);
      expect(dayFraction(TODAY,habits,schedules,[...logs,check('a',1)])).toBe(1);
    }
  });
});

test('a linked weekday habit drives its block independently of essential progress', () => {
  const habits = [habit('a',1),habit('b',2)];
  const schedules = [sched('a',{type:'daily',essential:true}),
    sched('b',{type:'weekdays',days:[1,2,3,4,5],goalId:'one'},'2027-01-01')];
  const plans = [block('Start','07:00',['b'])];
  plans[0].data.days = [1,2,3,4,5];
  const before = todayModel(input({habits,schedules,plans}));
  expect(before.rhythm[0].done).toBe(false);
  const entries=[check('b',1)];
  const after = todayModel(input({habits,schedules,plans,entries}));
  expect(after.rhythm[0].done).toBe(true);
  expect([after.total,after.done]).toEqual([1,0]);
  expect(weeklyProgress(habits[1],schedules,entries,TODAY)).toMatchObject({count:1,target:5,goalId:'one'});
  expect(weeklyProgress(habits[1],schedules,[],'2027-01-01')?.target).toBe(1);
  expect(todayModel(input({today:'2027-01-09',habits,schedules,plans})).rhythm).toEqual([]);
});
