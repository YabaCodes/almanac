// An invented account for the workspace's browser tests.
//
// Nobody's plan: the person, the goals, the trips, the training programme
// and every amount here are made up for the tests. It has the shape the app
// expects of an account (the plan it is built from, and the state it saves),
// and nothing else in common with a real one. Never replace it with a copy
// of a real account.

type Any = Record<string, any>;
const uid = (p: string, n: number) => `${p}_${String(n).padStart(3, '0')}`;

export const OWNER = '7e57acc0-0000-4000-8000-00000000e2e0';
export const YEAR = 2027;
// The tests' "now": a Wednesday morning, mid-March.
export const NOW = '2027-03-17T07:10:00+08:00';
export const TODAY = '2027-03-17';

export function makeBlueprint(): Any {
  let n = 0;
  const plan = (kind: string, title: string, data: Any) => ({ id: uid('plan', ++n), kind, sort: n, title, data: { year: YEAR, ...data } });
  const steps = (...titles: string[]) => titles.map((title) => ({ id: uid('ms', ++n), done: false, title }));
  const note = 'Small steps, most weeks. Look again each quarter and change the next actions if life has moved.';
  const plans = [
    plan('intention', 'A steadier year', {
      companion: {
        hints: {}, weekly: {}, prompts: {}, forecast: {}, workout: '',
        reading: { id: 'sample', days: Array.from({ length: 365 }, (_, i) => `Reading ${i + 1} · part ${1 + (i % 4)} of the sample plan`) },
      },
    }),
    plan('pillar', 'Quiet & reflection', { subtitle: 'Begin and end the day unhurried.', milestones: steps('Finish the first quarter of readings', 'Reach the halfway mark', 'Finish the plan') }),
    plan('pillar', 'Money with margin', { subtitle: 'Spend on purpose and keep a cushion.', milestones: steps('Reach 50,000 saved', 'Reach 100,000 saved', 'Finish at 150,000') }),
    plan('pillar', 'A stronger body', { subtitle: 'Train three days a week and sleep enough.', milestones: steps('Train for four weeks running', 'Retest strength at midyear') }),
    plan('pillar', 'Work worth doing', { subtitle: 'Learn one new skill properly.', milestones: steps('Finish the course', 'Ship a small project') }),
    plan('pillar', 'People first', { subtitle: 'Time with family, planned ahead.', milestones: steps('Plan the summer visit', 'Host the autumn dinner') }),
    plan('pillar', 'Places to see', { subtitle: 'Three trips, booked early.', milestones: steps('Lisbon', 'Nairobi', 'Vancouver') }),
    ...[
      ['Finish the reading plan', 'Reflection', String(YEAR)], ['Deadlift my bodyweight', 'Health', String(YEAR)], ['Hold a conversation in Spanish', 'Language', String(YEAR)],
      ['Complete a data course', 'Work', 'Q2'], ['Lead one project end to end', 'Work', String(YEAR)], ['Publish a small tool', 'Work', 'Q4'],
      ['Read eight novels', 'Learning', String(YEAR)], ['Visit three countries', 'Travel', String(YEAR)], ['Host family for a week', 'Family', 'Q3'], ['Plant a balcony garden', 'Home', 'Q2'],
    ].map(([title, area, quarter]) => plan('progress', title, { area, quarter, percent: 0, habitId: '', note })),
    plan('money', 'Rainy-day fund', { step: 1000, saved: 0, target: 150000, currency: 'TWD' }),
    ...['Family support, monthly', 'Club dues, monthly', 'Set aside a tenth of income', 'Pass on what was set aside'].map((t) => plan('obligation', t, { area: 'Family', every: 1, checks: {}, dueAtEnd: false })),
    ...[
      ['Lisbon, Portugal', 'February · one week'], ['Nairobi, Kenya', 'April · ten days'], ['Vancouver, Canada', 'August · two weeks'], ['Family visit', 'October · at home'],
    ].map(([t, window]) => plan('destination', t, { window, detail: 'Book early and keep to the trip budget.' })),
    ...([
      ['Morning prayer', '06:00', null, 'A quiet start.'], ['Morning movement', '06:20', [1, 3, 5], 'Gym is ten minutes away.'],
      ['Cook breakfast', '07:30', [1, 2, 3, 4, 5], 'Eat before leaving.'], ['Bible reading', '07:50', null, 'Twenty minutes.'],
      ['Work & commute', '08:30', [1, 2, 3, 4, 5], 'Office 09:00–18:00.'], ['Dinner', '19:00', null, 'Away from screens.'],
      ['Career study', '20:00', [2, 4], 'One focused hour.'], ['Wind down', '21:15', null, 'Evening prayer, phone away.'], ['Lights out', '22:00', null, 'Seven to eight hours.'],
    ] as Array<[string, string, number[] | null, string]>).map(([t, time, days, text]) => plan('rhythm', t, { time, note: text, checkin: false, habitIds: [], ...(days ? { days } : {}) })),
  ];
  const muscles = [
    ['chest', 'Chest', 'front'], ['lats', 'Lats', 'back'], ['upper_back', 'Upper Back', 'back'], ['traps', 'Traps', 'back'], ['lower_back', 'Lower Back', 'back'],
    ['front_delts', 'Front Delts', 'front'], ['side_delts', 'Side Delts', 'both'], ['rear_delts', 'Rear Delts', 'back'], ['biceps', 'Biceps', 'front'], ['triceps', 'Triceps', 'back'],
    ['forearms', 'Forearms', 'both'], ['quads', 'Quads', 'front'], ['hamstrings', 'Hamstrings', 'back'], ['glutes', 'Glutes', 'back'], ['adductors', 'Adductors', 'front'],
    ['calves', 'Calves', 'both'], ['abs', 'Abs', 'front'], ['obliques', 'Obliques', 'front'],
  ].map(([id, name, region]) => ({ id, name, region }));
  return { name: 'Sam Rivera', initials: 'SR', plans, habits: [], muscles };
}

