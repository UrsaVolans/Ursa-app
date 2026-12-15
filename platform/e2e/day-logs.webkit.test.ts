// #48: day notes — Note in "+" beside Task / Habit, Day notes block below day total.
// WebKit, iPhone 390×844. Data from db:seed (fictitious).
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Locator, type Page, webkit } from "playwright";
import { addDays, clockTime, today } from "../src/lib/dates";
import { copy } from "./support/copy";
import { signIn } from "./support/session";

// Distinct wording so it does not collide with other test files (which use "note" for task notes).
const TEXT = "Dummy day log e2e";
const EDITED = "Dummy day log e2e, edited";
const TOMORROW_TEXT = "Dummy tomorrow day log e2e";
const DRAFT_TITLE = "Dummy draft e2e";
const TASK_BESIDE_NOTES = "Dummy task beside notes e2e";
const MULTILINE_FIRST = "Dummy first line e2e";
const MULTILINE_NOTE = `${MULTILINE_FIRST}\nand continuation`;

let browser: Browser;
let page: Page;
const errors: string[] = [];

/** Wait for sheet to settle: while sliding in, WebKit may miss taps (as in #281). */
async function sheetSettled(ed: Locator) {
  await ed.evaluate((el) =>
    Promise.all((el.closest('[data-slot="sheet"]')?.getAnimations() ?? []).map((a) => a.finished)),
  );
}

async function sheetClosed() {
  await page.locator('[data-slot="sheet"]').waitFor({ state: "detached" });
}

const kind = (name: string) =>
  page.getByRole("group", { name: copy.taskSheet.createKindGroup }).getByRole("button", {
    name,
    exact: true,
  });
const block = () => page.locator('[data-slot="daylogs"]');
const row = (text: string) =>
  page.locator('[data-slot="daylog"]').filter({
    has: page.locator('[data-slot="daylog-text"]').getByText(text, { exact: true }),
  });

/** "+" in morning -> task sheet -> Note. */
async function openNewNote() {
  await page.locator('[data-slot="part"][data-g="morning"] [data-slot="part-new"]').first().tap();
  const taskEd = page.locator('[data-slot="task-ed"]');
  await taskEd.waitFor();
  await sheetSettled(taskEd);
  await kind(copy.taskSheet.kinds.note).tap();
  const ed = page.locator('[data-slot="daylog-ed"]');
  await ed.waitFor();
  await sheetSettled(ed);
  return ed;
}

