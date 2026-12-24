import { expect, test } from "vitest";
import {
  changeCategory,
  parent,
  ruled,
  own,
  // @ts-expect-error The unified workspace's modules are plain JavaScript.
} from "../../src/unified/groups.js";

const cats = () => ({
  cats: [
    { id: "food", name: "Food", ruleType: "cap", active: true },
    { id: "rent", name: "Rent", ruleType: "fixed", active: true },
    {
      id: "electricity-bill",
      name: "Electricity",
      ruleType: "fixed",
      active: true,
    },
    { id: "clothing", name: "Clothing & shoes", ruleType: "cap", active: true },
    { id: "u1", name: "Coffee", ruleType: "cap", parent: "food", active: true },
    { id: "tithe-cat", name: "Tithe", ruleType: "percentage", active: true },
  ],
});

test("an item can be renamed and its entries follow it by id", () => {
  const x = cats();
  changeCategory(x, "rent", { name: "  Apartment rent " });
  expect(x.cats[1]).toMatchObject({
    id: "rent",
    name: "Apartment rent",
    ruleType: "fixed",
  });
});

test("a flexible item can become a fixed bill and back", () => {
  const x = cats();
  changeCategory(x, "u1", { ruleType: "fixed" });
  expect(x.cats[4].ruleType).toBe("fixed");
  changeCategory(x, "u1", { ruleType: "cap" });
  expect(x.cats[4].ruleType).toBe("cap");
  changeCategory(x, "rent", { ruleType: "cap" });
  expect(x.cats[1].ruleType).toBe("cap");
});

test("names stay unique, whatever the letter case", () => {
  const x = cats();
  expect(() => changeCategory(x, "u1", { name: "food" })).toThrow("unique");
  expect(() => changeCategory(x, "u1", { name: " " })).toThrow("name");
  changeCategory(x, "u1", { name: "COFFEE" });
  expect(x.cats[4].name).toBe("COFFEE");
});

test("an item with a budget rule of its own keeps its type but can be renamed", () => {
  const x = cats();
  expect(ruled("electricity-bill")).toBe(true);
  expect(ruled("clothing")).toBe(true);
  expect(ruled("rent")).toBe(false);
  expect(() =>
    changeCategory(x, "electricity-bill", { ruleType: "cap" }),
  ).toThrow("type stays");
  expect(() => changeCategory(x, "clothing", { ruleType: "fixed" })).toThrow(
    "type stays",
  );
  changeCategory(x, "electricity-bill", { name: "Power", ruleType: "fixed" });
  expect(x.cats[2].name).toBe("Power");
});

test("only an item the account added can move to another group", () => {
  const x = cats();
  expect(own("u1")).toBe(true);
  expect(own("rent")).toBe(false);
  changeCategory(x, "u1", { parent: "health" });
  expect(parent(x.cats[4]).id).toBe("health");
  expect(() => changeCategory(x, "rent", { parent: "food" })).toThrow(
    "stay in their group",
  );
  expect(() => changeCategory(x, "u1", { parent: "nowhere" })).toThrow("group");
  changeCategory(x, "rent", { parent: "home", name: "Rent" });
  expect(parent(x.cats[1]).id).toBe("home");
});

test("the tithe and other worked-out items are not editable, and a failed change leaves the item as it was", () => {
  const x = cats();
  expect(() => changeCategory(x, "tithe-cat", { name: "Giving" })).toThrow(
    "cannot be edited",
  );
  expect(() => changeCategory(x, "missing", { name: "X" })).toThrow(
    "cannot be edited",
  );
  const before = JSON.stringify(x);
  expect(() =>
    changeCategory(x, "u1", { name: "Renamed", ruleType: "nope" }),
  ).toThrow();
  expect(JSON.stringify(x)).toBe(before);
});
