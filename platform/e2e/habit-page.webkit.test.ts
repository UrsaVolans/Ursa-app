// Habit page (#657): year, month, sheet of a day, "···" menu, Back.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";
import { addDays, today } from "../src/lib/dates";
import { copy } from "./support/copy";
import { habitForm, newHabit, saveHabit, sheetSettled, showToday, signIn } from "./support/session";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const TITLE = "Dummy workout e2e";
const { page: P, day: D, form: F, list: L } = copy.habits;

let browser: Browser;
let page: Page;
const errors: string[] = [];

beforeAll(async () => {
  browser = await webkit.launch();
  page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  });
  page.on("pageerror", (e) => errors.push(e.message));

  await signIn(page);
  await page.locator('[data-slot="parts"]').waitFor();
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

const habitPage = () => page.locator('[data-sec-page="habit"]');
const sheet = () => page.locator('[data-slot="hday"]');
const todayCell = () => page.locator('[data-slot="hmonth"] button[data-today]');
const state = (cell: ReturnType<typeof todayCell>, name: string) =>
  cell.and(page.locator(`[data-state="${name}"]`)).waitFor();
const monthText = () => page.locator('[data-slot="hmonth-head"] span').textContent();
const todayRow = (name: string) =>
  page.locator('[data-slot="twrap"][data-habit]').filter({ hasText: name });

async function openFromToday(name: string) {
  await todayRow(name).locator('[data-slot="tbody"]').click();
  await page.waitForURL(/\/habits\/[^/]+$/);
  await habitPage().locator('[data-slot="hmonth"]').waitFor();
}
async function back() {
  await habitPage().getByRole("button", { name: copy.common.back, exact: true }).click();
  await page.waitForURL(BASE + "/");
  await page.locator('[data-slot="parts"]').waitFor();
}

test("a tap on a habit on Today opens its page; a new habit starts today", async () => {
  const form = await newHabit(page);
  await form.getByRole("textbox", { name: F.name, exact: true }).fill(TITLE);
  await form
    .getByRole("group", { name: F.part, exact: true })
    .getByRole("button", { name: copy.parts.morning, exact: true })
    .click();
  await saveHabit(form);
  await showToday(page);
  await openFromToday(TITLE);
  expect(await habitPage().getByRole("heading", { level: 1 }).textContent()).toBe(TITLE);
  await habitPage().getByText(copy.habits.plans.everyMorning).waitFor();
  expect(await monthText()).toBe(P.startsToday);
  expect(await page.locator('[data-slot="hyear"] h2 span').textContent()).toBe("");
  expect(await page.locator('[data-slot="hweek"]').count()).toBe(0);
  for (const name of [P.previous, P.next]) {
    expect(await page.getByRole("button", { name, exact: true }).isDisabled()).toBe(true);
  }
}, 60_000);

test("yes/no: Done and Not done save the day and close the sheet", async () => {
  await todayCell().click();
  await sheetSettled(sheet());
  await sheet().getByText(D.today, { exact: true }).waitFor();
  await sheet().getByRole("button", { name: D.done, exact: true }).click();
  await sheet().waitFor({ state: "detached" });
  await state(todayCell(), "done");
  expect(await monthText()).toMatch(P.monthOneOfPattern);
  expect(await page.locator('[data-slot="hweek"]').textContent()).toMatch(P.weekOneOfPattern);
  expect(
    await page.locator('[data-slot="hyear-map"] i[data-today]').getAttribute("data-state"),
  ).toBe("done");

  await todayCell().click();
  await sheet().getByRole("button", { name: D.notDone, exact: true }).click();
  await sheet().waitFor({ state: "detached" });
  await state(todayCell(), "none");
  expect(await monthText()).toBe(P.startsToday);
}, 45_000);

