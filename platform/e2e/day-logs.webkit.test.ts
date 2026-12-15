// #48: day notes — "Заметка" in "+" beside "Дело / Привычка", "Заметки дня" block below day total.
// WebKit, iPhone 390×844. Data from db:seed (fictitious).
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Locator, type Page, webkit } from "playwright";
import { addDays, clockTime, today } from "../src/lib/dates";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";
// Distinct wording so it does not collide with other test files (which use "заметка" for task notes).
const TEXT = "Выдуманная запись дня e2e";
const EDITED = "Выдуманная запись дня e2e, поправлено";
const TOMORROW_TEXT = "Выдуманная запись на завтра e2e";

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
  page.getByRole("group", { name: "Что создать" }).getByRole("button", { name, exact: true });
const block = () => page.locator('[data-slot="daylogs"]');
const row = (text: string) =>
  page.locator('[data-slot="daylog"]').filter({
    has: page.locator('[data-slot="daylog-text"]').getByText(text, { exact: true }),
  });

/** "+" in "Утро" → task sheet → "Заметка". */
async function openNewNote() {
  await page.locator('[data-slot="part"][data-g="morning"] [data-slot="part-new"]').first().tap();
  const taskEd = page.locator('[data-slot="task-ed"]');
  await taskEd.waitFor();
  await sheetSettled(taskEd);
  await kind("Заметка").tap();
  const ed = page.locator('[data-slot="daylog-ed"]');
  await ed.waitFor();
  await sheetSettled(ed);
  return ed;
}

async function addNote(text: string) {
  const ed = await openNewNote();
  await ed.getByRole("textbox", { name: "Текст заметки" }).fill(text);
  await ed.getByRole("button", { name: "Готово", exact: true }).tap();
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

  await page.goto(BASE + "/");
  await page.waitForLoadState("networkidle");
  await page.getByPlaceholder("Пароль").fill(PASSWORD);
  await page.getByRole("button", { name: "Войти" }).click();
  await page.waitForURL(BASE + "/");
  await page.waitForLoadState("networkidle");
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
    .getByRole("group", { name: "Что создать" })
    .getByRole("button")
    .allTextContents();
  expect(labels).toEqual(["Дело", "Привычка", "Заметка"]);
  // Task title carries over into note text, and "Дело" returns to the task sheet.
  await page.getByPlaceholder("Что сделать?").fill("Выдуманный черновик e2e");
  await kind("Заметка").tap();
  const ed = page.locator('[data-slot="daylog-ed"]');
  await ed.waitFor();
  await sheetSettled(ed);
  expect(await ed.getByRole("textbox", { name: "Текст заметки" }).inputValue()).toBe(
    "Выдуманный черновик e2e",
  );
  await kind("Дело").tap();
  await taskEd.waitFor();
  await sheetSettled(taskEd);
  expect(await kind("Дело").getAttribute("aria-pressed")).toBe("true");
  // Note text carries back into task title instead of disappearing (#338).
  expect(await page.getByPlaceholder("Что сделать?").inputValue()).toBe("Выдуманный черновик e2e");
  // From habit sheet — also switches to note.
  await kind("Привычка").tap();
  const habitEd = page.locator('[data-slot="habit-ed"]');
  await habitEd.waitFor();
  await sheetSettled(habitEd);
  await kind("Заметка").tap();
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
  expect(await block().locator('[data-slot="daylogs-title"]').textContent()).toBe("Заметки дня");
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
  await page.getByRole("button", { name: "Сегодня" }).tap();
  await page.waitForSelector('[data-slot="days"] [data-slot="day"].today.sel');
  await row(TEXT).waitFor();
  expect(await row(TOMORROW_TEXT).count()).toBe(0);
}, 60_000);