const EXERCISES = ([
  ['squat', 'Goblet Squat', 'quads', ['glutes'], 'Dumbbell', 'weight_reps', 2, 120, 8, 12],
  ['deadlift', 'Trap-Bar Deadlift', 'hamstrings', ['glutes', 'lower_back'], 'Barbell', 'weight_reps', 2.5, 180, 4, 6],
  ['bench', 'Dumbbell Bench Press', 'chest', ['triceps', 'front_delts'], 'Dumbbell', 'weight_reps', 2, 150, 6, 10],
  ['row', 'Seated Cable Row', 'upper_back', ['lats', 'biceps'], 'Cable', 'weight_reps', 2.5, 120, 8, 12],
  ['press', 'Overhead Press', 'front_delts', ['triceps'], 'Barbell', 'weight_reps', 2.5, 150, 5, 8],
  ['pulldown', 'Lat Pulldown', 'lats', ['biceps'], 'Cable', 'weight_reps', 2.5, 120, 8, 12],
  ['lunge', 'Split Squat', 'quads', ['glutes', 'hamstrings'], 'Dumbbell', 'weight_reps', 1, 90, 8, 12],
  ['curl', 'Dumbbell Curl', 'biceps', ['forearms'], 'Dumbbell', 'weight_reps', 1, 75, 10, 15],
  ['plank', 'Front Plank', 'abs', ['obliques'], 'Bodyweight', 'duration', 0, 60, 30, 60],
  ['legraise', 'Hanging Knee Raise', 'abs', [], 'Bodyweight', 'reps_only', 0, 60, 8, 15],
] as Array<[string, string, string, string[], string, string, number, number, number, number]>).map(
  ([id, name, primaryMuscle, secondaryMuscles, equipment, trackingType, incrementKg, defaultRest, defaultMin, defaultMax]) => ({
    id, name, focus: 'Steady tempo, full range', notes: '', builtIn: true, archived: false, createdAt: 1790000000000,
    equipment, defaultMax, defaultMin, defaultRest, incrementKg, trackingType, primaryMuscle, secondaryMuscles,
  }),
);
const programDay = (weekday: number, name: string, items: Array<[string, number]>) => ({
  id: 'day_' + weekday, weekday, name,
  items: items.map(([exerciseId, sets], j) => {
    const e = EXERCISES.find((x) => x.id === exerciseId)!;
    return { id: `pi_${exerciseId}_${weekday}`, exerciseId, sets, min: e.defaultMin, max: e.defaultMax, rest: e.defaultRest, notes: '', rirMax: 2, rirMin: 1, priority: j < 2 ? 'A' : 'B', supersetGroup: '' };
  }),
});
// Category ids are the ones the app's own budget rules name; the names and
// amounts are invented.
const CATEGORIES = ([
  ['tithe-cat', 'Giving', 1, 'Giving', 'percentage', 10], ['rent', 'Rent', 10, 'Fixed', 'fixed', 12000], ['sim', 'Phone', 13, 'Fixed', 'fixed', 400], ['wifi', 'Internet', 14, 'Fixed', 'fixed', 700],
  ['gym', 'Gym', 15, 'Fixed', 'fixed', 900], ['food', 'Food', 30, 'Flexible', 'cap', 6000], ['dating-social', 'Social', 31, 'Flexible', 'cap', 2000], ['transport', 'Transport', 32, 'Flexible', 'cap', 1000],
  ['gas', 'Gas', 33, 'Flexible', 'fixed', 0], ['water', 'Water', 34, 'Flexible', 'fixed', 0], ['household', 'Household', 34.5, 'Flexible', 'cap', 800], ['misc', 'Miscellaneous', 35, 'Flexible', 'cap', 1000],
  ['project-shortfall', 'Project Shortfall', 36, 'Special Project', 'expense_only', 0, { hiddenFromManualEntry: true }], ['operating-buffer', 'Operating Buffer', 60, 'Buffer', 'buffer', 1500],
  ['electricity-bill', 'Electricity', 70, 'Reserved Expense', 'fixed', 0], ['travel-expense', 'Travel Expense', 71, 'Reserved Expense', 'expense_only', 0], ['equipment-purchase', 'Equipment Purchase', 72, 'Reserved Expense', 'expense_only', 0],
  ['sister', 'Family support', 100, 'Fixed', 'fixed', 3000], ['holder', 'Club dues', 101, 'Fixed', 'fixed', 500], ['ai', 'Software', 102, 'Fixed', 'fixed', 300], ['cloud', 'Cloud storage', 103, 'Fixed', 'fixed', 60],
  ['personal', 'Haircuts', 104, 'Flexible', 'cap', 400], ['skin', 'Toiletries', 105, 'Flexible', 'cap', 300], ['clothing', 'Clothing', 106, 'Flexible', 'cap', 500], ['gifts', 'Gifts', 107, 'Flexible', 'cap', 400],
  ['supplements', 'Supplements', 108, 'Flexible', 'cap', 0], ['cert', 'Course fees', 109, 'Flexible', 'expense_only', 0], ['shop', 'Side project', 110, 'Flexible', 'expense_only', 0], ['ethiopia', 'Nairobi trip', 111, 'Flexible', 'expense_only', 0],
  ['parents', 'Family visit', 112, 'Flexible', 'expense_only', 0], ['development', 'Tools', 113, 'Flexible', 'expense_only', 0], ['learning', 'Books', 114, 'Flexible', 'cap', 400], ['medical', 'Medical', 115, 'Flexible', 'cap', 300],
  ['giving', 'Other giving', 116, 'Flexible', 'cap', 0], ['grocery', 'Groceries', 117, 'Flexible', 'cap', 0], ['dining', 'Dining out', 118, 'Flexible', 'cap', 0],
] as Array<[string, string, number, string, string, number, Any?]>).map(([id, name, sort, group, ruleType, defaultAmount, extra = {}]) => ({ id, name, sort, group, active: true, ruleType, defaultAmount, ...extra }));

