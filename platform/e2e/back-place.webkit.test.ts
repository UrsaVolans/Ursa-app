// #703: "Back" returns to the same place: the scroll place and the year of Projects, the scroll
// place of All habits, the day of Today; "Back" of the system closes Quick add first.
// WebKit, iPhone 390 width.
import { afterAll, beforeAll, expect, test } from "bun:test";
import type { Page } from "playwright";
import { addDays, today } from "../src/lib/dates";
import { copy } from "./support/copy";
import { type AppSession, E2E_URL, openApp } from "./support/session";

let app: AppSession;
let page: Page;

beforeAll(async () => {
  app = await openApp();
  page = app.page;
  // The lists of the seed are short: make them long enough to scroll
  await page.addStyleTag({
    content: `[data-slot="projects-list"], [data-slot="habit-list"], [data-slot="day-list"] { padding-bottom: 700px }`,
  });
}, 60_000);

afterAll(async () => {
  await app?.close();
});

const PANEL = '[data-slot="panel-scroll"]';
const HABITS = '[data-sec-page="habits"] [data-slot="sec-scroll"]';
const top = (scroller: string) => page.locator(scroller).evaluate((el) => Math.round(el.scrollTop));
/** Opens a section and waits for its screen: the address changes before the old screen leaves */
async function openTab(name: string) {
  await page
    .getByRole("navigation", { name: copy.nav.label })
    .getByRole("link", { name, exact: true })
    .click();
  await page.getByRole("heading", { level: 1, name, exact: true }).waitFor();
}
/** "Back" of the system: page.goBack() waits for a navigation that a closed sheet does not make */
const systemBack = () => page.evaluate(() => window.history.back());

/** Scrolls down by `by` and says where the list stands */
async function scrollDown(scroller: string, by: number) {
  await page.waitForLoadState("networkidle");
  await page.locator(scroller).evaluate((el, y) => el.scrollTo(0, y), by);
  await page.waitForFunction(
    ([sel, y]) => document.querySelector(sel as string)!.scrollTop >= (y as number) - 1,
    [scroller, by] as const,
  );
  return top(scroller);
}

/** Taps what stands in the middle of the list, so that the tap itself does not scroll it */
async function tapInView(scroller: string, target: string) {
  const at = await page.evaluate(
    ([sel, item]) => {
      const box = document.querySelector(sel!)!.getBoundingClientRect();
      const dock = document.querySelector('[data-slot="navdock"]')!.getBoundingClientRect().top;
      const seen = [...document.querySelectorAll(`${sel} ${item}`)]
        .map((el) => el.getBoundingClientRect())
        .find((r) => r.top > box.top + 20 && r.top + 20 < Math.min(box.bottom, dock) - 20);
      return seen ? { x: seen.left + 30, y: seen.top + 12 } : null;
    },
    [scroller, target] as const,
  );
  expect(at).not.toBeNull();
  await page.mouse.click(at!.x, at!.y);
}

test("Projects: the list, its year and an opened shelf stand as they were left", async () => {
  await openTab(copy.nav.projects);
  const shelf = page.locator('[data-slot="pshelf"]').first();
  await shelf.click();
  expect(await shelf.getAttribute("aria-expanded")).toBe("true");
  const was = await scrollDown(PANEL, 120);
  await tapInView(PANEL, "[data-project-card]");
  await page.waitForURL(/\/projects\/.+/);
  await page.getByRole("button", { name: copy.projects.back, exact: true }).click();
  await page.waitForURL(E2E_URL + "/projects");
  await shelf.waitFor();
  expect(await top(PANEL)).toBe(was);
  expect(await shelf.getAttribute("aria-expanded")).toBe("true");

  // Opened anew from the bottom bar it starts from the top
  await openTab(copy.nav.menu);
  await openTab(copy.nav.projects);
  await shelf.waitFor();
  expect(await top(PANEL)).toBe(0);
  expect(await shelf.getAttribute("aria-expanded")).toBe("false");
}, 60_000);

test("Projects: another year is still chosen after Back", async () => {
  const years = page.locator('[data-slot="years"] button');
  const other = years.and(page.locator('[aria-pressed="false"]')).last();
  const name = await other.textContent();
  await other.click();
  // The seed has projects of this year only, so the way goes through another section
  await openTab(copy.nav.menu);
  await systemBack();
  await page.waitForURL(E2E_URL + "/projects");
  expect(await page.locator('[data-slot="years"] [aria-pressed="true"]').textContent()).toBe(name);
}, 60_000);

test("All habits: the list stands as it was left", async () => {
  await openTab(copy.nav.menu);
  await page.getByRole("link", { name: copy.menu.habits }).click();
  await page.waitForURL(E2E_URL + "/habits");
  await page.locator(HABITS).waitFor();
  const was = await scrollDown(HABITS, 60);
  await tapInView(HABITS, '[data-slot="habit-name"]');
  await page.waitForURL(/\/habits\/.+/);
  await page.getByRole("button", { name: copy.common.back, exact: true }).click();
  await page.waitForURL(E2E_URL + "/habits");
  await page.locator(HABITS).waitFor();
  expect(await top(HABITS)).toBe(was);
}, 60_000);

test("Today: the chosen day and the place of its list; a tap on Today returns to today", async () => {
  await openTab(copy.nav.today);
  const now = today();
  // Any other day of this week: the strip shows it without a swipe
  const day = new Date(now + "T12:00:00Z").getUTCDay() === 0 ? addDays(now, -1) : addDays(now, 1);
  const chosen = () =>
    page
      .locator('[data-slot="days"] [data-slot="day"][aria-pressed="true"]')
      .getAttribute("data-d");
  await page.locator(`[data-slot="days"] [data-slot="day"][data-d="${day}"]`).click();
  expect(await chosen()).toBe(day);
  const was = await scrollDown(PANEL, 40);
  await tapInView(PANEL, '[data-habit] [data-slot="tt"]');
  await page.waitForURL(/\/habits\/.+/);
  await page.getByRole("button", { name: copy.common.back, exact: true }).click();
  await page.waitForURL(E2E_URL + "/");
  await page.locator('[data-slot="day-list"]').waitFor();
  expect(await chosen()).toBe(day);
  expect(await top(PANEL)).toBe(was);

  await openTab(copy.nav.today);
  await page.waitForFunction(
    (d) =>
      document.querySelector('[data-slot="day"][aria-pressed="true"]')?.getAttribute("data-d") ===
      d,
    now,
  );
  await openTab(copy.nav.menu);
  await openTab(copy.nav.today);
  expect(await chosen()).toBe(now);
}, 60_000);

test("Quick add: Back of the system closes the sheet, the next one leaves the screen", async () => {
  await openTab(copy.nav.projects);
  await page.locator(`${PANEL} [data-project-card]`).first().click();
  await page.waitForURL(/\/projects\/.+/);
  const project = page.url();
  const sheet = page.getByRole("dialog", { name: copy.quickAdd.title });
  const plus = page.getByRole("button", { name: copy.nav.quickAddButton, exact: true });
  await plus.click();
  await sheet.getByLabel(copy.quickAdd.text, { exact: true }).fill("Fictitious thought");

  await systemBack();
  await sheet.waitFor({ state: "detached" });
  expect(page.url()).toBe(project);
  await plus.click();
  expect(await sheet.getByLabel(copy.quickAdd.text, { exact: true }).inputValue()).toBe(
    "Fictitious thought",
  );
  await page.keyboard.press("Escape");
  await sheet.waitFor({ state: "detached" });

  await systemBack();
  await page.waitForURL(E2E_URL + "/projects");
  expect(app.errors).toEqual([]);
}, 60_000);
