import { afterEach, beforeEach, expect, test, vi } from "vitest";
import Dexie from "dexie";
// @ts-expect-error The unified workspace's modules are plain JavaScript.
import { loadWorkspace } from "../../src/unified/cloud.js";
import { fakeAccountServer } from "./fakeAccountServer";

type Any = Record<string, any>;
const DAY = 86400000;
const workout = (id: string, extra = {}) => ({
  id,
  date: "2027-01-04",
  title: "Legs",
  status: "Complete",
  items: [{ id: "i1", exerciseId: "squat", log: [{ kg: 80, reps: 5 }] }],
  ...extra,
});
const account = (rev: number, sessions: unknown[], extra = {}) => ({
  version: 1,
  rev,
  rows: [],
  checks: {},
  sessions,
  ...extra,
});
// What a device was told since it started listening.
const stops: Array<() => void> = [];
const listening = async (sync: Any) => {
  const heard = { status: [] as string[], remote: [] as Any[] };
  stops.push(
    sync.listen(
      (m: string) => heard.status.push(m),
      (s: Any) => heard.remote.push(s),
    ),
  );
  // Listening starts a sync of its own; let it finish first.
  await sync.sync();
  return heard;
};
// A second device: this one's own copy of the account is gone.
const forget = async (owner: string) => {
  const raw = new Dexie("almanac-unified-v1");
  await raw.open();
  await raw.table("workspaces").delete(owner);
  raw.close();
};
const names = (server: Any) =>
  (server.state.workouts?.refs || []).map((r: string[]) => r[1]);

