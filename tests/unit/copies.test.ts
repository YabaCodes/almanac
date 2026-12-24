import { afterEach, beforeEach, expect, test, vi } from "vitest";
// @ts-expect-error The unified workspace's modules are plain JavaScript.
import { loadWorkspace } from "../../src/unified/cloud.js";
import { fakeAccountServer } from "./fakeAccountServer";

type Any = Record<string, any>;
const DAY = 86400000;
const workout = (id: string, title = "Legs") => ({
  id,
  date: "2027-01-04",
  title,
  status: "Complete",
  items: [],
});
const account = (rev: number, extra = {}) => ({
  version: 1,
  rev,
  year: 2027,
  rows: [{ id: "r1" }],
  checks: { "2027-01-04": { am: 1 } },
  sessions: [workout("s1")],
  ...extra,
});
const stops: Array<() => void> = [];
// A device with the app open: it syncs, then does its housekeeping.
async function device(client: Any, owner: string) {
  const sync = await loadWorkspace(client, owner);
  const status: string[] = [];
  stops.push(
    sync.listen(
      (m: string) => status.push(m),
      () => {},
    ),
  );
  await sync.sync();
  return { sync, status };
}
// Housekeeping runs after the sync, on its own.
const settled = (server: Any, check: () => void) =>
  vi.waitFor(check, { timeout: 2000 }).then(() => server);

