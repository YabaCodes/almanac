import { post, id, calc, month, monthId, sum } from "./domain.js";
import { shares, utility, events, annual } from "./groups.js";

export const adjustable = (l) =>
  !shares[l.id] &&
  !events[l.id] &&
  ["cap", "fixed", "sinking_contribution", "buffer"].includes(l.ruleType);

export const budgetStatus = (left) =>
  left < 0 ? "Over budget" : left === 0 ? "Balanced" : "Available to assign";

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
    left: Math.round(m.plan.immediateWealth - protectedAmount - excess) || 0,
  };
}

// Pure preview, also re-run against the latest workspace in the save queue.
// Apply all months together only after the last affected month passes.
export function planDraft(
  s,
  date,
  changes,
  minimum,
  forward,
  adjustSavings = false,
) {
  const p = month(date),
    start = Number(p.slice(5));
  const budgets = { ...s.budgets };
  const floors = { ...s.prefs.savingsFloor };
  const draft = { ...s, budgets, prefs: { ...s.prefs, savingsFloor: floors } };
  let error = s.closed[p] ? "Reopen the month before editing." : "";
  const amount = (v) => v !== "" && Number.isSafeInteger(+v) && +v >= 0;
  if (minimum !== undefined && amount(minimum)) floors[p] = +minimum;
  else if (minimum !== undefined) error ||= "Enter a whole savings amount.";
  // A floor change by itself never releases savings. The editor can also
  // request a specific total. Preview that release on a private ledger.
  const release =
    adjustSavings && !error && minimum !== undefined
      ? Math.max(0, calc(s, date).actualSaved - Number(minimum))
      : 0;
  if (release) {
    draft.rows = [...s.rows];
    try {
      post(draft, releaseEntry(date, release, "preview-release"));
    } catch (e) {
      error ||= e.message;
    }
  }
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
  return { ...allocation(draft, date), budgets, floors, error, release };
}

function releaseEntry(date, amount, key) {
  return {
    type: "allocate",
    id: key,
    date,
    from: "salary",
    to: "saving",
    cat: "Release",
    amount: -amount,
    note: "Monthly plan · release protected savings",
  };
}

// Only called on the workspace fork inside commit. Never change a salary
// record or re-post an expense when reducing this month's reservation.
export function savePlan(x, date, changes, minimum, forward, expectedRelease) {
  const next = planDraft(x, date, changes, minimum, forward, true);
  if (next.error) throw Error(next.error);
  if (next.release !== expectedRelease)
    throw Error("Savings changed. Review the new amount first.");
  if (next.release) post(x, releaseEntry(date, next.release, id()));
  x.budgets = next.budgets;
  if (minimum !== undefined) x.prefs.savingsFloor = next.floors;
}
