// #48: day notes — "+ Note" and the Day notes block below the tasks of the day.
// WebKit, iPhone 390×844. Data from db:seed (fictitious).
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";
import { addDays, clockTime, today } from "../src/lib/dates";
import { copy } from "./support/copy";
import { E2E_URL, newNote, sheetSettled, showToday, signIn } from "./support/session";

// Distinct wording so it does not collide with other test files (which use "note" for task notes).
const TEXT = "Dummy day log e2e";
const EDITED = "Dummy day log e2e, edited";
const TOMORROW_TEXT = "Dummy tomorrow day log e2e";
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
async function sheetClosed() {
  await page.locator('[data-slot="sheet"]').waitFor({ state: "detached" });
}

const block = () => page.locator('[data-slot="daylogs"]');
const row = (text: string) =>
  page.locator('[data-slot="daylog"]').filter({
    has: page.locator("span").getByText(text, { exact: true }),
  });

const openNewNote = () => newNote(page);

async function addNote(text: string) {
  const ed = await openNewNote();
  await ed.getByRole("textbox", { name: copy.dayLogs.textInputLabel }).fill(text);
  await ed.getByRole("button", { name: copy.common.save, exact: true }).tap();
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

test("note saves to selected day with current time and stays out of tasks", async () => {
  const before = clockTime();
  await addNote(TEXT);
  const after = clockTime();
  const time = await row(TEXT).locator("time").textContent();
  expect([before, after]).toContain(time!);
  expect(await block().locator('[data-slot="part-name"]').textContent()).toBe(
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
  await showToday(page);
  await row(TEXT).waitFor();
  expect(await row(TOMORROW_TEXT).count()).toBe(0);
}, 60_000);

test("new note: time of now in the header, Save waits for text, Cancel drops it", async () => {
  const ed = await openNewNote();
  const time = ed.locator('[data-slot="note-time"]');
  expect((await time.textContent())!.trim()).toMatch(copy.dayLogs.newTimePattern);
  const save = ed.getByRole("button", { name: copy.common.save, exact: true });
  expect(await save.isDisabled()).toBe(true);
  const box = ed.getByRole("textbox", { name: copy.dayLogs.textInputLabel });
  expect(await box.getAttribute("placeholder")).toBe(copy.dayLogs.placeholder);
  await box.fill("Dropped by Cancel");
  await ed.getByRole("button", { name: copy.common.cancel, exact: true }).tap();
  await sheetClosed();
  const again = await openNewNote();
  expect(await again.getByRole("textbox", { name: copy.dayLogs.textInputLabel }).inputValue()).toBe(
    "",
  );
  await page.keyboard.press("Escape");
  await sheetClosed();
}, 60_000);

test("tap edits: the time row opens, the chosen time closes it and is saved", async () => {
  await row(TEXT).tap();
  const ed = page.locator('[data-slot="daylog-ed"]');
  await ed.waitFor();
  await sheetSettled(ed);
  const box = ed.getByRole("textbox", { name: copy.dayLogs.textInputLabel });
  expect(await box.inputValue()).toBe(TEXT);
  // A saved note opens without the keyboard
  expect(await box.evaluate((el) => el === document.activeElement)).toBe(false);
  const fold = ed.locator('[data-slot="note-time-fold"]');
  expect(await fold.getAttribute("data-open")).toBeNull();
  await ed.locator('[data-slot="note-time"]').tap();
  await ed.locator('[data-slot="note-time-fold"][data-open]').waitFor();
  const input = ed.getByLabel(copy.dayLogs.timeLabel);
  await input.fill("07:05");
  await input.blur();
  await ed.locator('[data-slot="note-time-fold"]:not([data-open])').waitFor({ state: "attached" });
  expect((await ed.locator('[data-slot="note-time"]').textContent())!.trim()).toBe("07:05");
  await box.fill(EDITED);
  await ed.getByRole("button", { name: copy.common.save, exact: true }).tap();
  await sheetClosed();
  await page.getByText(copy.dayLogs.updatedToast, { exact: true }).waitFor();
  await row(EDITED).waitFor();
  expect(await row(EDITED).locator("time").textContent()).toBe("07:05");
  expect(await row(TEXT).count()).toBe(0);
}, 60_000);

test("Delete note deletes at once; Undo brings it back with its time", async () => {
  const ed = page.locator('[data-slot="daylog-ed"]');
  const remove = async () => {
    await row(EDITED).tap();
    await ed.waitFor();
    await sheetSettled(ed);
    await ed.getByRole("button", { name: copy.dayLogs.deleteButton }).tap();
    await sheetClosed();
    await row(EDITED).waitFor({ state: "detached" });
    await page.getByText(copy.dayLogs.deletedToast, { exact: true }).waitFor();
  };
  await remove();
  await page.getByRole("button", { name: copy.dayLogs.undo, exact: true }).tap();
  await page.getByText(copy.dayLogs.restoredToast, { exact: true }).waitFor();
  await row(EDITED).waitFor();
  expect(await row(EDITED).locator("time").textContent()).toBe("07:05");

  await remove();
  // No notes left today — the block stays and says so.
  await block().getByText(copy.dayLogs.noneToday).waitFor();
}, 60_000);

test("photo of the day: separate from Note sheet (169 A), attach/replace/remove via Today quick slot, circle in strip & calendar", async () => {
  const now = today();
  const stripCircle = page.locator(`[data-slot="days"] [data-slot="day"][data-d="${now}"]`);
  const photoSheet = page.locator('[data-slot="dayphoto-sheet"]');

  // 0. Note sheet stays strictly separate from Photo of the day (#169 A / #587).
  const pureNote = await openNewNote();
  expect(await pureNote.locator('[data-slot="daylog-photo-box"]').count()).toBe(0);
  await page.keyboard.press("Escape");
  await sheetClosed();

  // 1. Attach Photo of the day via Today pull-down quick slot.
  await page.getByRole("button", { name: copy.summary.showButton }).click();
  const photoSlot = page.locator('[data-slot="sum-photo"]');
  await photoSlot.waitFor();
  await photoSlot.click();
  await photoSheet.waitFor();
  await sheetSettled(photoSheet);
  await photoSheet.getByLabel(copy.dayLogs.uploadPhoto).setInputFiles({
    name: "fictitious-day-a.png",
    mimeType: "image/png",
    buffer: PHOTO_A,
  });
  await photoSheet.locator('[data-slot="dayphoto-frame"] img').waitFor();
  await page.keyboard.press("Escape");
  await sheetClosed();
  await page.getByRole("button", { name: copy.summary.hideButton }).click();

  // The day strip shows the photo under a dark veil with a white number, without a corner badge.
  await stripCircle.locator("img").waitFor();
  const circleGeometry = await stripCircle.evaluate((el) => ({
    hasPhoto: el.classList.contains("has-photo"),
    numColor: getComputedStyle(el.querySelector("b span")!).color,
    hasBadge: Boolean(el.querySelector('[data-slot="day-photo-badge"]')),
  }));
  expect(circleGeometry.hasPhoto).toBe(true);
  expect(circleGeometry.numColor).toBe("rgb(255, 255, 255)");
  expect(circleGeometry.hasBadge).toBe(false);

  // The photo is shown only in the strip, the calendar and the summary, not among the notes.
  expect(await block().locator("img").count()).toBe(0);
  if (SHOTS) {
    await page.screenshot({ path: `${SHOTS}/today-photo-circle.png` });
  }

  // Month calendar renders the photo inside the shared DayCircle as well.
  await page.locator('[data-slot="date-btn"]').tap();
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
  await stripCircle.locator("img").waitFor();
  const firstSrc = await stripCircle.locator("img").getAttribute("src");

  // 2. Replace the photo through the summary; a tap on the selected day only selects it.
  await stripCircle.tap();
  expect(await page.locator('[data-slot="sheet"]').count()).toBe(0);
  await page.getByRole("button", { name: copy.summary.showButton }).click();
  await page.locator('[data-slot="sum-photo"]').click();
  await photoSheet.waitFor();
  await sheetSettled(photoSheet);
  await photoSheet.getByLabel(copy.dayLogs.uploadPhoto).setInputFiles({
    name: "fictitious-day-b.png",
    mimeType: "image/png",
    buffer: PHOTO_B,
  });
  await page.waitForFunction(
    ({ day, prev }) => {
      const img = document.querySelector<HTMLImageElement>(
        `[data-slot="days"] [data-slot="day"][data-d="${day}"] img`,
      );
      return Boolean(img?.src && img.src !== prev);
    },
    { day: now, prev: firstSrc },
  );
  await page.keyboard.press("Escape");
  await sheetClosed();
  await page.getByRole("button", { name: copy.summary.hideButton }).click();

  const ed2 = await openNewNote();
  await ed2.getByRole("textbox", { name: copy.dayLogs.textInputLabel }).fill(WITH_PHOTO_TEXT);
  await ed2.getByRole("button", { name: copy.common.save, exact: true }).tap();
  await sheetClosed();
  await row(WITH_PHOTO_TEXT).waitFor();

  // 3. Today pull-down quick slot shows thumbnail and lets user remove the photo cleanly.
  await page.getByRole("button", { name: copy.summary.showButton }).click();
  await photoSlot.waitFor();
  await photoSlot.locator("img").waitFor();
  if (SHOTS) {
    await page.waitForTimeout(350);
    await page.screenshot({ path: `${SHOTS}/summary-photo-slot.png` });
  }
  await photoSlot.click();
  await photoSheet.waitFor();
  await sheetSettled(photoSheet);
  // Remove closes the sheet; Undo brings the same photo back.
  const slotSrc = await photoSlot.locator("img").getAttribute("src");
  const remove = photoSheet.getByRole("button", { name: copy.dayLogs.removeButton, exact: true });
  await remove.click();
  await sheetClosed();
  await page.getByText(copy.dayLogs.photoRemovedToast, { exact: true }).waitFor();
  await photoSlot.locator("img").waitFor({ state: "detached" });
  await page.getByRole("button", { name: copy.dayLogs.undo, exact: true }).click();
  await photoSlot.locator("img").waitFor();
  expect(await photoSlot.locator("img").getAttribute("src")).toBe(slotSrc);
  // Removed again, the sheet of a day without a photo says what it is for.
  await photoSlot.click();
  await sheetSettled(photoSheet);
  await remove.click();
  await sheetClosed();
  await photoSlot.locator("img").waitFor({ state: "detached" });
  await photoSlot.click();
  await sheetSettled(photoSheet);
  await photoSheet.getByText(copy.dayLogs.choosePhotoPattern).waitFor();
  await page.keyboard.press("Escape");
  await sheetClosed();
  // Close pull-down and delete the test text note so Today returns clean.
  await page.getByRole("button", { name: copy.summary.hideButton }).click();
  await page.waitForFunction(
    (day) => !document.querySelector(`[data-slot="days"] [data-slot="day"][data-d="${day}"] img`),
    now,
  );
  await row(WITH_PHOTO_TEXT).tap();
  const editSheet = page.locator('[data-slot="daylog-ed"]');
  await editSheet.waitFor();
  await sheetSettled(editSheet);
  await editSheet.getByRole("button", { name: copy.dayLogs.deleteButton }).tap();
  await row(WITH_PHOTO_TEXT).waitFor({ state: "detached" });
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
  await page
    .locator('[data-slot="notes-day"] h2')
    .filter({ hasText: new RegExp(`^${copy.dayLogs.today} `) })
    .waitFor();
  await page.getByRole("button", { name: new RegExp(text) }).click();
  const editor = page.getByRole("textbox", { name: copy.dayLogs.textInputLabel });
  await editor.waitFor();
  expect(await editor.inputValue()).toBe(text);
});