beforeEach(() => {
  vi.stubGlobal("navigator", { onLine: true });
  const quiet = { addEventListener() {}, removeEventListener() {} };
  vi.stubGlobal("window", quiet);
  vi.stubGlobal("document", { ...quiet, visibilityState: "visible" });
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2027-01-04T08:00:00+08:00"));
});
afterEach(() => {
  for (const stop of stops.splice(0)) stop();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("the first copy is taken on its own once everything is saved, with the workouts in it", async () => {
  const owner = crypto.randomUUID();
  const { server, client } = fakeAccountServer(
    owner,
    account(0, { sessions: [] }),
  );
  const { sync } = await device(client, owner);
  await sync.edit(
    account(1, { sessions: [workout("s1"), workout("s2", "Back")] }),
  );
  await sync.sync();
  await settled(server, () => expect(server.copies).toHaveLength(1));
  const copy = server.copies[0];
  expect(copy.reason).toBe("weekly");
  expect(copy.user_id).toBe(owner);
  // A copy stands on its own: the workouts are in it, not named.
  expect(copy.payload.sessions.map((t: Any) => t.title)).toEqual([
    "Legs",
    "Back",
  ]);
  expect("workouts" in copy.payload).toBe(false);
  expect(copy.summary).toEqual({
    year: 2027,
    workouts: 2,
    entries: 1,
    days: 1,
  });
  // While the account itself keeps them apart.
  expect(server.state.sessions).toEqual([]);
});

test("no second copy within the week, and none when nothing has changed", async () => {
  const owner = crypto.randomUUID();
  const { server, client } = fakeAccountServer(owner, account(0));
  const { sync } = await device(client, owner);
  await settled(server, () => expect(server.copies).toHaveLength(1));
  // Three days on, with changes: still the one copy.
  vi.setSystemTime(Date.now() + 3 * DAY);
  await sync.edit(account(1, { checks: { "2027-01-07": { am: 1 } } }));
  await sync.sync();
  await settled(server, () => expect(server.revision).toBe(1));
  await new Promise((r) => setTimeout(r, 30));
  expect(server.copies).toHaveLength(1);
  // Eight days after the first: a second one, of the account as it is now.
  vi.setSystemTime(Date.now() + 5 * DAY);
  await sync.edit(account(2, { checks: { "2027-01-12": { am: 1 } } }));
  await sync.sync();
  await settled(server, () => expect(server.copies).toHaveLength(2));
  expect(server.copies[1].revision).toBe(2);
  // Another eight days with nothing changed: no third.
  vi.setSystemTime(Date.now() + 8 * DAY);
  await sync.sync();
  await new Promise((r) => setTimeout(r, 30));
  expect(server.copies).toHaveLength(2);
});

test("only the newest eight weekly copies are kept", async () => {
  const owner = crypto.randomUUID();
  const { server, client } = fakeAccountServer(owner, account(0));
  const { sync } = await device(client, owner);
  await settled(server, () => expect(server.copies).toHaveLength(1));
  for (let week = 1; week <= 10; week++) {
    vi.setSystemTime(Date.now() + 7 * DAY + 60000);
    await sync.edit(
      account(week, {
        checks: { ["2027-02-" + String(week).padStart(2, "0")]: { am: 1 } },
      }),
    );
    await sync.sync();
    await settled(server, () =>
      expect(server.copies.some((c: Any) => c.revision === week)).toBe(true),
    );
  }
  await settled(server, () => expect(server.copies).toHaveLength(8));
  expect(server.copies.map((c: Any) => c.revision)).toEqual([
    3, 4, 5, 6, 7, 8, 9, 10,
  ]);
});

test("a copy can be listed, read back whole, and one made by hand is kept beside the weekly ones", async () => {
  const owner = crypto.randomUUID();
  const { server, client } = fakeAccountServer(owner, account(0));
  const { sync } = await device(client, owner);
  await settled(server, () => expect(server.copies).toHaveLength(1));
  await sync.edit(
    account(1, { sessions: [workout("s1"), workout("s2", "Back")] }),
  );
  await sync.sync();
  await sync.copies.take("manual");
  const list = await sync.copies.list();
  expect(list.map((c: Any) => c.reason).sort()).toEqual(["manual", "weekly"]);
  expect(list.every((c: Any) => !("payload" in c))).toBe(true);
  const first = list.find((c: Any) => c.reason === "weekly");
  const back = await sync.copies.read(first.id);
  expect(back.sessions.map((t: Any) => t.id)).toEqual(["s1"]);
  expect(back.rev).toBe(0);
  await expect(sync.copies.read(crypto.randomUUID())).rejects.toThrow(
    "no longer kept",
  );
});

test("a copy is refused while a change is still waiting to be saved", async () => {
  const owner = crypto.randomUUID();
  const { server, client } = fakeAccountServer(owner, account(0));
  const sync = await loadWorkspace(client, owner);
  vi.stubGlobal("navigator", { onLine: false });
  await sync.edit(account(1));
  await expect(sync.copies.take("manual")).rejects.toThrow("synced");
  expect(server.copies).toHaveLength(0);
});

test("putting a copy back restores the account, workouts included, as one more save", async () => {
  const owner = crypto.randomUUID();
  const { server, client } = fakeAccountServer(owner, account(0));
  const { sync } = await device(client, owner);
  await settled(server, () => expect(server.copies).toHaveLength(1));
  const good = server.copies[0].id;
  // A bad day: the workout is gone and the entries with it.
  await sync.edit(account(1, { sessions: [], rows: [] }));
  await sync.sync();
  expect(server.state.workouts).toBeUndefined();
  // The screens take a copy of what is there now, then restore.
  const state = await sync.copies.read(good);
  await sync.copies.take("before-restore");
  await sync.edit({ ...state, rev: 2 });
  await sync.sync();
  expect(server.revision).toBe(2);
  expect(sync.conflict).toBe(false);
  expect(server.state.rows).toEqual([{ id: "r1" }]);
  expect(server.state.workouts.refs.map((r: string[]) => r[0])).toEqual(["s1"]);
  // And the account as it was before the restore is kept, to go back to.
  const undo = server.copies.find((c: Any) => c.reason === "before-restore");
  expect(undo!.payload.rows).toEqual([]);
  expect(undo!.revision).toBe(1);
});

test("where the server keeps no copies, nothing is attempted twice and the list says so", async () => {
  const owner = crypto.randomUUID();
  const { server, client } = fakeAccountServer(owner, account(0));
  server.noCopies = true;
  const { sync, status } = await device(client, owner);
  await sync.edit(account(1));
  await sync.sync();
  await new Promise((r) => setTimeout(r, 30));
  expect(status.at(-1)).toBe("Synced");
  expect(await sync.copies.list()).toBe(null);
  const asked = server.calls.filter((c: string) =>
    c.endsWith("almanac_workspace_backups"),
  ).length;
  await sync.edit(account(2));
  await sync.sync();
  await new Promise((r) => setTimeout(r, 30));
  expect(
    server.calls.filter((c: string) => c.endsWith("almanac_workspace_backups")),
  ).toHaveLength(asked);
  expect(server.revision).toBe(2);
});
