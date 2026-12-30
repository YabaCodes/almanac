// A trip's planner: what to do each day, what is booked, and what to pack.
// All three live inside the trip itself, so they sync, back up and carry
// into a new year with it. Nothing here touches money: a booking's cost
// only becomes an expense when it is recorded as one.
const uid = (p) => p + crypto.randomUUID().slice(0, 8);
const text = (v, max, what) => {
  const t = String(v ?? "")
    .trim()
    .replace(/\s+/g, " ");
  if (!t) throw Error("Give " + what + " a name.");
  return t.slice(0, max);
};
const DAY = 86400000;
const at = (d) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8));
const isDate = (d) =>
  /^\d{4}-\d\d-\d\d$/.test(d || "") &&
  new Date(at(d)).toISOString().slice(0, 10) === d;
const move = (d, n) => new Date(at(d) + n * DAY).toISOString().slice(0, 10);

export const BOOKING_TYPES = [
  ["flight", "Flight"],
  ["stay", "Stay"],
  ["transport", "Transport"],
  ["other", "Other"],
];
export const PACK_GROUPS = [
  "Documents",
  "Clothes",
  "Toiletries",
  "Tech",
  "Other",
];
// A short list most trips share, offered once on an empty packing list.
export const BASICS = [
  ["Passport", "Documents"],
  ["Tickets and bookings", "Documents"],
  ["Wallet and cards", "Documents"],
  ["Phone charger", "Tech"],
  ["Power adapter", "Tech"],
  ["Toothbrush", "Toiletries"],
  ["Medication", "Toiletries"],
  ["Clothes for each day", "Clothes"],
];
// Long enough for any holiday, short enough that a mistyped year cannot
// build a list of thousands of days.
const LONGEST = 120;

// Each day of the trip, first to last; none until it has both dates.
export function tripDays(t) {
  if (!isDate(t?.start) || !isDate(t?.end) || t.end < t.start) return [];
  const n = Math.min(LONGEST, Math.round((at(t.end) - at(t.start)) / DAY) + 1);
  return Array.from({ length: n }, (_, j) => move(t.start, j));
}
// A day's plan in clock order; items without a time follow, as entered.
export function planOn(t, d) {
  return (t?.plan || [])
    .filter((p) => p.date === d)
    .map((p, j) => [p, j])
    .sort(
      ([a, i], [b, j]) =>
        (a.time || "99:99").localeCompare(b.time || "99:99") || i - j,
    )
    .map(([p]) => p);
}
// Planned for a date the trip no longer covers, after its dates changed.
export function strayPlan(t) {
  const days = new Set(tripDays(t));
  return (t?.plan || []).filter((p) => !days.has(p.date));
}
function planFields(t, f) {
  const time = String(f.time ?? "").trim();
  if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))
    throw Error("Enter the time as hours and minutes, or leave it empty.");
  if (!tripDays(t).includes(f.date))
    throw Error("Choose one of the trip’s days.");
  return { date: f.date, title: text(f.title, 80, "the plan"), time };
}
export function addPlan(t, f) {
  const p = { id: uid("p_"), ...planFields(t, f), done: false };
  (t.plan ??= []).push(p);
  return p;
}
export function savePlan(t, pid, f) {
  const p = (t.plan || []).find((v) => v.id === pid);
  if (!p) throw Error("That plan is no longer there.");
  Object.assign(p, planFields(t, f));
  return p;
}
export function togglePlan(t, pid) {
  const p = (t.plan || []).find((v) => v.id === pid);
  if (p) p.done = !p.done;
}
export function removePlan(t, pid) {
  t.plan = (t.plan || []).filter((v) => v.id !== pid);
}
// When a trip's start moves, its plan moves with it: day 1 stays day 1.
// Anything that then falls after the new last day is left as a stray.
export function shiftPlan(t, from, to) {
  if (!isDate(from) || !isDate(to) || from === to) return;
  const n = Math.round((at(to) - at(from)) / DAY);
  for (const p of t.plan || []) if (isDate(p.date)) p.date = move(p.date, n);
}

