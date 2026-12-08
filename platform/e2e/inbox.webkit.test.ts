// П5.7 / #195: коробочка и шторка «Входящие» на ширине iPhone 390.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";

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
  });
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto(BASE + "/");
  await page.waitForLoadState("networkidle");
  await page.getByPlaceholder("Пароль").fill(PASSWORD);
  await page.getByRole("button", { name: "Войти" }).click();
  await page.waitForURL(BASE + "/");
  await page.waitForLoadState("networkidle");
  await page.locator('[data-slot="filters"]').waitFor();
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

test("коробочка во фильтре открывает шторку «Входящие»", async () => {
  const btn = page.locator('[data-slot="inbox-btn"]');
  await btn.waitFor();
  expect(await btn.getAttribute("aria-label")).toMatch(/Входящие/);
  await btn.tap();
  await page.getByRole("heading", { name: "Входящие" }).waitFor({ timeout: 10_000 });
  expect(await page.getByRole("button", { name: "Добавить задачу" }).count()).toBe(1);
  expect(await page.getByRole("button", { name: "Сортировать" }).count()).toBe(1);
  // Seed: дело без даты и сфер — «Идея: купить лампу…»
  await page.getByText("Идея: купить лампу для рассады").first().waitFor();
}, 45_000);

test("дата у дела во входящих — таблетка chip с точкой", async () => {
  if ((await page.getByRole("heading", { name: "Входящие" }).count()) === 0) {
    await page.locator('[data-slot="inbox-btn"]').tap();
    await page.getByRole("heading", { name: "Входящие" }).waitFor();
  }
  await page.getByRole("button", { name: "Добавить задачу" }).tap();
  await page.locator('[data-slot="task-ed"]').waitFor();
  await page.getByPlaceholder("Что сделать?").fill("Выдуманная с датой во входящих");
  // Из входящих дата пустая («когда-нибудь») — ставим «Сегодня», сферы сбрасываем.
  await page
    .locator('[data-slot="sheet"][data-state="open"]')
    .getByRole("button", { name: "Сегодня", exact: true })
    .tap();
  await page.getByRole("button", { name: "Во входящие" }).tap();
  await page.getByRole("button", { name: "Готово" }).tap();
  await page.getByRole("heading", { name: "Входящие" }).waitFor({ timeout: 10_000 });
  const chip = page
    .locator('[data-slot="sheet"] [data-slot="twrap"]')
    .filter({ hasText: "Выдуманная с датой во входящих" })
    .locator('[data-slot="ib-date"]');
  await chip.waitFor();
  expect(await chip.textContent()).toMatch(/\./);
  const bg = await chip.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).toBe("rgb(226, 228, 230)");
}, 45_000);

test("добавить из входящих → шторка дела без «Дело / Привычка», возврат во входящие", async () => {
  if ((await page.getByRole("heading", { name: "Входящие" }).count()) === 0) {
    await page.locator('[data-slot="inbox-btn"]').tap();
    await page.getByRole("heading", { name: "Входящие" }).waitFor();
  }
  await page.getByRole("button", { name: "Добавить задачу" }).tap();
  await page.locator('[data-slot="task-ed"]').waitFor({ timeout: 10_000 });
  expect(await page.getByRole("button", { name: "Дело", pressed: true }).count()).toBe(0);
  await page.getByPlaceholder("Что сделать?").fill("Выдуманная из входящих");
  await page.getByRole("button", { name: "Готово" }).tap();
  await page.locator('[data-slot="task-ed"]').waitFor({ state: "detached" });
  await page.getByRole("heading", { name: "Входящие" }).waitFor({ timeout: 10_000 });
  await page.getByText("Выдуманная из входящих").first().waitFor();
}, 45_000);

test("нет ошибок страницы", () => {
  expect(errors).toEqual([]);
});