test("tap edits in same sheet, … deletes, Undo in toast restores", async () => {
  await row(TEXT).tap();
  const ed = page.locator('[data-slot="daylog-ed"]');
  await ed.waitFor();
  await sheetSettled(ed);
  // Edit mode has no "Дело / Привычка / Заметка" switch.
  expect(await page.getByRole("group", { name: "Что создать" }).count()).toBe(0);
  const box = ed.getByRole("textbox", { name: "Текст заметки" });
  expect(await box.inputValue()).toBe(TEXT);
  await box.fill(EDITED);
  await ed.getByRole("button", { name: "Готово", exact: true }).tap();
  await sheetClosed();
  await row(EDITED).waitFor();
  expect(await row(TEXT).count()).toBe(0);

  await row(EDITED).tap();
  await ed.waitFor();
  await sheetSettled(ed);
  await ed.getByRole("button", { name: "Ещё", exact: true }).tap();
  await page.getByRole("menuitem", { name: "Удалить" }).tap();
  await row(EDITED).waitFor({ state: "detached" });
  // Deleted immediately without confirmation; "Вернуть" in toast restores the note with the same time.
  await page.getByRole("button", { name: "Вернуть" }).tap();
  await row(EDITED).waitFor();

  await row(EDITED).tap();
  await ed.waitFor();
  await sheetSettled(ed);
  await ed.getByRole("button", { name: "Ещё", exact: true }).tap();
  await page.getByRole("menuitem", { name: "Удалить" }).tap();
  await row(EDITED).waitFor({ state: "detached" });
  // No notes left today — block disappears.
  await block().waitFor({ state: "detached" });
}, 60_000);

test("task from + still creates normally", async () => {
  await page.locator('[data-slot="part"][data-g="morning"] [data-slot="part-new"]').first().tap();
  const taskEd = page.locator('[data-slot="task-ed"]');
  await taskEd.waitFor();
  await sheetSettled(taskEd);
  await page.getByPlaceholder("Что сделать?").fill("Выдуманное дело рядом с заметками e2e");
  await page.getByRole("button", { name: "Готово" }).tap();
  await sheetClosed();
  await page
    .locator('[data-slot="parts"]')
    .getByText("Выдуманное дело рядом с заметками e2e")
    .first()
    .waitFor();
  expect(await block().count()).toBe(0);
}, 60_000);

test("Notes filter: day notes only, +, first line, tap opens sheet", async () => {
  const filters = page.getByRole("group", { name: "Фильтр дел и привычек" });
  await filters.getByRole("button", { name: "Заметки", exact: true }).tap();
  const list = page.locator('[data-slot="parts"][data-mode="notes"]');
  await list.waitFor();
  // No tasks or habits, no day total or notes block below it either
  expect(await page.locator('[data-slot="twrap"]').count()).toBe(0);
  expect(await page.locator('[data-slot="total"]').count()).toBe(0);

  await list.getByRole("button", { name: "Новая заметка" }).tap();
  const ed = page.locator('[data-slot="daylog-ed"]');
  await ed.waitFor();
  await sheetSettled(ed);
  await ed
    .getByRole("textbox", { name: "Текст заметки" })
    .fill("Выдуманная первая строка e2e\nи продолжение");
  await ed.getByRole("button", { name: "Готово", exact: true }).tap();
  await sheetClosed();
  const note = list
    .locator('[data-slot="daynote"]')
    .filter({ hasText: "Выдуманная первая строка" });
  await note.waitFor();
  expect(await note.locator('[data-slot="daynote-text"]').textContent()).toBe(
    "Выдуманная первая строка e2e…",
  );
  expect(await list.locator('[data-slot="count"]').textContent()).toBe("1");

  await note.tap();
  await ed.waitFor();
  await sheetSettled(ed);
  await ed.getByRole("button", { name: "Ещё", exact: true }).tap();
  await page.getByRole("menuitem", { name: "Удалить" }).tap();
  await note.waitFor({ state: "detached" });
  await list.locator('[data-slot="nowhint"]').waitFor();

  // Filter persists across tab reload; restore "Все" so other checks start clean
  await filters.getByRole("button", { name: "Все", exact: true }).tap();
  await page.locator('[data-slot="parts"]:not([data-mode="notes"])').waitFor();
}, 60_000);

test("note input is at least 16 px; no page errors", async () => {
  const ed = await openNewNote();
  const size = await ed
    .getByRole("textbox", { name: "Текст заметки" })
    .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(size).toBeGreaterThanOrEqual(16);
  await page.keyboard.press("Escape");
  await sheetClosed();
  expect(errors).toEqual([]);
}, 60_000);