function bookingFields(f) {
  const cost = f.cost === "" || f.cost == null ? 0 : Number(f.cost);
  if (!Number.isFinite(cost) || cost < 0 || cost > 1e9)
    throw Error("Enter the cost as an amount, or leave it empty.");
  const date = String(f.date ?? "").trim();
  if (date && !isDate(date)) throw Error("Enter a valid date, or clear it.");
  return {
    type: BOOKING_TYPES.some(([k]) => k === f.type) ? f.type : "other",
    title: text(f.title, 60, "the booking"),
    ref: String(f.ref ?? "")
      .trim()
      .slice(0, 40),
    date,
    cost: Math.round(cost),
    booked: !!f.booked,
    note: String(f.note ?? "")
      .trim()
      .slice(0, 200),
  };
}
export function addBooking(t, f) {
  const b = { id: uid("b_"), ...bookingFields(f) };
  (t.bookings ??= []).push(b);
  return b;
}
export function saveBooking(t, bid, f) {
  const b = (t.bookings || []).find((v) => v.id === bid);
  if (!b) throw Error("That booking is no longer there.");
  Object.assign(b, bookingFields(f));
  return b;
}
export function removeBooking(t, bid) {
  t.bookings = (t.bookings || []).filter((v) => v.id !== bid);
}
// Bookings in date order; those without a date follow, as entered.
export function bookingsOf(t) {
  return (t?.bookings || [])
    .map((b, j) => [b, j])
    .sort(
      ([a, i], [b, j]) =>
        (a.date || "9999").localeCompare(b.date || "9999") || i - j,
    )
    .map(([b]) => b);
}
// A booking counts as paid while the expense recorded for it still exists.
// One paid in an earlier year stays paid: that year's expenses were put away
// with it, so their absence here does not mean the expense was undone.
export const bookingPaid = (s, b, year) =>
  !!b.row &&
  ((s.rows || []).some((r) => r.id === b.row) ||
    (!!b.paidOn && !!year && +b.paidOn.slice(0, 4) < year));

const samePack = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
function packFields(t, f, self) {
  const name = text(f.name, 40, "the item");
  if ((t.packing || []).some((k) => k !== self && samePack(k.name, name)))
    throw Error("That is already on the list.");
  return { name, group: PACK_GROUPS.includes(f.group) ? f.group : "Other" };
}
export function addPack(t, f) {
  const k = { id: uid("k_"), ...packFields(t, f), packed: false };
  (t.packing ??= []).push(k);
  return k;
}
export function savePack(t, kid, f) {
  const k = (t.packing || []).find((v) => v.id === kid);
  if (!k) throw Error("That item is no longer there.");
  Object.assign(k, packFields(t, f, k));
  return k;
}
export function togglePack(t, kid) {
  const k = (t.packing || []).find((v) => v.id === kid);
  if (k) k.packed = !k.packed;
}
export function removePack(t, kid) {
  t.packing = (t.packing || []).filter((v) => v.id !== kid);
}
export function unpackAll(t) {
  for (const k of t.packing || []) k.packed = false;
}
// Add what another list has and this one lacks, unpacked. Returns how many.
export function copyPacking(t, items) {
  let n = 0;
  for (const [name, group] of items) {
    if ((t.packing || []).some((k) => samePack(k.name, name))) continue;
    (t.packing ??= []).push({
      id: uid("k_"),
      name,
      group: PACK_GROUPS.includes(group) ? group : "Other",
      packed: false,
    });
    n++;
  }
  return n;
}
export const packingOf = (t) =>
  PACK_GROUPS.map((g) => [
    g,
    (t?.packing || []).filter((k) => k.group === g),
  ]).filter(([, list]) => list.length);

export const plannerUsed = (t) =>
  !!(t?.plan?.length || t?.bookings?.length || t?.packing?.length);

// What is still open before a trip, in plain words, each with the part of
// the planner that settles it. Null when the planner is unused or the trip
// is over, so a trip nobody is planning says nothing.
const PACK_WITHIN = 7;
export function readiness(t, today) {
  if (!plannerUsed(t) || t.visited || (isDate(t.end) && t.end < today))
    return null;
  const open = [],
    n = (k, one, many) => k + " " + (k === 1 ? one : many);
  const days = tripDays(t);
  if (!days.length) open.push({ part: "dates", label: "Dates to set" });
  const toBook = (t.bookings || []).filter((b) => !b.booked).length;
  if (toBook)
    open.push({
      part: "bookings",
      label: n(toBook, "booking to make", "bookings to make"),
    });
  // An empty day only counts once the days are being planned at all.
  if (t.plan?.length && days.length) {
    const used = new Set(t.plan.map((p) => p.date)),
      empty = days.filter((d) => !used.has(d)).length;
    if (empty)
      open.push({
        part: "plan",
        label: n(
          empty,
          "day with nothing planned",
          "days with nothing planned",
        ),
      });
  }
  // Packing is only pressing in the last week before leaving.
  const left = (t.packing || []).filter((k) => !k.packed).length;
  if (
    left &&
    days.length &&
    (at(days[0]) - at(today)) / DAY <= PACK_WITHIN &&
    today <= t.end
  )
    open.push({
      part: "packing",
      label: n(left, "item to pack", "items to pack"),
    });
  return {
    open,
    line: open.length ? open.map((o) => o.label).join(" · ") : "Ready to go",
  };
}
