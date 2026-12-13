// П5.13 / #201: шторка настроек. WebKit, ширина iPhone 390. Стирание здесь не проверяем —
// оно сотрёт общую тестовую базу; круг «скачать → стереть → загрузить» — в snapshot.test.ts.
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
  if (page.url().endsWith("/login")) {
    await page.getByPlaceholder("Пароль").fill(PASSWORD);
    await page.getByRole("button", { name: "Войти" }).click();
    await page.waitForURL(BASE + "/");
    await page.waitForLoadState("networkidle");
  }
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

test("шестерёнка открывает настройки: темы, сводка, скачать", async () => {
  await page.getByRole("button", { name: "Настройки" }).click();
  await page.getByRole("heading", { level: 3, name: "Настройки" }).waitFor();

  const themeD = page.getByRole("button", { name: "Тема D" });
  expect(await themeD.getAttribute("aria-pressed")).toBe("true");
  expect(await page.getByRole("button", { name: /^Тема [BC]$/ }).count()).toBe(0);
  await page.getByText(/Записей: \d+/).waitFor();
  expect(await page.getByText("Последний бэкап: ещё не было").isVisible()).toBe(true);

  await page.getByRole("button", { name: "Тема A" }).click();
  await page.locator("html[data-skin=A]").waitFor();

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Скачать всё" }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^ursa-app-\d{4}-\d{2}-\d{2}\.json$/);
  const file = await download.path();
  const text = await Bun.file(file!).text();
  const dump = JSON.parse(text) as { app: string; data: { spheres: unknown[] } };
  expect(dump.app).toBe("Ursa App");
  expect(dump.data.spheres.length).toBeGreaterThan(0);

  // Вернуть тему по умолчанию для остальных проверок
  await page.getByRole("button", { name: "Тема D" }).click();
  await page.locator('html[data-skin="D"]').waitFor();
  await page.getByRole("button", { name: "Закрыть" }).click();
}, 45_000);