beforeEach(() => {
  vi.stubGlobal("navigator", { onLine: true });
  // The storage layer listens for the page coming back and going online.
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

test("a saved account keeps its workouts in rows of their own, and the device still holds them", async () => {
  const owner = crypto.randomUUID();
  const { server, client } = fakeAccountServer(owner, account(0, []));
  const sync = await loadWorkspace(client, owner);
  const shown = await sync.edit(
    account(1, [workout("s1"), workout("s2", { title: "Back" })]),
  );
  await sync.sync();
  expect(server.revision).toBe(1);
  expect(server.state.sessions).toEqual([]);
  expect(server.state.workouts.refs.map((r: string[]) => r[0])).toEqual([
    "s1",
    "s2",
  ]);
  expect(server.parts.size).toBe(2);
  expect(shown.sessions).toHaveLength(2);
  expect(
    (await loadWorkspace(client, owner)).first.sessions.map(
      (t: Any) => t.title,
    ),
  ).toEqual(["Legs", "Back"]);
});

test("an edit to one workout sends that workout and nothing else", async () => {
  const owner = crypto.randomUUID();
  const { server, client } = fakeAccountServer(owner, account(0, []));
  const sync = await loadWorkspace(client, owner);
  await sync.edit(account(1, [workout("s1"), workout("s2"), workout("s3")]));
  await sync.sync();
  expect(server.uploaded).toHaveLength(3);
  const before = names(server);
  // A tick elsewhere in the account sends no workout at all.
  await sync.edit(
    account(2, [workout("s1"), workout("s2"), workout("s3")], {
      checks: { "2027-01-04": { am: 1 } },
    }),
  );
  await sync.sync();
  expect(server.uploaded).toHaveLength(3);
  expect(names(server)).toEqual(before);
  // A set logged in the second workout sends only the second.
  await sync.edit(
    account(3, [
      workout("s1"),
      workout("s2", { title: "Legs, heavier" }),
      workout("s3"),
    ]),
  );
  await sync.sync();
  expect(server.uploaded).toHaveLength(4);
  const after = names(server);
  expect([after[0], after[2]]).toEqual([before[0], before[2]]);
  expect(after[1]).not.toBe(before[1]);
  expect(server.parts.get(after[1])!.payload.title).toBe("Legs, heavier");
  expect(server.revision).toBe(3);
});

test("a second device loads the whole account from the rows", async () => {
  const owner = crypto.randomUUID();
  const { server, client } = fakeAccountServer(owner, account(0, []));
  const first = await loadWorkspace(client, owner);
  const whole = account(1, [
    workout("s1"),
    workout("s2", { title: "Back" }),
    workout("s3", { status: "Active" }),
  ]);
  await first.edit(whole);
  await first.sync();
  await forget(owner);
  const second = await loadWorkspace(client, owner);
  expect(second.first.sessions).toEqual(whole.sessions);
  expect("workouts" in second.first).toBe(false);
  // Saving from the second device sends no workout again.
  const sent = server.uploaded.length;
  await second.edit({
    ...second.first,
    rev: 2,
    checks: { "2027-01-04": { am: 1 } },
  });
  await second.sync();
  expect(server.revision).toBe(2);
  expect(server.uploaded).toHaveLength(sent);
});

test("this device, still open, picks up the other device's workout on its next sync", async () => {
  const owner = crypto.randomUUID();
  const { server, client } = fakeAccountServer(owner, account(0, []));
  const mine = await loadWorkspace(client, owner);
  await mine.edit(account(1, [workout("s1"), workout("s2")]));
  await mine.sync();
  const heard = await listening(mine);
  // Another device saves a third workout: a row, then the document naming it.
  const { split } = await import("../../src/unified/workouts.js" as string);
  const cut = await split(
    account(2, [
      workout("s1"),
      workout("s2"),
      workout("s3", { title: "Push" }),
    ]),
  );
  server.parts.set(cut.refs[2][1], {
    payload: cut.bodies.get(cut.refs[2][1]),
    saved: Date.now(),
  });
  server.state = cut.payload;
  server.revision = 2;
  server.change = crypto.randomUUID();
  server.fetched.length = 0;
  await mine.sync();
  expect(heard.remote.at(-1)!.sessions.map((t: Any) => t.title)).toEqual([
    "Legs",
    "Legs",
    "Push",
  ]);
  expect(server.fetched).toEqual([cut.refs[2][1]]);
  // And its next save is made on that account, with nothing sent twice.
  const sent = server.uploaded.length;
  await mine.edit({
    ...heard.remote.at(-1)!,
    rev: 3,
    checks: { "2027-01-04": { pm: 1 } },
  });
  await mine.sync();
  expect(server.revision).toBe(3);
  expect(mine.conflict).toBe(false);
  expect(server.uploaded).toHaveLength(sent);
});

test("where the server has no rows for workouts, the account is saved whole, as before", async () => {
  const owner = crypto.randomUUID();
  const { server, client } = fakeAccountServer(owner, account(0, []));
  server.noParts = true;
  const sync = await loadWorkspace(client, owner);
  await sync.edit(account(1, [workout("s1"), workout("s2")]));
  await sync.sync();
  expect(server.revision).toBe(1);
  expect(server.state.sessions).toHaveLength(2);
  expect("workouts" in server.state).toBe(false);
  await sync.edit(account(2, [workout("s1"), workout("s2"), workout("s3")]));
  await sync.sync();
  expect(server.state.sessions).toHaveLength(3);
  expect(server.parts.size).toBe(0);
});

test("if a workout cannot be stored, the account is not saved either, and both are once it can", async () => {
  const owner = crypto.randomUUID();
  const { server, client } = fakeAccountServer(owner, account(0, []));
  const sync = await loadWorkspace(client, owner);
  const heard = await listening(sync);
  server.partsDown = true;
  await sync.edit(account(1, [workout("s1")]));
  await sync.sync();
  expect(server.revision).toBe(0);
  expect(server.state.sessions).toEqual([]);
  expect(heard.status.at(-1)).toBe("Sync pending · retry");
  // Nothing was lost on the device meanwhile.
  expect((await loadWorkspace(client, owner)).first.sessions).toHaveLength(1);
  server.partsDown = false;
  await sync.sync();
  expect(server.revision).toBe(1);
  expect(server.parts.has(names(server)[0])).toBe(true);
  expect(heard.status.at(-1)).toBe("Synced");
});

test("an account that names a workout the server does not hold is refused, not shown short", async () => {
  const owner = crypto.randomUUID();
  const { server, client } = fakeAccountServer(owner, account(0, []));
  const sync = await loadWorkspace(client, owner);
  await sync.edit(account(1, [workout("s1"), workout("s2")]));
  await sync.sync();
  server.parts.delete(names(server)[1]);
  await forget(owner);
  await expect(loadWorkspace(client, owner)).rejects.toThrow("missing");
});

test("after a save whose reply was lost, the next one sends every workout again", async () => {
  const owner = crypto.randomUUID();
  const { server, client } = fakeAccountServer(owner, account(0, []));
  const sync = await loadWorkspace(client, owner);
  await sync.edit(account(1, [workout("s1"), workout("s2")]));
  server.drop = true;
  await sync.sync(); // lands, the reply never arrives
  expect(server.revision).toBe(1);
  await sync.edit(account(2, [workout("s1"), workout("s2"), workout("s3")]));
  await sync.sync();
  await sync.sync();
  expect(sync.conflict).toBe(false);
  expect(server.revision).toBe(2);
  expect(names(server)).toHaveLength(3);
  for (const name of names(server)) expect(server.parts.has(name)).toBe(true);
});

test("earlier versions of an edited workout are cleared after a day, and the current ones never", async () => {
  const owner = crypto.randomUUID();
  const { server, client } = fakeAccountServer(owner, account(0, []));
  const sync = await loadWorkspace(client, owner);
  await listening(sync);
  await sync.edit(account(1, [workout("s1"), workout("s2")]));
  await sync.sync();
  await sync.edit(
    account(2, [workout("s1", { title: "Edited" }), workout("s2")]),
  );
  await sync.sync();
  expect(server.parts.size).toBe(3);
  await vi.waitFor(() =>
    expect(server.calls).toContain("rpc almanac_clear_unlisted_workouts"),
  );
  // Within the day nothing goes.
  expect(server.parts.size).toBe(3);
  // The app opened again two days on.
  vi.setSystemTime(Date.now() + 2 * DAY);
  await forget(owner);
  const later = await loadWorkspace(client, owner);
  await listening(later);
  await later.edit({
    ...later.first,
    rev: 3,
    checks: { "2027-01-06": { am: 1 } },
  });
  await later.sync();
  await vi.waitFor(() => expect(server.cleared).toBe(1));
  expect([...server.parts.keys()].sort()).toEqual([...names(server)].sort());
  expect(
    (await loadWorkspace(client, owner)).first.sessions.map(
      (t: Any) => t.title,
    ),
  ).toEqual(["Edited", "Legs"]);
});
