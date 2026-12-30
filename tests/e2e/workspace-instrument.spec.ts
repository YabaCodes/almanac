import { expect, test } from "@playwright/test";
import { makeState } from "./workspace/account";
import { APP, go, openWorkspace } from "./workspace/open";

// See workspace-pages.spec.ts: the offline worker is off so every request is
// answered by the test's own server.
test.use({ serviceWorkers: "block" });

// The dark theme has an opening of its own on Today and on Train, Progress.
// The light theme keeps the painted greeting.
const dark = () => {
  const state = makeState();
  state.prefs.theme = "Dark";
  return state;
};

test("the dark theme opens Today on a gauge of essentials that follows a tick", async ({
  page,
  context,
}) => {
  const ws = await openWorkspace(page, context, { state: dark() });
  const dial = page.locator(`${APP} .gauge .dial`);
  await expect(dial).toHaveAccessibleName(/0 of 5 essentials kept/);
  await expect(dial.locator("path.unlit")).toHaveCount(5);
  await expect(page.locator(`${APP} .hero`)).toHaveCount(0);

  await page.locator(`${APP} .timeline .tick`).first().click();
  await expect(dial).toHaveAccessibleName(/1 of 5 essentials kept/);
  await expect(dial.locator("path.lit")).toHaveCount(1);
  await expect(dial.locator(".callout.l")).toContainText("Kept");

  // Water is a grid of dots, one lit for each serving, and spending is the
  // week drawn day by day.
  await expect(page.locator(`${APP} .dotgrid i.on`)).toHaveCount(0);
  await page.locator(`${APP} .metric.aqua .inc`).first().click();
  await expect(page.locator(`${APP} .dotgrid i.on`)).toHaveCount(1);
  await expect(page.locator(`${APP} .spenddays circle`)).toHaveCount(7);

  // The tab bar shows icons only, and each tab keeps its name.
  for (const name of ["Train", "Money", "Today", "Goals", "Life"])
    await expect(
      page.locator(`${APP} .product > nav`).getByRole("button", { name }),
    ).toBeVisible();
  const spill = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(spill).toBeLessThanOrEqual(1);
  expect(ws.errors).toEqual([]);
});

test("the dark theme opens Train, Progress on the week over a body", async ({
  page,
  context,
}) => {
  const ws = await openWorkspace(page, context, { state: dark() });
  await go(page, "Train", "Progress");
  const hero = page.locator(`${APP} .gauge.body`);
  await expect(hero.locator(".count")).toHaveText("0/5");
  await expect(hero.locator(".figure svg")).toBeVisible();
  await expect(hero.locator(".sets").first()).toContainText("0");
  // The muscle map and the rest of the page are still there under it.
  await expect(page.locator(`${APP} .musclemap`)).toBeVisible();
  expect(ws.errors).toEqual([]);
});

test("the dark theme draws Money and the Atlas as instruments", async ({
  page,
  context,
}) => {
  const ws = await openWorkspace(page, context, { state: dark() });
  await go(page, "Money", "Overview");
  // The month's flexible spending is a line against an even pace.
  // The invented account has spent nothing, so the line itself is flat: a
  // flat line has no height, which WebKit reports as hidden. Check the chart.
  await expect(page.locator(`${APP} .cash .spendline`)).toBeVisible();
  await expect(page.locator(`${APP} .cash .spendline polyline`)).toHaveCount(1);
  await expect(page.locator(`${APP} .cash .spendbar`)).toHaveCount(0);
  await go(page, "Life", "Atlas");
  await expect(page.locator(`${APP} .atlasfig`)).toContainText("visited");
  const spill = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(spill).toBeLessThanOrEqual(1);
  expect(ws.errors).toEqual([]);
});

test("the light theme keeps the painted greeting", async ({
  page,
  context,
}) => {
  await openWorkspace(page, context);
  await expect(page.locator(`${APP} .hero`)).toBeVisible();
  await expect(page.locator(`${APP} .gauge`)).toHaveCount(0);
  await go(page, "Train", "Progress");
  await expect(page.locator(`${APP} .gauge`)).toHaveCount(0);
});