export function makeState(): Any {
  const trip = (id: string, kind: string, name: string, window: string, purpose: string | null, business: boolean, currency: string) => ({
    id, kind, name, detail: 'Book early and keep to the trip budget.', places: [], window, purpose, business, currency,
  });
  const task = (id: string, date: string, title: string, repeat: string, meal = false) => ({ id, date, done: false, meal, lines: [], title, repeat });
  return structuredClone({
    version: 1, rev: 0, ex: EXERCISES, cats: CATEGORIES, pins: [], rows: [], asset: 20000,
    bonus: { '2027-02': 20000, '2027-07': 20000 }, focus: [1, 3, 2], goals: {}, lists: [], notes: [],
    prefs: {
      rest: true, step: 250, theme: 'Auto', salary: 50000, target: 150000, secondary: 0.5, moneyRevision: 1,
      cycle: { gas: 1, water: 1, 'electricity-bill': 1 },
      rates: { annual: { gifts: 4800, clothing: 6000, learning: 4800 }, months: { cert: 5, shop: 11, parents: 10, ethiopia: 4 }, summer: 1200, utility: { gas: 250, water: 200, 'electricity-bill': 700 } },
      special: { cert: 6000, shop: 12000, parents: 15000, ethiopia: 30000 }, included: { cert: true, shop: true, parents: true, ethiopia: true },
    },
    tasks: [
      task('t1', '2027-03-14', 'Meal prep · lunches for the week', 'Weekly', true), task('t2', '2027-03-14', 'Call home', 'Weekly'),
      task('t3', '2027-03-20', 'Renew the library card', 'Once'), task('t4', '2027-03-27', 'Book the Nairobi flights', 'Once'),
    ],
    trips: [
      trip('trip1', 'city', 'Lisbon, Portugal', 'February · one week', null, false, 'EUR'), trip('trip2', 'woods', 'Nairobi, Kenya', 'April · ten days', 'ethiopia', false, 'KES'),
      trip('trip3', 'blue', 'Vancouver, Canada', 'August · two weeks', null, false, 'CAD'), trip('trip4', 'peak', 'Family visit', 'October · at home', 'parents', false, 'TWD'),
    ],
    checks: {}, closed: {}, events: [], budgets: {}, program: 0,
    accounts: [{ id: 'salary', name: 'Current account', value: 30000 }, { id: 'saving', name: 'Savings account', value: 60000 }, { id: 'cash', name: 'Cash', value: 2000 }],
    measures: [],
    programs: [{
      id: 'prog1', name: 'Three-day full body', description: '', createdAt: 1, updatedAt: 1,
      days: [
        programDay(1, 'Full body A', [['squat', 3], ['bench', 3], ['row', 3], ['plank', 2]]),
        programDay(3, 'Full body B', [['deadlift', 3], ['press', 3], ['pulldown', 3], ['legraise', 2]]),
        programDay(5, 'Full body C', [['lunge', 3], ['bench', 3], ['row', 3], ['curl', 2]]),
      ],
    }],
    projects: [], sessions: [], exceptions: {}, milestones: {}, customGoals: [], confirmations: {},
  });
}
