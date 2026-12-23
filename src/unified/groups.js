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
