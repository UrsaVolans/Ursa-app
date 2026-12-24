// #334 and #335: outside Today (project, Inbox), a recurring task marks a single occurrence rather than the whole
// series; time set in a project replaces what was recorded for that day. WebKit, 390 px, fictitious data.
// Own tasks are deleted and minutes zeroed at the end — the database is shared across all screen tests.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Locator, type Page, webkit } from "playwright";
import { addDays, today } from "../src/lib/dates";
import { dayLabelShort, fmtMin } from "../src/lib/format";
import { copy } from "./support/copy";
import {
  closeInbox,
  inboxRow,
  newTask as newInboxTask,
  openInbox,
  pickDate,
  saveTask,
  sheetSettled,
  signIn,
  taskForm,
} from "./support/session";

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

const sheetClosed = () => page.locator('[data-slot="sheet"]').waitFor({ state: "detached" });
const button = (name: string | RegExp) =>
  taskForm(page).getByRole("button", typeof name === "string" ? { name, exact: true } : { name });
const field = (name: string) => taskForm(page).getByLabel(name, { exact: true });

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
  await taskForm(page).waitFor({ timeout: 10_000 });
  await sheetSettled(taskForm(page));
}

async function moreMenu(item: string) {
  await button(copy.common.more).tap();
  await page.getByRole("menuitem", { name: item, exact: true }).tap();
}

async function save() {
  await saveTask(page);
  await sheetClosed();
}

/** Sets the minutes of the opened task for its day. */
async function setMinutes(minutes: number) {
  await button(copy.taskSheet.time.spentPattern).tap();
  await field(copy.taskSheet.time.hours).fill("0");
  await field(copy.taskSheet.time.minutes).fill(String(minutes));
  await spent(minutes).waitFor();
}

/** Tap the circle and wait until the card is marked and the write completes. */
async function tick(wrap: Locator) {
  await wrap.locator('[data-slot="ring"]').tap();
  await wrap.and(page.locator(".done")).waitFor();
  await page.waitForLoadState("networkidle");
}

/** New task of a day: in the garden project or without a project and spheres (so it stays in Inbox). */
async function newTask(title: string, date: string, inGarden: boolean) {
  await newInboxTask(page, title);
  await pickDate(page, date);
  if (inGarden) {
    const project = taskForm(page).getByRole("region", {
      name: copy.taskSheet.project,
      exact: true,
    });
    const all = project.getByRole("button", { name: copy.taskSheet.allPattern });
    if (await all.count()) await all.tap();
    await project.getByRole("button", { name: copy.seed.projects.garden, exact: true }).tap();
  }
  await saveTask(page);
  await closeInbox(page);
}

/** Task recurring daily, started the day before yesterday. */
async function newDaily(title: string, inGarden: boolean) {
  await newTask(title, D2, inGarden);
  await selectDay(D2);
  await openCard(title);
  await button(copy.common.more).tap();
  await page.getByRole("menuitem", { name: copy.taskSheet.menu.repeat }).tap();
  await page.getByRole("radio", { name: copy.repeat.presets.everyDay }).tap();
  await button(copy.repeat.apply).tap();
  await button(copy.taskSheet.repeatChip(copy.repeat.presets.everyDay)).waitFor();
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

const spent = (minutes: number) =>
  button(copy.taskSheet.time.spentPattern).filter({ hasText: fmtMin(minutes) });

/** Zero out task minutes on the selected day and delete the task. */
async function removeTask(title: string, series: boolean) {
  await openCard(title);
  await setMinutes(0);
  await save();
  await openCard(title);
  await moreMenu(copy.common.delete);
  if (series) await taskForm(page).locator('[data-slot="choice"][data-scope="future"]').tap();
  else await page.getByRole("menuitem", { name: copy.taskSheet.menu.deleteTask }).tap();
  await sheetClosed();
  await page.waitForLoadState("networkidle");
}

test("Inbox: Done marks today's occurrence, series stays intact", async () => {
  await newDaily(IN_INBOX, false);
  await goHome();
  await openInbox(page);
  const row = inboxRow(page, IN_INBOX);
  // Date of the row is today's occurrence, not the series start.
  expect(await row.locator("em").textContent()).toBe(copy.inbox.dateToday);
  await row.locator('[data-slot="ib-title"]').tap();
  await row.getByRole("button", { name: copy.inbox.done, exact: true }).tap();
  // The day is decided: the series comes back into the list tomorrow
  await row.waitFor({ state: "detached" });
  await page.waitForLoadState("networkidle");

  await onlyTodayDone(IN_INBOX);
  await selectDay(T);
  await removeTask(IN_INBOX, true);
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
  await setMinutes(15);
  await save();

  await onlyTodayDone(IN_PROJECT);
  await selectDay(T);
  expect(await cards(IN_PROJECT).locator('[data-slot="tm"]').textContent()).toBe(fmtMin(15));
  await removeTask(IN_PROJECT, true);
}, 90_000);

test("project: the sheet shows and replaces the minutes of the day", async () => {
  await goHome();
  await newTask(TIMED, T, true);
  await openCard(TIMED);
  await setMinutes(30);
  await save();

  await goProject();
  await openCard(TIMED);
  await spent(30).waitFor();
  await setMinutes(45);
  await save();

  await goHome();
  expect(await cards(TIMED).locator('[data-slot="tm"]').textContent()).toBe(fmtMin(45));
  await removeTask(TIMED, false);
  expect(errors).toEqual([]);
}, 90_000);
