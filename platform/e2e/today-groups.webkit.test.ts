// П5.6 / #194: группировки и перетаскивание мышью. WebKit, iPhone 390×844.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";
const HOLD_MS = 500;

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

async function setMode(name: RegExp | string) {
  await page.getByRole("button", { name: /Группировка:/ }).click();
  await page.getByRole("menuitemradio", { name }).click();
  await page.waitForTimeout(200);
}

test("меню режимов: сферы, проекты, Сейчас и Потом", async () => {
  await setMode(/По сферам/);
  expect(await page.locator('[data-slot="parts"]').getAttribute("data-mode")).toBe("spheres");
  expect(await page.getByRole("heading", { name: /БЕЗ СФЕРЫ/ }).count()).toBe(1);
  expect(await page.getByRole("heading", { name: /ЗДОРОВЬЕ|ДОМ/ }).count()).toBeGreaterThan(0);

  await setMode(/По проектам/);
  expect(await page.locator('[data-slot="parts"]').getAttribute("data-mode")).toBe("projects");
  expect(await page.getByRole("heading", { name: /БЕЗ ПРОЕКТА/ }).count()).toBe(1);

  await setMode(/Сейчас и Потом/);
  expect(await page.locator('[data-slot="parts"]').getAttribute("data-mode")).toBe("now");
  expect(await page.getByRole("heading", { name: /^СЕЙЧАС/ }).count()).toBe(1);
  expect(await page.getByRole("heading", { name: /^ПОТОМ/ }).count()).toBe(1);
  expect(await page.getByText(/Перетащи сюда 1–3 дела из «Потом»/).count()).toBe(1);

  await setMode(/Утро · день · вечер/);
  expect(await page.locator('[data-slot="parts"]').getAttribute("data-mode")).toBe("parts");
}, 45_000);

test("перетаскивание мышью из «Потом» в «Сейчас» сохраняется", async () => {
  await setMode(/Сейчас и Потом/);
  await page.getByRole("button", { name: "Задачи" }).click();

  const later = page.locator('[data-slot="part"][data-g="later"]');
  const now = page.locator('[data-slot="part"][data-g="now"]');
  const card = later.locator('[data-slot="twrap"]').filter({ hasText: "Полить рассаду" });
  expect(await card.count()).toBe(1);
  expect(await now.locator('[data-slot="twrap"]').count()).toBe(0);

  const box = await card.locator('[data-slot="card"]').boundingBox();
  const target = await now.boundingBox();
  expect(box && target).toBeTruthy();

  const x = box!.x + box!.width / 2;
  const y0 = box!.y + box!.height / 2;
  const y1 = target!.y + Math.min(48, target!.height / 2);

  await page.mouse.move(x, y0);
  await page.mouse.down();
  await page.waitForTimeout(HOLD_MS);
  await page.waitForFunction(
    () => document.querySelector('[data-slot="twrap"].is-drag') != null,
    undefined,
    { timeout: 3000 },
  );
  for (let i = 1; i <= 10; i++) {
    await page.mouse.move(x, y0 + ((y1 - y0) * i) / 10);
    await page.waitForTimeout(30);
  }
  await page.mouse.up();

  await page.waitForFunction(
    () => {
      const n = document.querySelector('[data-slot="part"][data-g="now"]');
      return !!n?.textContent?.includes("Полить рассаду");
    },
    undefined,
    { timeout: 8000 },
  );

  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(800);
  await page.reload();
  await page.waitForLoadState("networkidle");
  await page.locator('[data-slot="parts"]').waitFor();
  // режим «now» на сегодня сохранится — дело в «Сейчас»
  await setMode(/Сейчас и Потом/);
  expect(
    await page.locator('[data-slot="part"][data-g="now"]').getByText("Полить рассаду").count(),
  ).toBe(1);

  // Вернуть части дня: иначе следующие e2e (today-tasks) видят «Сейчас/Потом» из settings
  await setMode(/Утро · день · вечер/);
  expect(await page.locator('[data-slot="parts"]').getAttribute("data-mode")).toBe("parts");
}, 60_000);

test("нет ошибок страницы", () => {
  expect(errors).toEqual([]);
});
