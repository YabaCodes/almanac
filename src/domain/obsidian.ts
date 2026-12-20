/** The Obsidian daily note: one markdown file per day, with front matter Obsidian Bases can read. Pure. */
import { habitDay, isDone } from './scoring';
import type { Entry, Habit } from './types';

export interface DailyNoteInput {
  day: string;
  habits: Habit[];
  /** Live entries; only those of `day` are used. */
  entries: Entry[];
  checkin: { mood: number; energy: number } | null;
}

/**
 * A habit's name as a front matter key: lower case, words joined by `_` ("No sugar" → `no_sugar`). Letters and digits
 * of any script stay (Obsidian properties take them: "喝水", "ውሃ_መጠጣት"); Latin accents drop and `ß` becomes `ss`.
 */
export function snakeCase(name: string): string {
  const s = name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').toLowerCase().replace(/ß/g, 'ss')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '');
  return s === '' ? 'habit' : s;
}

const quote = (s: string) => `"${s.replace(/\s*\n\s*/g, ' ').replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
const isDayLine = (e: Entry) => e.type === 'note' && e.extra.dayLine === true;

export function dailyNote({ day, habits, entries, checkin }: DailyNoteInput): string {
  const todays = entries.filter((e) => e.day === day && e.deletedAt === null);
  const line = todays.filter(isDayLine).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  const highlight = line ? line.text.trim() : '';
  const logged = todays
    .filter((e) => (e.type === 'note' || e.type === 'moment') && !isDayLine(e))
    .sort((a, b) => (a.time ?? '').localeCompare(b.time ?? '') || a.createdAt.localeCompare(b.createdAt));

  const front = ['---', 'type: daily', `date: ${day}`];
  if (checkin) front.push(`mood: ${checkin.mood}`, `energy: ${checkin.energy}`);
  const used = new Set(['type', 'date', 'mood', 'energy', 'highlight', 'tags']);
  for (const h of habits.filter((x) => x.deletedAt === null && x.archivedAt === null)) {
    let key = snakeCase(h.name);
    for (let n = 2; used.has(key); n++) key = `${snakeCase(h.name)}_${n}`;
    used.add(key);
    const { value, goal } = habitDay(h, todays, day);
    front.push(`${key}: ${goal.kind === 'done' || goal.kind === 'streak' ? isDone(goal, value) : value ?? 0}`);
  }
  front.push(`highlight: ${quote(highlight)}`, `tags: [daily, y${day.slice(0, 4)}]`, '---');

  const bullets = logged.map((e) => `- ${e.text.trim().replace(/\n/g, '\n  ')}`);
  return [
    front.join('\n'), '', `# ${day}`, '', '## Moment of the Day', '', ...(highlight ? [highlight, ''] : []), '## Logged Entries', '', ...bullets, '',
  ].join('\n');
}
