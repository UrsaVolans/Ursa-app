// Variant 2: шторка «Сфер» — колесо баланса и звёзды на настоящих данных недели.
// WebKit, iPhone 390×844.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";

let browser: Browser;
let page: Page;
const errors: string[] = [];

beforeAll(async () => {
  browser = await webkit.launch();
  page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(BASE + "/");
  await page.waitForLoadState("networkidle");
  if (page.url().endsWith("/login")) {
    await page.getByPlaceholder("Пароль").fill(PASSWORD);
    await page.getByRole("button", { name: "Войти" }).click();
    await page.waitForURL(BASE + "/");
    await page.waitForLoadState("networkidle");
  }
  await page.evaluate(() => {
    localStorage.setItem("lifeapp.spheresHint", "1");
    localStorage.removeItem("lifeapp.v.spheresView");
  });
  await page.goto(BASE + "/spheres");
  await page.waitForLoadState("networkidle");
}, 60_000);

afterAll(async () => {
  await page?.evaluate(() => localStorage.removeItem("lifeapp.v.spheresView"));
  await browser?.close();
});

const dash = () => page.getByRole("region", { name: "Баланс сфер за неделю" });

test("ручка открывает колесо: по сектору на каждую сферу", async () => {
  await page.getByRole("button", { name: "Показать колесо баланса" }).click();
  await dash().waitFor();
  expect(await dash().locator('[data-slot="wheel-hit"]').count()).toBeGreaterThan(0);
  await dash().getByText("Сильнее всего").waitFor();
  // Тап по сектору — подпись выбранной сферы
  await dash().locator('[data-slot="wheel-hit"]').first().click();
  expect(await dash().locator('[data-slot="wheel-picked"]').textContent()).toMatch(/из 7 дней/);
}, 30_000);

test("«Звёзды» — второй вид, выбор сохраняется на устройстве", async () => {
  const view = dash().getByRole("group", { name: "Вид баланса" });
  await view.getByRole("button", { name: "Звёзды" }).click();
  expect(await dash().locator('[data-slot="star"]').count()).toBeGreaterThan(0);
  expect(await dash().locator('[data-slot="wheel-hit"]').count()).toBe(0);
  expect(await page.evaluate(() => localStorage.getItem("lifeapp.v.spheresView"))).toBe("stars");
  // В «Настройках» (на «Сегодня») тот же переключатель; «Колесо» — по умолчанию, ключ стирается
  await page.goto(BASE + "/");
  await page.waitForLoadState("networkidle");
  await page.locator('[data-slot="parts"]').waitFor();
  await page.getByRole("button", { name: "Настройки" }).click();
  const group = page.getByRole("group", { name: "Шторка «Сфер»" });
  expect(await group.getByRole("button", { name: "Звёзды" }).getAttribute("aria-pressed")).toBe(
    "true",
  );
  await group.getByRole("button", { name: "Колесо" }).click();
  expect(await page.evaluate(() => localStorage.getItem("lifeapp.v.spheresView"))).toBeNull();
  expect(errors).toEqual([]);
}, 30_000);
