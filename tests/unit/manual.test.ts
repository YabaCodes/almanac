import { expect, test } from "vitest";
// @ts-expect-error The unified workspace's modules are plain JavaScript.
import { manual } from "../../src/unified/manual.js";

// The pages a guide button can open, as the workspace names them.
const pages: Record<string, string[]> = {
  Today: [""],
  Train: ["Workout", "Progress", "Library"],
  Money: ["Overview", "Budgets", "Activity", "Wealth"],
  Goals: ["Focus", "Habits", "Projects"],
  Life: ["Year", "Atlas", "Calendar", "Reviews"],
};
type Block = Record<string, unknown>;
type Section = {
  id: string;
  chip: string;
  title: string;
  lead: string;
  blocks: Block[];
};

test("every section has a title, a lead and something to read", () => {
  const all: Section[] = manual(2027);
  expect(all.map((s) => s.id)).toEqual([
    "start",
    "day",
    "week",
    "month",
    "year",
    "events",
    "links",
    "busy",
  ]);
  for (const s of all) {
    expect(s.chip && s.title && s.lead).toBeTruthy();
    expect(s.blocks.length).toBeGreaterThan(0);
    for (const b of s.blocks)
      expect(
        ["h", "p", "steps", "points", "rows", "cases", "go"].filter(
          (k) => k in b,
        ),
      ).toHaveLength(1);
  }
});

test("every page button opens a page that exists", () => {
  const gos = (manual(2027) as Section[]).flatMap((s) =>
    s.blocks.filter((b) => b.go).map((b) => b.go as string[]),
  );
  expect(gos.length).toBeGreaterThan(5);
  for (const [page, section, label] of gos) {
    expect(pages[page]).toBeDefined();
    expect(pages[page]).toContain(section);
    expect(label).toBeTruthy();
  }
});

test("the year in the text follows the account's year, and no amount of money is written in", () => {
  const text = JSON.stringify(manual(2031));
  expect(text).toContain("2031");
  expect(text).not.toContain("2027");
  expect(text).not.toMatch(/NT\$\s?\d/);
});
