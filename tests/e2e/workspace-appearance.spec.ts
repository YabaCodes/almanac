import { test, expect, type Page } from "@playwright/test";
import { makeState, OWNER, TODAY } from "./workspace/account";
import { go, openWorkspace, sheet, saved } from "./workspace/open";
import { wholeAccount } from "./workspace/server";

test.use({ serviceWorkers: "block" });
test.beforeEach(async ({ page }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript((owner) => {
    const key = "almanac:appearance:" + owner;
    if (!localStorage.getItem(key))
      localStorage.setItem(key, JSON.stringify({ v42: true }));
  }, OWNER);
});
const close = (page: Page) =>
  sheet(page).getByRole("button", { name: "Close", exact: true }).click();
const prefs = (page: Page) => page.locator(".v-account").click();
test("Palette follows this device without changing the account or Original preference", async ({
  page,
  context,
}) => {
  const ws = await openWorkspace(page, context);
  const root = page.locator("html");
  await prefs(page);
  const d = sheet(page);
  await expect(d.getByText("Obsidian Glass", { exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await d.getByText("Pearl Matrix", { exact: true }).click();
  await expect(root).toHaveAttribute("data-appearance", "pearl");

  await close(page);
  await page.reload();
  await expect(page.locator(".p-count .pm-digits")).toBeVisible();
  await go(page, "Money");
  const grid = page.locator(".v-spend .pm-grid");
  await expect(grid).toHaveCount(0);
  await page.getByRole("button", { name: "Show balances" }).click();
  await expect(grid).toBeVisible();
  await page.getByRole("button", { name: "Hide balances" }).click();
  await expect(grid).toHaveCount(0);

  await prefs(page);
  await d.getByText("Follow system", { exact: true }).click();
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(root).not.toHaveAttribute("data-appearance", "pearl");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(root).toHaveAttribute("data-appearance", "pearl");
  await d.getByText("Original", { exact: true }).click();
  await expect(root).not.toHaveAttribute("data-appearance", "pearl");
  expect(ws.server.saves).toBe(0);
  expect(ws.errors).toEqual([]);
});

for (const pearl of [false, true])
  test(
    (pearl ? "Pearl" : "Obsidian") +
      " volume and dated measurements preserve existing records",
    async ({ page, context }) => {
      if (pearl) await page.setViewportSize({ width: 360, height: 740 });
      const state = makeState();
      state.measures = [
        { date: "2027-02-02", kg: "78.5", waist: "84", fat: "18" },
        { date: "2027-03-01", kg: "78", waist: "83", fat: "17.9" },
        { date: "2027-03-14", kg: "77.5", waist: "82", fat: "17.5" },
      ];
      state.sessions = [
        {
          id: "sample",
          title: "Example",
          date: TODAY,
          at: Date.parse(TODAY),
          finished: Date.parse(TODAY) + 60000,
          status: "Completed",
          items: [
            "chest",
            "triceps",
            "biceps",
            "lats",
            "upper_back",
            "quads",
            "calves",
          ].map((primaryMuscle, i) => ({
            id: "test" + i,
            exerciseId: "test" + i,
            ex: { ...state.ex[0], primaryMuscle, secondaryMuscles: ["abs"] },
            logs: Array.from({ length: (i % 3) + 1 }, () => ({
              done: true,
              weight: "12",
              reps: "8",
              kind: "normal",
            })),
          })),
        },
      ];
      const ws = await openWorkspace(page, context, { state });
      const d = sheet(page);

      if (pearl) {
        await prefs(page);
        await d.getByText("Pearl Matrix", { exact: true }).click();
        await close(page);
      }
      await go(page, "Train", "Progress");

      await page.getByText("Muscle volume", { exact: true }).first().click();
      await expect(d.locator(".volumeRow")).toHaveCount(18);
      const regions = () =>
        d
          .locator("[data-zone]")
          .evaluateAll((nodes) =>
            nodes.map((n) => n.getAttribute("data-zone")),
          );
      const upper = await regions();

      await d.locator("[data-zone=abs] path").first().click();
      await expect(d.locator(".selectedMuscle")).toContainText("6.5 sets");
      await d.getByText("Lower", { exact: true }).click();
      await expect(d.locator("[data-zone=calves]")).toBeVisible();
      expect(new Set([...upper, ...(await regions())]).size).toBe(18);
      await d.getByText("4 weeks", { exact: true }).click();
      await expect(d.locator("[data-zone=calves]")).toHaveAttribute(
        "aria-pressed",
        "true",
      );

      await close(page);
      await page
        .getByText("Body measurements", { exact: true })
        .first()
        .click();

      await d.locator(".seg").getByText("Waist", { exact: true }).click();
      await d.getByLabel("Weight in kg").fill("10");
      await d.getByRole("button", { name: "Save check-in" }).click();
      await expect(d.getByRole("alert")).toContainText("between 20 and 400");
      expect(ws.server.saves).toBe(0);
      await d.getByLabel("Weight in kg").fill("77.1");
      await d.getByLabel("Waist in cm").fill("81.5");
      await d.getByRole("button", { name: "Save check-in" }).click();
      await saved(ws, 1);
      await expect(d.locator(".past")).toHaveCount(4);
      await d.locator(".past").last().click();
      await expect(d.getByLabel("Weight in kg")).toHaveValue("78.5");
      await d.getByLabel("Check-in date").fill(TODAY);
      await expect(d.getByLabel("Weight in kg")).toHaveValue("77.1");
      await d.getByLabel("Waist in cm").fill("81");
      await d.getByRole("button", { name: "Update check-in" }).click();
      await saved(ws, 2);
      const data = wholeAccount(ws.server);
      expect(data.measures).toEqual([
        ...state.measures,
        { date: TODAY, kg: "77.1", waist: "81", fat: "" },
      ]);
      expect(data.sessions).toEqual(state.sessions);
      expect(ws.errors).toEqual([]);
    },
  );

test("Switching system appearance keeps an unsaved check-in open", async ({
  page,
  context,
}) => {
  const ws = await openWorkspace(page, context);
  await page.emulateMedia({ colorScheme: "dark" });
  await prefs(page);
  const d = sheet(page);
  await d.getByText("Follow system", { exact: true }).click();
  await close(page);
  await go(page, "Train", "Progress");
  await page.getByText("Body measurements", { exact: true }).first().click();
  const weight = d.getByLabel("Weight in kg");
  await weight.fill("73.5");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveAttribute(
    "data-appearance",
    "pearl",
  );
  await expect(weight).toHaveValue("73.5");
  expect(ws.server.saves).toBe(0);
  expect(ws.errors).toEqual([]);
});
