// Экранная проверка в WebKit (Playwright) на ширине iPhone — 390 px, как сверяем с прототипом.
// Запуск — bun run test:e2e (e2e/run.ts поднимает приложение на тестовой базе).
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";

let browser: Browser;
let page: Page;
const errors: string[] = [];

beforeAll(async () => {
  browser = await webkit.launch();
  page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.on("pageerror", (e) => errors.push(e.message));
});

afterAll(async () => {
  await browser?.close();
});

test("после входа главная открывается и показывает сферы", async () => {
  await page.goto(BASE + "/");
  expect(page.url()).toEndWith("/login");
  // Скрипты страницы входа должны догрузиться: уход со страницы посреди загрузки WebKit считает ошибкой
  await page.waitForLoadState("networkidle");

  await page.getByPlaceholder("Пароль").fill(PASSWORD);
  await page.getByRole("button", { name: "Войти" }).click();
  await page.waitForURL(BASE + "/");
  // Ждём, пока догрузятся скрипты страницы (иначе закрытие браузера обрывает загрузку)
  await page.waitForLoadState("networkidle");

  expect(await page.getByRole("heading", { level: 1 }).textContent()).toBe("Урса");
  expect(await page.getByLabel("Название сферы").count()).toBeGreaterThan(0);
  // Страница не шире экрана iPhone: нет прокрутки вбок
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(errors).toEqual([]);
}, 30_000);
