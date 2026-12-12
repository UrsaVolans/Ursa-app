// 11.4 / #6: страница привычки — открытие с «Сегодня» и проекта, серия, «N из 7», тепловая карта
// «Год / Месяц / Оба» (выбор помнится), отметка задним числом, «…», «Назад».
// Скриншоты для проверки глазами: E2E_SHOTS=<папка>.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { type Browser, type Locator, type Page, webkit } from "playwright";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";
const SHOTS = process.env.E2E_SHOTS ?? "";
const TITLE = "Выдуманная зарядка e2e";

let browser: Browser;
let page: Page;
const errors: string[] = [];

async function shot(name: string) {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
}

const habitPage = () => page.locator("[data-habit-page]");
const viewBtn = (name: string) =>
  page
    .getByRole("group", { name: "Вид тепловой карты" })
    .getByRole("button", { name, exact: true });

/** Дождаться, пока шторка встанет: во время выезда WebKit может промахнуться тапом (как в #281). */
async function sheetSettled(ed: Locator) {
  await ed.evaluate((el) =>
    Promise.all((el.closest('[data-slot="sheet"]')?.getAnimations() ?? []).map((a) => a.finished)),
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
  await page.locator('[data-slot="parts"]').waitFor();
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

test("тап по названию привычки на «Сегодня» открывает её страницу", async () => {
  await page.locator('[data-slot="part"][data-g="morning"] [data-slot="part-new"]').first().click();
  await page.locator('[data-slot="task-ed"]').waitFor();
  await page.getByRole("button", { name: "Привычка", exact: true }).click();
  const ed = page.locator('[data-slot="habit-ed"]');
  await ed.waitFor();
  await sheetSettled(ed);
  await ed.getByPlaceholder("Название привычки").fill(TITLE);
  await ed.getByRole("button", { name: "Сохранить", exact: true }).click();
  await ed.waitFor({ state: "detached", timeout: 15_000 });

  const card = page.locator('[data-slot="card"].habit-card').filter({ hasText: TITLE });
  await card.waitFor();
  // Тап по значению по-прежнему отмечает, а не открывает страницу
  await card.locator('[data-slot="hval"]').click();
  await page.waitForFunction(
    (t) =>
      [...document.querySelectorAll('[data-slot="card"].habit-card')]
        .find((el) => el.textContent?.includes(t))
        ?.classList.contains("is-done") === true,
    TITLE,
  );
  expect(page.url()).toBe(BASE + "/");

  await card.locator('[data-slot="tbody"]').click();
  await page.waitForURL(/\/habits\/[^/]+$/);
  await habitPage().waitFor();
  expect(await habitPage().locator("h2").first().textContent()).toBe(TITLE);
}, 60_000);

test("серия и «N из 7 дней» видны", async () => {
  const streak = habitPage().locator('[data-slot="hpstreak"]');
  expect(await streak.locator("b").textContent()).toBe("1 день подряд");
  expect(await streak.locator("span").textContent()).toBe("· рекорд 1");
  // Привычка началась сегодня: в неделе — дни с сегодня по воскресенье
  expect(await habitPage().locator('[data-slot="hpweek"] b').textContent()).toMatch(
    /^1 из [1-7] (дня|дней)$/,
  );
  expect(await habitPage().locator('[data-slot="hpmonth"] b').textContent()).toMatch(
    /^1 из \d+ (дня|дней)$/,
  );
  await shot("1-top");
}, 30_000);

test("«Год / Месяц / Оба» переключается и помнится после перезагрузки", async () => {
  // По умолчанию — оба вида
  expect(await viewBtn("Оба").getAttribute("aria-pressed")).toBe("true");
  await page.locator('[data-slot="hyear"]').waitFor();
  await page.locator('[data-slot="hmonths"]').waitFor();
  // Сегодня в обоих видах — заполнено цветом привычки
  expect(await page.locator('[data-slot="hy-cell"][data-today]').getAttribute("data-done")).toBe(
    "true",
  );
  expect(await page.locator('[data-slot="hm-cell"][data-today]').getAttribute("data-done")).toBe(
    "true",
  );
  await shot("4-both");

  await viewBtn("Год").click();
  expect(await page.locator('[data-slot="hmonths"]').count()).toBe(0);
  expect(await page.locator('[data-slot="hy-cell"]').count()).toBe(53 * 7);
  // Год открыт на текущей неделе — прокручен вправо до конца
  const atEnd = await page
    .locator('[data-slot="hy-scroll"]')
    .evaluate((el) => el.scrollLeft + el.clientWidth >= el.scrollWidth - 2);
  expect(atEnd).toBe(true);
  await shot("2-year");

  await page.reload();
  await page.waitForLoadState("networkidle");
  await habitPage().waitFor();
  await page.waitForFunction(
    () =>
      document.querySelector('[aria-label="Вид тепловой карты"] button[aria-pressed="true"]')
        ?.textContent === "Год",
  );
  expect(await page.locator('[data-slot="hmonths"]').count()).toBe(0);
  await page.locator('[data-slot="hyear"]').waitFor();

  await viewBtn("Месяц").click();
  await page.locator('[data-slot="hmonths"]').waitFor();
  expect(await page.locator('[data-slot="hyear"]').count()).toBe(0);
  await shot("3-month");
}, 45_000);

test("«…» открывает шторку настроек привычки", async () => {
  await habitPage().getByRole("button", { name: "Настройки привычки" }).click();
  const ed = page.locator('[data-slot="habit-ed"]');
  await ed.waitFor();
  await sheetSettled(ed);
  expect(await ed.getByPlaceholder("Название привычки").inputValue()).toBe(TITLE);
  expect(await ed.getByRole("switch", { name: /^В архив/ }).count()).toBe(1); // только в правке
  await page.keyboard.press("Escape");
  await ed.waitFor({ state: "detached" });
}, 30_000);

test("«Назад» возвращает на «Сегодня»", async () => {
  // После перезагрузки история та же: «Сегодня» → страница привычки
  await habitPage().getByRole("button", { name: "Назад" }).click();
  await page.waitForURL(BASE + "/");
  await page.locator('[data-slot="parts"]').waitFor();
  expect(
    await page.locator('[data-slot="card"].habit-card').filter({ hasText: TITLE }).count(),
  ).toBe(1);
}, 30_000);

test("тап по прошедшему дню в месяце: «бросить» — срыв, по разам — ручной ввод", async () => {
  // Выдуманная «бросить» из seed (пн–пт, началась 14 дней назад); адрес открыт сразу
  await page.goto(BASE + "/habits/seed-habit-sugar");
  await page.waitForLoadState("networkidle");
  await habitPage().waitFor();
  await page.locator('[data-slot="hmonths"]').waitFor();
  expect(await habitPage().locator('[data-slot="hpstreak"] b').textContent()).toMatch(/без срыва$/);

  // Последний прошедший чистый день по расписанию
  const day = await page.evaluate(() => {
    const cells = [
      ...document.querySelectorAll<HTMLButtonElement>(
        '[data-slot="hm-cell"][data-state="fill"][data-done]:not([data-today])',
      ),
    ].filter((b) => !b.disabled);
    return cells.at(-1)?.dataset.day ?? "";
  });
  expect(day).not.toBe("");
  const cell = page.locator(`[data-slot="hm-cell"][data-day="${day}"]`);
  await cell.click();
  await page.waitForFunction(
    (d) =>
      document
        .querySelector(`[data-slot="hm-cell"][data-day="${d}"]`)
        ?.getAttribute("data-state") === "slip",
    day,
  );
  await shot("5-quit");
  // Повторный тап снимает срыв
  await cell.click();
  await page.waitForFunction(
    (d) =>
      document
        .querySelector(`[data-slot="hm-cell"][data-day="${d}"]`)
        ?.getAttribute("data-state") === "fill",
    day,
  );
  // Без истории «Назад» ведёт на «Сегодня»
  await habitPage().getByRole("button", { name: "Назад" }).click();
  await page.waitForURL(BASE + "/");
  await page.locator('[data-slot="parts"]').waitFor();
  await page.waitForLoadState("networkidle");

  // Выдуманная «Вода» по разам (цель 8): тап по вчера — шторка ввода на этот день
  await page.goto(BASE + "/habits/seed-habit-water");
  await page.waitForLoadState("networkidle");
  await page.locator('[data-slot="hmonths"]').waitFor();
  const past = await page.evaluate(() => {
    const cells = [
      ...document.querySelectorAll<HTMLButtonElement>(
        '[data-slot="hm-cell"][data-state="fill"]:not([data-today]):not([data-done])',
      ),
    ].filter((b) => !b.disabled);
    return cells.at(-1)?.dataset.day ?? "";
  });
  expect(past).not.toBe("");
  await page.locator(`[data-slot="hm-cell"][data-day="${past}"]`).click();
  const mark = page.locator('[data-slot="habit-mark"]');
  await mark.waitFor();
  await mark.locator('[data-slot="hbnum"]').fill("8");
  await mark.getByRole("button", { name: "Ввести итог", exact: true }).click();
  await page.waitForFunction(
    (d) =>
      document
        .querySelector(`[data-slot="hm-cell"][data-day="${d}"]`)
        ?.hasAttribute("data-done") === true,
    past,
  );
  await page.keyboard.press("Escape");
  await mark.waitFor({ state: "detached" });
  await viewBtn("Оба").click();
  await shot("6-count");
}, 60_000);

test("карточка привычки на экране проекта открывает страницу", async () => {
  await page.goto(BASE + "/projects");
  await page.waitForLoadState("networkidle");
  await page.locator("[data-project-card]").first().click();
  const sec = page.locator('[data-slot="pjsec"][data-sec="habits"]');
  await sec.waitFor();
  const projectTitle = (await page.locator('[data-slot="pjmeta"] h2').textContent()) ?? "";
  await sec.getByRole("button", { name: "Добавить привычку" }).first().click();
  const ed = page.locator('[data-slot="habit-ed"]');
  await ed.waitFor();
  await sheetSettled(ed);
  await ed.getByPlaceholder("Название привычки").fill("Выдуманная растяжка проекта e2e");
  await ed.getByRole("button", { name: "Сохранить", exact: true }).click();
  await ed.waitFor({ state: "detached", timeout: 15_000 });

  const card = sec
    .locator('[data-slot="card"].habit-card')
    .filter({ hasText: "Выдуманная растяжка проекта e2e" });
  await card.waitFor();
  await card.locator('[data-slot="tbody"]').click();
  await page.waitForURL(/\/habits\/[^/]+$/);
  await habitPage().waitFor();
  expect(await habitPage().locator('[data-slot="hpproj"]').textContent()).toBe(projectTitle);
  await habitPage().getByRole("button", { name: "Назад" }).click();
  await page.locator('[data-slot="pjsec"][data-sec="habits"]').waitFor();
  expect(page.url()).toMatch(/\/projects\/[^/]+$/);
}, 60_000);

test("удалить из «…» на странице — возврат назад, карточки больше нет", async () => {
  const sec = page.locator('[data-slot="pjsec"][data-sec="habits"]');
  const card = sec
    .locator('[data-slot="card"].habit-card')
    .filter({ hasText: "Выдуманная растяжка проекта e2e" });
  await card.locator('[data-slot="tbody"]').click();
  await habitPage().waitFor();
  await habitPage().getByRole("button", { name: "Настройки привычки" }).click();
  const ed = page.locator('[data-slot="habit-ed"]');
  await ed.waitFor();
  await sheetSettled(ed);
  await ed.getByRole("button", { name: "Удалить", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Удалить", exact: true }).click();
  await page.waitForURL(/\/projects\/[^/]+$/);
  await sec.waitFor();
  await card.waitFor({ state: "detached" });
}, 60_000);

test("нет ошибок страницы", () => {
  expect(errors).toEqual([]);
});
