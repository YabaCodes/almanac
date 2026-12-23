import Dexie from "dexie";

// One compare-and-swap stream per account. Local edits are durable before the UI
// acknowledges them. The server sees a single atomic change even for a split
// payment or a workout that affects Today, Goals and Train simultaneously.
const table = "almanac_workspaces";
const db = new Dexie("almanac-unified-v1");
db.version(1).stores({ workspaces: "owner" });
const store = db.workspaces;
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
    flight;
  const status = (message) => {
    if (active) notify(message);
  };
  async function edit(next) {
    if (!active || conflict)
      throw Error("Check sync in Preferences before making more changes.");
    await db.transaction("rw", store, async () => {
      const item = await store.get(owner);
      if (!item || item.local !== local)
        throw Error("Another tab updated this account. Reload to continue.");
      item.state = next;
      item.local = crypto.randomUUID();
      item.pending = item.local;
      await store.put(item);
      local = item.local;
    });
    status("Saving…");
    clearTimeout(delay);
    delay = setTimeout(sync, 220);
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
        receive(newer.state);
      }
    }
    if ((await store.get(owner))?.pending) {
      delay = setTimeout(sync, 100);
      return;
    }
    status("Synced");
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
    const { error } = await client.auth.signOut({ scope: "local" });
    if (error) {
      active = true;
      throw error;
    }
    location.replace(location.pathname + "?unified=1");
  }
  return {
    first: cached.state,
    blueprint: cached.blueprint,
    owner,
    edit,
    listen,
    sync,
    signOut,
    useRemote,
    get conflict() {
      return conflict;
    },
  };
}
