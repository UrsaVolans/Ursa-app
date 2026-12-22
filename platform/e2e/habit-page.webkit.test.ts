// 11.4 / #6: habit page — opening from Today and project, streak, "N of 7", heat map
// Year / Month / Both (selection persisted), backdated mark, "…", Back.
// Screenshots for visual inspection: E2E_SHOTS=<folder>.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { type Browser, type Locator, type Page, webkit } from "playwright";
import { copy } from "./support/copy";
import { signIn } from "./support/session";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const SHOTS = process.env.E2E_SHOTS ?? "";
const TITLE = "Dummy workout e2e";
const PROJECT_HABIT = "Dummy project stretching e2e";

let browser: Browser;
let page: Page;
const errors: string[] = [];

async function shot(name: string) {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
}

const habitPage = () => page.locator("[data-habit-page]");
const habitSheet = () =>
  page.locator('[data-slot="sheet"]', { has: page.locator('[data-slot="habit-ed"]') });
const viewBtn = (name: string) =>
  page
    .getByRole("group", { name: copy.habits.page.heatmapViewGroup })
    .getByRole("button", { name, exact: true });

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

test("tap habit title on Today opens its page", async () => {
  await page.locator('[data-slot="part"][data-g="morning"] [data-slot="part-new"]').first().click();
  await page.locator('[data-slot="task-ed"]').waitFor();
  await page.getByRole("button", { name: copy.taskSheet.kinds.habit, exact: true }).click();
  const ed = page.locator('[data-slot="habit-ed"]');
  await ed.waitFor();
  await sheetSettled(ed);
  await ed.getByPlaceholder(copy.habits.sheet.titlePlaceholder).fill(TITLE);
  await habitSheet().getByRole("button", { name: copy.common.done, exact: true }).click();
  await ed.waitFor({ state: "detached", timeout: 15_000 });

  const card = page.locator('[data-slot="card"].habit-card').filter({ hasText: TITLE });
  await card.waitFor();
  // Tapping the value still logs a mark rather than opening the page
  await card.locator('[data-slot="hval"]').click();
  await page.waitForFunction(
    (t) =>
      [...document.querySelectorAll('[data-slot="card"].habit-card')]
        .find((el) => el.textContent?.includes(t))
        ?.classList.contains("is-done") === true,
    TITLE,
  );
  expect(page.url()).toBe(BASE + "/");

  await card.locator('[data-slot="tbody"]').click();
  await page.waitForURL(/\/habits\/[^/]+$/);
  await habitPage().waitFor();
  expect(await habitPage().locator("h2").first().textContent()).toBe(TITLE);
}, 60_000);

test("streak and N of 7 days are visible", async () => {
  const streak = habitPage().locator('[data-slot="hpstreak"]');
  expect(await streak.locator("b").textContent()).toBe(copy.habits.page.oneDayStreak);
  expect(await streak.locator("span").textContent()).toBe(copy.habits.page.bestRecord(1));
  // Habit started today: the week counts days from today through Sunday
  expect(await habitPage().locator('[data-slot="hpweek"] b').textContent()).toMatch(
    copy.habits.page.weekPeriodOneOfPattern,
  );
  expect(await habitPage().locator('[data-slot="hpmonth"] b').textContent()).toMatch(
    copy.habits.page.monthPeriodOneOfPattern,
  );
  await shot("1-top");
}, 30_000);

