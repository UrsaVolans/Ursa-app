// П5.9 / #197: экран проекта — статусы, следующий шаг, дела. WebKit, iPhone 390×844.
// Данные — db:seed (выдуманные).
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";
const HOLD_MS = 500;

let browser: Browser;
let page: Page;

beforeAll(async () => {
  browser = await webkit.launch();
  page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
    reducedMotion: "no-preference",
  });

  await page.goto(BASE + "/");
  await page.waitForLoadState("networkidle");
  if (page.url().endsWith("/login")) {
    await page.getByPlaceholder("Пароль").fill(PASSWORD);
    await page.getByRole("button", { name: "Войти" }).click();
    await page.waitForURL(BASE + "/");
    await page.waitForLoadState("networkidle");
  }
  await page.goto(BASE + "/projects");
  await page.waitForLoadState("networkidle");
  await page.getByRole("heading", { level: 1, name: "Проекты", exact: true }).waitFor();
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

test("открыть проект из списка: обложка 180px, видение, следующий шаг", async () => {
  await page.locator("[data-project-card]").filter({ hasText: "Огород на балконе" }).click();
  await page.waitForURL(/\/projects\/seed-project-garden/);
  await page.getByRole("heading", { level: 2, name: "Огород на балконе" }).waitFor();

  const cover = page.locator('[data-slot="pjcover"]');
  const h = await cover.evaluate((el) => el.getBoundingClientRect().height);
  expect(Math.abs(h - 180)).toBeLessThan(1.5);

  expect(await page.getByText("Свежая зелень к лету").count()).toBe(1);
  expect(await page.getByText("Появятся вместе с привычками").count()).toBe(1);
  expect(await page.getByRole("button", { name: "Добавить задачу" }).count()).toBe(1);

  const slot = page.locator('[data-slot="pjslot"]');
  expect(
    await slot.locator('[data-slot="twrap"]').filter({ hasText: "Полить рассаду" }).count(),
  ).toBe(1);

  // Обложка и заголовок без обрезки по краям колонки
  const app = page.locator('[data-slot="app"]');
  const coverBox = await cover.boundingBox();
  const appBox = await app.boundingBox();
  expect(coverBox && appBox).toBeTruthy();
  expect(coverBox!.x).toBeGreaterThanOrEqual(appBox!.x - 1);
  expect(coverBox!.x + coverBox!.width).toBeLessThanOrEqual(appBox!.x + appBox!.width + 1);
}, 45_000);

test("смена статуса без подтверждения и обратно", async () => {
  await page.getByRole("button", { name: "Заморозить" }).click();
  await page.waitForFunction(
    () => document.querySelector('[data-slot="pjst"].st-frozen') != null,
    undefined,
    { timeout: 5000 },
  );
  expect(await page.locator('[data-slot="pjst"]').textContent()).toContain("Заморожен");

  await page.getByRole("button", { name: "Заморозить" }).click();
  await page.waitForFunction(
    () => document.querySelector('[data-slot="pjst"].st-frozen') == null,
    undefined,
    { timeout: 5000 },
  );
  expect(await page.locator('[data-slot="pjst"]').textContent()).toContain("В процессе");

  await page.getByRole("button", { name: "Завершить проект" }).click();
  expect(await page.getByRole("button", { name: "Завершить проект" }).textContent()).toContain(
    "Завершён",
  );
  await page.getByRole("button", { name: "Завершить проект" }).click();
  expect(await page.getByRole("button", { name: "Завершить проект" }).textContent()).toContain(
    "Завершить",
  );
}, 45_000);

async function sheetMore() {
  // exact: иначе «ещё…» у сфер тоже попадает (без учёта регистра).
  return page
    .locator('[data-slot="sheet"][data-state="open"]')
    .getByRole("button", { name: "Ещё", exact: true });
}

test("убрать следующий шаг через меню «…»", async () => {
  const slot = page.locator('[data-slot="pjslot"]');
  await slot.locator('[data-slot="twrap"]').filter({ hasText: "Полить рассаду" }).click();
  await page.locator('[data-slot="sheet"][data-state="open"]').waitFor();
  await (await sheetMore()).click();
  await page.getByRole("menuitem", { name: /Убрать из следующего шага/ }).click();
  await page.locator('[data-slot="sheet"][data-state="open"]').waitFor({ state: "hidden" });
  await page.waitForFunction(
    () => {
      const s = document.querySelector('[data-slot="pjslot"]');
      return !!s && !s.classList.contains("has") && (s.textContent ?? "").includes("Выбери");
    },
    undefined,
    { timeout: 5000 },
  );
  // «Сделать следующим шагом» — в тесте перетаскивания ниже.
}, 45_000);

test("добавить задачу в проект без даты → «Когда-нибудь»", async () => {
  await page.getByRole("button", { name: "Добавить задачу" }).click();
  await page.getByPlaceholder("Что сделать?").fill("Выдуманный инвентарь");
  await page.getByRole("button", { name: "Готово" }).click();
  await page
    .locator('[data-sec="some"] [data-slot="twrap"]')
    .filter({ hasText: "Выдуманный инвентарь" })
    .waitFor({ timeout: 8000 });
}, 45_000);

test("свернуть и развернуть «Завершено»", async () => {
  // Пометить выдуманное дело сделанным, чтобы появился блок
  const card = page
    .locator('[data-sec="some"] [data-slot="twrap"]')
    .filter({ hasText: "Выдуманный инвентарь" });
  await card.locator('[data-slot="ring"]').click();
  await page.getByText("ЗАВЕРШЕНО").waitFor({ timeout: 5000 });

  const head = page.locator(".pjsec .parthead.tap").filter({ hasText: "ЗАВЕРШЕНО" });
  expect(await page.locator(".pjsec").filter({ hasText: "Выдуманный инвентарь" }).count()).toBe(0);

  await head.click();
  await page
    .locator('[data-slot="twrap"]')
    .filter({ hasText: "Выдуманный инвентарь" })
    .waitFor({ timeout: 3000 });

  await head.click();
  await page
    .locator('[data-slot="twrap"]')
    .filter({ hasText: "Выдуманный инвентарь" })
    .waitFor({ state: "hidden", timeout: 3000 });
}, 45_000);

test("перетащить дело в слот следующего шага мышью", async () => {
  // Сначала убрать текущий next через меню, затем тащить «Полить» обратно
  const slotCard = page.locator('[data-slot="pjslot"] [data-slot="twrap"]');
  if ((await slotCard.count()) > 0) {
    await slotCard.first().click();
    await page.locator('[data-slot="sheet"][data-state="open"]').waitFor();
    await (await sheetMore()).click();
    await page.getByRole("menuitem", { name: /Убрать из следующего шага/ }).click();
    await page.waitForTimeout(400);
  }

  const card = page
    .locator('[data-sec="dated"] [data-slot="twrap"], [data-sec="some"] [data-slot="twrap"]')
    .filter({ hasText: "Полить рассаду" })
    .first();
  await card.waitFor({ timeout: 5000 });
  const box = await card.locator('[data-slot="card"]').boundingBox();
  const slot = await page.locator('[data-slot="pjslot"]').boundingBox();
  expect(box && slot).toBeTruthy();

  const x = box!.x + box!.width / 2;
  const y0 = box!.y + box!.height / 2;
  const y1 = slot!.y + slot!.height / 2;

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
      const s = document.querySelector('[data-slot="pjslot"]');
      return !!s?.classList.contains("has") && (s.textContent ?? "").includes("Полить рассаду");
    },
    undefined,
    { timeout: 5000 },
  );
}, 60_000);
