import { expect, test, type Page } from "@playwright/test";
import { APP, go, openWorkspace, sheet } from "./workspace/open";
import { OWNER, makeState } from "./workspace/account";

test.use({ serviceWorkers: "block" });

// On the Linux CI runner, WebKit can spend several seconds compositing a
// single phone transition. Budget for the entire journey, leaving individual
// assertions, the phone profile and local regression timeouts unchanged.
function journeyTimeout(seconds: number) {
  if (process.env.CI) test.setTimeout(seconds * 1000);
}

async function enable(page: Page) {
  await page.addInitScript(
    (owner) =>
      localStorage.setItem(
        "almanac:appearance:" + owner,
        JSON.stringify({ v42: true }),
      ),
    OWNER,
  );
}

test("device design switch keeps the workspace untouched", async ({
  page,
  context,
}) => {
  test.slow();
  journeyTimeout(240);
  await page.setViewportSize({ width: 390, height: 844 });
  const ws = await openWorkspace(page, context);
  await page
    .getByRole("button", { name: "Preferences", exact: true })
    .last()
    .click();
  await sheet(page).getByText("V4.2", { exact: true }).click();
  await sheet(page).getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.locator(".v-intention")).toBeVisible();
  await page.reload();
  await expect(page.locator(".v-intention")).toBeVisible();
  const checkScreen = async () => {
    await expect(page.locator(".pageview .edition").first()).toBeVisible();
    await expect(page.locator(".pageview")).not.toContainText(/NaN|undefined/);
    await expect(
      page.locator(".pagehead, .controlbar").filter({ visible: true }),
    ).toHaveCount(0);
    expect(ws.errors).toEqual([]);
  };
  await checkScreen();
  await go(page, "Goals", "Goals");
  await checkScreen();
  await go(page, "Life", "Calendar");
  await checkScreen();
  await go(page, "Life", "Reviews");
  await checkScreen();
  await go(page, "Life", "Year");
  await go(page, "Train", "Library");
  await checkScreen();
  await go(page, "Train", "Workout");
  await checkScreen();
  await go(page, "Goals", "Focus");
  await checkScreen();
  await go(page, "Money", "Overview");
  await page.getByRole("button", { name: "Show balances" }).click();
  await checkScreen();
  await go(page, "Money", "Wealth");
  await checkScreen();
  await go(page, "Money", "Activity");
  await checkScreen();
  await go(page, "Train", "Progress");
  await checkScreen();
  await page.getByRole("button", { name: "Lower", exact: true }).click();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(
    page.locator(".muscleStage [aria-label=Calves]"),
  ).toHaveAttribute("aria-pressed", "true");
  await page.evaluate(() => window.scrollTo(0, 0));
  await checkScreen();
  await go(page, "Life");
  await checkScreen();
  await expect(page.locator(".v-pillars button")).toHaveCount(6);
  await expect(page.locator(".universe")).toHaveCount(0);
  await page.locator(".v-pillars button").nth(1).click();
  await expect(page.locator(".v-pillarTitle h1")).toHaveText("Finance");
  await go(page, "Life", "Atlas");
  await page.getByRole("button", { name: "World map" }).click();
  await expect(page.locator(".globe")).toBeVisible();
  await sheet(page).getByRole("button", { name: "Close", exact: true }).click();
  await checkScreen();
  await go(page, "Goals", "Habits");
  await checkScreen();
  await go(page, "Money", "Budgets");
  await page.getByRole("button", { name: "Show balances" }).click();
  await checkScreen();
  await page.getByText("Edit monthly plan", { exact: true }).click();
  if (await page.getByText("Show plan amounts").count())
    await page.getByText("Show plan amounts").click();
  await checkScreen();
  expect(ws.server.saves).toBe(0);
  expect(ws.errors).toEqual([]);
});

