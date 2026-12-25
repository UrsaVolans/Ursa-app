// #84, #655: task recurrence. "…" -> Repeat -> Every day; a missed occurrence stays on its day;
// backdated mark; "This and future" keeps the past; "Only this time" takes one day out of the series.
// WebKit, 390 px, fictitious data. Days are relative to actual today (day starts at 4:00).
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Locator, type Page, webkit } from "playwright";
import { addDays, today } from "../src/lib/dates";
import { copy } from "./support/copy";
import {
  closeInbox,
  newTask,
  openInbox,
  pickDate,
  saveTask,
  sheetSettled,
  signIn as sessionSignIn,
  taskForm,
} from "./support/session";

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

/** Time that one day of the series gets (#665) */
const VISIT = "14:30";

const sheetClosed = () => page.locator('[data-slot="sheet"]').waitFor({ state: "detached" });
const button = (name: string) => taskForm(page).getByRole("button", { name, exact: true });
/** The choice between one day and the series, in the same sheet. */
const choice = (scope: "once" | "future") =>
  taskForm(page).locator(`[data-slot="choice"][data-scope="${scope}"]`);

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
  await taskForm(page).waitFor({ timeout: 10_000 });
  await sheetSettled(taskForm(page));
}

async function moreMenu(item: string | RegExp) {
  await button(copy.common.more).tap();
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
  await newTask(page, TITLE);
  await pickDate(page, D2);
  await saveTask(page);
  await closeInbox(page);

  await selectDay(D2);
  await openCard(TITLE);
  await moreMenu(copy.taskSheet.menu.repeat);
  await page.getByRole("heading", { name: copy.repeat.sheetTitle, exact: true }).waitFor();
  const none = page.getByRole("radio", { name: copy.repeat.presets.none });
  expect(await none.getAttribute("aria-checked")).toBe("true");
  const daily = page.getByRole("radio", { name: copy.repeat.presets.everyDay });
  await daily.tap();
  expect(await daily.getAttribute("aria-checked")).toBe("true");
  await taskForm(page).getByText(copy.repeat.upcoming).waitFor();
  await shot("repeat-sheet");

  // Custom: a rule without an interval cannot be applied
  await page.getByRole("radio", { name: copy.repeat.presets.custom }).tap();
  const every = page.getByRole("textbox", { name: copy.repeat.everyField });
  await every.fill("");
  await taskForm(page).getByText(copy.repeat.wrongRule).waitFor();
  expect(await button(copy.repeat.apply).isDisabled()).toBe(true);
  await every.fill("1");
  await button(copy.repeat.apply).tap();
  // Back in the task: the rule stands under the date
  await button(copy.taskSheet.repeatChip(copy.repeat.presets.everyDay)).waitFor();
  await shot("task-sheet-repeat");
  await saveTask(page);
  await sheetClosed();

  await cards(TITLE).first().waitFor();
}, 60_000);

test("a missed occurrence stays open on its own day and does not carry over; today and tomorrow exist too", async () => {
  // New tab — autoshift runs again: it leaves recurring tasks untouched.
  await signIn();
  for (const day of [D2, D1]) {
    await selectDay(day);
    const wrap = cards(TITLE);
    expect(await wrap.count()).toBe(1);
    expect(await classes(wrap)).not.toContain("done");
    if (day === D1) await shot("missed");
  }
  for (const day of [T, TOM]) {
    await selectDay(day);
    expect(await cards(TITLE).count()).toBe(1);
  }
}, 60_000);

test("backdated mark: a tap on the circle marks that day while the others stay open", async () => {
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
  expect(await classes(cards(TITLE))).not.toContain("done");
  await selectDay(T);
  expect(await classes(cards(TITLE))).not.toContain("done");
}, 60_000);

test("This and future: past and done days stay as they were", async () => {
  await selectDay(T);
  await openCard(TITLE);
  await taskForm(page).getByLabel(copy.taskSheet.titleField, { exact: true }).fill(RENAMED);
  await button(copy.common.save).tap();
  await choice("future").waitFor();
  await shot("repeat-scope");
  // Back returns to the task with the edit intact
  await button(copy.repeat.backToTask).tap();
  const title = taskForm(page).getByLabel(copy.taskSheet.titleField, { exact: true });
  await title.waitFor();
  expect(await title.inputValue()).toBe(RENAMED);
  await button(copy.common.save).tap();
  await choice("future").tap();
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
  expect(await classes(cards(TITLE))).not.toContain("done");
}, 60_000);

test("Only this time: the opened day changes, the series stays intact (#619)", async () => {
  await selectDay(TOM);
  await openCard(RENAMED);
  await taskForm(page).getByLabel(copy.taskSheet.titleField, { exact: true }).fill(ONCE);
  await taskForm(page).getByLabel(copy.taskSheet.at, { exact: true }).fill(VISIT);
  await button(copy.common.save).tap();
  await choice("once").tap();
  await sheetClosed();
  await cards(ONCE).filter({ hasText: VISIT }).first().waitFor();
  expect(await cards(RENAMED).count()).toBe(0);
  for (const day of [T, addDays(T, 2)]) {
    await selectDay(day);
    expect(await cards(RENAMED).count()).toBe(1);
    expect(await cards(ONCE).count()).toBe(0);
    expect(await cards(RENAMED).filter({ hasText: VISIT }).count()).toBe(0);
  }
}, 60_000);

test("one day moves to tomorrow and becomes a task of its own", async () => {
  await selectDay(T);
  await openCard(RENAMED);
  await button(copy.taskSheet.when.tomorrow).tap();
  await button(copy.common.save).tap();
  await taskForm(page).locator('[data-slot="choice-move"]').waitFor();
  await choice("once").tap();
  await sheetClosed();
  await page.waitForLoadState("networkidle");
  expect(await cards(RENAMED).count()).toBe(0);

  await selectDay(TOM);
  // Only the moved task: tomorrow's own day was edited separately above
  expect(await cards(RENAMED).count()).toBe(1);
}, 60_000);

test("Move to Inbox ends the series and keeps one task without a date", async () => {
  const day = addDays(T, 2);
  await selectDay(day);
  await openCard(RENAMED);
  await moreMenu(copy.taskSheet.menu.moveToInboxPattern);
  await choice("future").tap();
  await sheetClosed();
  await page.waitForLoadState("networkidle");
  expect(await cards(RENAMED).count()).toBe(0);
  await selectDay(addDays(T, 3));
  expect(await cards(RENAMED).count()).toBe(0);

  const inbox = await openInbox(page);
  const row = inbox.locator('[data-slot="ib-row"]').filter({ hasText: RENAMED });
  // The other one is the task moved to tomorrow: it has a date and no sphere
  expect(await row.count()).toBe(2);
  expect(await row.locator("em").count()).toBe(1);
  await closeInbox(page);
  expect(errors).toEqual([]);
}, 60_000);
