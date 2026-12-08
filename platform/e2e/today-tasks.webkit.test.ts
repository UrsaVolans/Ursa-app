// П5.4 / #192: части дня, карточки, фильтр, итог. WebKit, iPhone 390×844.
// Данные — db:seed (выдуманные).
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";
import { fmtMin } from "../src/lib/format";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";

let browser: Browser;
let page: Page;
const errors: string[] = [];

beforeAll(async () => {
  browser = await webkit.launch();
  page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
    reducedMotion: "no-preference",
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

test("части дня с делами из seed и «Добавить задачу» первой", async () => {
  expect(await page.getByRole("heading", { name: /УТРО/ }).count()).toBe(1);
  expect(await page.getByRole("heading", { name: /ДЕНЬ/ }).count()).toBe(1);
  expect(await page.getByRole("heading", { name: /ВЕЧЕР/ }).count()).toBe(1);
  expect(await page.getByText("Полить рассаду").count()).toBeGreaterThan(0);
  expect(await page.getByText("Оплатить счёт за свет").count()).toBeGreaterThan(0);
  expect(await page.getByText("Позвонить другу").count()).toBeGreaterThan(0);

  const morning = page.locator('[data-slot="part"][data-g="morning"]');
  const add = morning.locator('[data-slot="add"]').first();
  const tasks = morning.locator('[data-slot="tasks"]');
  const addBox = await add.boundingBox();
  const tasksBox = await tasks.boundingBox();
  expect(addBox && tasksBox && addBox.y < tasksBox.y).toBe(true);
}, 30_000);

test("сделанное зачёркнуто; заметка со ссылкой; итог за день", async () => {
  const done = page.locator('[data-slot="twrap"].done').filter({ hasText: "Оплатить счёт" });
  expect(await done.count()).toBe(1);
  expect(await page.getByRole("link", { name: "Example" }).count()).toBe(1);

  const total = page.locator('[data-slot="total"]');
  expect(await total.locator('[data-slot="total-big"]').textContent()).toBe(fmtMin(45));
  expect(await total.getByText("за день").count()).toBe(1);
}, 30_000);

test("фильтр Задачи / Привычки и отметка сделанным", async () => {
  await page.getByRole("button", { name: "Привычки" }).click();
  expect(await page.getByText("На этот день привычек нет").count()).toBe(1);
  expect(await page.locator('[data-slot="total"]').count()).toBe(0);

  await page.getByRole("button", { name: "Задачи" }).click();
  expect(await page.getByText("Полить рассаду").count()).toBeGreaterThan(0);

  const wrap = page.locator('[data-slot="twrap"]').filter({ hasText: "Полить рассаду" });
  await wrap.locator('[data-slot="ring"]').click();
  await page.waitForFunction(
    () =>
      !!document.querySelector('[data-slot="twrap"]')?.textContent?.includes("Полить рассаду") &&
      [...document.querySelectorAll('[data-slot="twrap"]')].some(
        (el) => el.textContent?.includes("Полить рассаду") && el.classList.contains("done"),
      ),
  );
  expect(await wrap.evaluate((el) => el.classList.contains("done"))).toBe(true);
  await wrap.locator('[data-slot="ring"]').click();
  await page.waitForFunction(() =>
    [...document.querySelectorAll('[data-slot="twrap"]')].some(
      (el) => el.textContent?.includes("Полить рассаду") && !el.classList.contains("done"),
    ),
  );
}, 30_000);

test("−15м / +15м меняют время на карточке", async () => {
  const wrap = page.locator('[data-slot="twrap"]').filter({ hasText: "Полить рассаду" });
  expect(await wrap.locator('[data-slot="tm"]').textContent()).toBe(fmtMin(30));
  await wrap.getByRole("button", { name: "Плюс 15 минут" }).click();
  await page.waitForFunction(
    (want) =>
      [...document.querySelectorAll('[data-slot="twrap"]')]
        .find((el) => el.textContent?.includes("Полить рассаду"))
        ?.querySelector('[data-slot="tm"]')?.textContent === want,
    fmtMin(45),
  );
  await wrap.getByRole("button", { name: "Минус 15 минут" }).click();
  await page.waitForFunction(
    (want) =>
      [...document.querySelectorAll('[data-slot="twrap"]')]
        .find((el) => el.textContent?.includes("Полить рассаду"))
        ?.querySelector('[data-slot="tm"]')?.textContent === want,
    fmtMin(30),
  );
}, 30_000);

test("нет ошибок страницы", () => {
  expect(errors).toEqual([]);
});
