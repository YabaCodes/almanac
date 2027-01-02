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
  await expect(page).toHaveTitle("ELIO");
  await expect(page.locator(".v-glyph")).toHaveCSS("background-image", "none");
  await expect(page.locator(".v-glyph .elio-dawn")).not.toHaveCSS(
    "mask-image",
    "none",
  );
  await expect(page.locator(".v-glyph img")).toHaveAttribute(
    "src",
    "/almanac/icons/elio-180.png",
  );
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
  // Check the resting gutters after the Today entrance transition.
  await expect(async () => {
    const dock = await page.locator(".product > nav").boundingBox();
    const card = await page.locator(".v-card").first().boundingBox();
    expect(Math.abs(dock!.x - card!.x)).toBeLessThan(1);
    expect(Math.abs(dock!.width - card!.width)).toBeLessThan(1);
    expect(844 - dock!.y - dock!.height).toBeCloseTo(20, 0);
  }).toPass({ timeout: 5000 });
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
  await expect(
    page.getByRole("button", { name: "Hide balances" }),
  ).toBeVisible();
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
  // All three sheet entrances, ripple replays and dismissals share one test clock.
  journeyTimeout(120);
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
    const ripple = d.getByRole("button", {
      name: "Replay " + button.toLowerCase() + " animation",
    });
    const amount = d.locator(".txnAmount input");
    const before = await amount.inputValue();
    await ripple.click();
    await expect(amount).toHaveValue(before);
    const aligned = await d.locator(".txnHead").evaluate((head) => {
      const figure = head
        .querySelector(".moneyFigure")!
        .getBoundingClientRect();
      const art = head.querySelector(".dawnRipple")!.getBoundingClientRect();
      return (
        figure.right < art.left &&
        Math.abs(figure.y + figure.height / 2 - art.y - art.height / 2) < 2
      );
    });
    expect(aligned).toBe(true);
    // The legacy keyframes used to run on top of the V4.2 entrance transition.
    await expect(d).toHaveCSS("animation-name", "none");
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

test("Water opens controls, schedule and logs stay distinct, and new trips use their own map", async ({
  page,
  context,
}) => {
  journeyTimeout(150);
  await enable(page);
  const state = makeState();
  state.checks["2027-03-17"] = { german: 30 };
  const ws = await openWorkspace(page, context, { state });
  const d = sheet(page);
  const close = async () => {
    await d.getByRole("button", { name: "Close", exact: true }).click();
    await expect(d).toHaveCount(0);
  };
  await page
    .locator(".v-shortcuts")
    .getByText("Water", { exact: true })
    .click();
  await expect(d).toHaveAccessibleName("Hydration");
  expect(ws.server.saves).toBe(0);
  await d.getByText("+ 250 ml", { exact: true }).click();
  await expect(d.locator(".waterLog .amount")).toContainText("250");
  await expect(d.getByText("2,250 ml left")).toBeVisible();
  await d.getByRole("button", { name: "Undo 250 ml" }).click();
  await expect
    .poll(() => ws.server.row.payload.checks["2027-03-17"].water)
    .toBe(0);
  await close();
  await go(page, "Goals", "Focus");
  await expect(page.locator(".v-weekHero .v-value")).toContainText("planned");
  await page.getByRole("button", { name: "Logged", exact: true }).click();
  await expect(page.locator(".v-weekHero .v-value")).toContainText("30m");
  await expect(page.locator(".v-stem4 i")).toHaveCount(1);
  await page.locator(".v-pulseWeek .v-here").click();
  await expect(d).toContainText("Logged time");
  await expect(d).toContainText("30 min");
  await close();
  await go(page, "Life", "Year");
  await page.getByRole("button", { name: "Edit pillars" }).click();
  await expect(d).toHaveAccessibleName("Pillars");
  await close();
  await go(page, "Life", "Atlas");
  await page.getByRole("button", { name: "Add destination" }).click();
  await d.getByLabel("Destination or project").fill("Sydney");
  await d.getByLabel(/Country ·/).fill("Australia");
  await d.getByRole("button", { name: "Save", exact: true }).click();
  await expect(d).toHaveCount(0);
  const map = page.locator(".v-tripTitle .destinationMap");
  await expect(map).toHaveAccessibleName("Map · Australia");
  await expect(page.locator(".v-tripTitle h1")).toHaveText("Sydney");
  await expect(page.locator(".v-tripTitle input[type=file]")).toHaveCount(0);
  await page.locator(".v-triprail").getByText("Lisbon").click();
  await expect(map).toHaveAccessibleName(/Lisbon/);
  expect(ws.errors).toEqual([]);
});
test("plan amounts remain visible during the session and hide on exit", async ({
  page,
  context,
}) => {
  await enable(page);
  await openWorkspace(page, context);
  await go(page, "Money", "Budgets");
  await page.getByText("Edit monthly plan", { exact: true }).click();
  const d = sheet(page);
  await d.getByText("Show plan amounts").click();
  await page.clock.fastForward(65000);
  await expect(d.locator(".planTabs")).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await expect(d.getByText("Show plan amounts")).toBeVisible();
});
test("reducing protected savings only posts on explicit save", async ({
  page,
  context,
}) => {
  journeyTimeout(120);
  await enable(page);
  const state = makeState();
  state.rows.push(
    {
      id: "pay",
      type: "income",
      cat: "Salary",
      date: "2027-03-17",
      amount: 50000,
      tithe: 5000,
      save: 11390,
      from: "salary",
    },
    {
      id: "app",
      type: "expense",
      cat: "development",
      date: "2027-03-17",
      amount: 3990,
      from: "salary",
    },
  );
  const ws = await openWorkspace(page, context, { state });
  await go(page, "Money", "Budgets");
  await page.getByText("Edit monthly plan", { exact: true }).click();
  const d = sheet(page);
  await d.getByText("Show plan amounts").click();
  await d.getByText("Adjust protected savings").click();
  await expect(d.getByLabel("Savings minimum")).toHaveValue("11390");
  await d.getByText(/Balance · .*3,990/).click();
  await expect(d.getByLabel("Savings minimum")).toHaveValue("7400");
  await expect(d.getByLabel("Protected savings target")).toHaveValue("7400");
  await expect(d.locator(".room")).toContainText("Balanced");
  await expect(d.locator(".room")).toHaveAttribute("data-over", "false");
  expect(ws.server.saves).toBe(0);
  await d
    .getByRole("button", { name: /Release .*3,990 and save plan/i })
    .click();
  await expect(d).toHaveCount(0);
  await expect(page.locator(".v-hero42")).toContainText("Balanced");
  await page.getByText("Edit monthly plan", { exact: true }).click();
  await expect(d.locator(".room")).toContainText("Balanced");
  await expect(d.getByRole("button", { name: "Save plan" })).toBeDisabled();
  expect(ws.server.row.payload.rows.slice(0, 2)).toEqual(state.rows);
  expect(ws.server.row.payload.rows.at(-1)).toMatchObject({
    type: "allocate",
    amount: -3990,
    to: "saving",
  });
  expect(ws.errors).toEqual([]);
});

