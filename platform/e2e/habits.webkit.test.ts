// P5.12 / #200 / #461: habits — rebalanced sheet, rows on Today, marks, block on project screen.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Locator, type Page, webkit } from "playwright";
import { today } from "../src/lib/dates";
import { copy } from "./support/copy";
import { openNew, sheetSettled, signIn } from "./support/session";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const WATER_HABIT = "Dummy water e2e";
const ZEN_HABIT = "Dummy zen e2e";
const BALANCE_NAME = "Dummy pills e2e";
const STEPS_HABIT = "Dummy steps e2e";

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

const habitSheet = () =>
  page.locator('[data-slot="sheet"]', { has: page.locator('[data-slot="habit-ed"]') });
const kindBtn = (ed: Locator, name: string) =>
  ed
    .getByRole("group", { name: copy.habits.sheet.kindGroup })
    .getByRole("button", { name, exact: true });

const habitRow = (title: string) =>
  page.locator('[data-slot="twrap"][data-habit]').filter({ hasText: title });

test("create a habit and see its row with the week of dots", async () => {
  const ed = await openNew(page, "habit");
  await ed.getByPlaceholder(copy.habits.sheet.titlePlaceholder).fill(WATER_HABIT);
  await habitSheet().getByRole("button", { name: copy.common.done, exact: true }).click();
  await ed.waitFor({ state: "detached", timeout: 15_000 });
  const row = habitRow(WATER_HABIT);
  await row.waitFor();
  expect(await row.getAttribute("data-habit")).toBe("yesno");
  const dots = row.locator('[data-slot="week-dots"] i');
  expect(await dots.count()).toBe(7);
  expect(await row.locator('[data-slot="week-dots"] i[data-today]').getAttribute("data-day")).toBe(
    today(),
  );
}, 60_000);

test("yes/no: the square marks the day and clears it", async () => {
  const row = habitRow(WATER_HABIT);
  const dot = row.locator('[data-slot="week-dots"] i[data-today]');
  await row.getByRole("button", { name: copy.habits.row.markDone }).click();
  await row.and(page.locator(".met")).waitFor();
  expect(await dot.getAttribute("data-dot")).toBe("done");
  await row.getByRole("button", { name: copy.habits.row.clearMark }).click();
  await row.and(page.locator(":not(.met)")).waitFor();
  expect(await dot.getAttribute("data-dot")).not.toBe("done");
}, 45_000);

test("time: the value opens the exact amount; the timer leaves when the goal is reached", async () => {
  const ed = await openNew(page, "habit");
  await ed.getByPlaceholder(copy.habits.sheet.titlePlaceholder).fill(ZEN_HABIT);
  await kindBtn(ed, copy.habits.kinds.time).click();
  await ed.locator('[data-slot="hbnum"]').first().fill("30");
  await habitSheet().getByRole("button", { name: copy.common.done, exact: true }).click();
  await ed.waitFor({ state: "detached", timeout: 15_000 });

  const row = habitRow(ZEN_HABIT);
  await row.waitFor();
  const value = row.locator('[data-slot="habit-value"]');
  expect(await value.textContent()).toBe(copy.habits.row.minutes(0, 30));
  expect(await row.locator('[data-slot="row-timer"]').count()).toBe(1);

  await value.click();
  const mark = page.locator('[data-slot="habit-mark"]');
  await mark.waitFor();
  await mark.locator('[data-slot="hbnum"]').fill("45");
  await mark.getByRole("button", { name: copy.habits.mark.setTotal, exact: true }).click();
  await row.and(page.locator(".met")).waitFor();
  expect(await value.textContent()).toBe(copy.habits.row.minutes(45, 30));
  expect(await row.locator('[data-slot="row-timer"]').count()).toBe(0);
  await page.keyboard.press("Escape");
  await mark.waitFor({ state: "detached" });
}, 60_000);

