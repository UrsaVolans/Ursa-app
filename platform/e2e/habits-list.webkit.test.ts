// 11.3 / #6 / #461: "All habits" and archive — single sky "+" button, streak pill & chevron,
// compact collapsible Archive (N), archive via sheet "…" menu, and Restore.
// WebKit, iPhone 390×844. Data from db:seed (fictitious). E2E_SHOTS=<folder> — screenshots.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Locator, type Page, webkit } from "playwright";
import { addDays, today } from "../src/lib/dates";
import { copy } from "./support/copy";
import { signIn } from "./support/session";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const SHOTS = process.env.E2E_SHOTS ?? "";
const NAME = "Dummy stretching e2e";

let browser: Browser;
let page: Page;
const errors: string[] = [];

/** Wait for sheet to settle: while sliding in, WebKit may miss taps (as in #281). */
async function sheetSettled(ed: Locator) {
  await ed.evaluate((el) =>
    Promise.all((el.closest('[data-slot="sheet"]')?.getAnimations() ?? []).map((a) => a.finished)),
  );
}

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

async function shot(name: string) {
  if (!SHOTS) return;
  await page.waitForTimeout(400); // toast and section transition
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

const allHabits = () => page.getByRole("link", { name: copy.habits.todayLink });
const habitSheet = () =>
  page.locator('[data-slot="sheet"]', { has: page.locator('[data-slot="habit-ed"]') });
// Exact name: seeded water habit without exact could also match another test's habit.
const title = (name: string) => page.locator('[data-slot="tt"]').getByText(name, { exact: true });
const row = (list: "active" | "archive", name: string) =>
  page.locator(`[data-list="${list}"] [data-habit-row]`).filter({ has: title(name) });
const todayCard = (name: string) =>
  page.locator('[data-slot="card"].habit-card').filter({ has: title(name) });

async function openList() {
  await allHabits().click();
  await page.waitForURL(BASE + "/habits");
  await page.locator('[data-slot="habit-list"]').waitFor();
}

async function backToToday() {
  await page.getByRole("link", { name: copy.habits.back }).click();
  await page.waitForURL(BASE + "/");
  await page.locator('[data-slot="parts"]').waitFor();
}

/** Select tomorrow in the day strip and wait for that day's cards (seeded water habit is daily). */
async function selectTomorrow() {
  const tomorrow = addDays(today(), 1);
  const btn = page.locator(`[data-slot="days"] [data-slot="day"][data-d="${tomorrow}"]`);
  await btn.tap();
  await page.waitForSelector(`[data-slot="days"] [data-d="${tomorrow}"].sel`);
  await todayCard(copy.seed.habits.water).waitFor();
}

test("All habits button appears only in Habits filter", async () => {
  await page.getByRole("button", { name: copy.today.filter.all, exact: true }).click();
  expect(await allHabits().count()).toBe(0);

  await page.getByRole("button", { name: copy.today.filter.habits, exact: true }).click();
  await allHabits().waitFor();
  // At the bottom: after all habit blocks
  const below = await page.evaluate(() => {
    const link = document.querySelector("[data-all-habits]");
    const parts = document.querySelector('[data-slot="parts"]');
    if (!link || !parts) return false;
    return link.getBoundingClientRect().top >= parts.getBoundingClientRect().bottom - 1;
  });
  expect(below).toBe(true);

  await page.getByRole("button", { name: copy.today.filter.tasks, exact: true }).click();
  expect(await allHabits().count()).toBe(0);

  await page.getByRole("button", { name: copy.today.filter.habits, exact: true }).click();
  await allHabits().scrollIntoViewIfNeeded();
  await shot("1-today-all-habits");
}, 45_000);

test("opens list: decluttered active habits, single sky +, Menu highlighted in bottom bar", async () => {
  await openList();
  await page.evaluate(() => window.scrollTo(0, 0));
  expect(await page.getByRole("heading", { name: copy.habits.allTitle }).count()).toBe(1);
  for (const name of [copy.seed.habits.water, copy.seed.habits.walk, copy.seed.habits.noSugar]) {
    await row("active", name).waitFor();
  }
  expect(
    await row("active", copy.seed.habits.water).locator('[data-slot="meta"]').textContent(),
  ).toBe(`${copy.habits.list.timesGoal(8)} · ${copy.habits.days.everyDay}`);
  expect(
    await row("active", copy.seed.habits.noSugar).locator('[data-slot="meta"]').textContent(),
  ).toBe(`${copy.habits.dirs.quit} · ${copy.habits.days.weekdays}`);

  // Single "+" round button lives in the sky header; no duplicate AddButton or heavy ACTIVE sub-header.
  expect(
    await page
      .locator('[data-slot="sky"]')
      .getByRole("button", { name: copy.habits.addButton })
      .count(),
  ).toBe(1);
  expect(await page.locator('[data-slot="habit-list"] [data-slot="add"]').count()).toBe(0);
  expect(await page.locator('[data-slot="habit-list"] [data-slot="parthead"]').count()).toBe(0);
  // Seeded quit habit has clean past days → shows a quiet streak pill + chevron in trailing slot.
  expect(
    await row("active", copy.seed.habits.noSugar).locator('[data-slot="habit-streak"]').isVisible(),
  ).toBe(true);
  expect(await page.locator('[data-g="archive"]').count()).toBe(0);

  const nav = page.getByRole("navigation", { name: copy.nav.label });
  // On /habits, Menu is highlighted in the bottom bar (#332) even when navigated from Today
  expect(await nav.getByRole("link", { name: copy.nav.menu }).getAttribute("aria-current")).toBe(
    "page",
  );
}, 45_000);

test("add habit from sky header +", async () => {
  await page
    .locator('[data-slot="sky"]')
    .getByRole("button", { name: copy.habits.addButton })
    .click();
  const ed = page.locator('[data-slot="habit-ed"]');
  await ed.waitFor();
  await sheetSettled(ed);
  expect(await ed.locator('[data-slot="kindsw"]').count()).toBe(0);
  await ed.getByPlaceholder(copy.habits.sheet.titlePlaceholder).fill(NAME);
  await habitSheet().getByRole("button", { name: copy.common.done, exact: true }).click();
  await ed.waitFor({ state: "detached", timeout: 15_000 });
  await row("active", NAME).waitFor();
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot("2-list-active");
}, 45_000);

test("Archive via sheet … menu moves habit to collapsible Archive (N)", async () => {
  // Tap row — habit page (11.4); settings — via "…"
  await row("active", NAME).locator('[data-slot="tbody"]').click();
  await page.waitForURL(/\/habits\/[^/]+$/);
  await page.locator("[data-habit-page]").waitFor();
  await page.getByRole("button", { name: copy.habits.page.settingsButton }).click();
  const ed = page.locator('[data-slot="habit-ed"]');
  await ed.waitFor();
  await sheetSettled(ed);
  await habitSheet().getByRole("button", { name: copy.common.more, exact: true }).click();
  await page.getByRole("menuitem", { name: copy.habits.sheet.archiveItem, exact: true }).click();
  await ed.waitFor({ state: "detached", timeout: 15_000 });
  await page.getByRole("button", { name: copy.habits.back }).click();
  await page.waitForURL(BASE + "/habits");

  await row("active", NAME).waitFor({ state: "detached" });
  const archive = page.locator('[data-g="archive"]');
  await archive.waitFor();
  expect(await archive.locator('[data-slot="count"]').textContent()).toBe("1");
  // Archive stays collapsed until opened
  const toggle = archive.locator('[data-slot="part-toggle"]');
  expect(await toggle.getAttribute("aria-expanded")).toBe("false");
  expect(await row("archive", NAME).count()).toBe(0);
  await toggle.click();
  await row("archive", NAME).waitFor();
  expect(await row("archive", NAME).locator('[data-slot="meta"]').textContent()).toMatch(
    copy.habits.list.archivedPrefixPattern,
  );
  expect(
    await page.getByRole("button", { name: copy.habits.list.restoreHabitButton(NAME) }).isVisible(),
  ).toBe(true);
  await row("archive", NAME).scrollIntoViewIfNeeded();
  await shot("3-list-archive");

  // On Today, the habit remains visible through the archive day inclusive, then disappears tomorrow
  await backToToday();
  await allHabits().waitFor(); // Habits filter is remembered
  await selectTomorrow();
  expect(await todayCard(NAME).count()).toBe(0);
}, 60_000);

test("Restore returns habit to list and Today", async () => {
  await openList();
  const archive = page.locator('[data-g="archive"]');
  await archive.locator('[data-slot="part-toggle"]').click();
  await page.getByRole("button", { name: copy.habits.list.restoreHabitButton(NAME) }).click();

  await row("active", NAME).waitFor();
  await archive.waitFor({ state: "detached" });
  expect(await row("active", NAME).locator('[data-slot="meta"]').textContent()).toBe(
    copy.habits.days.everyDayCapitalized,
  );

  await backToToday();
  await allHabits().waitFor();
  await selectTomorrow();
  await todayCard(NAME).waitFor();
}, 60_000);

test("no page errors", () => {
  // Hydration mismatch from filter sessionStorage is not treated as an error (matching habits.webkit.test.ts).
  const real = errors.filter((e) => !e.includes("Hydration failed"));
  expect(real).toEqual([]);
});
