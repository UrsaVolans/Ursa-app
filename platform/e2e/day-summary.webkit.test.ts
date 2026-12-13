// Variant 2: шторка со сводкой дня на «Сегодня» (этап 1 — за ручку под полосой дней).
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
  await page.locator('[data-slot="parts"]').waitFor();
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

const grip = () => page.locator('[data-slot="summary-grip"]');
const box = () => page.locator('[data-slot="summary-box"]');
const height = async () => (await box().boundingBox())?.height ?? 0;

test("первый запуск: подсказка, шторка закрыта; ручка — без «потянуть вниз»", async () => {
  await page.getByText("Потяни полоску вниз — там сводка дня").waitFor();
  expect(await grip().getAttribute("data-no-ptr")).toBe("");
  // Подсказка приоткрывает и закрывает шторку
  await page.waitForFunction(
    () => (document.querySelector('[data-slot="summary-box"]') as HTMLElement).offsetHeight === 0,
  );
  expect(await grip().getAttribute("aria-expanded")).toBe("false");
}, 30_000);

test("тап по ручке открывает сводку на настоящих данных; Escape закрывает", async () => {
  await page.getByRole("button", { name: "Показать сводку дня" }).click();
  const sum = page.getByRole("region", { name: "Сводка дня" });
  await page.waitForFunction(() => {
    const b = document.querySelector('[data-slot="summary-box"]') as HTMLElement;
    const inner = document.querySelector('[data-slot="summary-inner"]') as HTMLElement;
    return b.offsetHeight > 0 && Math.abs(b.offsetHeight - inner.offsetHeight) < 1;
  });
  expect(await grip().getAttribute("aria-expanded")).toBe("true");
  // «Дела»: N из M — столько же, сколько дел на «Сегодня»
  const total = await page.locator('[data-slot="twrap"]:not(:has([data-habit]))').count();
  const tiles = sum.locator('[data-slot="sum-tile"][data-k="tasks"] b');
  expect(await tiles.textContent()).toMatch(new RegExp(` из ${total}$`));
  expect(await sum.locator('[data-k="week"] [data-slot="sum-bars"] i').count()).toBe(7);
  expect(await sum.locator('[data-k="balance"]').count()).toBe(1);

  await grip().focus();
  await page.keyboard.press("Escape");
  await page.waitForFunction(
    () => (document.querySelector('[data-slot="summary-box"]') as HTMLElement).offsetHeight === 0,
  );
}, 30_000);

test("тянуть ручку вниз — открывается, вверх — закрывается", async () => {
  const g = (await grip().boundingBox())!;
  const x = g.x + g.width / 2;
  const y = g.y + g.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(x, y + i * 30);
  expect(await height()).toBeGreaterThan(100);
  await page.mouse.up();
  await page.waitForFunction(() => {
    const b = document.querySelector('[data-slot="summary-box"]') as HTMLElement;
    const inner = document.querySelector('[data-slot="summary-inner"]') as HTMLElement;
    return Math.abs(b.offsetHeight - inner.offsetHeight) < 1;
  });
  expect(await grip().getAttribute("aria-expanded")).toBe("true");

  const g2 = (await grip().boundingBox())!;
  await page.mouse.move(x, g2.y + g2.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(x, g2.y - i * 40);
  await page.mouse.up();
  await page.waitForFunction(
    () => (document.querySelector('[data-slot="summary-box"]') as HTMLElement).offsetHeight === 0,
  );
  expect(errors).toEqual([]);
}, 30_000);