async function addNote(text: string) {
  const ed = await openNewNote();
  await ed.getByRole("textbox", { name: copy.dayLogs.textInputLabel }).fill(text);
  await ed.getByRole("button", { name: copy.common.done, exact: true }).tap();
  await sheetClosed();
  await row(text).waitFor();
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

test("+ has three options: Task / Habit / Note; same in habit sheet", async () => {
  await page.locator('[data-slot="part"][data-g="morning"] [data-slot="part-new"]').first().tap();
  const taskEd = page.locator('[data-slot="task-ed"]');
  await taskEd.waitFor();
  await sheetSettled(taskEd);
  const labels = await page
    .getByRole("group", { name: copy.taskSheet.createKindGroup })
    .getByRole("button")
    .allTextContents();
  expect(labels).toEqual([
    copy.taskSheet.kinds.task,
    copy.taskSheet.kinds.habit,
    copy.taskSheet.kinds.note,
  ]);
  // Task title carries over into note text, and Task returns to the task sheet.
  await page.getByPlaceholder(copy.taskSheet.titlePlaceholder).fill(DRAFT_TITLE);
  await kind(copy.taskSheet.kinds.note).tap();
  const ed = page.locator('[data-slot="daylog-ed"]');
  await ed.waitFor();
  await sheetSettled(ed);
  expect(await ed.getByRole("textbox", { name: copy.dayLogs.textInputLabel }).inputValue()).toBe(
    DRAFT_TITLE,
  );
  await kind(copy.taskSheet.kinds.task).tap();
  await taskEd.waitFor();
  await sheetSettled(taskEd);
  expect(await kind(copy.taskSheet.kinds.task).getAttribute("aria-pressed")).toBe("true");
  // Note text carries back into task title instead of disappearing (#338).
  expect(await page.getByPlaceholder(copy.taskSheet.titlePlaceholder).inputValue()).toBe(
    DRAFT_TITLE,
  );
  // From habit sheet — also switches to note.
  await kind(copy.taskSheet.kinds.habit).tap();
  const habitEd = page.locator('[data-slot="habit-ed"]');
  await habitEd.waitFor();
  await sheetSettled(habitEd);
  await kind(copy.taskSheet.kinds.note).tap();
  await ed.waitFor();
  await sheetSettled(ed);
  await page.keyboard.press("Escape");
  await sheetClosed();
  // Nothing saved: block is not shown.
  expect(await block().count()).toBe(0);
}, 60_000);

test("note saves to selected day with current time and stays out of tasks", async () => {
  const before = clockTime();
  await addNote(TEXT);
  const after = clockTime();
  const time = await row(TEXT).locator('[data-slot="daylog-time"]').textContent();
  expect([before, after]).toContain(time!);
  expect(await block().locator('[data-slot="daylogs-title"]').textContent()).toBe(
    copy.dayLogs.sectionTitle,
  );
  // Not in Today groupings: only tasks and habits belong there.
  expect(await page.locator('[data-slot="parts"]').getByText(TEXT).count()).toBe(0);
  // Still there after reload.
  await page.reload();
  await page.waitForLoadState("networkidle");
  await row(TEXT).waitFor();
}, 60_000);

test("tomorrow's note appears only on tomorrow", async () => {
  const tomorrow = addDays(today(), 1);
  await page.locator(`[data-slot="days"] [data-slot="day"][data-d="${tomorrow}"]`).tap();
  await page.waitForSelector(`[data-slot="days"] [data-d="${tomorrow}"].sel`);
  expect(await row(TEXT).count()).toBe(0);
  await addNote(TOMORROW_TEXT);
  await page.getByRole("button", { name: copy.today.backToToday }).tap();
  await page.waitForSelector('[data-slot="days"] [data-slot="day"].today.sel');
  await row(TEXT).waitFor();
  expect(await row(TOMORROW_TEXT).count()).toBe(0);
}, 60_000);

test("tap edits in same sheet, … deletes, Undo in toast restores", async () => {
  await row(TEXT).tap();
  const ed = page.locator('[data-slot="daylog-ed"]');
  await ed.waitFor();
  await sheetSettled(ed);
  // Edit mode has no Task / Habit / Note switch.
  expect(await page.getByRole("group", { name: copy.taskSheet.createKindGroup }).count()).toBe(0);
  const box = ed.getByRole("textbox", { name: copy.dayLogs.textInputLabel });
  expect(await box.inputValue()).toBe(TEXT);
  await box.fill(EDITED);
  await ed.getByRole("button", { name: copy.common.done, exact: true }).tap();
  await sheetClosed();
  await row(EDITED).waitFor();
  expect(await row(TEXT).count()).toBe(0);

  await row(EDITED).tap();
  await ed.waitFor();
  await sheetSettled(ed);
  await ed.getByRole("button", { name: copy.common.more, exact: true }).tap();
  await page.getByRole("menuitem", { name: copy.common.delete }).tap();
  await row(EDITED).waitFor({ state: "detached" });
  // Deleted immediately without confirmation; Restore in toast restores the note with the same time.
  await page.getByRole("button", { name: copy.common.restore }).tap();
  await row(EDITED).waitFor();

  await row(EDITED).tap();
  await ed.waitFor();
  await sheetSettled(ed);
  await ed.getByRole("button", { name: copy.common.more, exact: true }).tap();
  await page.getByRole("menuitem", { name: copy.common.delete }).tap();
  await row(EDITED).waitFor({ state: "detached" });
  // No notes left today — block disappears.
  await block().waitFor({ state: "detached" });
}, 60_000);

test("task from + still creates normally", async () => {
  await page.locator('[data-slot="part"][data-g="morning"] [data-slot="part-new"]').first().tap();
  const taskEd = page.locator('[data-slot="task-ed"]');
  await taskEd.waitFor();
  await sheetSettled(taskEd);
  await page.getByPlaceholder(copy.taskSheet.titlePlaceholder).fill(TASK_BESIDE_NOTES);
  await page.getByRole("button", { name: copy.common.done }).tap();
  await sheetClosed();
  await page.locator('[data-slot="parts"]').getByText(TASK_BESIDE_NOTES).first().waitFor();
  expect(await block().count()).toBe(0);
}, 60_000);

test("Notes filter: day notes only, +, first line, tap opens sheet", async () => {
  const filters = page.getByRole("group", { name: copy.today.filter.groupLabel });
  await filters.getByRole("button", { name: copy.today.filter.notes, exact: true }).tap();
  const list = page.locator('[data-slot="parts"][data-mode="notes"]');
  await list.waitFor();
  // No tasks or habits, no day total or notes block below it either
  expect(await page.locator('[data-slot="twrap"]').count()).toBe(0);
  expect(await page.locator('[data-slot="total"]').count()).toBe(0);

  await list.getByRole("button", { name: copy.dayLogs.newNoteButton }).tap();
  const ed = page.locator('[data-slot="daylog-ed"]');
  await ed.waitFor();
  await sheetSettled(ed);
  await ed.getByRole("textbox", { name: copy.dayLogs.textInputLabel }).fill(MULTILINE_NOTE);
  await ed.getByRole("button", { name: copy.common.done, exact: true }).tap();
  await sheetClosed();
  const note = list.locator('[data-slot="daynote"]').filter({ hasText: MULTILINE_FIRST });
  await note.waitFor();
  expect(await note.locator('[data-slot="daynote-text"]').textContent()).toBe(
    `${MULTILINE_FIRST}…`,
  );
  expect(await list.locator('[data-slot="count"]').textContent()).toBe("1");

  await note.tap();
  await ed.waitFor();
  await sheetSettled(ed);
  await ed.getByRole("button", { name: copy.common.more, exact: true }).tap();
  await page.getByRole("menuitem", { name: copy.common.delete }).tap();
  await note.waitFor({ state: "detached" });
  await list.locator('[data-slot="nowhint"]').waitFor();

  // Filter persists across tab reload; restore All so other checks start clean
  await filters.getByRole("button", { name: copy.today.filter.all, exact: true }).tap();
  await page.locator('[data-slot="parts"]:not([data-mode="notes"])').waitFor();
}, 60_000);

test("note input is at least 16 px; no page errors", async () => {
  const ed = await openNewNote();
  const size = await ed
    .getByRole("textbox", { name: copy.dayLogs.textInputLabel })
    .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(size).toBeGreaterThanOrEqual(16);
  await page.keyboard.press("Escape");
  await sheetClosed();
  expect(errors).toEqual([]);
}, 60_000);
