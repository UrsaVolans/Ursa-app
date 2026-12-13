// #158: «Дневник» — запись дня и ♡. WebKit, iPhone 390×844; все записи выдуманные.
// Запись сохраняется и после перезагрузки на месте; вторая запись в тот же день правит первую;
// ♡ ставится и снимается; подсказка в пустой записи — одна из списка.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Locator, type Page, webkit } from "playwright";
import { today } from "../src/lib/dates";
import { DIARY_HINTS } from "../src/lib/diary";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";
const FIRST = "Выдуманная запись дневника e2e";
const SECOND = "Выдуманная запись дневника e2e, правка";
const AFTER_DELETE = "Выдуманная запись дневника после удаления e2e";

let browser: Browser;
let page: Page;
const errors: string[] = [];
const now = today();

const todayCard = () => page.locator(`[data-slot="diary-card"][data-day="${now}"]`);
const todayText = () => todayCard().locator('[data-slot="diary-text"]');
const favBtn = () => todayCard().getByRole("button", { name: "Любимый день", exact: true });

/** Дождаться, пока шторка встанет: во время выезда WebKit может промахнуться тапом (как в #281). */
async function sheetSettled(el: Locator) {
  await el.evaluate((node) =>
    Promise.all(
      (node.closest('[data-slot="sheet"]')?.getAnimations() ?? []).map((a) => a.finished),
    ),
  );
}

/** Ответ сервера на запись дневника. Ждём его перед перезагрузкой: экран показывает правку сразу,
 * а до сервера она доходит чуть позже — без ожидания перезагрузка может её обогнать. */
function diarySaved() {
  return page.waitForResponse(
    (r) =>
      r.request().method() === "POST" &&
      r.url().includes("/_serverFn/") &&
      (r.request().postData() ?? "").includes("diary"),
    { timeout: 15_000 },
  );
}

async function openDiary() {
  await page.goto(BASE + "/diary");
  await page.waitForLoadState("networkidle");
  await todayCard().waitFor();
}

/** Открыть запись сегодняшнего дня, вписать текст и сохранить. */
async function writeToday(text: string) {
  await todayText().click();
  const form = page.locator('[data-slot="diary-form"]');
  await form.waitFor();
  await sheetSettled(form);
  await form.getByRole("textbox", { name: "Запись дня" }).fill(text);
  const saved = diarySaved();
  await form.getByRole("button", { name: "Сохранить", exact: true }).click();
  await form.waitFor({ state: "detached", timeout: 15_000 });
  expect((await saved).ok()).toBe(true);
  await page.waitForFunction(
    ({ day, want }) =>
      document.querySelector(`[data-slot="diary-card"][data-day="${day}"] [data-slot="diary-text"]`)
        ?.textContent === want,
    { day: now, want: text },
    { timeout: 5000 },
  );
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
  // Вкладки «Дневник» больше нет (#332) — открываем по адресу
  await page.goto(BASE + "/diary");
  await page.waitForURL(BASE + "/diary");
  await todayCard().waitFor();
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

test("сегодняшняя пустая карточка наверху: «Сегодня», подсказка из списка, полоса годов", async () => {
  const first = page.locator('[data-slot="diary-card"]').first();
  expect(await first.getAttribute("data-day")).toBe(now);
  expect(await first.locator('[data-slot="diary-date"]').textContent()).toBe("Сегодня");
  await page.waitForFunction(
    (day) =>
      !!document.querySelector(
        `[data-slot="diary-card"][data-day="${day}"] [data-slot="diary-text"].empty`,
      )?.textContent,
    now,
    { timeout: 5000 },
  );
  expect(DIARY_HINTS as readonly string[]).toContain((await todayText().textContent()) ?? "");
  expect(await favBtn().getAttribute("aria-pressed")).toBe("false");
  await page.locator('[data-slot="yrs"] button[aria-pressed="true"]').waitFor();
  expect(
    await page.locator('[data-slot="yrs"] button[aria-pressed="true"]').getAttribute("data-y"),
  ).toBe(now.slice(0, 4));
});

test("запись сохраняется и после перезагрузки на месте", async () => {
  await writeToday(FIRST);
  expect((await todayText().getAttribute("class")) ?? "").not.toContain("empty");
  await openDiary();
  expect(await todayText().textContent()).toBe(FIRST);
}, 45_000);

test("вторая запись в тот же день правит первую, а не создаёт новую", async () => {
  await todayText().click();
  const box = page.locator('[data-slot="diary-form"]').getByRole("textbox", { name: "Запись дня" });
  await box.waitFor();
  expect(await box.inputValue()).toBe(FIRST);
  // Поле не меньше 16 px — иначе iPhone приближает экран.
  expect(
    await box.evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
  ).toBeGreaterThanOrEqual(16);
  await page.keyboard.press("Escape");
  await box.waitFor({ state: "detached" });

  await writeToday(SECOND);
  expect(await todayCard().count()).toBe(1);
  await openDiary();
  expect(await todayCard().count()).toBe(1);
  expect(await todayText().textContent()).toBe(SECOND);
}, 45_000);

test("♡ ставится и снимается, после перезагрузки — как поставили", async () => {
  let saved = diarySaved();
  await favBtn().click();
  await page.waitForFunction(
    (day) =>
      document
        .querySelector(`[data-slot="diary-card"][data-day="${day}"] [data-slot="diary-fav"]`)
        ?.getAttribute("aria-pressed") === "true",
    now,
    { timeout: 5000 },
  );
  expect((await saved).ok()).toBe(true);
  await openDiary();
  expect(await favBtn().getAttribute("aria-pressed")).toBe("true");
  expect(await todayText().textContent()).toBe(SECOND);

  saved = diarySaved();
  await favBtn().click();
  await page.waitForFunction(
    (day) =>
      document
        .querySelector(`[data-slot="diary-card"][data-day="${day}"] [data-slot="diary-fav"]`)
        ?.getAttribute("aria-pressed") === "false",
    now,
    { timeout: 5000 },
  );
  expect((await saved).ok()).toBe(true);
  await openDiary();
  expect(await favBtn().getAttribute("aria-pressed")).toBe("false");
}, 45_000);

test("удалить из «…» — снова пустая карточка; новая запись в этот день сохраняется", async () => {
  await todayCard().getByRole("button", { name: "Действия с записью" }).click();
  await page.getByRole("menuitem", { name: "Удалить" }).click();
  const removed = diarySaved();
  await page.getByRole("alertdialog").getByRole("button", { name: "Удалить", exact: true }).click();
  expect((await removed).ok()).toBe(true);
  await page.waitForFunction(
    (day) =>
      !!document.querySelector(
        `[data-slot="diary-card"][data-day="${day}"] [data-slot="diary-text"].empty`,
      ),
    now,
    { timeout: 5000 },
  );
  expect(await todayCard().getByRole("button", { name: "Действия с записью" }).count()).toBe(0);

  await writeToday(AFTER_DELETE);
  await openDiary();
  expect(await todayText().textContent()).toBe(AFTER_DELETE);
}, 45_000);

test("другой год: записей нет, «Текущий год» возвращает", async () => {
  const prev = String(Number(now.slice(0, 4)) - 1);
  await page.locator(`[data-slot="yrs"] button[data-y="${prev}"]`).click();
  await page.getByText(`В ${prev} году записей нет`, { exact: true }).waitFor();
  expect(await todayCard().count()).toBe(0);
  await page.getByRole("button", { name: "Текущий год" }).click();
  await todayCard().waitFor();
});

test("нет ошибок страницы", () => {
  expect(errors).toEqual([]);
});
