// П5.4 / #192: части дня, карточки, фильтр, итог. WebKit, iPhone 390×844.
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

test("части дня с делами из seed; добавить — только плюсиком в шапке (#145)", async () => {
  // Чужой e2e мог оставить другой режим в settings — возвращаем части дня
  const mode = await page.locator('[data-slot="parts"]').getAttribute("data-mode");
  if (mode !== "parts") {
    await page.getByRole("button", { name: /Группировка:/ }).click();
    await page.getByRole("menuitemradio", { name: /Утро · день · вечер/ }).click();
    await page.waitForFunction(
      () => document.querySelector('[data-slot="parts"]')?.getAttribute("data-mode") === "parts",
    );
  }

  expect(await page.getByRole("heading", { name: /УТРО/ }).count()).toBe(1);
  expect(await page.getByRole("heading", { name: /ДЕНЬ/ }).count()).toBe(1);
  expect(await page.getByRole("heading", { name: /ВЕЧЕР/ }).count()).toBe(1);
  expect(await page.getByText("Полить рассаду").count()).toBeGreaterThan(0);

  const morning = page.locator('[data-slot="part"][data-g="morning"]');
  // Строки «Добавить задачу» в частях дня нет, есть плюсик в пунктирном кружке
  expect(await page.locator('[data-slot="parts"] [data-slot="add"]').count()).toBe(0);
  const plus = morning.locator('[data-slot="parthead"] [data-slot="part-new"]');
  expect(await plus.count()).toBe(1);
  expect(await plus.getAttribute("aria-label")).toBe("Добавить в «Утро»");
  // Видимый кружок — пунктирный 19 px (--add-dot), а нажимать можно по всей кнопке 40 px
  const dot = plus.locator('[data-slot="part-new-dot"]');
  expect(await dot.evaluate((el) => getComputedStyle(el).borderStyle)).toBe("dashed");
  expect((await dot.boundingBox())?.width).toBe(19);
  expect((await plus.boundingBox())?.width).toBe(40);
}, 30_000);

test("сделанное зачёркнуто; заметка со ссылкой; итог за день", async () => {
  const done = page.locator('[data-slot="twrap"].done').filter({ hasText: "Оплатить счёт" });
  expect(await done.count()).toBe(1);
  expect(await page.getByRole("link", { name: "Example" }).count()).toBe(1);

  const total = page.locator('[data-slot="total"]');
  // Итог ≥ seed 45м; другие e2e в том же прогоне могут добавить минуты
  const big = (await total.locator('[data-slot="total-big"]').textContent()) || "";
  expect(big.length).toBeGreaterThan(0);
  expect(big).not.toBe(fmtMin(0));
  expect(await total.getByText("за день").count()).toBe(1);
}, 30_000);

test("фильтр Задачи / Привычки и отметка сделанным", async () => {
  await page.getByRole("button", { name: "Привычки" }).click();
  // Seed уже кладёт привычки — в фильтре «Привычки» видны карточки, итог дня скрыт.
  expect(await page.locator('[data-slot="card"].habit-card').count()).toBeGreaterThan(0);
  expect(await page.locator('[data-slot="total"]').count()).toBe(0);

  await page.getByRole("button", { name: "Задачи" }).click();
  expect(await page.getByText("Полить рассаду").count()).toBeGreaterThan(0);

  const wrap = page.locator('[data-slot="twrap"]').filter({ hasText: "Полить рассаду" });
  await wrap.locator('[data-slot="ring"]').click();
  await page.waitForFunction(() =>
    [...document.querySelectorAll('[data-slot="twrap"]')].some(
      (el) => el.textContent?.includes("Полить рассаду") && el.classList.contains("done"),
    ),
  );
  await wrap.locator('[data-slot="ring"]').click();
  await page.waitForFunction(() =>
    [...document.querySelectorAll('[data-slot="twrap"]')].some(
      (el) => el.textContent?.includes("Полить рассаду") && !el.classList.contains("done"),
    ),
  );
}, 30_000);

test("нет ошибок страницы", () => {
  expect(errors).toEqual([]);
});
