// Workouts stored on their own.
//
// The account is one document, written whole on every save, and a logged
// workout is by far the largest thing in it. So what is sent to the server
// keeps the workouts out: each one is stored as a row of its own, named by a
// fingerprint of its content, and the account carries only the list of those
// names, in order. A row is never changed; an edited workout is a new row
// and a new name in the list.
//
// The account document stays the single record of what the account holds.
// It is saved only after every row it names is on the server, so a save
// that fails half way leaves nothing pointing at a workout that is not
// there. Rows no account names any more are cleared away by the server.
//
// The screens and this device's own copy never see the difference: they
// hold the account with its workouts in it, as before.

const NAME = /^[0-9a-f]{24}$/;

// The same text for the same data, whatever order its keys are in. The
// server gives a document back with its keys in an order of its own.
export function canon(v) {
  if (Array.isArray(v)) return "[" + v.map(canon).join(",") + "]";
  if (v && typeof v === "object")
    return (
      "{" +
      Object.keys(v)
        .filter((k) => v[k] !== undefined)
        .sort()
        .map((k) => JSON.stringify(k) + ":" + canon(v[k]))
        .join(",") +
      "}"
    );
  return JSON.stringify(v ?? null);
}

// A workout seen before, by the text it was last named from, so naming an
// account's workouts on every save costs one comparison each.
const seen = new Map();
// The name of a workout: a fingerprint of everything in it.
export async function nameOf(session) {
  const text = JSON.stringify(session),
    hit = seen.get(session.id);
  if (hit && hit.text === text) return hit.name;
  const sum = new Uint8Array(
    await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(canon(session)),
    ),
  );
  const name = [...sum.slice(0, 12)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  seen.set(session.id, { text, name });
  return name;
}

// Whether every workout can be told apart by its id. If not, they all stay
// in the account document, as they always were.
const distinct = (list) =>
  list.every((t) => t && typeof t.id === "string" && t.id) &&
  new Set(list.map((t) => t.id)).size === list.length;

// The account as it is sent: its workouts taken out, their names left in
// their place. Gives the document, the names in order as [id, name], and
// each workout by its name.
export async function split(raw) {
  const list = raw.sessions,
    bodies = new Map();
  // An account holds no list of names on this device; one that arrives
  // with it (an older copy of the app keeps what it does not know) is not
  // sent on.
  const { workouts: _, ...rest } = raw;
  if (
    !Array.isArray(list) ||
    !list.length ||
    !distinct(list) ||
    // Without the browser's fingerprinting (an insecure page), workouts
    // stay in the document.
    !globalThis.crypto?.subtle
  )
    return { payload: rest, refs: [], bodies };
  const refs = [];
  for (const t of list) {
    const name = await nameOf(t);
    refs.push([t.id, name]);
    bodies.set(name, t);
  }
  return {
    payload: { ...rest, sessions: [], workouts: { version: 1, refs } },
    refs,
    bodies,
  };
}

// The names an account document lists. A list that cannot be read is an
// error, never an account with fewer workouts.
export function refsOf(payload) {
  const w = payload?.workouts;
  if (w == null) return [];
  if (
    w.version !== 1 ||
    !Array.isArray(w.refs) ||
    !w.refs.every(
      (r) =>
        Array.isArray(r) && typeof r[0] === "string" && r[0] && NAME.test(r[1]),
    )
  )
    throw Error("This account's list of workouts cannot be read.");
  return w.refs;
}

// The account as the device keeps it: each named workout put back in its
// place, ahead of any still in the document itself (an older copy of the
// app records a new workout there).
export function merge(payload, bodies) {
  if (payload?.workouts == null) return payload;
  const { workouts: _, ...rest } = payload,
    own = rest.sessions || [],
    here = new Set(own.map((t) => t?.id)),
    out = [];
  for (const [id, name] of refsOf(payload)) {
    if (here.has(id)) continue;
    const body = bodies.get(name);
    if (!body || body.id !== id)
      throw Error("A workout is missing from this account's storage.");
    out.push(body);
  }
  return { ...rest, sessions: [...out, ...own] };
}

// The names a document lists that this device does not already hold.
// `held` is what the device last saved or loaded: the names by id, and the
// workouts themselves.
export function unheld(payload, held) {
  const mine = new Map((held?.sessions || []).map((t) => [t?.id, t])),
    have = new Map(),
    need = [];
  for (const [id, name] of refsOf(payload)) {
    if (held?.up?.[id] === name && mine.has(id)) have.set(name, mine.get(id));
    else need.push(name);
  }
  return { have, need };
}