test("Count toward balance (#151): defaults by type, disabled stays disabled after reload", async () => {
  const ed = await openNew(page, "habit");
  const sw = ed.getByRole("switch", { name: copy.habits.sheet.includeInBalancePattern });
  const dirBtn = (name: string) =>
    ed
      .getByRole("group", { name: copy.habits.sheet.directionGroup })
      .getByRole("button", { name, exact: true });
  expect(await sw.getAttribute("aria-checked")).toBe("true"); // "build" — enabled
  await dirBtn(copy.habits.dirs.quit).click();
  expect(await sw.getAttribute("aria-checked")).toBe("false"); // "quit" — disabled
  await dirBtn(copy.habits.dirs.build).click();
  expect(await sw.getAttribute("aria-checked")).toBe("true");
  await sw.click();
  expect(await sw.getAttribute("aria-checked")).toBe("false");
  await ed.getByPlaceholder(copy.habits.sheet.titlePlaceholder).fill(BALANCE_NAME);
  await habitSheet().getByRole("button", { name: copy.common.done, exact: true }).click();
  await ed.waitFor({ state: "detached", timeout: 15_000 });

  await page.reload();
  await page.waitForLoadState("networkidle");
  await page.locator('[data-slot="parts"]').waitFor();
  const card = page.locator('[data-slot="twrap"][data-habit]').filter({
    has: page.locator('[data-slot="tt"]').getByText(BALANCE_NAME, { exact: true }),
  });
  await card.locator('[data-slot="tbody"]').click();
  await page.waitForURL(/\/habits\/[^/]+$/);
  const habitPage = page.locator("[data-habit-page]");
  await habitPage.waitFor();
  await habitPage.getByRole("button", { name: copy.habits.page.settingsButton }).click();
  await ed.waitFor();
  await sheetSettled(ed);
  expect(await sw.getAttribute("aria-checked")).toBe("false");
  await page.keyboard.press("Escape");
  await ed.waitFor({ state: "detached" });
}, 60_000);

test("habits block on project screen", async () => {
  await page.goto(BASE + "/projects");
  await page.waitForLoadState("networkidle");
  const first = page.locator("[data-project-card]").first();
  await first.waitFor();
  await first.click();
  await page.locator('[data-slot="pjsec"][data-sec="habits"]').waitFor();
  expect(await page.locator('[data-slot="soon"]').count()).toBe(0);
  const habitsSec = page.locator('[data-slot="pjsec"][data-sec="habits"]');
  expect(
    await habitsSec.getByRole("button", { name: copy.habits.addButton }).count(),
  ).toBeGreaterThan(0);
}, 45_000);