test("planner saves only edited amounts and protects allocations", async ({
  page,
  context,
}) => {
  await enable(page);
  const state = makeState();
  const ws = await openWorkspace(page, context, { state });
  await go(page, "Money", "Budgets");
  await expect(page.locator(APP + " .v-head .holdAdd")).toHaveCount(0);
  await page.getByText("Edit monthly plan", { exact: true }).click();
  const d = sheet(page);
  await d.getByText("Show plan amounts").click();
  const save = d.getByRole("button", { name: "Save plan" });
  await d.getByText("Reserves", { exact: true }).click();
  await d.getByLabel("Savings minimum").fill("50000");
  await expect(save).toBeDisabled();
  await d.getByLabel("Savings minimum").fill("1000");
  await d.getByText("Flexible", { exact: true }).click();
  await d.getByRole("slider", { name: "Food limit" }).press("ArrowRight");
  await d.getByRole("button", { name: "Fixed bills", exact: true }).click();
  await d.getByLabel("Rent", { exact: true }).fill("12200");
  await save.click();
  await expect(d).toHaveCount(0);
  await expect
    .poll(() => ws.server.row.payload.budgets)
    .toEqual({ "2027-03": { rent: 12200, food: 6001 } });
  expect(ws.server.row.payload.rows).toEqual(state.rows);
  expect(ws.server.row.payload.accounts).toEqual(state.accounts);
  expect(ws.server.row.payload.prefs.savingsFloor).toEqual({ "2027-03": 1000 });
  expect(ws.errors).toEqual([]);
});

test("direct entry, swipe, backdrop and form protection", async ({
  page,
  context,
}) => {
  await enable(page);
  const ws = await openWorkspace(page, context);
  await go(page, "Money");
  const d = sheet(page);
  for (const [button, title] of [
    ["Income", "Record income"],
    ["Transfer", "Move money"],
    ["Expense", "Add expense"],
  ]) {
    await page
      .locator(".v-moneyModes")
      .first()
      .getByText(button, { exact: true })
      .click();
    await expect(d).toHaveAccessibleName(title);
    if (button === "Income") {
      await d.evaluate((el) =>
        Promise.all(el.getAnimations().map((a) => a.finished)).then(() => true),
      );
      const rect = await d.locator(".sheethead").boundingBox();
      await page.mouse.move(rect!.x + 50, rect!.y + 22);
      await page.mouse.down();
      await page.mouse.move(rect!.x + 50, rect!.y + 118, { steps: 8 });
      await page.mouse.up();
    } else {
      if (button === "Expense") {
        await d.locator("input").first().fill("120");
        page.once("dialog", (dialog) => dialog.dismiss());
        await page.mouse.click(5, 5);
        await expect(d.locator("input").first()).toHaveValue("120");
        page.once("dialog", (dialog) => dialog.accept());
      }
      await page.mouse.click(5, 5);
    }
    await expect(d).toHaveCount(0);
  }
  expect(ws.server.saves).toBe(0);
  expect(ws.errors).toEqual([]);
});

