import { test, expect } from "vitest";
// @ts-expect-error The unified workspace's calculations are plain JavaScript.
import { setOpening, balances } from "../../src/unified/domain.js";

const state = () => ({
  accounts: [
    { id: "salary", name: "Salary Account", value: 0 },
    { id: "saving", name: "Saving Account", value: 0 },
    { id: "cash", name: "Cash", value: 0 },
  ],
  rows: [] as Record<string, unknown>[],
  closed: {} as Record<string, unknown>,
  asset: 0,
});

test("starting balances carry savings and held tithe into the year", () => {
  const x = state();
  setOpening(x, {
    values: { salary: 20000, saving: 150000, cash: 3000 },
    saved: 100000,
    tithe: 12000,
  });
  const b = balances(x);
  expect(b.a).toEqual({ salary: 20000, saving: 150000, cash: 3000 });
  expect(b.cash).toBe(173000);
  expect(b.saving).toBe(100000);
  expect(b.tithe).toBe(12000);
  // Set-aside money is inside the balances, so what is free is the rest.
  expect(b.free).toBe(61000);
  // Tithe held belongs to the church, so it is not part of net worth.
  expect(b.net).toBe(161000);
});

test("giving the carried-over tithe brings the held amount back to zero", () => {
  const x = state();
  setOpening(x, { values: { saving: 50000 }, saved: 0, tithe: 12000 });
  x.rows.push({
    id: "t1",
    type: "tithe",
    date: "2027-01-10",
    from: "saving",
    amount: 12000,
  });
  const b = balances(x);
  expect(b.tithe).toBe(0);
  expect(b.a.saving).toBe(38000);
});

test("a workspace saved before held tithe existed still starts at zero", () => {
  const x = state();
  x.accounts[1].value = 5000;
  expect(balances(x).tithe).toBe(0);
});

test("set-aside amounts cannot exceed what the accounts hold", () => {
  const x = state();
  expect(() =>
    setOpening(x, { values: { saving: 10000 }, saved: 8000, tithe: 3000 }),
  ).toThrow("cannot exceed your starting balances");
  expect(() =>
    setOpening(x, {
      values: { salary: 50000, saving: 10000 },
      saved: 20000,
      tithe: 0,
    }),
  ).toThrow("Reserved savings cannot exceed opening cash");
  // A refused change leaves everything as it was.
  expect(x.accounts.map((a) => a.value)).toEqual([0, 0, 0]);
  expect("openTithe" in x).toBe(false);
});

test("amounts must be whole and not negative", () => {
  const x = state();
  for (const bad of [-1, 10.5, "abc"])
    expect(() =>
      setOpening(x, { values: { saving: bad }, saved: 0, tithe: 0 }),
    ).toThrow("whole amounts");
  setOpening(x, { values: { saving: "2500" }, saved: "", tithe: "500" });
  expect(x.accounts[1].value).toBe(2500);
  expect(balances(x).tithe).toBe(500);
});

test("an account left out keeps its balance", () => {
  const x = state();
  x.accounts[2].value = 700;
  setOpening(x, { values: { saving: 1000 }, saved: 0, tithe: 0 });
  expect(x.accounts.map((a) => a.value)).toEqual([0, 1000, 700]);
});

test("starting balances are locked once a month is closed", () => {
  const x = state();
  x.closed["2027-01"] = {};
  expect(() =>
    setOpening(x, { values: { saving: 1000 }, saved: 0, tithe: 0 }),
  ).toThrow("locked after closing a month");
});