test("rebalanced habit sheet (#461): layout, inputs >= 16px, and no page errors", async () => {
  const nav = page.getByRole("navigation", { name: copy.nav.label });
  await nav.getByRole("link", { name: copy.nav.today }).click();
  await page.waitForURL(BASE + "/");
  await page.locator('[data-slot="parts"]').waitFor();
  const ed = await openNew(page, "habit");

  // Header Done action is present at the top; no bottom Save/Delete button bar.
  expect(
    await habitSheet().getByRole("button", { name: copy.common.done, exact: true }).isVisible(),
  ).toBe(true);
  expect(await ed.getByRole("button", { name: copy.forms.save, exact: true }).count()).toBe(0);

  // Title + color orb sit on one row; color tray opens 10 swatches on tap and closes on pick.
  const orb = ed.getByRole("button", { name: copy.habits.sheet.colorButton });
  const titleInput = ed.getByPlaceholder(copy.habits.sheet.titlePlaceholder);
  const [orbBox, titleBox] = await Promise.all([orb.boundingBox(), titleInput.boundingBox()]);
  expect(
    Math.abs(
      (orbBox?.y ?? 0) +
        (orbBox?.height ?? 0) / 2 -
        ((titleBox?.y ?? 0) + (titleBox?.height ?? 0) / 2),
    ),
  ).toBeLessThan(6);
  expect(await ed.locator('[data-slot="hb-color-tray"]').count()).toBe(0);
  await orb.click();
  const tray = ed.locator('[data-slot="hb-color-tray"]');
  await tray.waitFor();
  expect(await tray.getByRole("radio").count()).toBe(10);
  await tray.getByRole("radio").nth(3).click();
  await tray.waitFor({ state: "detached" });

  // Proximity spacing: generous top margin (16px) and tight bottom margin (6px) on section labels.
  const how = ed.getByText(copy.habits.sheet.howToTrack, { exact: true });
  expect(await how.evaluate((el) => getComputedStyle(el).marginTop)).toBe("16px");
  expect(await how.evaluate((el) => getComputedStyle(el).marginBottom)).toBe("6px");

  // Single-row 4-option segmented controls for How to track and Part of day (no wrapped orphan chips).
  for (const groupName of [copy.habits.sheet.kindGroup, copy.habits.sheet.partGroup]) {
    const tops = await ed
      .getByRole("group", { name: groupName })
      .getByRole("button")
      .evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
    expect(tops).toHaveLength(4);
    expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(1);
  }

  // Live weekdays summary updates as days are toggled.
  const wdaysSum = ed.locator('[data-slot="hb-wdays-sum"]');
  expect(await wdaysSum.textContent()).toBe("Every day");
  const wdaysGroup = ed.getByRole("group", { name: copy.habits.sheet.weekdaysLabel });
  await wdaysGroup.getByRole("button", { name: copy.dates.weekdaysShort[5], exact: true }).click();
  await wdaysGroup.getByRole("button", { name: copy.dates.weekdaysShort[6], exact: true }).click();
  expect(await wdaysSum.textContent()).toBe("Weekdays");
  await wdaysGroup.getByRole("button", { name: copy.dates.weekdaysShort[4], exact: true }).click();
  expect(await wdaysSum.textContent()).toBe("4 d/wk");

  // Collapsed spheres picker shows "more…" instead of dumping all 8 seeded spheres at once.
  expect(
    await ed.getByRole("button", { name: copy.habits.sheet.spheresMore, exact: true }).isVisible(),
  ).toBe(true);

  // Clean 2-column Goal & Step grid; Quantity pairs Goal & Unit side-by-side and keeps inputs >= 16px.
  await kindBtn(ed, copy.habits.kinds.amount).click();
  const goalBox = await ed.locator('[data-slot="hbnum"]').first().boundingBox();
  const unitBox = await ed.locator('[data-slot="hbunit"]').boundingBox();
  expect(Math.abs((goalBox?.y ?? 0) - (unitBox?.y ?? 0))).toBeLessThan(4);
  expect(unitBox?.x ?? 0).toBeGreaterThan((goalBox?.x ?? 0) + (goalBox?.width ?? 0));

  const sizes = await page.evaluate(() => {
    const inputs = [...document.querySelectorAll('[data-slot="habit-ed"] input')];
    return inputs.map((el) => parseFloat(getComputedStyle(el).fontSize));
  });
  expect(sizes.length).toBe(4); // title, goal, unit, tap step
  expect(sizes.every((s) => s >= 16)).toBe(true);

  await page.keyboard.press("Escape");
  expect(errors).toEqual([]);
}, 45_000);

test("count: − and + by one, the dot of today follows, the goal takes the habit color", async () => {
  const ed = await openNew(page, "habit");
  await ed.getByPlaceholder(copy.habits.sheet.titlePlaceholder).fill(STEPS_HABIT);
  await kindBtn(ed, copy.habits.kinds.count).click();
  await habitSheet().getByRole("button", { name: copy.common.done, exact: true }).click();
  await ed.waitFor({ state: "detached", timeout: 15_000 });

  const row = habitRow(STEPS_HABIT);
  await row.waitFor();
  const value = row.locator('[data-slot="habit-value"]');
  const dot = row.locator('[data-slot="week-dots"] i[data-today]');
  const less = row.getByRole("button", { name: copy.habits.row.less });
  const more = row.getByRole("button", { name: copy.habits.row.more });
  const color = () => value.evaluate((el) => getComputedStyle(el).color);
  const shows = (text: string) => value.filter({ hasText: text }).waitFor();
  expect(await value.textContent()).toBe("0/3");
  expect(await less.isDisabled()).toBe(true);
  const idle = await color();

  await more.click();
  await shows("1/3");
  expect(await dot.getAttribute("data-dot")).toBe("part");
  expect(await less.isDisabled()).toBe(false);

  await more.click();
  await more.click();
  await row.and(page.locator(".met")).waitFor();
  expect(await value.textContent()).toBe("3/3");
  expect(await dot.getAttribute("data-dot")).toBe("done");
  expect(await color()).not.toBe(idle);

  await less.click();
  await shows("2/3");
  expect(await dot.getAttribute("data-dot")).toBe("part");
}, 60_000);
