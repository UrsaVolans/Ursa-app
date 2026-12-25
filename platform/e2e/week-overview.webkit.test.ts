// #474: the week in the Calendar. WebKit, iPhone 390×844. Own fictitious tasks beside db:seed.
import { afterAll, beforeAll, expect, test } from "bun:test";
import type { Page } from "playwright";
import postgres from "postgres";
import { addDays, today, weekStart } from "../src/lib/dates";
import { copy } from "./support/copy";
import { type AppSession, openApp } from "./support/session";

const db = postgres(process.env.DATABASE_URL ?? "", { max: 1, onnotice: () => {} });
// Two weeks ahead: the seed plans nothing there
const MONDAY = addDays(weekStart(today()), 14);
const FULL = addDays(MONDAY, 1);
const HALF = addDays(MONDAY, 3);

let app: AppSession;
let page: Page;

beforeAll(async () => {
  for (let i = 0; i < 6; i++)
    await db`insert into ursa.tasks (id, title, date, day_part, time, status, "order")
      values (${`wk-full-${i}`}, ${`Dummy plan ${i}`}, ${FULL}, 'morning', ${i === 5 ? "09:30" : null}, 'open', ${i + 1})`;
  for (let i = 0; i < 3; i++)
    await db`insert into ursa.tasks (id, title, date, status, "order")
      values (${`wk-half-${i}`}, ${`Dummy errand ${i}`}, ${HALF}, 'open', ${i + 1})`;
  app = await openApp({
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
    waitForSelector: '[data-slot="parts"]',
  });
  page = app.page;
}, 60_000);

afterAll(async () => {
  await app?.close();
  await db`delete from ursa.tasks where id like 'wk-%'`;
  await db.end();
});

const cal = () => page.getByRole("dialog", { name: copy.calendar.dialogLabel });
const press = (name: string) => cal().getByRole("button", { name, exact: true }).tap();
const card = (day: string) => cal().locator(`[data-slot="wk-day"][data-d="${day}"]`);
const barWidth = (day: string) =>
  card(day)
    .locator('[data-slot="wk-load"] > i > i')
    .evaluate((el) => el.getBoundingClientRect().width);
async function openCalendar() {
  await page.locator('[data-slot="date-btn"]').tap();
  await page.locator('[data-slot="cal"][data-state="open"]').waitFor();
}

test("Week shows seven days from Monday with today marked", async () => {
  await openCalendar();
  await press(copy.calendar.week);
  const days = await cal()
    .locator('[data-slot="wk-day"]')
    .evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.d!));
  const monday = weekStart(today());
  expect(days).toEqual(Array.from({ length: 7 }, (_, i) => addDays(monday, i)));
  expect(await card(today()).getAttribute("aria-current")).toBe("date");
  expect(await card(today()).getAttribute("aria-pressed")).toBe("true");
}, 30_000);

test("another week: the load of the days side by side, a time first, the rest counted", async () => {
  await press(copy.calendar.nextWeek);
  await press(copy.calendar.nextWeek);
  await card(FULL).waitFor();
  const lines = card(FULL).locator('[data-slot="wk-task"]');
  expect(await lines.count()).toBe(3);
  expect(await lines.first().locator("time").textContent()).toBe("09:30");
  await card(FULL).getByText(copy.calendar.more(3), { exact: true }).waitFor();
  expect(Math.abs((await barWidth(HALF)) / (await barWidth(FULL)) - 0.5)).toBeLessThan(0.02);
  expect(await card(MONDAY).locator('[data-slot="wk-task"]').count()).toBe(0);
  // Nothing sticks out of the screen
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
}, 30_000);

test("a tap opens the day on Today; the calendar opens again in Week on that day", async () => {
  await card(FULL).tap();
  await page.locator('[data-slot="cal"]').waitFor({ state: "detached" });
  await page.locator(`[data-slot="days"] [data-d="${FULL}"].sel`).waitFor();
  await openCalendar();
  expect(await card(FULL).getAttribute("aria-pressed")).toBe("true");
}, 30_000);

test("Today returns to this week; Month brings the months back", async () => {
  await press(copy.today.calendarTodayButton);
  await card(today()).waitFor();
  expect(await card(today()).getAttribute("aria-pressed")).toBe("true");
  await press(copy.calendar.month);
  await cal().locator(`[data-slot="day"][data-d="${today()}"]`).waitFor();
  await press(copy.calendar.closeButton);
  await page.locator('[data-slot="cal"]').waitFor({ state: "detached" });
  expect(app.errors).toEqual([]);
}, 30_000);