test("V4.2 keypad posts a subcategory, a deposit and a cash withdrawal through the ledger", async ({
  page,
  context,
}) => {
  journeyTimeout(240);
  await enable(page);
  const ws = await openWorkspace(page, context);
  const d = sheet(page);
  const press = async (name: string) =>
    d.getByRole("button", { name, exact: true }).click();
  const open = async (name: string) =>
    page.locator(".v-moneyModes").getByText(name, { exact: true }).click();
  await go(page, "Money");
  await open("Expense");
  await press("Change category");
  await press("Food & social");
  await d
    .locator(".openGroup")
    .getByRole("button", { name: "Groceries", exact: true })
    .click();
  for (const digit of "120") await press(digit);
  await press("Save expense");
  await expect(d).toHaveCount(0);
  await expect
    .poll(() => ws.server.row.payload.rows[0])
    .toMatchObject({ type: "expense", cat: "grocery", amount: 120 });
  await open("Income");
  await d.getByLabel("Income source").selectOption("Bonus");
  for (const digit of "300") await press(digit);
  await press("Save income");
  await expect(d).toHaveCount(0);
  await expect
    .poll(() => ws.server.row.payload.rows.at(-1))
    .toMatchObject({ type: "income", cat: "Bonus", amount: 300 });
  await open("Transfer");
  await press("Withdraw cash");
  for (const digit of "200") await press(digit);
  await press("Save withdrawal");
  await expect(d).toHaveCount(0);
  await expect
    .poll(() => ws.server.row.payload.rows.at(-1))
    .toMatchObject({
      type: "transfer",
      from: "salary",
      to: "cash",
      amount: 200,
    });
  await go(page, "Money", "Wealth");
  await page.getByRole("button", { name: "Show balances" }).click();
  await expect(page.locator(".v-card").first()).toContainText("92,180");
  expect(ws.errors).toEqual([]);
});

test("V4.2 counts a named book and reflects a daily check in the week", async ({
  page,
  context,
}) => {
  journeyTimeout(120);
  await enable(page);
  const ws = await openWorkspace(page, context);
  const d = sheet(page);
  await page.locator(".v-rhythm .v-tap41").first().click();
  await go(page, "Goals", "Habits");
  await expect(page.locator(".v-nowCol .v-tap41").first()).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await go(page, "Goals", "Goals");
  await page.getByRole("button", { name: /Add to Read eight novels/i }).click();
  await d
    .getByLabel("Book title and author")
    .fill("The Blue Castle, L. M. Montgomery");
  await d.getByText("Count it", { exact: true }).click();
  await expect(d.getByText(/The Blue Castle/).first()).toBeVisible();
  await expect(d.getByText("Mark achieved")).toHaveCount(0);
  await d.getByRole("button", { name: "Close", exact: true }).click();
  await expect(d).toHaveCount(0);
  await expect(
    page.locator(".v-goalRow41").filter({ hasText: "Read eight novels" }),
  ).toContainText("1 of 8");
  await go(page, "Life", "Calendar");
  await expect(page.locator(".v-calendar41")).toContainText(
    "Peace Memorial Day",
  );
  expect(ws.errors).toEqual([]);
});

test("week presets keep saved targets, daily exceptions and Sunday answers independent", async ({
  page,
  context,
}) => {
  journeyTimeout(120);
  await enable(page);
  const state = makeState();
  const ws = await openWorkspace(page, context, { state });
  const d = sheet(page);
  const close = () =>
    d.getByRole("button", { name: "Close", exact: true }).click();
  await go(page, "Goals", "Focus");
  await page.getByText("Regular week", { exact: true }).first().click();
  await d.getByText(/^Busy · 75 min/).click();
  await expect
    .poll(() => ws.server.row.payload.prefs.weekPlans)
    .toEqual({ "2027-03-15": "Busy" });
  await close();
  await expect(page.locator(".v-weekHero")).toContainText("1h 15m");
  await go(page, "Life", "Reviews");
  await page.getByText("What can I do now?", { exact: true }).click();
  await d.getByRole("textbox").fill("Describe the new workflow.");
  await d.getByText("Save reflection", { exact: true }).click();
  await expect(d).toHaveCount(0);
  await page.reload();
  await go(page, "Life", "Reviews");
  await expect(page.getByText("Describe the new workflow.")).toBeVisible();
  await page.getByText("Busy week", { exact: true }).first().click();
  await d.getByText(/^My routine ·/).click();
  await expect.poll(() => ws.server.row.payload.prefs.weekPlans).toEqual({});
  expect(ws.server.row.payload.checks).toEqual(state.checks);
  expect(ws.server.row.payload.exceptions).toEqual(state.exceptions);
  expect(ws.server.row.payload.plan).toEqual(state.plan);
  expect(ws.errors).toEqual([]);
});
