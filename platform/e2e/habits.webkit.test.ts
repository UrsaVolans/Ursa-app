// P5.12 / #200 / #461: habits — rebalanced sheet, cards on Today, marks, block on project screen.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Locator, type Page, webkit } from "playwright";
import { fmtMin } from "../src/lib/format";
import { copy } from "./support/copy";
import { signIn } from "./support/session";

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

// Sheet slides in over 0.32 s (sheet-in), while waitFor only waits for visibility. WebKit recomputes
// sheet translation between measurements even within a single evaluate, so distances between two
// elements measured mid-flight drift by several px (#281). Measure after the sheet settles.
async function sheetSettled(ed: Locator) {
  await ed.evaluate((el) =>
    Promise.all((el.closest('[data-slot="sheet"]')?.getAnimations() ?? []).map((a) => a.finished)),
  );
}

const habitSheet = () =>
  page.locator('[data-slot="sheet"]', { has: page.locator('[data-slot="habit-ed"]') });
const kindBtn = (ed: Locator, name: string) =>
  ed
    .getByRole("group", { name: copy.habits.sheet.kindGroup })
    .getByRole("button", { name, exact: true });

test("create habit from + and see card", async () => {
  const morning = page.locator('[data-slot="part"][data-g="morning"]');
  await morning.locator('[data-slot="part-new"]').first().click();
  await page.locator('[data-slot="task-ed"]').waitFor();
  await page.getByRole("button", { name: copy.taskSheet.kinds.habit, exact: true }).click();
  const ed = page.locator('[data-slot="habit-ed"]');
  await ed.waitFor();
  await sheetSettled(ed);
  await ed.getByPlaceholder(copy.habits.sheet.titlePlaceholder).fill(WATER_HABIT);
  await habitSheet().getByRole("button", { name: copy.common.done, exact: true }).click();
  await ed.waitFor({ state: "detached", timeout: 15_000 });
  const card = page.locator('[data-slot="card"].habit-card').filter({ hasText: WATER_HABIT });
  await card.waitFor();
  expect(await card.locator('[data-slot="hcount"]').textContent()).toMatch(
    copy.habits.card.notDonePattern,
  );
  expect(await card.locator('[data-slot="hweek"] [data-slot="hday"]').count()).toBe(7);
}, 60_000);

test("yes/no mark and Habits filter", async () => {
  const card = page.locator('[data-slot="card"].habit-card').filter({ hasText: WATER_HABIT });
  await card.locator('[data-slot="hval"]').click();
  await page.waitForFunction(
    (name) =>
      [...document.querySelectorAll('[data-slot="card"].habit-card')]
        .find((el) => el.textContent?.includes(name))
        ?.classList.contains("is-done") === true,
    WATER_HABIT,
  );
  expect(await card.locator('[data-slot="hcount"]').textContent()).toMatch(
    copy.habits.card.donePattern,
  );

  await page.getByRole("button", { name: copy.today.filter.habits, exact: true }).click();
  expect(await page.locator('[data-slot="card"].habit-card').count()).toBeGreaterThan(0);
  expect(await page.locator('[data-slot="twrap"] [data-slot="ring"]').count()).toBe(0);
  await page.getByRole("button", { name: copy.today.filter.all, exact: true }).click();
}, 45_000);

test("time-based habit: tap +15 and manual input", async () => {
  await page.getByRole("button", { name: copy.today.filter.habits, exact: true }).click();
  await page.locator('[data-slot="part"] [data-slot="part-new"]').first().click();
  const ed = page.locator('[data-slot="habit-ed"]');
  await ed.waitFor();
  await sheetSettled(ed);
  await ed.getByPlaceholder(copy.habits.sheet.titlePlaceholder).fill(ZEN_HABIT);
  await kindBtn(ed, copy.habits.kinds.time).click();
  await ed.locator('[data-slot="hbnum"]').first().fill("30");
  await habitSheet().getByRole("button", { name: copy.common.done, exact: true }).click();
  await ed.waitFor({ state: "detached", timeout: 15_000 });

  const card = page.locator('[data-slot="card"].habit-card').filter({ hasText: ZEN_HABIT });
  await card.waitFor();
  await card.locator('[data-slot="hval"]').click();
  await page.waitForFunction(
    ({ name, expected }) =>
      [...document.querySelectorAll('[data-slot="card"].habit-card')]
        .find((el) => el.textContent?.includes(name))
        ?.querySelector('[data-slot="hcount"]')
        ?.textContent?.replace(/\s+/g, " ")
        .includes(expected) === true,
    { name: ZEN_HABIT, expected: copy.habits.card.progress(fmtMin(15), fmtMin(30)) },
  );

  const val = card.locator('[data-slot="hval"]');
  await val.dispatchEvent("pointerdown", { button: 0, isPrimary: true, pointerType: "touch" });
  await page.waitForTimeout(900);
  await val.dispatchEvent("pointerup", { button: 0, isPrimary: true, pointerType: "touch" });
  const mark = page.locator('[data-slot="habit-mark"]');
  await mark.waitFor();
  await mark.locator('[data-slot="hbnum"]').fill("45");
  await mark.getByRole("button", { name: copy.habits.mark.setTotal, exact: true }).click();
  await page.waitForFunction(
    (expected) =>
      [...document.querySelectorAll('[data-slot="hcount"]')].some((el) =>
        (el.textContent || "").replace(/\s+/g, " ").includes(expected),
      ),
    copy.habits.card.progress(fmtMin(45), fmtMin(30)),
  );
  await page.keyboard.press("Escape");
  await mark.waitFor({ state: "detached" });
}, 60_000);