test("Week / Month / Year switches, renders circular orbs, and persists after reload", async () => {
  // Default opens on Month with circular day orbs
  expect(await viewBtn(copy.habits.page.views.month).getAttribute("aria-pressed")).toBe("true");
  await page.locator('[data-slot="hmonths"]').waitFor();
  expect(await page.locator('[data-slot="hyear"]').count()).toBe(0);
  expect(await page.locator('[data-slot="hweek-map"]').count()).toBe(0);
  expect(await page.locator('[data-slot="hm-cell"][data-today]').getAttribute("data-done")).toBe(
    "true",
  );
  const monthRadius = await page
    .locator('[data-slot="hm-cell"][data-today]')
    .evaluate((el) => getComputedStyle(el).borderRadius);
  expect(monthRadius).toBe("50%");
  await shot("3-month");

  // Week view: 7 circular orbs + summary line; tapping toggles today and restores it
  await viewBtn(copy.habits.page.views.week).click();
  await page.locator('[data-slot="hweek-map"]').waitFor();
  expect(await page.locator('[data-slot="hw-cell"]').count()).toBe(7);
  expect(await page.locator('[data-slot="hw-summary"]').textContent()).toMatch(/of \d+ day/);
  const todayWeekCell = page.locator('[data-slot="hw-cell"][data-today]');
  expect(await todayWeekCell.getAttribute("data-done")).toBe("true");
  await todayWeekCell.click();
  await page.waitForFunction(
    () => !document.querySelector('[data-slot="hw-cell"][data-today]')?.hasAttribute("data-done"),
  );
  await todayWeekCell.click();
  await page.waitForFunction(
    () =>
      document.querySelector('[data-slot="hw-cell"][data-today]')?.getAttribute("data-done") ===
      "true",
  );
  await shot("4-week");

  // Year view: 53×7 circular micro-orbs scrolled to current week on the right; persists across reload
  await viewBtn(copy.habits.page.views.year).click();
  await page.locator('[data-slot="hyear"]').waitFor();
  expect(await page.locator('[data-slot="hmonths"]').count()).toBe(0);
  expect(await page.locator('[data-slot="hy-cell"]').count()).toBe(53 * 7);
  expect(await page.locator('[data-slot="hy-cell"][data-today]').getAttribute("data-done")).toBe(
    "true",
  );
  const yearRadius = await page
    .locator('[data-slot="hy-cell"][data-today]')
    .evaluate((el) => getComputedStyle(el).borderRadius);
  expect(yearRadius).toBe("50%");
  const atEnd = await page
    .locator('[data-slot="hy-scroll"]')
    .evaluate((el) => el.scrollLeft + el.clientWidth >= el.scrollWidth - 2);
  expect(atEnd).toBe(true);
  await shot("2-year");

  await page.reload();
  await page.waitForLoadState("networkidle");
  await habitPage().waitFor();
  await page.waitForFunction(
    ({ group, label }) =>
      document.querySelector(`[aria-label="${group}"] button[aria-pressed="true"]`)?.textContent ===
      label,
    { group: copy.habits.page.heatmapViewGroup, label: copy.habits.page.views.year },
  );
  expect(await page.locator('[data-slot="hmonths"]').count()).toBe(0);
  await page.locator('[data-slot="hyear"]').waitFor();

  await viewBtn(copy.habits.page.views.month).click();
  await page.locator('[data-slot="hmonths"]').waitFor();
  expect(await page.locator('[data-slot="hyear"]').count()).toBe(0);
}, 45_000);

test("… opens habit settings sheet", async () => {
  await habitPage().getByRole("button", { name: copy.habits.page.settingsButton }).click();
  const ed = page.locator('[data-slot="habit-ed"]');
  await ed.waitFor();
  await sheetSettled(ed);
  expect(await ed.getByPlaceholder(copy.habits.sheet.titlePlaceholder).inputValue()).toBe(TITLE);
  // Header "…" menu holds Archive and Delete only in edit mode.
  await habitSheet().getByRole("button", { name: copy.common.more, exact: true }).click();
  expect(
    await page
      .getByRole("menuitem", { name: copy.habits.sheet.archiveItem, exact: true })
      .isVisible(),
  ).toBe(true);
  expect(
    await page.getByRole("menuitem", { name: copy.forms.delete, exact: true }).isVisible(),
  ).toBe(true);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await ed.waitFor({ state: "detached" });
}, 30_000);

test("Back returns to Today", async () => {
  // Same history after reload: Today → habit page
  await habitPage().getByRole("button", { name: copy.habits.back }).click();
  await page.waitForURL(BASE + "/");
  await page.locator('[data-slot="parts"]').waitFor();
  expect(
    await page.locator('[data-slot="card"].habit-card').filter({ hasText: TITLE }).count(),
  ).toBe(1);
}, 30_000);

