/** Quick-add parser: one typed line becomes an entry. Pure; never drops text except the tokens it understands. */
import { addDays, weekday } from './day';

export interface ParsedCapture {
  type: 'note' | 'moment' | 'commitment';
  /** The day the entry is filed under (today for a commitment). */
  day: string;
  text: string;
  tags: string[];
  people: string[];
  /** Commitments only: when it is due (on or after today), and who it is for ('self' when no @person). */
  dueDay: string | null;
  to: string | null;
}

const WEEKDAY_WORDS: Record<string, number> = Object.create(null);
['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'].forEach((name, i) => {
  WEEKDAY_WORDS[name] = i;
  WEEKDAY_WORDS[name.slice(0, 3)] = i;
});

const MONTH_WORDS: Record<string, number> = Object.assign(Object.create(null), { sept: 9 });
['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'].forEach(
  (name, i) => {
    MONTH_WORDS[name] = i + 1;
    MONTH_WORDS[name.slice(0, 3)] = i + 1;
  },
);

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

/** Most recent valid `month`/`d` on or before `today`, looking back far enough to find a 29 February. */
function resolveMonthDay(month: number, d: number, today: string): string | null {
  if (d < 1 || d > 31) return null;
  const thisYear = Number(today.slice(0, 4));
  for (let y = thisYear; y >= thisYear - 8; y--) {
    if (new Date(Date.UTC(y, month - 1, d)).getUTCMonth() !== month - 1) continue;
    const candidate = `${pad(y, 4)}-${pad(month)}-${pad(d)}`;
    if (candidate <= today) return candidate;
  }
  return null;
}

/** Next valid `month`/`d` on or after `today`, looking ahead far enough to find a 29 February. */
function resolveMonthDayForward(month: number, d: number, today: string): string | null {
  if (d < 1 || d > 31) return null;
  const thisYear = Number(today.slice(0, 4));
  for (let y = thisYear; y <= thisYear + 8; y++) {
    if (new Date(Date.UTC(y, month - 1, d)).getUTCMonth() !== month - 1) continue;
    const candidate = `${pad(y, 4)}-${pad(month)}-${pad(d)}`;
    if (candidate >= today) return candidate;
  }
  return null;
}

interface Token {
  word: string;
  pre: string;
  removed: boolean;
}

const TAG = /(?<![\p{L}\p{N}_#-])#([\p{L}\p{N}_-]+)/gu;
const PERSON = /(?<![\p{L}\p{N}_@-])@([\p{L}\p{N}_-]+)/gu;

export function parseQuickAdd(input: string, today: string): ParsedCapture | null {
  const tokens: Token[] = [];
  let last = 0;
  for (const m of input.matchAll(/\S+/g)) {
    tokens.push({ word: m[0], pre: input.slice(last, m.index), removed: false });
    last = m.index! + m[0].length;
  }

  // A leading `!` makes a commitment: the `!` is dropped and the day expression resolves forward.
  const commitment = tokens.length > 0 && tokens[0].word.startsWith('!');
  if (commitment) {
    tokens[0].word = tokens[0].word.slice(1);
    if (tokens[0].word === '') tokens[0].removed = true;
  }

  // Type tokens, anywhere; the last one wins.
  let type: 'note' | 'moment' = 'note';
  for (const t of tokens) {
    const m = /^#(moment|note)$/i.exec(t.word);
    if (m) {
      type = m[1].toLowerCase() as 'note' | 'moment';
      t.removed = true;
    }
  }

  // Day expression, only from the end of what is left.
  let day = today;
  let dueDay: string | null = commitment ? today : null;
  const live = tokens.filter((t) => !t.removed);
  const lastTok = live[live.length - 1];
  const prevTok = live[live.length - 2];
  const w1 = lastTok?.word.toLowerCase();
  if (commitment) {
    // Forward: `yesterday` is not a due day and stays as text.
    if (w1 === 'today' || w1 === 'tomorrow') {
      dueDay = w1 === 'today' ? today : addDays(today, 1);
      lastTok.removed = true;
    } else if (w1 !== undefined && w1 in WEEKDAY_WORDS) {
      dueDay = addDays(today, (WEEKDAY_WORDS[w1] - weekday(today) + 7) % 7);
      lastTok.removed = true;
    } else if (lastTok && prevTok) {
      const a = prevTok.word.toLowerCase();
      let resolved: string | null = null;
      if (/^\d{1,2}$/.test(a) && w1! in MONTH_WORDS) resolved = resolveMonthDayForward(MONTH_WORDS[w1!], Number(a), today);
      else if (a in MONTH_WORDS && /^\d{1,2}$/.test(w1!)) resolved = resolveMonthDayForward(MONTH_WORDS[a], Number(w1), today);
      if (resolved) {
        dueDay = resolved;
        lastTok.removed = true;
        prevTok.removed = true;
      }
    }
  } else if (w1 === 'today' || w1 === 'yesterday' || w1 === 'tomorrow') {
    day = w1 === 'today' ? today : addDays(today, w1 === 'yesterday' ? -1 : 1);
    lastTok.removed = true;
  } else if (w1 !== undefined && w1 in WEEKDAY_WORDS) {
    day = addDays(today, -((weekday(today) - WEEKDAY_WORDS[w1] + 7) % 7));
    lastTok.removed = true;
  } else if (lastTok && prevTok) {
    const a = prevTok.word.toLowerCase();
    let resolved: string | null = null;
    if (/^\d{1,2}$/.test(a) && w1! in MONTH_WORDS) resolved = resolveMonthDay(MONTH_WORDS[w1!], Number(a), today);
    else if (a in MONTH_WORDS && /^\d{1,2}$/.test(w1!)) resolved = resolveMonthDay(MONTH_WORDS[a], Number(w1), today);
    if (resolved) {
      day = resolved;
      lastTok.removed = true;
      prevTok.removed = true;
    }
  }

  // Rebuild the text: keep original spacing, collapse only gaps left by removed tokens.
  let text = '';
  let gap = false;
  for (const t of tokens) {
    if (t.removed) {
      gap = true;
      continue;
    }
    if (text) text += gap ? ' ' : t.pre;
    text += t.word;
    gap = false;
  }

  const tags: string[] = [];
  for (const m of text.matchAll(TAG)) {
    const tag = m[1].toLowerCase();
    if (!tags.includes(tag)) tags.push(tag);
  }
  const people: string[] = [];
  for (const m of text.matchAll(PERSON)) {
    if (!people.includes(m[1])) people.push(m[1]);
  }

  if (!text) return null;
  if (commitment) return { type: 'commitment', day, text, tags, people, dueDay, to: people[0] ?? 'self' };
  return { type, day, text, tags, people, dueDay: null, to: null };
}
