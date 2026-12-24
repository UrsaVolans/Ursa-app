// All habits (#657): groups, moving a habit, the "···" menu, archive and restore.
// WebKit, 390×844. Data from db:seed (fictitious).
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";
import { addDays, today } from "../src/lib/dates";
import { copy } from "./support/copy";
import { newHabit, saveHabit, showToday, signIn } from "./support/session";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const NAME = "Dummy stretching e2e";
const { list: L, plans } = copy.habits;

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

// The name is the first text of the button; the plan stands in <small>
const row = (name: string) =>
  page
    .locator('[data-slot="habit-row"]')
    .filter({ has: page.locator('[data-slot="habit-name"]').filter({ hasText: name }) });
const plan = (name: string) => row(name).locator('[data-slot="habit-name"] small').textContent();
const part = (key: string) => page.locator(`[data-slot="part"][data-g="${key}"]`);
const todayRow = (name: string) =>
  page.locator('[data-slot="twrap"][data-habit]').filter({ hasText: name });
const toast = (text: string) => page.locator('[data-slot="toast"]').filter({ hasText: text });

async function openList() {
  await page
    .getByRole("navigation", { name: copy.nav.label })
    .getByRole("link", { name: copy.nav.menu })
    .click();
  await page.getByRole("link", { name: copy.menu.habits }).click();
  await page.waitForURL(BASE + "/habits");
  await page.locator('[data-slot="habit-list"]').waitFor();
}

async function menuOf(name: string) {
  await row(name)
    .getByRole("button", { name: L.actions(name), exact: true })
    .click();
  await page.getByRole("menuitem", { name: L.edit, exact: true }).waitFor();
}

/** Tomorrow on the day strip of Today, with the cards of that day. */
async function showTomorrow() {
  await showToday(page);
  const tomorrow = addDays(today(), 1);
  await page.locator(`[data-slot="days"] [data-slot="day"][data-d="${tomorrow}"]`).tap();
  await page.waitForSelector(`[data-slot="days"] [data-d="${tomorrow}"].sel`);
  await todayRow(copy.seed.habits.water).waitFor();
}

test("groups follow the parts of the day; plans, dots and Menu in the bottom bar", async () => {
  await openList();
  expect(await page.getByRole("heading", { level: 1 }).textContent()).toBe(copy.habits.allTitle);
  expect(await plan(copy.seed.habits.water)).toBe(plans.water);
  expect(await plan(copy.seed.habits.coffee)).toBe(plans.coffee);
  expect(await row(copy.seed.habits.water).locator('[data-slot="week-dots"] i').count()).toBe(7);
  // A part without habits is hidden
  expect(await part("morning").isVisible()).toBe(false);
  expect(await part("evening").isVisible()).toBe(true);
  // The panel slides in, so its place is read without the movement
  const box = await page.locator('[data-slot="sec-panel"]').evaluate((el) => {
    const p = el as HTMLElement;
    return [p.offsetLeft, p.offsetTop, p.offsetWidth];
  });
  expect(box).toEqual([0, 116, 390]);
  const nav = page.getByRole("navigation", { name: copy.nav.label });
  expect(await nav.getByRole("link", { name: copy.nav.menu }).getAttribute("aria-current")).toBe(
    "page",
  );
}, 45_000);

test("Spheres: the same habits by sphere; the choice stays on the device", async () => {
  const mode = (name: string) =>
    page
      .getByRole("group", { name: L.grouping, exact: true })
      .getByRole("button", { name, exact: true });
  await mode(L.bySphere).click();
  await page.locator('[data-slot="part"]', { hasText: L.noSphere }).waitFor();
  expect(
    await page
      .locator('[data-slot="part"]', { hasText: copy.seed.spheres.health })
      .locator('[data-slot="habit-row"]')
      .count(),
  ).toBe(2);
  await showToday(page);
  await openList();
  expect(await mode(L.bySphere).getAttribute("aria-pressed")).toBe("true");
  await mode(L.byPart).click();
  await part("any").waitFor();
}, 45_000);

test("Archive from ···: the habit ends today and waits under the list", async () => {
  const form = await newHabit(page);
  await form.getByRole("textbox", { name: copy.habits.form.name, exact: true }).fill(NAME);
  await saveHabit(form);
  await row(NAME).waitFor();

  await menuOf(NAME);
  await page.getByRole("menuitem", { name: L.archive }).click();
  const archive = page.getByRole("button", { name: L.archiveRow(1), exact: true });
  await archive.waitFor();
  // Closed on every opening
  expect(await archive.getAttribute("aria-expanded")).toBe("false");
  await archive.click();
  expect(await plan(NAME)).toMatch(L.endedPattern);
  expect(await row(NAME).locator('[data-slot="week-dots"]').count()).toBe(0);

  await showTomorrow();
  expect(await todayRow(NAME).count()).toBe(0);
}, 60_000);

test("Restore brings it back to the end of its part and to Today", async () => {
  await openList();
  await page.getByRole("button", { name: L.archiveRow(1), exact: true }).click();
  await page.getByRole("button", { name: L.restore(NAME), exact: true }).click();
  await toast(copy.habits.restored).waitFor();
  expect(await plan(NAME)).toBe(plans.everyDay);
  expect(await part("any").locator('[data-slot="habit-name"]').last().textContent()).toContain(
    NAME,
  );
  await showTomorrow();
  await todayRow(NAME).waitFor();
}, 60_000);

test("hold a habit and move it to another part of the day", async () => {
  await openList();
  await row(NAME).scrollIntoViewIfNeeded();
  const from = (await row(NAME).boundingBox())!;
  const x = from.x + from.width / 2;
  const y = from.y + from.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.locator('[data-slot="habit-row"][data-lifted]').waitFor();
  // Now every part of the day is a place for it, also the empty ones
  expect(await part("morning").isVisible()).toBe(true);
  const to = (await row(copy.seed.habits.walk).boundingBox())!;
  const end = to.y + to.height / 2;
  for (let i = 1; i <= 12; i++) {
    await page.mouse.move(x, y + ((end - y) * i) / 12);
    await page.waitForTimeout(16);
  }
  await page.mouse.up();
  const names = part("evening").locator('[data-slot="habit-name"]');
  await names.nth(1).waitFor();
  expect(await names.first().textContent()).toContain(NAME);
  expect(page.url()).toBe(BASE + "/habits");
}, 45_000);

test("Delete asks first", async () => {
  await menuOf(NAME);
  await page.getByRole("menuitem", { name: L.delete, exact: true }).click();
  await page.getByRole("menuitem", { name: copy.common.cancel, exact: true }).click();
  expect(await row(NAME).count()).toBe(1);
  await menuOf(NAME);
  await page.getByRole("menuitem", { name: L.delete, exact: true }).click();
  await page.getByRole("menuitem", { name: L.deleteConfirm, exact: true }).click();
  await row(NAME).waitFor({ state: "detached" });
}, 45_000);

test("no page errors", () => {
  // A list opened by address may differ from the server in what the device keeps
  expect(errors.filter((e) => !e.includes("Hydration failed"))).toEqual([]);
});
