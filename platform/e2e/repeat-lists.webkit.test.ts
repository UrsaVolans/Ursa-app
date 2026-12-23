// #334 and #335: outside Today (project, Inbox), a recurring task marks a single occurrence rather than the whole
// series; time added from a project adds to recorded time. WebKit, 390 px, fictitious data.
// Own tasks are deleted and minutes zeroed at the end — the database is shared across all screen tests.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Locator, type Page, webkit } from "playwright";
import { addDays, today } from "../src/lib/dates";
import { dayLabelShort, fmtMin } from "../src/lib/format";
import { copy } from "./support/copy";
import { signIn } from "./support/session";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PROJECT = "/projects/seed-project-garden";
const STAMP = Date.now().toString(36);
const IN_INBOX = `Dummy workout ${STAMP}`;
const IN_PROJECT = `Dummy watering ${STAMP}`;
const TIMED = `Dummy repotting ${STAMP}`;

const T = today();
const D2 = addDays(T, -2);
const D1 = addDays(T, -1);
const TOM = addDays(T, 1);

let browser: Browser;
let page: Page;
const errors: string[] = [];

async function goHome() {
  await signIn(page);
  await page.locator('[data-slot="parts"]').waitFor();
}

/** Project screen from a clean load: no past-day minutes in cache. */
async function goProject() {
  await page.goto(BASE + PROJECT);
  await page.waitForLoadState("networkidle");
  await page.getByRole("heading", { level: 2, name: copy.seed.projects.garden }).waitFor();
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
  await goHome();
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

async function sheetClosed() {
  await page.locator('[data-slot="sheet"]').waitFor({ state: "detached" });
}

async function selectDay(day: string) {
  const btn = page.locator(`[data-slot="days"] [data-d="${day}"]`);
  await btn.scrollIntoViewIfNeeded();
  await btn.tap();
  await page.waitForSelector(`[data-slot="days"] [data-d="${day}"].sel`);
  await page.waitForLoadState("networkidle");
}

function cards(title: string): Locator {
  return page
    .locator('[data-slot="twrap"]')
    .filter({ has: page.getByRole("button", { name: title, exact: true }) });
}

const classes = (wrap: Locator) => wrap.evaluate((el) => [...el.classList]);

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

async function save() {
  await page.getByRole("button", { name: copy.common.done }).tap();
  await sheetClosed();
  await page.waitForLoadState("networkidle");
}

/** Tap the circle and wait until the card is marked and the write completes. */
async function tick(wrap: Locator) {
  await wrap.locator('[data-slot="ring"]').tap();
  await wrap.and(page.locator(".done")).waitFor();
  await page.waitForLoadState("networkidle");
}

/** New task on Today: in the garden project or without project and spheres (so it appears in Inbox). */
async function newTask(title: string, date: string, inGarden: boolean) {
  await page.locator('[data-slot="part"][data-g="morning"] [data-slot="part-new"]').first().tap();
  await page.locator('[data-slot="task-ed"]').waitFor();
  await page.getByPlaceholder(copy.taskSheet.titlePlaceholder).fill(title);
  await page.locator('[data-slot="date-input"]').fill(date);
  if (inGarden) {
    await page.getByRole("button", { name: copy.taskSheet.noProject }).tap();
    await page.getByRole("menuitemradio", { name: new RegExp(copy.seed.projects.garden) }).tap();
  }
  await save();
}

/** Task recurring daily, started the day before yesterday. */
async function newDaily(title: string, inGarden: boolean) {
  await newTask(title, D2, inGarden);
  await selectDay(D2);
  await openCard(title);
  await moreMenu(copy.taskSheet.menu.repeat);
  await page.getByRole("radio", { name: copy.repeat.presets.everyDay }).tap();
  await page.getByRole("button", { name: copy.common.done }).tap();
  await page
    .getByRole("button", { name: copy.taskSheet.repeatChip(copy.repeat.presets.everyDay) })
    .waitFor();
  await save();
}

/** Today's occurrence is marked; yesterday's and tomorrow's are not. */
async function onlyTodayDone(title: string) {
  await goHome();
  expect(await classes(cards(title))).toContain("done");
  await selectDay(D1);
  expect(await classes(cards(title))).not.toContain("done");
  await selectDay(TOM);
  expect(await classes(cards(title))).not.toContain("done");
}

const spentChip = (label: string) =>
  page.getByRole("button", { name: copy.taskSheet.time.spentButton(label) });

/** Zero out task minutes on the selected day and delete the task. */
async function removeTask(title: string) {
  await openCard(title);
  await page.getByRole("button", { name: copy.taskSheet.time.spentPattern }).tap();
  await page.getByRole("spinbutton", { name: copy.taskSheet.time.hours }).fill("0");
  await page.getByRole("spinbutton", { name: copy.taskSheet.time.minutes }).fill("0");
  await spentChip(fmtMin(0)).waitFor();
  await save();
  await openCard(title);
  await moreMenu(copy.forms.delete);
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: copy.forms.delete, exact: true })
    .tap();
  await sheetClosed();
  await page.waitForLoadState("networkidle");
}