test("tap past day in month: quit marks slip, count opens manual input", async () => {
  // Fictitious quit habit from seed (Mon–Fri, started 14 days ago); URL opened directly
  await page.goto(BASE + "/habits/seed-habit-sugar");
  await page.waitForLoadState("networkidle");
  await habitPage().waitFor();
  await page.locator('[data-slot="hmonths"]').waitFor();
  expect(await habitPage().locator('[data-slot="hpstreak"] b').textContent()).toMatch(
    copy.habits.page.noSlipSuffixPattern,
  );

  // Last past clean scheduled day
  const day = await page.evaluate(() => {
    const cells = [
      ...document.querySelectorAll<HTMLButtonElement>(
        '[data-slot="hm-cell"][data-state="fill"][data-done]:not([data-today])',
      ),
    ].filter((b) => !b.disabled);
    return cells.at(-1)?.dataset.day ?? "";
  });
  expect(day).not.toBe("");
  const cell = page.locator(`[data-slot="hm-cell"][data-day="${day}"]`);
  await cell.click();
  await page.waitForFunction(
    (d) =>
      document
        .querySelector(`[data-slot="hm-cell"][data-day="${d}"]`)
        ?.getAttribute("data-state") === "slip",
    day,
  );
  await shot("5-quit");
  // Second tap removes the slip
  await cell.click();
  await page.waitForFunction(
    (d) =>
      document
        .querySelector(`[data-slot="hm-cell"][data-day="${d}"]`)
        ?.getAttribute("data-state") === "fill",
    day,
  );
  // Without history, Back navigates to Today
  await habitPage().getByRole("button", { name: copy.habits.back }).click();
  await page.waitForURL(BASE + "/");
  await page.locator('[data-slot="parts"]').waitFor();
  await page.waitForLoadState("networkidle");

  // Fictitious seeded count habit (goal 8): tap yesterday opens input sheet for that day
  await page.goto(BASE + "/habits/seed-habit-water");
  await page.waitForLoadState("networkidle");
  await page.locator('[data-slot="hmonths"]').waitFor();
  const past = await page.evaluate(() => {
    const cells = [
      ...document.querySelectorAll<HTMLButtonElement>(
        '[data-slot="hm-cell"][data-state="fill"]:not([data-today]):not([data-done])',
      ),
    ].filter((b) => !b.disabled);
    return cells.at(-1)?.dataset.day ?? "";
  });
  expect(past).not.toBe("");
  await page.locator(`[data-slot="hm-cell"][data-day="${past}"]`).click();
  const mark = page.locator('[data-slot="habit-mark"]');
  await mark.waitFor();
  await mark.locator('[data-slot="hbnum"]').fill("8");
  await mark.getByRole("button", { name: copy.habits.mark.setTotal, exact: true }).click();
  await page.waitForFunction(
    (d) =>
      document
        .querySelector(`[data-slot="hm-cell"][data-day="${d}"]`)
        ?.hasAttribute("data-done") === true,
    past,
  );
  await page.keyboard.press("Escape");
  await mark.waitFor({ state: "detached" });
  await viewBtn(copy.habits.page.views.week).click();
  await page.locator('[data-slot="hweek-map"]').waitFor();
  await shot("6-count");
}, 60_000);

test("habit card on project screen opens habit page", async () => {
  await page.goto(BASE + "/projects");
  await page.waitForLoadState("networkidle");
  await page.locator("[data-project-card]").first().click();
  const sec = page.locator('[data-slot="pjsec"][data-sec="habits"]');
  await sec.waitFor();
  const projectTitle = (await page.locator('[data-slot="pjmeta"] h2').textContent()) ?? "";
  await sec.getByRole("button", { name: copy.habits.addButton }).first().click();
  const ed = page.locator('[data-slot="habit-ed"]');
  await ed.waitFor();
  await sheetSettled(ed);
  await ed.getByPlaceholder(copy.habits.sheet.titlePlaceholder).fill(PROJECT_HABIT);
  await habitSheet().getByRole("button", { name: copy.common.done, exact: true }).click();
  await ed.waitFor({ state: "detached", timeout: 15_000 });

  const card = sec.locator('[data-slot="card"].habit-card').filter({ hasText: PROJECT_HABIT });
  await card.waitFor();
  await card.locator('[data-slot="tbody"]').click();
  await page.waitForURL(/\/habits\/[^/]+$/);
  await habitPage().waitFor();
  expect(await habitPage().locator('[data-slot="hpproj"]').textContent()).toBe(projectTitle);
  await habitPage().getByRole("button", { name: copy.habits.back }).click();
  await page.locator('[data-slot="pjsec"][data-sec="habits"]').waitFor();
  expect(page.url()).toMatch(/\/projects\/[^/]+$/);
}, 60_000);

test("delete from … on habit page returns back and removes card", async () => {
  const sec = page.locator('[data-slot="pjsec"][data-sec="habits"]');
  const card = sec.locator('[data-slot="card"].habit-card').filter({ hasText: PROJECT_HABIT });
  await card.locator('[data-slot="tbody"]').click();
  await habitPage().waitFor();
  await habitPage().getByRole("button", { name: copy.habits.page.settingsButton }).click();
  const ed = page.locator('[data-slot="habit-ed"]');
  await ed.waitFor();
  await sheetSettled(ed);
  await habitSheet().getByRole("button", { name: copy.common.more, exact: true }).click();
  await page.getByRole("menuitem", { name: copy.forms.delete, exact: true }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: copy.forms.delete, exact: true })
    .click();
  await page.waitForURL(/\/projects\/[^/]+$/);
  await sec.waitFor();
  await card.waitFor({ state: "detached" });
}, 60_000);

test("no page errors", () => {
  expect(errors).toEqual([]);
});
