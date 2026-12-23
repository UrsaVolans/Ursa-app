// #84: task recurrence. "…" -> Repeat -> Every day; skipped occurrence dims without carrying over;
// backdated mark; editing changes future occurrences only; a single occurrence can be moved to tomorrow.
// WebKit, 390 px, fictitious data. Days are relative to actual today (day starts at 4:00).
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Locator, type Page, webkit } from "playwright";
import { addDays, today } from "../src/lib/dates";
import { copy } from "./support/copy";
import { signIn as sessionSignIn } from "./support/session";

const STAMP = Date.now().toString(36);
const TITLE = `Dummy vitamins ${STAMP}`;
const RENAMED = `Dummy vitamins morning ${STAMP}`;

const ONCE = `Dummy vitamins once ${STAMP}`;

const T = today();
const D2 = addDays(T, -2);
const D1 = addDays(T, -1);
const TOM = addDays(T, 1);

let browser: Browser;
let page: Page;
const errors: string[] = [];

async function signIn() {
  await sessionSignIn(page);
  await page.locator('[data-slot="parts"]').waitFor();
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
  await signIn();
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

async function sheetClosed() {
  // The task sheet and the question above it may animate out together.
  await page.waitForFunction(() => !document.querySelector('[data-slot="sheet"]'));
}

async function selectDay(day: string) {
  const btn = page.locator(`[data-slot="days"] [data-d="${day}"]`);
  await btn.scrollIntoViewIfNeeded();
  await btn.tap();
  await page.waitForSelector(`[data-slot="days"] [data-d="${day}"].sel`);
  await page.waitForLoadState("networkidle");
}

/** Task cards with this exact title on the selected day. */
function cards(title: string): Locator {
  return page
    .locator('[data-slot="twrap"]')
    .filter({ has: page.getByRole("button", { name: title, exact: true }) });
}

async function openCard(title: string) {
  const wrap = cards(title).first();
  await wrap.scrollIntoViewIfNeeded();
  await wrap.getByRole("button", { name: title, exact: true }).tap();
  await page.locator('[data-slot="task-ed"]').waitFor({ timeout: 10_000 });
}

async function moreMenu(item: string) {
  await page
    .locator('[data-slot="task-ed"]')
    .getByRole("button", { name: copy.common.more, exact: true })
    .tap();
  await page.getByRole("menuitem", { name: item }).tap();
}

const classes = (wrap: Locator) => wrap.evaluate((el) => [...el.classList]);

/** Screenshot for PR: only when E2E_SHOTS=<folder> is set. */
async function shot(name: string) {
  if (!process.env.E2E_SHOTS) return;
  await page.waitForTimeout(600); // let the sheet settle
  await page.screenshot({ path: `${process.env.E2E_SHOTS}/${name}.png` });
}

test("task becomes recurring: … → Repeat → Every day", async () => {
  const morning = page.locator('[data-slot="part"][data-g="morning"]');
  await morning.locator('[data-slot="part-new"]').first().tap();
  await page.locator('[data-slot="task-ed"]').waitFor();
  await page.getByPlaceholder(copy.taskSheet.titlePlaceholder).fill(TITLE);
  await page.locator('[data-slot="date-input"]').fill(D2);
  await page.getByRole("button", { name: copy.common.done }).tap();
  await sheetClosed();

  await selectDay(D2);
  await openCard(TITLE);
  await moreMenu(copy.taskSheet.menu.repeat);
  await page.getByRole("heading", { name: copy.repeat.sheetTitle }).waitFor();
  await page.getByRole("radio", { name: copy.repeat.presets.everyDay }).tap();
  expect(
    await page
      .getByRole("radio", { name: copy.repeat.presets.everyDay })
      .getAttribute("aria-checked"),
  ).toBe("true");
  await shot("repeat-sheet");
  if (process.env.E2E_SHOTS) {
    await page.getByRole("radio", { name: copy.repeat.presets.custom }).tap();
    await page.getByRole("button", { name: copy.repeat.units.weeks }).tap();
    await shot("repeat-custom");
    await page.getByRole("radio", { name: copy.repeat.presets.everyDay }).tap();
  }
  await page.getByRole("button", { name: copy.common.done }).tap();
  // Back in the task sheet: recurrence label replaces dates.
  await page
    .getByRole("button", { name: copy.taskSheet.repeatChip(copy.repeat.presets.everyDay) })
    .waitFor();
  await shot("task-sheet-repeat");
  await page.getByRole("button", { name: copy.common.done }).tap();
  await sheetClosed();

  await cards(TITLE).first().locator('[data-slot="trep"]').waitFor();
}, 60_000);

test("skipped occurrence dims without strikethrough and does not carry over; both today and tomorrow exist", async () => {
  // New tab — autoshift runs again: it leaves recurring tasks untouched.
  await signIn();
  for (const day of [D2, D1]) {
    await selectDay(day);
    const wrap = cards(TITLE);
    expect(await wrap.count()).toBe(1);
    expect(await classes(wrap)).toContain("missed");
    expect(await classes(wrap)).not.toContain("done");
    const line = await wrap
      .locator('[data-slot="tt"]')
      .evaluate((el) => getComputedStyle(el).textDecorationLine);
    expect(line).toBe("none");
    if (day === D1) await shot("missed");
  }
  for (const day of [T, TOM]) {
    await selectDay(day);
    const wrap = cards(TITLE);
    expect(await wrap.count()).toBe(1);
    expect(await classes(wrap)).not.toContain("missed");
  }
}, 60_000);

test("backdated mark: tap dimmed occurrence circle marks it done while others stay open", async () => {
  await selectDay(D1);
  await cards(TITLE).locator('[data-slot="ring"]').tap();
  await page.waitForFunction(
    (title) =>
      [...document.querySelectorAll('[data-slot="twrap"]')]
        .find((el) => el.textContent?.includes(title))
        ?.classList.contains("done"),
    TITLE,
  );
  await page.waitForLoadState("networkidle");

  await signIn();
  await selectDay(D1);
  expect(await classes(cards(TITLE))).toContain("done");
  await shot("done-back-dated");
  await selectDay(D2);
  expect(await classes(cards(TITLE))).toContain("missed");
  await selectDay(T);
  expect(await classes(cards(TITLE))).not.toContain("done");
}, 60_000);

test("edit changes future occurrences only: past and done ones stay intact", async () => {
  await selectDay(T);
  await openCard(TITLE);
  // Series dates are not edited — recurrence label appears instead.
  expect(await page.locator('[data-slot="date-input"]').isVisible()).toBe(false);
  await page.getByPlaceholder(copy.taskSheet.titlePlaceholder).fill(RENAMED);
  await page.getByRole("button", { name: copy.common.done }).tap();
  const ask = page.getByRole("alertdialog");
  await ask.waitFor();
  await shot("repeat-scope");
  // Cancel returns to the sheet with the edit intact.
  await ask.getByRole("button", { name: copy.common.cancel }).tap();
  await ask.waitFor({ state: "detached" });
  expect(await page.getByPlaceholder(copy.taskSheet.titlePlaceholder).inputValue()).toBe(RENAMED);
  await page.getByRole("button", { name: copy.common.done }).tap();
  await ask.getByRole("button", { name: copy.repeat.thisAndFuture }).tap();
  await sheetClosed();
  await cards(RENAMED).first().waitFor();

  expect(await cards(TITLE).count()).toBe(0);
  await selectDay(TOM);
  expect(await cards(RENAMED).count()).toBe(1);
  expect(await cards(TITLE).count()).toBe(0);

  await selectDay(D1);
  expect(await cards(TITLE).count()).toBe(1);
  expect(await classes(cards(TITLE))).toContain("done");
  expect(await cards(RENAMED).count()).toBe(0);
  await selectDay(D2);
  expect(await classes(cards(TITLE))).toContain("missed");
}, 60_000);

test("only this time: the opened day changes, the series stays intact (#619)", async () => {
  await selectDay(TOM);
  await openCard(RENAMED);
  await page.getByPlaceholder(copy.taskSheet.titlePlaceholder).fill(ONCE);
  await page.getByRole("button", { name: copy.common.done }).tap();
  await page.getByRole("button", { name: copy.repeat.onlyThisTime }).tap();
  await sheetClosed();
  await cards(ONCE).first().waitFor();
  expect(await cards(RENAMED).count()).toBe(0);
  expect(await cards(ONCE).locator('[data-slot="trep"]').count()).toBe(0);
  for (const day of [T, addDays(T, 2)]) {
    await selectDay(day);
    expect(await cards(RENAMED).count()).toBe(1);
    expect(await cards(ONCE).count()).toBe(0);
  }
}, 60_000);

test("single occurrence can move to tomorrow: leaves today, becomes one-off tomorrow", async () => {
  await selectDay(T);
  await openCard(RENAMED);
  await moreMenu(copy.taskSheet.menu.moveThisOccurrenceTomorrow);
  await sheetClosed();
  await page.waitForLoadState("networkidle");
  expect(await cards(RENAMED).count()).toBe(0);

  await selectDay(TOM);
  // Only the moved one-off task: tomorrow's own occurrence was edited separately above.
  expect(await cards(RENAMED).count()).toBe(1);
  expect(await cards(RENAMED).locator('[data-slot="trep"]').count()).toBe(0);
  expect(errors).toEqual([]);
}, 60_000);