test("Inbox: check marks today's occurrence, series stays intact", async () => {
  await newDaily(IN_INBOX, false);
  await goHome();
  await page.locator('[data-slot="inbox-btn"]').tap();
  const inbox = page.locator('[data-slot="ib-list"]');
  await inbox.waitFor();
  const card = inbox
    .locator('[data-slot="twrap"]')
    .filter({ has: page.getByRole("button", { name: IN_INBOX, exact: true }) });
  // Date on the card is today's occurrence, not the series start.
  expect(await card.locator('[data-slot="ib-date"]').textContent()).toBe(dayLabelShort(T));
  await tick(card);
  expect(await card.count()).toBe(1);

  await onlyTodayDone(IN_INBOX);
  await selectDay(T);
  await removeTask(IN_INBOX);
}, 90_000);

test("project: check marks today's occurrence, sheet writes time to today", async () => {
  await goHome();
  await newDaily(IN_PROJECT, true);
  await goProject();
  const card = cards(IN_PROJECT);
  expect(await card.locator('[data-slot="ib-date"]').textContent()).toBe(dayLabelShort(T));
  await tick(card);
  // Did not move to Completed.
  expect(await card.count()).toBe(1);

  await openCard(IN_PROJECT);
  await page.getByRole("button", { name: copy.taskSheet.time.spentPattern }).tap();
  await page.getByRole("spinbutton", { name: copy.taskSheet.time.minutes }).fill("15");
  await spentChip(fmtMin(15)).waitFor();
  await save();

  await onlyTodayDone(IN_PROJECT);
  await selectDay(T);
  expect(await cards(IN_PROJECT).locator('[data-slot="tm"]').textContent()).toBe(fmtMin(15));
  await removeTask(IN_PROJECT);
}, 90_000);

test("project: manual time input updates recorded minutes cleanly (study 116)", async () => {
  await goHome();
  await newTask(TIMED, TOM, true);
  await selectDay(TOM);
  await openCard(TIMED);
  await page.getByRole("button", { name: copy.taskSheet.time.spentPattern }).tap();
  await page.getByRole("spinbutton", { name: copy.taskSheet.time.minutes }).fill("30");
  await save();

  await goProject();
  await openCard(TIMED);
  const chip = spentChip(fmtMin(30));
  await chip.waitFor();
  await chip.tap();
  await page.getByRole("spinbutton", { name: copy.taskSheet.time.minutes }).fill("45");
  await save();

  await goHome();
  await selectDay(TOM);
  expect(await cards(TIMED).locator('[data-slot="tm"]').textContent()).toBe(fmtMin(45));
  await removeTask(TIMED);
  expect(errors).toEqual([]);
}, 90_000);
