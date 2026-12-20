/** Local days: which `YYYY-MM-DD` an instant belongs to, and date maths on day strings. */

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

export function parseDay(day: string): { y: number; m: number; d: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) throw new Error(`Invalid day: ${day}`);
  return { y: +match[1], m: +match[2], d: +match[3] };
}

function utcMs(day: string): number {
  const { y, m, d } = parseDay(day);
  return Date.UTC(y, m - 1, d);
}

function fromUtcMs(ms: number): string {
  const dt = new Date(ms);
  return `${pad(dt.getUTCFullYear(), 4)}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

/** The IANA zone this device is in right now. */
export function currentTz(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** The day an instant belongs to in `tz`; before `rolloverHour` it is still the previous day. */
export function localDay(at: Date, tz: string, rolloverHour = 4): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  const day = `${get('year')}-${get('month')}-${get('day')}`;
  return Number(get('hour')) < rolloverHour ? addDays(day, -1) : day;
}

/**
 * The day and 24 h `HH:mm` of a local wall-clock time `YYYY-MM-DDTHH:MM[:SS]` (a photo's capture time, which carries
 * no zone): before `rolloverHour` it still belongs to the previous day, as everything else does.
 */
export function wallClockDay(local: string, rolloverHour = 4): { day: string; time: string } {
  const date = local.slice(0, 10);
  const time = local.slice(11, 16);
  return { day: Number(time.slice(0, 2)) < rolloverHour ? addDays(date, -1) : date, time };
}

/** Wall-clock time in `tz` as 24 h `HH:mm`. */
export function localTime(at: Date, tz: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(at);
}

export function addDays(day: string, n: number): string {
  return fromUtcMs(utcMs(day) + n * 86_400_000);
}

/** 0 = Sunday. */
export function weekday(day: string): number {
  return new Date(utcMs(day)).getUTCDay();
}

/** 1-based. */
export function dayOfYear(day: string): number {
  const { y } = parseDay(day);
  return Math.round((utcMs(day) - Date.UTC(y, 0, 1)) / 86_400_000) + 1;
}

export function daysInYear(year: number): number {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 366 : 365;
}

/** `'14 September'` (long) or `'Tue 14 Sep'` (short); independent of machine locale and zone. */
export function formatDay(day: string, style: 'long' | 'short'): string {
  const { m, d } = parseDay(day);
  if (style === 'long') return `${d} ${MONTHS_LONG[m - 1]}`;
  return `${WEEKDAYS[weekday(day)]} ${d} ${MONTHS[m - 1]}`;
}

/** `'Tuesday'`; independent of machine locale. */
export function weekdayName(day: string): string {
  return WEEKDAYS_LONG[weekday(day)];
}
