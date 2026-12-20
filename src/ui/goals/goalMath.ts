/** The four cumulative quarter targets of a money goal: a quarter, a half, three quarters, all. */
export function quarterMarks(target: number): [number, number, number, number] {
  return [target / 4, target / 2, (target * 3) / 4, target];
}

/** Whole percent of the target saved, held to 0–100 for the bar. A target of 0 or less counts as none. */
export function savedPercent(saved: number, target: number): number {
  if (!(target > 0) || !(saved > 0)) return 0;
  return Math.min(100, Math.round((saved / target) * 100));
}

/** "75k", "12.5k", "800": thousands shortened, everything else as is. */
export function compact(n: number): string {
  if (Math.abs(n) >= 1000) {
    const k = Math.round((n / 1000) * 10) / 10;
    return `${k.toLocaleString('en-US')}k`;
  }
  return Math.round(n).toLocaleString('en-US');
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const LETTERS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

export interface ObligationSlot { key: string; short: string; name: string }

/** The slots of an obligation in `year`: twelve months, or six pairs keyed by their first month. */
export function obligationSlots(year: number, every: 1 | 2): ObligationSlot[] {
  const key = (m: number) => `${year}-${String(m + 1).padStart(2, '0')}`;
  if (every === 1) return MONTH_NAMES.map((name, m) => ({ key: key(m), short: LETTERS[m], name }));
  return [0, 2, 4, 6, 8, 10].map((m) => {
    const a = MONTH_NAMES[m].slice(0, 3);
    const b = MONTH_NAMES[m + 1].slice(0, 3);
    return { key: key(m), short: `${a}–${b}`, name: `${MONTH_NAMES[m]} to ${MONTH_NAMES[m + 1]}` };
  });
}

/** How many of this year's slots are checked. */
export function obligationDone(checks: Record<string, boolean>, year: number, every: 1 | 2): number {
  return obligationSlots(year, every).filter((s) => checks[s.key] === true).length;
}
