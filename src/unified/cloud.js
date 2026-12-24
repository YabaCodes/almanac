import Dexie from "dexie";
import {
  awaited,
  fits,
  fork,
  freeze,
  join,
  nextArchive,
  part,
  same,
  slim,
} from "./archive.js";
import { unheld, merge, split } from "./workouts.js";

// One compare-and-swap stream per account. Local edits are durable before the UI
// acknowledges them. The server sees a single atomic change even for a split
// payment or a workout that affects Today, Goals and Train simultaneously.
const table = "almanac_workspaces";
// A finished year is kept in a document of its own. A document is written
// once and never changed; the account's marker names the one it uses.
const yearTable = "almanac_workspace_years";
const db = new Dexie("almanac-unified-v1");
db.version(1).stores({ workspaces: "owner" });
db.version(2).stores({ workspaces: "owner", years: "[owner+year]" });
const store = db.workspaces,
  shelf = db.years;
// Each workout is a row of its own, named by its content; the account
// document lists the names. See workouts.js.
const partTable = "almanac_workout_sessions";
// Copies of the account, taken about once a week.
const copyTable = "almanac_workspace_backups";
const WEEK = 7 * 86400000,
  KEEP_WEEKLY = 8,
  KEEP_OTHER = 4;
// The server has no such table, so there is nothing to try.
const NO_TABLE = ["42P01", "PGRST205", "PGRST204"];
// A device's own copy of the account: `held.state` has its workouts in it,
// and `held.up` records the names the server's document lists for them.
const wrap = (owner, row, held) => ({
  owner,
  blueprint: row.blueprint,
  state: held.state,
  revision: row.revision,
  change: row.change_id,
  local: crypto.randomUUID(),
  ...(held.up ? { up: held.up } : {}),
});
// Named workouts from the server, a few at a time.
async function fetchParts(client, owner, names) {
  const out = new Map();
  for (let i = 0; i < names.length; i += 40) {
    const { data, error } = await client
      .from(partTable)
      .select("key,payload")
      .eq("user_id", owner)
      .in("key", names.slice(i, i + 40));
    if (error) throw error;
    for (const row of data || []) out.set(row.key, row.payload);
  }
  return out;
}
// The account as the server holds it, made whole: every workout its
// document names is put back, from what this device already holds where it
// can and from the server otherwise. A workout that cannot be had is an
// error; the account is never shown without it.
async function hydrate(client, owner, payload, held) {
  if (payload?.workouts == null) return { state: payload, up: null };
  const { have, need } = unheld(payload, held);
  if (need.length)
    for (const [name, body] of await fetchParts(client, owner, need))
      have.set(name, body);
  return {
    state: merge(payload, have),
    up: Object.fromEntries(payload.workouts.refs),
  };
}
// What a copy says about itself, so a list of them can be read without
// fetching any.
const describe = (state) => ({
  year: state.year ?? null,
  workouts: state.sessions?.length || 0,
  entries: state.rows?.length || 0,
  days: Object.keys(state.checks || {}).length,
});

