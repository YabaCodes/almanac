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
// The server has no table for stored years, so there is nothing to try.
const NO_TABLE = ["42P01", "PGRST205", "PGRST204"];
const wrap = (owner, row) => ({
  owner,
  blueprint: row.blueprint,
  state: row.payload,
  revision: row.revision,
  change: row.change_id,
  local: crypto.randomUUID(),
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
    cached = await db.transaction("rw", store, async () => {
      const local = await store.get(owner);
      if (local) return local;
      const initial = wrap(owner, row);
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
        change = crypto.randomUUID();
      const { data, error } = await client
        .from(table)
        .update({ payload: next, revision: next.rev, change_id: change })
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
  // Housekeeping once everything is saved: bring stored years on to this
  // device and put the next finished one away. It runs beside the sync, never
  // in its way, and anything that fails is simply tried again later.
  let tidying = false;
  function tidy() {
    if (tidying || !active || conflict) return;
    tidying = true;
    fill()
      .then(putAway)
      .catch(() => {})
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
      const payload = { ...saved.state, rev: saved.revision + 1 };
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
      const newer = wrap(owner, fresh);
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
    await db.transaction("rw", store, async () => {
      if ((await store.get(owner))?.local !== local)
        throw Error("Reload this tab first.");
      await store.put(wrap(owner, fresh));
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
    get conflict() {
      return conflict;
    },
  };
}
