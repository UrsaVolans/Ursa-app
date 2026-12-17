// #48: day notes — Note in "+" beside Task / Habit, Day notes block below day total.
// WebKit, iPhone 390×844. Data from db:seed (fictitious).
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Locator, type Page, webkit } from "playwright";
import { addDays, clockTime, today } from "../src/lib/dates";
import { copy } from "./support/copy";
import { E2E_URL, signIn } from "./support/session";

// Distinct wording so it does not collide with other test files (which use "note" for task notes).
const TEXT = "Dummy day log e2e";
const EDITED = "Dummy day log e2e, edited";
const TOMORROW_TEXT = "Dummy tomorrow day log e2e";
const DRAFT_TITLE = "Dummy draft e2e";
const TASK_BESIDE_NOTES = "Dummy task beside notes e2e";
const MULTILINE_FIRST = "Dummy first line e2e";
const MULTILINE_NOTE = `${MULTILINE_FIRST}\nand continuation`;
const WITH_PHOTO_TEXT = "Dummy note with photo e2e";
const SHOTS = process.env.E2E_SHOTS;

// Fictitious colorful 20×50 PNG and 16×16 PNG for photo-of-the-day tests.
const PHOTO_A = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAABQAAAAyCAIAAADTHmxxAAAA6UlEQVR4nJ3CMSsEAACG4e/nGAwGSpEoRaKuSNQViboiUVfeRF2RqCsSdUWiFIm6IlFXJMpgMBgMBoPB4Ef4D+/TkyZe9TTzoqeFJz2tPOhpp6Gnk3s93dzq6eVaTz91PYNc6SlwoWeEMz1jnOopcqJnkiM90xzoKVHTM8e+ngV29ZTZ1gNVPSts6amwoWedNT2bVPRUWdWzw7KePZb01CjrOWRRzzHzek6Z1XNOSc8lM3rqTOm5YULPHUU9Dcb1PDKq55lhPa8U9LwxpOedAT0f9On5pFfPFz16vunS80OHnl/a9fzRpv8DkkXeQOsDSlMAAAAASUVORK5CYII=",
  "base64",
);
const PHOTO_B = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAFklEQVR4nGN4/+IOSYhhVMOohuGrAQBsDrMf9OsywwAAAABJRU5ErkJggg==",
  "base64",
);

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
  await page.getByRole("menuitem", { name: copy.forms.delete }).tap();
  await row(EDITED).waitFor({ state: "detached" });
  // Deleted immediately without confirmation; Restore in toast restores the note with the same time.
  await page.getByRole("button", { name: copy.common.restore }).tap();
  await row(EDITED).waitFor();

  await row(EDITED).tap();
  await ed.waitFor();
  await sheetSettled(ed);
  await ed.getByRole("button", { name: copy.common.more, exact: true }).tap();
  await page.getByRole("menuitem", { name: copy.forms.delete }).tap();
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

test("Notes filter: day notes only, +, full-text cards, tap opens sheet", async () => {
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
  // Full text on its own card, line breaks kept (#495)
  expect(await note.locator('[data-slot="daynote-text"]').textContent()).toBe(MULTILINE_NOTE);
  expect(await list.locator('[data-slot="count"]').textContent()).toBe("1");

  await note.tap();
  await ed.waitFor();
  await sheetSettled(ed);
  await ed.getByRole("button", { name: copy.common.more, exact: true }).tap();
  await page.getByRole("menuitem", { name: copy.forms.delete }).tap();
  await note.waitFor({ state: "detached" });
  await list.locator('[data-slot="nowhint"]').waitFor();

  // Filter persists across tab reload; restore All so other checks start clean
  await filters.getByRole("button", { name: copy.today.filter.all, exact: true }).tap();
  await page.locator('[data-slot="parts"]:not([data-mode="notes"])').waitFor();
}, 60_000);