async function remote(
  client,
  owner,
  columns = "blueprint,payload,revision,change_id",
) {
  const { data, error } = await client
    .from(table)
    .select(columns)
    .eq("user_id", owner)
    .maybeSingle();
  if (error) throw error;
  return data;
}
export async function loadWorkspace(client, owner) {
  let cached = await store.get(owner);
  if (!cached) {
    const row = await remote(client, owner);
    if (!row) return null;
    const held = await hydrate(client, owner, row.payload, null);
    cached = await db.transaction("rw", store, async () => {
      const local = await store.get(owner);
      if (local) return local;
      const initial = wrap(owner, row, held);
      await store.add(initial);
      return initial;
    });
  }
  let local = cached.local,
    notify = () => {},
    receive = () => {},
    active = true,
    conflict = false,
    delay,
    flight,
    // Stored years this device holds, by year; frozen, and shared by every
    // copy of the account the screens are given.
    docs = {},
    canStore = true,
    storeAfter = 0,
    // Whether the server keeps workouts in rows of their own, and copies.
    canSplit = true,
    sweepAfter = 0,
    canCopy = true,
    copyAfter = 0,
    // Whether the account, as last seen here, has a year to put away. It
    // saves reading the whole account back after every save just to look.
    due = !!nextArchive(cached.state);
  const status = (message) => {
    if (active) notify(message);
  };
  // Bring the stored years an account asks for on to this device: from its
  // own shelf first, then from the server. Returns how many arrived.
  async function gather(raw) {
    const want = awaited(raw).filter((y) => !fits(raw, docs[y]));
    let got = 0;
    for (const y of want) {
      const kept = await shelf.get([owner, y]);
      if (fits(raw, kept?.doc)) {
        docs[y] = freeze(kept.doc);
        got++;
      }
    }
    const need = want.filter((y) => !fits(raw, docs[y]));
    if (!need.length || !navigator.onLine) return got;
    try {
      const { data, error } = await client
        .from(yearTable)
        .select("year,payload")
        .eq("user_id", owner)
        .in(
          "id",
          need.map((y) => raw.past[y].id),
        );
      if (error) throw error;
      for (const row of data || []) {
        if (!fits(raw, row.payload)) continue;
        await shelf.put({ owner, year: row.year, doc: row.payload });
        docs[row.year] = freeze(row.payload);
        got++;
      }
    } catch {
      /* Offline or unavailable: the year stays a marker and is asked for
         again on the next sync. */
    }
    return got;
  }
  // A slow connection must not hold the app closed: what has not arrived in
  // a few seconds is joined on when it does.
  await Promise.race([
    gather(cached.state).catch(() => 0),
    new Promise((done) => setTimeout(done, 6000)),
  ]);
  // The account as the screens are given it, remembering how many stored
  // years it still lacked.
  let lacking = 0;
  const give = (raw) => {
    const view = join(raw, docs);
    lacking = awaited(view).length;
    return view;
  };
  const first = give(cached.state);
  // Show any stored year that arrived since the screens were last given the
  // account.
  async function fill() {
    if (!lacking) return;
    const item = await store.get(owner);
    if (!item || item.local !== local) return;
    await gather(item.state);
    // Read again: the account may have been edited while the year was on
    // its way, and the screens must never be handed an older one.
    const now = await store.get(owner);
    if (
      active &&
      now?.local === local &&
      awaited(join(now.state, docs)).length < lacking
    )
      receive(give(now.state), true);
  }
  // Store the named workouts. Storing one that is already there only marks
  // it as still in use. False when the server has no place for them.
  async function upload(todo, bodies) {
    for (let i = 0; i < todo.length; i += 20) {
      const { error } = await client.from(partTable).upsert(
        todo.slice(i, i + 20).map(([, name]) => ({
          user_id: owner,
          key: name,
          payload: bodies.get(name),
        })),
        { onConflict: "user_id,key" },
      );
      if (error) {
        if (!NO_TABLE.includes(error.code)) throw error;
        canSplit = false;
        return false;
      }
    }
    return true;
  }
  // The document to send for an account, once every workout it names is on
  // the server: only those the server's document does not already list are
  // sent. `up` is what the server's document lists now. Where the server
  // keeps no rows for workouts, the account is sent whole, as it always was.
  async function outgoing(state, up) {
    if (canSplit) {
      const cut = await split(state);
      if (!cut.refs.length) return { payload: cut.payload, up: {} };
      const todo = cut.refs.filter(([id, name]) => up?.[id] !== name);
      if (!todo.length || (await upload(todo, cut.bodies)))
        return { payload: cut.payload, up: Object.fromEntries(cut.refs) };
    }
    const { workouts: _, ...whole } = state;
    return { payload: whole, up: null };
  }
  // Run a short step with no sync in flight, holding the next one off.
  function alone(step) {
    if (flight) return flight.then(() => alone(step));
    flight = step().finally(() => {
      flight = null;
    });
    return flight;
  }
  // Put the next finished year away. Its document is stored and read back
  // first, which can take a while and holds nothing up. Only then is the
  // year taken out of the account, in one conditional update that gives way
  // to any save made in the meantime.
  async function putAway() {
    if (!due || !canStore || Date.now() < storeAfter || !navigator.onLine)
      return;
    const base = await store.get(owner);
    if (!base || base.pending || base.local !== local) return;
    const job = nextArchive(base.state);
    if (!job) return;
    storeAfter = Date.now() + 600000;
    const doc = { ...job.doc, id: crypto.randomUUID() };
    // Always a new row: a document another device may already rely on is
    // never written over.
    const kept = await client
      .from(yearTable)
      .insert({ user_id: owner, year: job.year, id: doc.id, payload: doc })
      .select("payload")
      .maybeSingle();
    if (kept.error) {
      if (NO_TABLE.includes(kept.error.code)) canStore = false;
      return;
    }
    if (!same(kept.data?.payload, doc)) return;
    await alone(async () => {
      const saved = await store.get(owner);
      // The account was edited while the year was being stored: its
      // document is harmless where it is, and this is tried again soon.
      if (
        !active ||
        conflict ||
        !saved ||
        saved.pending ||
        saved.local !== base.local ||
        saved.revision !== base.revision
      ) {
        storeAfter = Date.now() + 60000;
        return;
      }
      const next = { ...slim(saved.state, doc), rev: saved.revision + 1 },
        change = crypto.randomUUID(),
        out = await outgoing(next, saved.up);
      const { data, error } = await client
        .from(table)
        .update({ payload: out.payload, revision: next.rev, change_id: change })
        .eq("user_id", owner)
        .eq("revision", saved.revision)
        .select("revision,change_id")
        .maybeSingle();
      // Another device saved first: tried again later on the newer account.
      if (error || !data || data.change_id !== change) return;
      await shelf.put({ owner, year: job.year, doc });
      docs[job.year] = freeze(doc);
      let shown;
      await db.transaction("rw", store, async () => {
        const item = await store.get(owner);
        if (!item || item.revision !== saved.revision) return;
        // The server has moved on by this one change either way.
        item.revision = data.revision;
        item.change = data.change_id;
        if (out.up) item.up = out.up;
        else delete item.up;
        // An edit made here in the last moment was made on the whole
        // account. It stays as it is and is saved whole, on top.
        if (!item.pending && item.local === saved.local) {
          item.state = next;
          item.local = crypto.randomUUID();
          local = item.local;
          shown = item.state;
          due = !!nextArchive(next);
        }
        await store.put(item);
      });
      if (shown && active) receive(give(shown), true);
      storeAfter = 0;
    });
  }
  // Have the server clear away workout rows no account document names any
  // more: earlier versions of an edited workout, and those of a year since
  // put away. The server decides, from the document it holds at that moment,
  // and leaves anything stored or marked in the last day.
  async function sweep() {
    if (!canSplit || Date.now() < sweepAfter || !navigator.onLine) return;
    const item = await store.get(owner);
    if (!item?.up || item.pending) return;
    sweepAfter = Date.now() + 6 * 3600000;
    await client.rpc("almanac_clear_unlisted_workouts");
  }
  // A copy of the account as it is saved now. Only a saved account is
  // copied, so a copy is always something the server once held.
  async function copyNow(reason = "manual") {
    const item = await store.get(owner);
    if (!item || item.pending || item.local !== local || conflict)
      throw Error("Wait until everything is synced, then try again.");
    const id = crypto.randomUUID();
    const { error } = await client.from(copyTable).insert({
      user_id: owner,
      id,
      reason,
      revision: item.revision,
      summary: describe(item.state),
      payload: item.state,
    });
    if (error) {
      if (NO_TABLE.includes(error.code)) canCopy = false;
      throw error;
    }
    return id;
  }
  // The copies the server holds, newest first; null where it keeps none.
  async function listCopies() {
    if (!canCopy) return null;
    const { data, error } = await client
      .from(copyTable)
      .select("id,taken_at,reason,revision,summary")
      .eq("user_id", owner)
      .order("taken_at", { ascending: false })
      .limit(60);
    if (error) {
      if (!NO_TABLE.includes(error.code)) throw error;
      canCopy = false;
      return null;
    }
    return data || [];
  }
  // One copy's account, as the screens read an account: with the finished
  // years it names put back. Those are stored apart and never change, so a
  // copy does not carry them; one that is not on this device is fetched.
  async function readCopy(id) {
    const { data, error } = await client
      .from(copyTable)
      .select("payload")
      .eq("user_id", owner)
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    const raw = data?.payload;
    if (!raw) throw Error("That copy is no longer kept.");
    const own = {};
    for (const y of awaited(raw)) {
      if (fits(raw, docs[y])) own[y] = docs[y];
      else {
        const kept = await shelf.get([owner, y]);
        if (fits(raw, kept?.doc)) own[y] = freeze(kept.doc);
      }
    }
    const need = awaited(raw).filter((y) => !own[y]);
    if (need.length) {
      const got = await client
        .from(yearTable)
        .select("year,payload")
        .eq("user_id", owner)
        .in(
          "id",
          need.map((y) => raw.past[y].id),
        );
      if (got.error) throw got.error;
      for (const row of got.data || [])
        if (fits(raw, row.payload)) own[row.year] = freeze(row.payload);
    }
    const view = join(raw, own);
    if (awaited(view).length)
      throw Error("A finished year in that copy could not be loaded.");
    return view;
  }
  // Drop copies beyond the ones kept: the newest weekly ones, and the newest
  // few made by hand or before a restore.
  async function prune(list) {
    const weekly = list.filter((c) => c.reason === "weekly"),
      other = list.filter((c) => c.reason !== "weekly"),
      old = [...weekly.slice(KEEP_WEEKLY), ...other.slice(KEEP_OTHER)];
    if (old.length)
      await client
        .from(copyTable)
        .delete()
        .eq("user_id", owner)
        .in(
          "id",
          old.map((c) => c.id),
        );
  }
  // Take the week's copy when one is due: seven days after the last, and
  // only if the account has changed since.
  async function weekly() {
    if (!canCopy || Date.now() < copyAfter || !navigator.onLine) return;
    const item = await store.get(owner);
    if (!item || item.pending || item.local !== local) return;
    // Whatever happens next, not again within the hour.
    copyAfter = Date.now() + 3600000;
    if (item.copied <= Date.now() && Date.now() - item.copied < WEEK) {
      copyAfter = item.copied + WEEK;
      return;
    }
    const list = await listCopies();
    if (!list) return;
    const last = list.find((c) => c.reason === "weekly");
    let at = last ? Date.parse(last.taken_at) : 0;
    if (Date.now() - at >= WEEK && last?.revision !== item.revision) {
      const id = await copyNow("weekly");
      at = Date.now();
      list.unshift({ id, reason: "weekly" });
    } else if (Date.now() - at >= WEEK) at = Date.now() - WEEK + 86400000;
    await prune(list);
    await db.transaction("rw", store, async () => {
      const now = await store.get(owner);
      if (!now) return;
      now.copied = at;
      await store.put(now);
    });
    copyAfter = at + WEEK;
  }
  // Housekeeping once everything is saved: bring stored years on to this
  // device, put the next finished one away, clear unused workout rows and
  // take the week's copy. It runs beside the sync, never in its way, and
  // anything that fails is simply tried again later.
  let tidying = false;
  const quiet = (step) => () => step().catch(() => {});
  function tidy() {
    if (tidying || !active || conflict) return;
    tidying = true;
    fill()
      .then(putAway)
      .catch(() => {})
      .then(quiet(sweep))
      .then(quiet(weekly))
      .finally(() => {
        tidying = false;
      });
  }
  async function edit(next) {
    if (!active || conflict)
      throw Error("Check sync in Preferences before making more changes.");
    // Stored years are not part of what is saved.
    const raw = part(next, docs);
    due = !!nextArchive(raw);
    await db.transaction("rw", store, async () => {
      const item = await store.get(owner);
      if (!item || item.local !== local)
        throw Error("Another tab updated this account. Reload to continue.");
      item.state = raw;
      item.local = crypto.randomUUID();
      item.pending = item.local;
      await store.put(item);
      local = item.local;
    });
    status("Saving…");
    clearTimeout(delay);
    delay = setTimeout(sync, 220);
    return give(raw);
  }
  async function run() {
    if (!navigator.onLine) {
      status("Offline · on device");
      return;
    }
    if ((await client.auth.getSession()).data.session?.user.id !== owner)
      throw Error("Session changed");
    const saved = await store.get(owner);
    if (!saved || !active) return;
    if (saved.local !== local) {
      status("Reload for new edits");
      return;
    }
    if (saved.pending) {
      // Remember each change sent on this base, so one that lands without its
      // reply arriving is recognised as this device's own on the next attempt.
      const tried = saved.sent || [];
      if (!tried.includes(saved.pending))
        await db.transaction("rw", store, async () => {
          const item = await store.get(owner);
          if (!item || item.revision !== saved.revision) return;
          item.sent = [...tried, saved.pending].slice(-20);
          await store.put(item);
        });
      const out = await outgoing(saved.state, saved.up);
      const payload = { ...out.payload, rev: saved.revision + 1 };
      const { data, error } = await client
        .from(table)
        .update({ payload, revision: payload.rev, change_id: saved.pending })
        .eq("user_id", owner)
        .eq("revision", saved.revision)
        .select("revision,change_id")
        .maybeSingle();
      if (error) throw error;
      const ack = data || (await remote(client, owner, "revision,change_id"));
      if (!active) return;
      // An earlier upload from this device landed and its reply was lost. The
      // pending edits were made on top of it, so it becomes the base to save on.
      const landed =
        !!ack &&
        ack.change_id !== saved.pending &&
        ack.revision === saved.revision + 1 &&
        tried.includes(ack.change_id);
      if (!ack || (ack.change_id !== saved.pending && !landed)) {
        // Anything else at the head came from another device. Never overwrite
        // it on a stale base.
        conflict = true;
        status("Sync conflict · review");
        return;
      }
      await db.transaction("rw", store, async () => {
        const after = await store.get(owner);
        if (!after || after.revision !== saved.revision) return;
        after.change = ack.change_id;
        after.revision = ack.revision;
        delete after.sent;
        // What the server's document lists now. After a save that landed
        // unseen, nothing is taken as stored: the next save sends every
        // workout again.
        if (out.up && !landed) after.up = out.up;
        else delete after.up;
        if (!landed && after.pending === saved.pending) delete after.pending;
        await store.put(after);
      });
      const latest = await store.get(owner);
      if (latest?.pending) {
        delay = setTimeout(sync, 100);
        return;
      }
      status("Synced");
      tidy();
      return;
    }
    const head = await remote(client, owner, "revision");
    if (!head) throw Error("Workspace unavailable");
    if (head.revision > saved.revision) {
      const fresh = await remote(client, owner);
      if (!active || !fresh) return;
      const newer = wrap(
        owner,
        fresh,
        await hydrate(client, owner, fresh.payload, {
          up: saved.up,
          sessions: saved.state.sessions,
        }),
      );
      if (!active) return;
      const applied = await db.transaction("rw", store, async () => {
        const now = await store.get(owner);
        if (!now || now.local !== saved.local || now.pending) return false;
        await store.put(newer);
        return true;
      });
      if (applied) {
        local = newer.local;
        due = !!nextArchive(newer.state);
        await gather(newer.state);
        if (active) receive(give(newer.state));
      }
    }
    if ((await store.get(owner))?.pending) {
      delay = setTimeout(sync, 100);
      return;
    }
    status("Synced");
    tidy();
  }
  function sync() {
    if (!active || conflict) return;
    if (flight) {
      clearTimeout(delay);
      delay = setTimeout(sync, 750);
      return flight;
    }
    flight = run()
      .catch(() => status("Sync pending · retry"))
      .finally(() => {
        flight = null;
      });
    return flight;
  }
  function listen(onStatus, onRemote) {
    notify = onStatus;
    receive = onRemote;
    function refresh() {
      if (document.visibilityState === "visible") sync();
    }
    const timer = setInterval(refresh, 30000);
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    document.addEventListener("visibilitychange", refresh);
    sync();
    return () => {
      active = false;
      clearTimeout(delay);
      clearInterval(timer);
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
      document.removeEventListener("visibilitychange", refresh);
    };
  }
  async function useRemote() {
    const fresh = await remote(client, owner);
    if (!fresh) throw Error("Reconnect to your account.");
    const held = await hydrate(client, owner, fresh.payload, null);
    await db.transaction("rw", store, async () => {
      if ((await store.get(owner))?.local !== local)
        throw Error("Reload this tab first.");
      await store.put(wrap(owner, fresh, held));
    });
    location.reload();
  }
  async function signOut() {
    await sync();
    if ((await store.get(owner))?.pending)
      throw Error("Finish syncing before signing out.");
    active = false;
    await store.delete(owner);
    await shelf
      .where("[owner+year]")
      .between([owner, Dexie.minKey], [owner, Dexie.maxKey])
      .delete();
    const { error } = await client.auth.signOut({ scope: "local" });
    if (error) {
      active = true;
      throw error;
    }
    location.replace(location.pathname + "?unified=1");
  }
  return {
    first,
    blueprint: cached.blueprint,
    owner,
    edit,
    // A copy of the account to change.
    fork: (state) => fork(state, docs),
    listen,
    sync,
    signOut,
    useRemote,
    // Copies of the account kept on the server.
    copies: { list: listCopies, take: copyNow, read: readCopy },
    get conflict() {
      return conflict;
    },
  };
}
