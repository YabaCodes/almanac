import { monday, dayname, shift, inRange } from "./domain.js";
import { applies, minutes, routineOn } from "./plan.js";
import { holiday } from "./holidays.js";

// Presets cover only the three original study habits. A custom habit keeps its
// saved rhythm. Choosing a different week never rewrites the underlying plan.
const regular = [
  [["study", 60]],
  [["german", 20]],
  [["german", 20]],
  [["study", 60]],
  [],
  [
    ["german", 30],
    ["build", 90],
  ],
  [["german", 20]],
];
const patterns = {
  Regular: regular,
  Busy: [[], [["german", 15]], [], [["study", 45]], [], [["german", 15]], []],
  Exam: regular.map((a, i) =>
    i === 5
      ? [
          ["german", 30],
          ["study", 90],
        ]
      : a,
  ),
};
export const presets = Object.keys(patterns);
export function modeAt(s, d) {
  const choice = s.prefs.weekPlans?.[monday(d)];
  return presets.includes(choice) ? choice : "";
}
export function weeklyPlan(s, plan, date, mode = modeAt(s, date)) {
  const start = monday(date);
  const days = Array.from({ length: 7 }, (_, i) => shift(start, i));
  const time = plan.habits.filter(
    (h) => minutes(h) && days.some((d) => inRange(d) && applies(h, d)),
  );
  const managed = new Set(
    time
      .filter((h) => ["german", "study", "build"].includes(h.id) && mode)
      .map((h) => h.id),
  );
  const rows = days.map((d, j) => {
    if (!inRange(d)) return [];
    const off = holiday(d, s.daysOff),
      busy = !!s.exceptions[d];
    const base = routineOn(plan, d, busy, !!off).filter(
      (r) => !managed.has(r.k),
    );
    if (!mode || busy) return base;
    const pattern = patterns[mode];
    const schedule =
      off && j < 5
        ? [
            ...pattern[5],
            ...pattern[j].filter(([k]) => !pattern[5].some(([t]) => t === k)),
          ]
        : pattern[j];
    for (const [k, n] of schedule) {
      const h = time.find((h) => h.id === k);
      if (!managed.has(k) || !applies(h, d)) continue;
      const weekend = off || dayname(d) === 6;
      base.push({
        k,
        time: weekend
          ? k === "german"
            ? "10:00"
            : "14:00"
          : k === "german"
            ? "19:30"
            : "20:00",
        title: h.title,
        detail: n + " min",
        minutes: n,
      });
    }
    return base.sort((a, b) => a.time.localeCompare(b.time));
  });
  const totals = rows.map((day) =>
    time.map((h) => {
      const r = day.find((b) => b.k === h.id);
      if (!r) return 0;
      if (managed.has(h.id)) return r.minutes || 0;
      const count = rows.filter((a) => a.some((b) => b.k === h.id)).length;
      return h.target / count;
    }),
  );
  const goals = time.map((h, i) => ({
    ...h,
    target: managed.has(h.id) ? totals.reduce((n, a) => n + a[i], 0) : h.target,
  }));
  return { rows, totals, time: goals };
}