test("Count toward balance (#151): defaults by type, disabled stays disabled after reload", async () => {
  // Habits filter remained active from the previous test: "+" opens the habit sheet directly.
  await page.locator('[data-slot="part"] [data-slot="part-new"]').first().click();
  const ed = page.locator('[data-slot="habit-ed"]');
  await ed.waitFor();
  await sheetSettled(ed);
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

  // Reload in the All filter (the Habits filter from sessionStorage diverges between SSR and client).
  await page.getByRole("button", { name: copy.today.filter.all, exact: true }).click();
  await page.reload();
  await page.waitForLoadState("networkidle");
  await page.locator('[data-slot="parts"]').waitFor();
  const card = page.locator('[data-slot="card"].habit-card').filter({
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
  await page.getByRole("button", { name: copy.today.filter.all, exact: true }).click();
  await page.locator('[data-slot="part"][data-g="morning"] [data-slot="part-new"]').first().click();
  await page.locator('[data-slot="task-ed"]').waitFor();
  await page.getByRole("button", { name: copy.taskSheet.kinds.habit, exact: true }).click();
  const ed = page.locator('[data-slot="habit-ed"]');
  await ed.waitFor();
  await sheetSettled(ed);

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
  // Hydration from filter sessionStorage is not treated as a habit behavior error.
  const real = errors.filter((e) => !e.includes("Hydration failed"));
  expect(real).toEqual([]);
}, 45_000);

test("count habit stepper, segments, and week mark (#443)", async () => {
  await page.getByRole("button", { name: copy.today.filter.habits, exact: true }).click();
  await page.locator('[data-slot="part"] [data-slot="part-new"]').first().click();
  const ed = page.locator('[data-slot="habit-ed"]');
  await ed.waitFor();
  await sheetSettled(ed);
  await ed.getByPlaceholder(copy.habits.sheet.titlePlaceholder).fill(STEPS_HABIT);
  await kindBtn(ed, copy.habits.kinds.count).click();
  await habitSheet().getByRole("button", { name: copy.common.done, exact: true }).click();
  await ed.waitFor({ state: "detached", timeout: 15_000 });

  const card = page.locator('[data-slot="card"].habit-card').filter({ hasText: STEPS_HABIT });
  await card.waitFor();
  const count = card.locator('[data-slot="hcount"]');
  expect(await count.textContent()).toMatch(copy.habits.card.progress("0", "3"));
  const type = await count.evaluate((el) => {
    const style = getComputedStyle(el);
    return { weight: style.fontWeight, nums: style.fontVariantNumeric };
  });
  expect(type.weight).toBe("600");
  expect(type.nums).toContain("tabular-nums");
  // One bar only: the weekly bar; today's day shows the daily progress (#515)
  expect(await card.locator('[data-slot="hsegs"]').count()).toBe(0);
  const todayFill = () =>
    card.locator('[data-slot="hday"].is-today i').evaluate((el) => (el as HTMLElement).style.width);
  expect(await todayFill()).toBe("0%");
  expect(await card.locator('[data-slot="hday"].is-sel').count()).toBe(1);
  expect(await card.locator('[data-slot="hday"].is-today').count()).toBe(1);
  const minus = card.locator('[data-slot="hstep"] [data-slot="hminus"]');
  const plus = card.locator('[data-slot="hplus"]');
  expect(await minus.isDisabled()).toBe(true);

  await plus.click();
  await page.waitForFunction(
    ({ name, expected }) =>
      [...document.querySelectorAll('[data-slot="card"].habit-card')]
        .find((el) => el.textContent?.includes(name))
        ?.querySelector('[data-slot="hcount"]')
        ?.textContent?.replace(/\s+/g, " ")
        .includes(expected) === true,
    { name: STEPS_HABIT, expected: copy.habits.card.progress("1", "3") },
  );
  expect(parseFloat(await todayFill())).toBeCloseTo(33.3, 0);
  expect(await minus.isDisabled()).toBe(false);
  const progressColor = await count.evaluate((el) => getComputedStyle(el).color);

  await plus.click();
  await plus.click();
  await page.waitForFunction(
    (name) =>
      [...document.querySelectorAll('[data-slot="card"].habit-card')]
        .find((el) => el.textContent?.includes(name))
        ?.classList.contains("is-done") === true,
    STEPS_HABIT,
  );
  expect(await count.textContent()).toMatch(copy.habits.card.progress("3", "3"));
  const doneColor = await count.evaluate((el) => getComputedStyle(el).color);
  expect(doneColor).not.toBe(progressColor);

  await minus.click();
  await page.waitForFunction(
    ({ name, expected }) => {
      const row = [...document.querySelectorAll('[data-slot="card"].habit-card')].find((el) =>
        el.textContent?.includes(name),
      );
      return (
        row?.classList.contains("is-done") === false &&
        row
          ?.querySelector('[data-slot="hcount"]')
          ?.textContent?.replace(/\s+/g, " ")
          .includes(expected) === true
      );
    },
    { name: STEPS_HABIT, expected: copy.habits.card.progress("2", "3") },
  );
  expect(parseFloat(await todayFill())).toBeCloseTo(66.7, 0);
}, 60_000);
