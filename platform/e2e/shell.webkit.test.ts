// Экранная проверка каркаса (П5.1) в WebKit (Playwright) на ширине iPhone — 390 px.
// Запуск — bun run test:e2e (e2e/run.ts поднимает приложение на тестовой базе).
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";
import { MONTHS } from "../src/lib/format";
import { today } from "../src/lib/dates";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";

let browser: Browser;
let page: Page;
const errors: string[] = [];

beforeAll(async () => {
  browser = await webkit.launch();
  page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.on("pageerror", (e) => errors.push(e.message));
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

const current = () => page.locator('[data-slot="nav"] a[aria-current="page"]').textContent();
const h1 = () => page.getByRole("heading", { level: 1 }).textContent();
/** Дождаться раздела: адрес меняется раньше, чем он дорисован */
const shown = (title: string) =>
  page.getByRole("heading", { level: 1, name: title, exact: true }).waitFor();

test("после входа открывается «Сегодня»", async () => {
  await page.goto(BASE + "/");
  expect(page.url()).toEndWith("/login");
  // Скрипты страницы входа должны догрузиться: уход со страницы посреди загрузки WebKit считает ошибкой
  await page.waitForLoadState("networkidle");

  await page.getByPlaceholder("Пароль").fill(PASSWORD);
  await page.getByRole("button", { name: "Войти" }).click();
  await page.waitForURL(BASE + "/");
  await page.waitForLoadState("networkidle");

  expect(await h1()).toBe(MONTHS[Number(today().slice(5, 7)) - 1]);
  expect(await current()).toBe("Сегодня");
  expect(await page.getByRole("button", { name: "Идея или баг" }).count()).toBe(1);
  // Первый показ — без анимации появления (#86)
  expect(await page.locator('[data-slot="view"][data-enter]').count()).toBe(0);
  // Страница не шире экрана iPhone: нет прокрутки вбок
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
}, 30_000);

test("все разделы открываются из нижней панели", async () => {
  const nav = page.getByRole("navigation", { name: "Разделы" });
  for (const [name, path, title] of [
    ["Проекты", "/projects", "Проекты"],
    ["Сферы", "/spheres", "Сферы"],
    ["Меню", "/menu", "Меню"],
  ] as const) {
    await nav.getByRole("link", { name }).click();
    await page.waitForURL(BASE + path);
    await shown(title);
    expect(await current()).toBe(name);
    // Переход — с анимацией появления
    expect(await page.locator('[data-slot="view"][data-enter]').count()).toBe(1);
  }
  expect(await page.getByRole("button", { name: "Добавить сферу" }).count()).toBe(0);
  await nav.getByRole("link", { name: "Сферы" }).click();
  await page.waitForURL(BASE + "/spheres");
  await shown("Сферы");
  // После сида — классические сферы карточками и кнопка «Добавить сферу» (П5.2)
  expect(await page.getByRole("button", { name: "Добавить сферу" }).count()).toBe(1);
  expect(await page.getByText("Семья и друзья", { exact: true }).count()).toBeGreaterThan(0);
}, 30_000);

test("экран проекта: в панели подсвечены «Проекты», «Назад» — к списку", async () => {
  await page.waitForLoadState("networkidle");
  await page.goto(BASE + "/projects/demo");
  await page.waitForLoadState("networkidle");
  expect(await current()).toBe("Проекты");
  await page.getByRole("link", { name: "Назад" }).click();
  await page.waitForURL(BASE + "/projects");
  await shown("Проекты");
}, 30_000);

test("открытый экран переживает перезагрузку (#55)", async () => {
  await page.goto(BASE + "/menu");
  await page.waitForLoadState("networkidle");
  await page.reload();
  await page.waitForLoadState("networkidle");
  expect(await h1()).toBe("Меню");
  expect(await current()).toBe("Меню");
  expect(errors).toEqual([]);
}, 30_000);

test("дневник по адресу остаётся (#332)", async () => {
  await page.goto(BASE + "/diary");
  await page.waitForLoadState("networkidle");
  expect(await h1()).toBe("Дневник");
  // Вкладки «Дневник» больше нет — подсветки раздела нет
  expect(await page.locator('[data-slot="nav"] a[aria-current="page"]').count()).toBe(0);
}, 30_000);

/** Прокрутить вниз: при коротком контенте временно удлиняем страницу, чтобы проверить сброс. */
async function scrollPageDown() {
  await page.evaluate(() => {
    const pad = document.createElement("div");
    pad.setAttribute("data-e2e-scroll-pad", "");
    pad.style.height = "2000px";
    document.querySelector('[data-slot="view"]')?.appendChild(pad);
    window.scrollTo(0, 99999);
  });
  await page.waitForFunction(() => window.scrollY > 100);
}

test("нижняя панель открывает раздел сверху (#253)", async () => {
  const nav = page.getByRole("navigation", { name: "Разделы" });
  const todayList = page.locator('[data-slot="today-scroll"]');

  // «Сегодня»: страница не прокручивается, прокручивается список в панели (шторка сводки).
  // Список вниз → другой раздел → снова «Сегодня» — список наверху
  await nav.getByRole("link", { name: "Сегодня" }).click();
  await page.waitForURL(BASE + "/");
  await shown(MONTHS[Number(today().slice(5, 7)) - 1]);
  await todayList.evaluate((el) => {
    const pad = document.createElement("div");
    pad.style.height = "2000px";
    el.appendChild(pad);
    el.scrollTop = 99999;
  });
  expect(await todayList.evaluate((el) => el.scrollTop)).toBeGreaterThan(100);
  await nav.getByRole("link", { name: "Проекты" }).click();
  await page.waitForURL(BASE + "/projects");
  await shown("Проекты");
  await nav.getByRole("link", { name: "Сегодня" }).click();
  await page.waitForURL(BASE + "/");
  await shown(MONTHS[Number(today().slice(5, 7)) - 1]);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect(await todayList.evaluate((el) => el.scrollTop)).toBe(0);

  // «Проекты»: вниз → уйти → вернуться — наверху
  await nav.getByRole("link", { name: "Проекты" }).click();
  await page.waitForURL(BASE + "/projects");
  await shown("Проекты");
  await scrollPageDown();
  await nav.getByRole("link", { name: "Сферы" }).click();
  await page.waitForURL(BASE + "/spheres");
  await shown("Сферы");
  await nav.getByRole("link", { name: "Проекты" }).click();
  await page.waitForURL(BASE + "/projects");
  await shown("Проекты");
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  // «Сферы»: вниз → уйти → вернуться — наверх
  await nav.getByRole("link", { name: "Сферы" }).click();
  await page.waitForURL(BASE + "/spheres");
  await shown("Сферы");
  await scrollPageDown();
  await nav.getByRole("link", { name: "Сегодня" }).click();
  await page.waitForURL(BASE + "/");
  await nav.getByRole("link", { name: "Сферы" }).click();
  await page.waitForURL(BASE + "/spheres");
  await shown("Сферы");
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
}, 60_000);
