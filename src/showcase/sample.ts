import { db } from '../data/db';
import { savePlan, patchPlanData } from '../data/plans';
import { createEntry, saveTrip, saveCheckin } from '../data/repo';
import { addDays } from '../domain/day';
import { newId } from '../domain/ids';
import type { Entry } from '../domain/types';

export async function seedStory(day: string) {
  const habits = await db.habits.orderBy('sort').toArray();
  const entries: Entry[] = [];
  let seed = 2027;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 14; i <= 133; i++) {
    const date = addDays(day, -i);
    const at = date + 'T07:30:00.000Z';
    const odds = rand() * 0.48 + 0.42;
    for (const h of habits)
      if (rand() < odds)
        entries.push({
          id: newId(),
          type: 'habit_check',
          day: date,
          time: '15:30',
          tz: 'Asia/Taipei',
          text: '',
          tags: [],
          people: [],
          place: null,
          photoIds: [],
          goalIds: [],
          habitId: h.id,
          value: h.target ?? 1,
          extra: { kind: h.kind, target: h.target },
          createdAt: at,
          updatedAt: at,
          deletedAt: null,
        });
  }
  await db.entries.bulkAdd(entries);
  for (let i = 2; i <= 40; i += 2)
    await saveCheckin(addDays(day, -i), { mood: 2 + (((i * 3) % 5) % 4), energy: 3 });
  for (const [i, text] of [
    [1, 'A warm walk home after dinner.'],
    [3, 'I finally finished editing the spring photos.'],
    [6, 'Took the train to the coast.'],
  ] as const)
    await createEntry({ type: 'note', day: addDays(day, -i), text, extra: { dayLine: true } });
  const books = await savePlan({
    kind: 'progress',
    title: 'Read 24 books',
    data: {
      area: 'Learning',
      quarter: 'Q4',
      percent: 38,
      note: 'Nine books finished. Next up is a collection of short stories.',
    },
  });
  await patchPlanData(books.id, { habitId: habits[1].id });
  await savePlan({
    kind: 'obligation',
    title: 'Dinner with friends',
    data: {
      every: 1,
      area: 'Connection',
      checks: { '2027-01': true, '2027-02': true, '2027-03': true, '2027-04': true },
    },
  });
  const pillars = [
    ['Health', 'Make movement part of ordinary days.', 'Find a walking route', 'Walk 100 km', 'Finish a 10K'],
    [
      'Learning',
      'Read widely and practise a language.',
      'Read six books',
      'Have a conversation in Mandarin',
      'Read 24 books',
    ],
    [
      'Creativity',
      'Tell stories with a camera.',
      'Start a photo journal',
      'Print a photo series',
      'Finish the course',
    ],
    ['Connection', 'Make time for the people I love.', 'Host a dinner', 'Plan a reunion', 'Take a family trip'],
    [
      'Travel',
      'Leave room for unplanned discoveries.',
      'Visit a new city',
      'Take a train trip',
      'Make a travel album',
    ],
  ];
  for (const [i, [title, subtitle, ...ms]] of pillars.entries())
    await savePlan({
      kind: 'pillar',
      title,
      data: {
        subtitle,
        milestones: ms.map((t, j) => ({
          id: newId(),
          title: t,
          done: j === 0 || (j === 1 && (i === 2 || i === 4)),
        })),
      },
    });
  for (const [title, start, end, note] of [
    ['Kyoto', '06-03', '06-09', 'Walk the canal early, then take the slow train to Arashiyama.'],
    ['Lisbon', '09-18', '09-25', 'A week of tiled streets and little bakeries.'],
    ['Sydney', '02-06', '02-10', 'A few bright days by the harbour.'],
    ['Vancouver', '04-10', '04-14', 'Waterfront walks and a day in the mountains.'],
  ])
    await saveTrip({
      name: title,
      startDay: '2027-' + start,
      endDay: '2027-' + end,
      note,
      prep: ['Book flights', 'Reserve a room', 'Download offline maps'].map((text, i) => ({
        id: newId(),
        text,
        done: i < 2 || start < '05',
      })),
    });
  for (const [city, date, text] of [
    ['Vancouver', '04-12', 'The rain stopped just as we reached the seawall.'],
    ['Sydney', '02-08', 'Ferry back at dusk. We stayed outside the whole way.'],
  ])
    await createEntry({ type: 'moment', day: '2027-' + date, text, extra: { city } });
  for (const [i, text] of ['Drop off the parcel', 'Pick up the dry cleaning'].entries()) {
    await createEntry({
      type: 'commitment',
      day,
      text,
      extra: { to: 'self', dueDay: addDays(day, i ? 3 : -1), status: 'open', closedOn: null },
    });
  }
  for (const [name, value, category, freq, date] of [
    ['Rent', 15500, 'Home', 'monthly', '01-01'],
    ['Music', 169, 'Subscription', 'monthly', '01-08'],
    ['Photo storage', 90, 'Subscription', 'monthly', '02-21'],
    ['Train pass', 1200, 'Transport', 'monthly', '01-04'],
    ['Lunch with friends', 680, 'Food', 'once', '05-12'],
    ['Groceries', 1530, 'Food', 'once', '05-08'],
    ['Film rolls', 850, 'Other', 'once', '05-10'],
    ['Vegetables', 500, 'Food', 'once', '04-13'],
  ] as const)
    await savePlan({
      kind: 'expense',
      title: name,
      data: { value, category, freq, date: '2027-' + date, currency: 'TWD' },
    });
  for (const title of ['Iceland', 'Marrakesh']) await savePlan({ kind: 'destination', title, data: {} });
  await savePlan({ kind: 'intention', title: 'Make time for what matters.', data: { year: 2027 } });
}
