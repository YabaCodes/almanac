// Stable parent keys keep all spending views and custom entries in sync.
export const groups = [
  ["food", "Food & social", "food grocery dining dating-social"],
  [
    "home",
    "Home & bills",
    "rent electricity-bill gas water wifi sim household",
  ],
  ["care", "Personal", "personal skin clothing"],
  ["health", "Health", "gym medical supplements"],
  ["travel", "Travel & transit", "transport travel-expense ethiopia parents"],
  [
    "study",
    "Tech & study",
    "ai cloud learning cert development equipment-purchase",
  ],
  ["family", "Family", "sister holder gifts shop"],
  ["faith", "Giving", "tithe-cat giving"],
  ["other", "Other", "misc operating-buffer project-shortfall"],
].map(([id, title, keys]) => ({ id, title, keys: keys.split(" ") }));
export const parent = (c) =>
  groups.find((g) => g.id === c.parent || g.keys.includes(c.id)) ||
  groups.at(-1);
export const groupItems = (g, cats) =>
  cats
    .filter((c) => parent(c).id === g.id)
    .sort(
      (a, b) =>
        (g.keys.indexOf(a.id) + 1 || 999) - (g.keys.indexOf(b.id) + 1 || 999),
    );
export const utility = { "electricity-bill": true, water: true, gas: true };
export const shares = {
  grocery: "food",
  dining: "dating-social",
  supplements: "food",
};
export const annual = { clothing: true, gifts: true, learning: true };
export const events = { ethiopia: true, parents: true, cert: true, shop: true };
export function bill(s, id, j) {
  const offset = s.prefs.cycle?.[id] ?? 1;
  if (j % 2 !== offset) return 0;
  return id === "electricity-bill" && [6 + offset, 8 + offset].includes(j)
    ? s.prefs.rates.summer
    : s.prefs.rates.utility[id];
}
export function schedule(s, c, p) {
  const j = +p.slice(5);
  if (c.id in utility) return bill(s, c.id, j);
  if (c.id in annual)
    return (
      Math.floor((s.prefs.rates.annual[c.id] * j) / 12) -
      Math.floor((s.prefs.rates.annual[c.id] * (j - 1)) / 12)
    );
  return c.defaultAmount;
}
export const planned = (s, k) => s.prefs.special?.[k] ?? 0;
export const predicted = (s, k) =>
  s.prefs.included?.[k] !== false ? planned(s, k) : 0;
export function spendingKey(s, r) {
  if (r.cat in events) return r.cat;
  const trip = r.trip && s.trips.find((t) => t.id === r.trip);
  return trip?.purpose || shares[r.cat] || r.cat;
}
// Items whose budget is worked out by a rule of its own: a shared limit, a
// utility bill, an annual limit or a year's commitment. Their type is part
// of that rule, so it stays as it is.
export const ruled = (id) =>
  Object.values(shares).includes(id) ||
  id in shares ||
  id in events ||
  id in annual ||
  id in utility;
// Whether an item was added by the account. Only those can move between
// groups: a built-in item's group is part of how spending is laid out.
export const own = (id) => !groups.some((g) => g.keys.includes(id));
const TYPES = ["cap", "fixed", "expense_only"];
// Change an existing budget item in place: its name, whether it is a
// spending limit, a fixed bill or expense-only, and (for an item the account
// added) its group. Entries point at the item by id, so they follow it.
export function changeCategory(x, id, { name, ruleType, parent: to }) {
  const c = x.cats.find((a) => a.id === id);
  if (!c || c.hiddenFromManualEntry || !TYPES.includes(c.ruleType))
    throw Error("This item cannot be edited.");
  const n = String(name ?? c.name).trim();
  if (!n) throw Error("Give the item a name.");
  if (
    x.cats.some((a) => a.id !== id && a.name.toLowerCase() === n.toLowerCase())
  )
    throw Error("Choose a unique name.");
  const type = ruleType ?? c.ruleType;
  if (!TYPES.includes(type)) throw Error("Choose a type.");
  if (type !== c.ruleType && ruled(id))
    throw Error(
      "This item supports a shared or scheduled budget, so its type stays.",
    );
  if (to != null && to !== parent(c).id) {
    if (!own(id)) throw Error("Built-in items stay in their group.");
    if (!groups.some((g) => g.id === to)) throw Error("Choose a group.");
    c.parent = to;
  }
  c.name = n;
  c.ruleType = type;
  return c;
}
