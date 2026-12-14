// #158: Diary — day entry and ♡. WebKit, iPhone 390×844; all entries are fictitious.
// Entry persists across reload; a second entry on the same day edits the first;
// ♡ toggles on and off; empty-entry prompt comes from the prompt list.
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

/** Wait for sheet to settle: while sliding in, WebKit may miss taps (as in #281). */
async function sheetSettled(el: Locator) {
  await el.evaluate((node) =>
    Promise.all(
      (node.closest('[data-slot="sheet"]')?.getAnimations() ?? []).map((a) => a.finished),
    ),
  );
}

/** Server response for a diary entry. Wait for it before reload: the screen shows edits immediately,
 * while the server write finishes slightly later — without waiting, reload can race ahead of it. */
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

/** Open today's entry, enter text, and save. */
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
  // Diary tab was removed (#332) — open by URL
  await page.goto(BASE + "/diary");
  await page.waitForURL(BASE + "/diary");
  await todayCard().waitFor();
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

test("today's empty card is at the top: Today, prompt from list, year strip", async () => {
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

test("entry persists after reload", async () => {
  await writeToday(FIRST);
  expect((await todayText().getAttribute("class")) ?? "").not.toContain("empty");
  await openDiary();
  expect(await todayText().textContent()).toBe(FIRST);
}, 45_000);

test("second entry on same day edits first instead of creating a new one", async () => {
  await todayText().click();
  const box = page.locator('[data-slot="diary-form"]').getByRole("textbox", { name: "Запись дня" });
  await box.waitFor();
  expect(await box.inputValue()).toBe(FIRST);
  // Input at least 16 px — otherwise iPhone zooms the screen.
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

test("heart toggles on and off, persists after reload", async () => {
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

test("delete from … restores empty card; new entry on same day saves", async () => {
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

test("another year: no entries, Current year returns", async () => {
  const prev = String(Number(now.slice(0, 4)) - 1);
  await page.locator(`[data-slot="yrs"] button[data-y="${prev}"]`).click();
  await page.getByText(`В ${prev} году записей нет`, { exact: true }).waitFor();
  expect(await todayCard().count()).toBe(0);
  await page.getByRole("button", { name: "Текущий год" }).click();
  await todayCard().waitFor();
});

test("no page errors", () => {
  expect(errors).toEqual([]);
});
