// Экран «Меню» (#332): плитки; «скоро» без перехода; на /habits подсвечено «Меню».
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";

let browser: Browser;
let page: Page;

beforeAll(async () => {
  browser = await webkit.launch();
  page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(BASE + "/");
  await page.waitForLoadState("networkidle");
  await page.getByPlaceholder("Пароль").fill(PASSWORD);
  await page.getByRole("button", { name: "Войти" }).click();
  await page.waitForURL(BASE + "/");
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

test("вкладка «Меню»: плитки и переход к привычкам", async () => {
  const nav = page.getByRole("navigation", { name: "Разделы" });
  await nav.getByRole("link", { name: "Меню" }).click();
  await page.waitForURL(BASE + "/menu");
  await page.getByRole("heading", { level: 1, name: "Меню" }).waitFor();
  await page.waitForLoadState("networkidle");

  expect(await page.locator("[data-menu-tile]").count()).toBe(6);
  expect(await page.locator("[data-menu-tile][data-soon]").count()).toBe(4);
  // Круглых кнопок в шапке нет — только заголовок (решение Марины)
  expect(await page.locator('[data-slot="top"] [data-slot="round"]').count()).toBe(0);

  await page.getByRole("link", { name: "Привычки" }).click();
  await page.waitForURL(BASE + "/habits");
  await page.getByRole("heading", { level: 1, name: "Все привычки" }).waitFor();
  expect(await nav.getByRole("link", { name: "Меню" }).getAttribute("aria-current")).toBe("page");

  // «Назад» — туда, откуда пришли
  await page.getByRole("link", { name: "Назад" }).click();
  await page.waitForURL(BASE + "/menu");
}, 45_000);

test("«Входящие» открывают шторку; «скоро» ничего не открывают", async () => {
  await page.goto(BASE + "/menu");
  await page.waitForURL(BASE + "/menu");
  await page.waitForLoadState("networkidle");
  await page.getByRole("heading", { level: 1, name: "Меню" }).waitFor();

  await page.getByRole("button", { name: "Входящие" }).click();
  await page.getByRole("dialog", { name: "Входящие" }).waitFor();
  await page.getByRole("button", { name: "Закрыть" }).click();
  await page.getByRole("dialog", { name: "Входящие" }).waitFor({ state: "detached" });

  await page.locator('[data-menu-tile="diary"]').click();
  expect(page.url()).toEndWith("/menu");
  expect(await page.getByRole("heading", { level: 1, name: "Дневник" }).count()).toBe(0);
}, 45_000);
