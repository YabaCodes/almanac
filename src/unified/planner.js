import { calc, month, monthId, sum } from "./domain.js";
import { shares, utility, events, annual } from "./groups.js";

export const adjustable = (l) =>
  !shares[l.id] &&
  !events[l.id] &&
  ["cap", "fixed", "sinking_contribution", "buffer"].includes(l.ruleType);

export function allocation(s, date) {
  const m = calc(s, date);
  const floor = s.prefs.savingsFloor?.[m.p] ?? 0;
  // Keep actual allocations intact, including those made outside salary entry.
  // Annual events have separate funding in the existing forecast.
  const protectedAmount = Math.max(m.actualSaved, floor);
  const excess = sum(m.lines, (l) => {
    if (events[l.id] || annual[l.id] || l.ruleType === "percentage") return 0;
    if (l.ruleType === "expense_only") return Math.max(0, l.actual);
    return Math.max(0, -l.remaining);
  });
  return {
    m,
    floor,
    protectedAmount,
    excess,
    left: m.plan.immediateWealth - protectedAmount - excess,
  };
}

// Pure preview, also re-run against the latest workspace in the save queue.
// Apply all months together only after the last affected month passes.
export function planDraft(s, date, changes, minimum, forward) {
  const p = month(date),
    start = Number(p.slice(5));
  const budgets = { ...s.budgets };
  const floors = { ...s.prefs.savingsFloor };
  const draft = { ...s, budgets, prefs: { ...s.prefs, savingsFloor: floors } };
  let error = s.closed[p] ? "Reopen the month before editing." : "";
  const amount = (v) => v !== "" && Number.isSafeInteger(+v) && +v >= 0;
  if (minimum !== undefined && amount(minimum)) floors[p] = +minimum;
  else if (minimum !== undefined) error ||= "Enter a whole savings amount.";
  for (let i = start; i <= (forward ? 12 : start); i++) {
    const period = monthId(+p.slice(0, 4), i);
    if (s.closed[period]) continue;
    const edits = Object.entries(changes).filter(
      ([k]) => i === start || !utility[k],
    );
    if (i !== start && !edits.length) continue;
    const d = period + "-01";
    const before = calc(s, d);
    const next = { ...budgets[period] };
    for (const [k, v] of edits) {
      const l = before.lines.find((line) => line.id === k);
      if (!l || !adjustable(l))
        error ||= "Category changed. Reopen the planner.";
      else if (!amount(v)) error ||= "Enter a whole amount for " + l.name + ".";
      else if (+v < l.actual)
        error ||= period + " · " + l.name + " is below recorded spending.";
      else next[k] = +v;
    }
    if (edits.length) budgets[period] = next;
    if (allocation(draft, d).left < 0)
      error ||= period + " · Over budget. Reduce limits or review savings.";
  }
  return { ...allocation(draft, date), budgets, floors, error };
}
