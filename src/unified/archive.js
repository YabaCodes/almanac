// Storage by year.
//
// The account is one document, written whole on every save. Left alone it
// would grow with every workout and every year. So once a finished year can
// no longer be reopened, it is put away in a document of its own: the year
// as it ended, with the workouts and body check-ins up to its last day. The
// account document keeps a short marker in its place.
//
// The screens never see the difference. What they are given is the account
// with its stored years joined back on; what is saved is that same account
// with the stored years parted from it again. A stored year is read-only:
// its records are frozen, and a save that would change or drop one is
// refused.
import { yearOf } from "./domain.js";
import { canUndo } from "./handover.js";

const last = (y) => y + "-12-31";
// The marker a stored year leaves in the account document.
export const stored = (p) => !!p && p.archived === true;
// A stored year's marker names the one document that belongs to it, so a
// document left over from an earlier attempt is never mistaken for it.
const marker = (doc) => ({
  archived: true,
  id: doc.id,
  sessions: doc.sessions.length,
  measures: doc.measures.length,
});
// Whether this document is the one the account's marker asks for.
export const fits = (raw, doc) =>
  !!doc &&
  stored(raw.past?.[doc.year]) &&
  raw.past[doc.year].id === doc.id &&
  Array.isArray(doc.sessions) &&
  Array.isArray(doc.measures) &&
  raw.past[doc.year].sessions === doc.sessions.length &&
  raw.past[doc.year].measures === doc.measures.length &&
  !!doc.snapshot &&
  typeof doc.snapshot === "object";
// Finished years whose records are not on this device yet.
export const awaited = (s) =>
  Object.keys(s?.past || {})
    .filter((y) => stored(s.past[y]))
    .map(Number);

export function freeze(o) {
  if (o && typeof o === "object" && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o)) freeze(v);
  }
  return o;
}
// The same data, whatever order its keys come back in.
export function same(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a),
    kb = Object.keys(b);
  return ka.length === kb.length && ka.every((k) => k in b && same(a[k], b[k]));
}

function docFor(raw, y) {
  return {
    version: 1,
    year: y,
    snapshot: raw.past[y],
    sessions: raw.sessions.filter((t) => t.date <= last(y)),
    measures: (raw.measures || []).filter((m) => m.date <= last(y)),
  };
}
// The next finished year to put away, oldest first, with its document (the
// storage layer gives it an id before sending it); or nothing. The year just ended waits until something is recorded in the new
// one, because until then it can still be reopened.
export function nextArchive(raw) {
  const now = yearOf(raw);
  for (const y of Object.keys(raw.past || {})
    .map(Number)
    .sort((a, b) => a - b)) {
    if (stored(raw.past[y])) continue;
    if (y >= now || (y === now - 1 && canUndo(raw))) return null;
    return { year: y, doc: docFor(raw, y) };
  }
  return null;
}
// The account document once that year's document is safely stored.
export function slim(raw, doc) {
  const y = doc.year;
  return {
    ...raw,
    past: { ...raw.past, [y]: marker(doc) },
    sessions: raw.sessions.filter((t) => t.date > last(y)),
    measures: (raw.measures || []).filter((m) => m.date > last(y)),
  };
}

// The account as the screens read it: every stored year this device holds
// is put back, oldest first, ahead of the records still in the account.
export function join(raw, docs) {
  const years = awaited(raw)
    .filter((y) => fits(raw, docs[y]))
    .sort((a, b) => a - b);
  if (!years.length) return raw;
  const past = { ...raw.past },
    sessions = [],
    measures = [];
  for (const y of years) {
    past[y] = docs[y].snapshot;
    sessions.push(...docs[y].sessions);
    measures.push(...docs[y].measures);
  }
  return {
    ...raw,
    past,
    sessions: [...sessions, ...raw.sessions],
    measures: [...measures, ...(raw.measures || [])],
  };
}

const held = new WeakMap();
const records = (doc) => {
  if (!held.has(doc))
    held.set(doc, new Set([...doc.sessions, ...doc.measures]));
  return held.get(doc);
};
export const READ_ONLY =
  "That belongs to a finished year and can only be read.";
// The account as it is saved: stored years are taken out again. A year
// counts as stored only while the account still carries the very records
// this device joined on, so a restored backup, which brings its own copy of
// everything, is saved whole.
export function part(state, docs) {
  let out = state;
  for (const y of Object.keys(docs)) {
    const doc = docs[y];
    if (state.past?.[y] !== doc.snapshot) continue;
    const mine = records(doc),
      kept = (list) => (list || []).filter((v) => mine.has(v)).length;
    if (
      kept(state.sessions) !== doc.sessions.length ||
      kept(state.measures) !== doc.measures.length
    )
      throw Error(READ_ONLY);
    out = {
      ...out,
      past: { ...out.past, [y]: marker(doc) },
      sessions: out.sessions.filter((v) => !mine.has(v)),
      measures: (out.measures || []).filter((v) => !mine.has(v)),
    };
  }
  return out;
}
// A copy of the account to change: the live part is copied, the stored
// years are shared as they are.
export const fork = (state, docs) =>
  join(structuredClone(part(state, docs)), docs);
