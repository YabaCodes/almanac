import { expect, test } from 'vitest';
import { commitmentsFor } from '../../src/domain/commitments';
import type { Entry } from '../../src/domain/types';

const TODAY = '2026-12-17';
let n = 0;
function c(dueDay: string, status: 'open' | 'kept' | 'released' = 'open', over: Partial<Entry> = {}): Entry {
  n++;
  const id = `id${n}`;
  return {
    id, type: 'commitment', day: '2026-12-10', time: null, tz: 'Asia/Taipei', text: id, tags: [], people: [], place: null,
    photoIds: [], goalIds: [], habitId: null, value: null, extra: { to: 'self', dueDay, status, closedOn: null },
    createdAt: `2026-12-10T00:${String(n).padStart(2, "0")}:00.000Z`, updatedAt: '2026-12-10T00:00:00.000Z', deletedAt: null, ...over,
  };
}

test('today shows open commitments due today or overdue, overdue first, kept ones hidden', () => {
  const today = c(TODAY), overdue = c('2026-12-16'), older = c('2026-12-01'), kept = c('2026-12-16', 'kept');
  const later = c('2026-12-18'), released = c(TODAY, 'released');
  const out = commitmentsFor([today, later, kept, overdue, released, older], TODAY, TODAY);
  expect(out.map((e) => e.id)).toEqual([older.id, overdue.id, today.id]);
});

test('same due day orders by creation', () => {
  const a = c(TODAY, 'open', { createdAt: '2026-12-11T00:00:00.000Z' });
  const b = c(TODAY, 'open', { createdAt: '2026-12-10T00:00:00.000Z' });
  expect(commitmentsFor([a, b], TODAY, TODAY).map((e) => e.id)).toEqual([b.id, a.id]);
});

test('another day shows only those due that day, any status', () => {
  const open = c('2026-12-16'), kept = c('2026-12-16', 'kept'), other = c('2026-12-15');
  expect(commitmentsFor([open, kept, other], '2026-12-16', TODAY).map((e) => e.id)).toEqual([open.id, kept.id]);
  expect(commitmentsFor([open, kept, other], '2026-12-19', TODAY)).toEqual([]);
});

test('a future day shows what is due then, deleted rows and non-commitments never show', () => {
  const due = c('2026-12-19'), gone = c('2026-12-19', 'open', { deletedAt: '2026-12-11T00:00:00.000Z' });
  const note = c('2026-12-19', 'open', { type: 'note' });
  expect(commitmentsFor([due, gone, note], '2026-12-19', TODAY).map((e) => e.id)).toEqual([due.id]);
});
