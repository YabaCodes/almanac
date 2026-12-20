/** The year the planning screens (the 2027 tab's Focus Map, the Atlas, Goals) are about. Pure. */
const FIRST_PLAN_YEAR = 2027;

/** 2027 while the calendar is still in 2026 or 2027 (December is for planning next year), then the calendar year. */
export function planYear(today: string): number {
  return Math.max(FIRST_PLAN_YEAR, Number(today.slice(0, 4)));
}
