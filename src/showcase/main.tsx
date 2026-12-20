import { render } from 'preact';
import { App } from '../app';
import { db } from '../data/db';
import { createEntry, saveHabit, setHabitValue, setSetting, type HabitInput } from '../data/repo';
import { savePlan } from '../data/plans';
import { addDays } from '../domain/day';
import { onUnhandledRejection } from '../ui/common/saveErrors';
import { THEME_KEY } from '../ui/theme';
import '../styles/tokens.css';
import '../styles/base.css';
import './font.css';
import { Header, Today } from './Today';
import { Habits } from './Habits';
import { Goals } from './Goals';
import { Atlas } from './Atlas';
import { Year } from './Year';
import { seedStory } from './sample';
import './showcase.css';
import './pages.css';

async function start() {
  if (import.meta.env.MODE !== 'showcase' || db.name !== 'almanac-five-preview')
    throw Error('Use the isolated preview build.');
  const day = '2027-05-14';
  const startDate = new Date(addDays(day, -133) + 'T12:00:00');
  await db.transaction('rw', db.tables, async () => {
    if (await db.meta.get('sample')) return;
    const examples: [HabitInput['icon'], string, string, number?, string?][] = [
      ['leaf', 'Morning stretch', '1101111'],
      ['book-open', 'Read 20 pages', '1110110'],
      ['languages', 'Practise Mandarin', '1011111'],
      ['moon', 'Phone away by 10', '0111100'],
      ['droplet', 'Water', '1111011', 8, 'cups'],
      ['footprints', 'Steps', '1011111', 10000, 'steps'],
    ];
    for (const [icon, name, pattern, target, unit] of examples) {
      const h = await saveHabit(
        { name, icon, kind: target ? 'count' : 'done', target: target ?? null, unit: unit ?? null },
        startDate,
      );
      for (let i = 13; i >= 0; i--) {
        if (pattern[6 - (i % 7)] === '1')
          await setHabitValue(
            h.id,
            addDays(day, -i),
            i === 0 && target ? (unit === 'cups' ? 5 : 6740) : (target ?? 1),
          );
      }
    }
    for (const [i, text] of ['Call Mum', 'Book train tickets', 'Send the project brief'].entries()) {
      await createEntry({
        type: 'commitment',
        text,
        day,
        extra: {
          to: 'self',
          repeat: i === 0 ? 'weekly' : 'none',
          dueDay: day,
          status: i === 2 ? 'kept' : 'open',
          closedOn: i === 2 ? day : null,
        },
      });
    }
    await savePlan({
      kind: 'progress',
      title: 'Finish the photography course',
      data: { area: 'Creative', quarter: 'Q2', note: '', percent: 65 },
    });
    await savePlan({
      kind: 'money',
      title: 'Japan travel fund',
      data: { currency: 'TWD', saved: 18000, target: 40000, step: 500 },
    });
    await seedStory(day);
    await setSetting('theme', 'obsidian-dark');
    await setSetting('sample', true);
  });
  try {
    if (!localStorage.getItem(THEME_KEY)) localStorage.setItem(THEME_KEY, 'obsidian-dark');
  } catch {
    /* use local database */
  }
  document.getElementById('app')!.replaceChildren();
  render(
    <App layout={{ Header, Today, pages: { habits: Habits, goals: Goals, atlas: Atlas, year: Year } }} />,
    document.getElementById('app')!,
  );
}
window.addEventListener('unhandledrejection', onUnhandledRejection);
void start().catch((error) => {
  console.error(error);
  document.getElementById('app')!.textContent =
    'Open this preview in Safari or Chrome with local storage enabled.';
});