test("photo of the day: attach via + -> Note (photo-only & with text), circle in strip & calendar, quick slot replace/remove", async () => {
  const now = today();
  const stripCircle = page.locator(`[data-slot="days"] [data-slot="day"][data-d="${now}"]`);

  // 1. Photo-only via + -> Note (no text required).
  const ed = await openNewNote();
  await ed.getByLabel(copy.dayLogs.uploadPhoto).setInputFiles({
    name: "fictitious-day-a.png",
    mimeType: "image/png",
    buffer: PHOTO_A,
  });
  await ed.locator('[data-slot="daylog-photo-flag"]').waitFor();
  expect(await ed.locator('[data-slot="daylog-photo-preview"] img').count()).toBe(0);
  if (SHOTS) {
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/note-sheet-photo.png` });
  }
  await ed.getByRole("button", { name: copy.common.done, exact: true }).tap();
  await sheetClosed();

  // DayCircle in Today strip displays the clean photo under dark veil with crisp white day number (no corner badge).
  await stripCircle.locator('[data-slot="day-photo"] img').waitFor();
  const circleGeometry = await stripCircle.evaluate((el) => ({
    hasPhoto: el.classList.contains("has-photo"),
    numColor: getComputedStyle(el.querySelector("b")!).color,
    hasBadge: Boolean(el.querySelector('[data-slot="day-photo-badge"]')),
  }));
  expect(circleGeometry.hasPhoto).toBe(true);
  expect(circleGeometry.numColor).toBe("rgb(255, 255, 255)");
  expect(circleGeometry.hasBadge).toBe(false);

  // Day notes block shows the quiet photo thumbnail even with zero text notes.
  await block().locator('[data-slot="daylog-photo"] img').waitFor();
  if (SHOTS) {
    await page.screenshot({ path: `${SHOTS}/today-photo-circle.png` });
  }

  // Month calendar renders the photo inside the shared DayCircle as well.
  const monthName = copy.dates.months[Number(now.slice(5, 7)) - 1]!;
  await page.getByRole("button", { name: monthName, exact: true }).tap();
  await page.locator('[data-slot="cal"][data-state="open"]').waitFor();
  const calCircle = page.locator(`[data-slot="cal"] [data-slot="day"][data-d="${now}"]`);
  await calCircle.locator('[data-slot="day-photo"] img').waitFor();
  expect(await calCircle.evaluate((el) => el.classList.contains("has-photo"))).toBe(true);
  if (SHOTS) {
    await page.waitForTimeout(350);
    await page.screenshot({ path: `${SHOTS}/calendar-photo-circle.png` });
  }
  await calCircle.tap();
  await page.locator('[data-slot="cal"]').waitFor({ state: "detached" });

  // Persists across reload without ever visiting /diary.
  await page.reload();
  await page.waitForLoadState("networkidle");
  await stripCircle.locator('[data-slot="day-photo"] img').waitFor();
  const firstSrc = await stripCircle.locator('[data-slot="day-photo"] img').getAttribute("src");

  // 2. Note with text + replacing photo via + -> Note.
  const ed2 = await openNewNote();
  await ed2.getByRole("textbox", { name: copy.dayLogs.textInputLabel }).fill(WITH_PHOTO_TEXT);
  await ed2.getByLabel(copy.dayLogs.uploadPhoto).setInputFiles({
    name: "fictitious-day-b.png",
    mimeType: "image/png",
    buffer: PHOTO_B,
  });
  await ed2.getByRole("button", { name: copy.common.done, exact: true }).tap();
  await sheetClosed();
  await row(WITH_PHOTO_TEXT).waitFor();
  await page.waitForFunction(
    ({ day, prev }) => {
      const img = document.querySelector<HTMLImageElement>(
        `[data-slot="days"] [data-slot="day"][data-d="${day}"] [data-slot="day-photo"] img`,
      );
      return Boolean(img?.src && img.src !== prev);
    },
    { day: now, prev: firstSrc },
  );

  // 3. Re-tapping already-selected day circle with photo opens Photo of the day sheet.
  await stripCircle.tap();
  const photoSheet = page.locator('[data-slot="dayphoto-sheet"]');
  await photoSheet.waitFor();
  await sheetSettled(photoSheet);
  await photoSheet.locator('[data-slot="dayphoto-frame"] img').waitFor();
  await page.keyboard.press("Escape");
  await sheetClosed();

  // 4. Today pull-down quick slot shows thumbnail and lets user remove the photo cleanly.
  await page.getByRole("button", { name: copy.summary.showButton }).click();
  const photoSlot = page.locator('[data-slot="sum-tile"][data-k="photo"]');
  await photoSlot.waitFor();
  await photoSlot.locator('[data-slot="sum-photo-thumb"] img').waitFor();
  if (SHOTS) {
    await page.waitForTimeout(350);
    await page.screenshot({ path: `${SHOTS}/summary-photo-slot.png` });
  }
  await photoSlot.click();
  await photoSheet.waitFor();
  await sheetSettled(photoSheet);
  await photoSheet.getByRole("button", { name: copy.dayLogs.removeButton, exact: true }).click();
  await photoSheet.locator('[data-slot="dayphoto-empty"]').waitFor();
  await page.keyboard.press("Escape");
  await sheetClosed();
  // Close pull-down and delete the test text note so Today returns clean.
  await page.getByRole("button", { name: copy.summary.hideButton }).click();
  await page.waitForFunction(
    (day) =>
      !document.querySelector(
        `[data-slot="days"] [data-slot="day"][data-d="${day}"] [data-slot="day-photo"]`,
      ),
    now,
  );
  await row(WITH_PHOTO_TEXT).tap();
  const editSheet = page.locator('[data-slot="daylog-ed"]');
  await editSheet.waitFor();
  await sheetSettled(editSheet);
  await editSheet.getByRole("button", { name: copy.common.more, exact: true }).tap();
  await page.getByRole("menuitem", { name: copy.forms.delete }).tap();
  await row(WITH_PHOTO_TEXT).waitFor({ state: "detached" });
  await block().waitFor({ state: "detached" });
}, 90_000);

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

test("Menu Notes lists saved day notes and opens their editor", async () => {
  await page.goto(E2E_URL + "/");
  await page.waitForLoadState("networkidle");
  await page.locator('[data-slot="parts"]').waitFor();
  const text = "A day note from the Notes menu test";
  await addNote(text);

  const menu = page.getByRole("navigation", { name: copy.nav.label }).getByRole("link", {
    name: copy.nav.menu,
  });
  await menu.click();
  await page.getByRole("link", { name: copy.menu.notes, exact: true }).click();
  await page.waitForURL(E2E_URL + "/notes");
  expect(await menu.getAttribute("aria-current")).toBe("page");
  await page.getByRole("button", { name: new RegExp(text) }).click();
  const editor = page.getByRole("textbox", { name: copy.dayLogs.textInputLabel });
  await editor.waitFor();
  expect(await editor.inputValue()).toBe(text);
});
