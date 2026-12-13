// #48: заметки дня — «Заметка» в «+» рядом с «Дело / Привычка», блок «Заметки дня» под итогом дня.
// WebKit, iPhone 390×844. Данные — db:seed (выдуманные).
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Locator, type Page, webkit } from "playwright";
import { addDays, clockTime, today } from "../src/lib/dates";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";
// Свои слова, чтобы не пересечься с другими файлами тестов (там «заметка» — у дел).
const TEXT = "Выдуманная запись дня e2e";
const EDITED = "Выдуманная запись дня e2e, поправлено";
const TOMORROW_TEXT = "Выдуманная запись на завтра e2e";

let browser: Browser;
let page: Page;
const errors: string[] = [];

/** Дождаться, пока шторка встанет: во время выезда WebKit может промахнуться тапом (как в #281). */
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

/** «+» в «Утро» → шторка дела → «Заметка». */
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

test("в «+» три кнопки: «Дело / Привычка / Заметка»; в привычке — тоже", async () => {
  await page.locator('[data-slot="part"][data-g="morning"] [data-slot="part-new"]').first().tap();
  const taskEd = page.locator('[data-slot="task-ed"]');
  await taskEd.waitFor();
  await sheetSettled(taskEd);
  const labels = await page
    .getByRole("group", { name: "Что создать" })
    .getByRole("button")
    .allTextContents();
  expect(labels).toEqual(["Дело", "Привычка", "Заметка"]);
  // Название дела переходит в текст заметки, а «Дело» возвращает шторку дела.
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
  // Текст заметки возвращается в название дела, а не пропадает (#338).
  expect(await page.getByPlaceholder("Что сделать?").inputValue()).toBe("Выдуманный черновик e2e");
  // Из привычки — тоже в заметку.
  await kind("Привычка").tap();
  const habitEd = page.locator('[data-slot="habit-ed"]');
  await habitEd.waitFor();
  await sheetSettled(habitEd);
  await kind("Заметка").tap();
  await ed.waitFor();
  await sheetSettled(ed);
  await page.keyboard.press("Escape");
  await sheetClosed();
  // Ничего не сохранено: блока нет.
  expect(await block().count()).toBe(0);
}, 60_000);

test("заметка сохраняется на выбранный день с текущим временем и не попадает к делам", async () => {
  const before = clockTime();
  await addNote(TEXT);
  const after = clockTime();
  const time = await row(TEXT).locator('[data-slot="daylog-time"]').textContent();
  expect([before, after]).toContain(time!);
  expect(await block().locator('[data-slot="daylogs-title"]').textContent()).toBe("Заметки дня");
  // Не в группировках «Сегодня»: там только дела и привычки.
  expect(await page.locator('[data-slot="parts"]').getByText(TEXT).count()).toBe(0);
  // После перезагрузки — на месте.
  await page.reload();
  await page.waitForLoadState("networkidle");
  await row(TEXT).waitFor();
}, 60_000);

test("заметка завтрашнего дня — только в завтрашнем дне", async () => {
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

test("тап — правка в той же шторке, «…» — удалить, «Вернуть» в тосте", async () => {
  await row(TEXT).tap();
  const ed = page.locator('[data-slot="daylog-ed"]');
  await ed.waitFor();
  await sheetSettled(ed);
  // Правка — без переключателя «Дело / Привычка / Заметка».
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
  // Удалено сразу, без вопроса; «Вернуть» в тосте возвращает заметку с тем же временем.
  await page.getByRole("button", { name: "Вернуть" }).tap();
  await row(EDITED).waitFor();

  await row(EDITED).tap();
  await ed.waitFor();
  await sheetSettled(ed);
  await ed.getByRole("button", { name: "Ещё", exact: true }).tap();
  await page.getByRole("menuitem", { name: "Удалить" }).tap();
  await row(EDITED).waitFor({ state: "detached" });
  // Сегодня заметок больше нет — блока нет.
  await block().waitFor({ state: "detached" });
}, 60_000);

test("дело из «+» создаётся как раньше", async () => {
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

test("фильтр «Заметки»: только заметки дня, «+», первая строка, тап — шторка", async () => {
  const filters = page.getByRole("group", { name: "Фильтр дел и привычек" });
  await filters.getByRole("button", { name: "Заметки", exact: true }).tap();
  const list = page.locator('[data-slot="parts"][data-mode="notes"]');
  await list.waitFor();
  // Дел и привычек нет, итога дня и блока заметок под ним — тоже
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

  // Фильтр помнится до перезагрузки вкладки; вернуть «Все», чтобы другим проверкам было как было
  await filters.getByRole("button", { name: "Все", exact: true }).tap();
  await page.locator('[data-slot="parts"]:not([data-mode="notes"])').waitFor();
}, 60_000);

test("поле заметки — не меньше 16 px; нет ошибок страницы", async () => {
  const ed = await openNewNote();
  const size = await ed
    .getByRole("textbox", { name: "Текст заметки" })
    .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(size).toBeGreaterThanOrEqual(16);
  await page.keyboard.press("Escape");
  await sheetClosed();
  expect(errors).toEqual([]);
}, 60_000);