test("quick actions and custom shortcuts use the same hydration and book controls", async ({
  page,
  context,
}) => {
  journeyTimeout(100);
  await enable(page);
  const ws = await openWorkspace(page, context);
  const d = sheet(page);
  await page
    .getByRole("button", { name: "Quick add", exact: true })
    .press("Enter");
  await d.getByText("Water", { exact: true }).click();
  await expect(d).toHaveAccessibleName("Hydration");
  expect(ws.server.saves).toBe(0);
  await d.locator(".sheethead button").first().click();
  await expect(d).toHaveCount(0);
  await page.getByRole("button", { name: "Customize shortcuts" }).click();
  await d.getByText("Books", { exact: true }).click();
  await d.getByRole("button", { name: "Save shortcuts" }).click();
  await expect(d).toHaveCount(0);
  const shortcuts = page.locator(".v-shortcuts");
  await expect(shortcuts).toContainText("Expense");
  await shortcuts.getByText("Books", { exact: true }).click();
  await expect(d.getByLabel("Book title and author")).toBeVisible();
  expect(ws.server.saves).toBe(0);
  expect(ws.errors).toEqual([]);
});

test("V4.2 water tracks mixed servings and respects reduced motion", async ({
  page,
  context,
}) => {
  journeyTimeout(130);
  await enable(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  const state = makeState();
  state.prefs.step = 350;
  state.prefs.waterGoal = 2000;
  state.checks["2027-03-17"] = { water: 1500, german: 30 };
  const ws = await openWorkspace(page, context, { state });
  const open = () =>
    page.locator(".v-shortcuts").getByText("Water", { exact: true }).click();
  const d = sheet(page);
  const press = (name: string) =>
    d.getByRole("button", { name, exact: true }).click();
  await open();
  await expect(d.locator(".servings .normal")).toHaveText("+ 350 ml");
  await press("+ 500 ml");
  await expect(d.getByText("Goal reached")).toBeVisible();
  await expect(d.locator(".liquid")).toHaveAttribute(
    "transform",
    "translate(0 37)",
  );
  await press("+ 150 ml");
  await expect(d.getByText("150 ml over")).toBeVisible();
  await press("Close");
  await expect(d).toHaveCount(0);
  await open();
  await press("Undo 150 ml");
  await press("Undo 500 ml");
  await press("Remove 350 ml");
  await expect
    .poll(() => ws.server.row.payload.checks["2027-03-17"])
    .toMatchObject({
      water: 1150,
      german: 30,
    });
  await press("Close");
  await go(page, "Money");
  await page
    .locator(".v-moneyModes")
    .getByText("Transfer", { exact: true })
    .click();
  const replay = d.getByRole("button", { name: "Replay transfer animation" });
  await replay.click();
  expect(
    await replay.evaluate((el) => el.getAnimations({ subtree: true }).length),
  ).toBe(0);
  expect(ws.errors).toEqual([]);
});