test("··· edits the habit; Delete returns to Today", async () => {
  const more = habitPage().getByRole("button", { name: copy.common.more, exact: true });
  await more.click();
  await page.getByRole("menuitem", { name: L.edit, exact: true }).click();
  const form = habitForm(page);
  await form.waitFor();
  await sheetSettled(form);
  expect(await form.getByRole("textbox", { name: F.name, exact: true }).inputValue()).toBe(TITLE);
  await form
    .getByRole("group", { name: F.track, exact: true })
    .getByRole("button", { name: F.time, exact: true })
    .click();
  await saveHabit(form);
  await habitPage().getByText(P.twentyMin).waitFor();

  await more.click();
  await page.getByRole("menuitem", { name: L.delete, exact: true }).click();
  await page.getByRole("menuitem", { name: L.deleteConfirm, exact: true }).click();
  await page.waitForURL(BASE + "/");
  await page.locator('[data-slot="parts"]').waitFor();
  expect(await todayRow(TITLE).count()).toBe(0);
}, 60_000);

test("count: a past day is changed by one or by an exact amount", async () => {
  await openFromToday(copy.seed.habits.water);
  // The seeded habit began 14 days ago; yesterday may be in the previous month
  const past = addDays(today(), -1);
  if (past.slice(0, 7) !== today().slice(0, 7)) {
    await page.getByRole("button", { name: P.previous, exact: true }).click();
  }
  const cell = page.locator(`[data-slot="hmonth"] button[data-day="${past}"]`);
  expect(await cell.getAttribute("data-state")).toBe("none");
  await cell.click();
  await sheetSettled(sheet());
  await sheet().getByText(D.past, { exact: true }).waitFor();
  expect(await sheet().getByRole("button", { name: D.less, exact: true }).isDisabled()).toBe(true);
  await sheet().getByRole("button", { name: D.more, exact: true }).click();
  await state(cell, "part");
  const amount = sheet().getByRole("textbox", { name: D.amount });
  expect(await amount.inputValue()).toBe("1");
  expect(await amount.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThan(
    16,
  );
  await amount.fill("8");
  await sheet().getByRole("button", { name: D.done, exact: true }).click();
  await sheet().waitFor({ state: "detached" });
  await state(cell, "done");
  await back();
}, 60_000);

test("At most: a past day without a record is kept, a day above the limit is not", async () => {
  // Weekdays only, so on a weekend the row is not on Today: opened from the list
  await page
    .getByRole("navigation", { name: copy.nav.label })
    .getByRole("link", { name: copy.nav.menu })
    .click();
  await page.getByRole("link", { name: copy.menu.habits }).click();
  await page.locator('[data-slot="habit-name"]', { hasText: copy.seed.habits.coffee }).click();
  await habitPage().locator('[data-slot="hmonth"]').waitFor();
  await habitPage().getByText(copy.habits.plans.coffee).waitFor();
  const kept = page.locator('[data-slot="hmonth"] button[data-state="done"]');
  if (!(await kept.count())) {
    await page.getByRole("button", { name: P.previous, exact: true }).click();
  }
  const day = await kept.last().getAttribute("data-day");
  const cell = page.locator(`[data-slot="hmonth"] button[data-day="${day}"]`);
  await cell.click();
  await sheetSettled(sheet());
  await sheet().getByText(copy.habits.plans.coffeeLimit, { exact: true }).waitFor();
  await sheet().getByRole("textbox", { name: D.amount }).fill("3");
  await sheet().getByRole("button", { name: D.done, exact: true }).click();
  await sheet().waitFor({ state: "detached" });
  await state(cell, "none");
}, 60_000);

test("months: the arrows stop at the start of the habit and at the current month", async () => {
  const previous = page.getByRole("button", { name: P.previous, exact: true });
  const next = page.getByRole("button", { name: P.next, exact: true });
  while (await next.isEnabled()) await next.click();
  await todayCell().waitFor();
  let months = 1;
  while (await previous.isEnabled()) {
    await previous.click();
    months++;
  }
  const crossed = addDays(today(), -14).slice(0, 7) !== today().slice(0, 7);
  expect(months).toBe(crossed ? 2 : 1);
  // Back leads to the list this page was opened from
  await habitPage().getByRole("button", { name: copy.common.back, exact: true }).click();
  await page.waitForURL(BASE + "/habits");
}, 45_000);

test("no page errors", () => {
  expect(errors).toEqual([]);
});
