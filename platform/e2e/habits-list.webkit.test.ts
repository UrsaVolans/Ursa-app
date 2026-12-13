// 11.3 / #6: «Все привычки» и архив — кнопка в фильтре «Привычки», список, архив и «Вернуть».
// WebKit, iPhone 390×844. Данные — db:seed (выдуманные). E2E_SHOTS=<папка> — снимки экрана.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Locator, type Page, webkit } from "playwright";
import { addDays, today } from "../src/lib/dates";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";
const SHOTS = process.env.E2E_SHOTS ?? "";
const NAME = "Выдуманная растяжка e2e";

let browser: Browser;
let page: Page;
const errors: string[] = [];

/** Дождаться, пока шторка встанет: во время выезда WebKit может промахнуться тапом (как в #281). */
async function sheetSettled(ed: Locator) {
  await ed.evaluate((el) =>
    Promise.all((el.closest('[data-slot="sheet"]')?.getAnimations() ?? []).map((a) => a.finished)),
  );
}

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
  await page.locator('[data-slot="parts"]').waitFor();
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

async function shot(name: string) {
  if (!SHOTS) return;
  await page.waitForTimeout(400); // тост и появление раздела
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

const allHabits = () => page.getByRole("link", { name: "Все привычки" });
// Название — точно: «Вода» без exact нашла бы и «Выдуманная вода e2e» из habits.webkit.test.ts.
const title = (name: string) => page.locator('[data-slot="tt"]').getByText(name, { exact: true });
const row = (list: "active" | "archive", name: string) =>
  page.locator(`[data-list="${list}"] [data-habit-row]`).filter({ has: title(name) });
const todayCard = (name: string) =>
  page.locator('[data-slot="card"].habit-card').filter({ has: title(name) });

async function openList() {
  await allHabits().click();
  await page.waitForURL(BASE + "/habits");
  await page.locator('[data-slot="habit-list"]').waitFor();
}

async function backToToday() {
  await page.getByRole("link", { name: "Назад" }).click();
  await page.waitForURL(BASE + "/");
  await page.locator('[data-slot="parts"]').waitFor();
}

/** Выбрать завтра в полосе дней и дождаться карточек этого дня (привычка сида «Вода» — каждый день). */
async function selectTomorrow() {
  const tomorrow = addDays(today(), 1);
  const btn = page.locator(`[data-slot="days"] [data-slot="day"][data-d="${tomorrow}"]`);
  await btn.tap();
  await page.waitForSelector(`[data-slot="days"] [data-d="${tomorrow}"].sel`);
  await todayCard("Вода").waitFor();
}

test("кнопка «Все привычки» — только в фильтре «Привычки»", async () => {
  await page.getByRole("button", { name: "Все", exact: true }).click();
  expect(await allHabits().count()).toBe(0);

  await page.getByRole("button", { name: "Привычки", exact: true }).click();
  await allHabits().waitFor();
  // Внизу: после всех блоков привычек
  const below = await page.evaluate(() => {
    const link = document.querySelector("[data-all-habits]");
    const parts = document.querySelector('[data-slot="parts"]');
    if (!link || !parts) return false;
    return link.getBoundingClientRect().top >= parts.getBoundingClientRect().bottom - 1;
  });
  expect(below).toBe(true);

  await page.getByRole("button", { name: "Задачи", exact: true }).click();
  expect(await allHabits().count()).toBe(0);

  await page.getByRole("button", { name: "Привычки", exact: true }).click();
  await allHabits().scrollIntoViewIfNeeded();
  await shot("1-today-all-habits");
}, 45_000);

test("открывает список: активные привычки, «Меню» в панели подсвечено", async () => {
  await openList();
  await page.evaluate(() => window.scrollTo(0, 0));
  expect(await page.getByRole("heading", { name: "Все привычки" }).count()).toBe(1);
  for (const name of ["Вода", "Прогулка", "Без сладкого"]) {
    await row("active", name).waitFor();
  }
  expect(await row("active", "Вода").locator('[data-slot="meta"]').textContent()).toBe(
    "8 раз · каждый день",
  );
  expect(await row("active", "Без сладкого").locator('[data-slot="meta"]').textContent()).toBe(
    "Бросить · по будням",
  );
  // «Добавить привычку» — первой в блоке, архива пока нет
  const first = await page.evaluate(
    () =>
      document
        .querySelector('[data-g="active"] [data-slot="add"]')
        ?.compareDocumentPosition(document.querySelector('[data-list="active"]')!) ===
      Node.DOCUMENT_POSITION_FOLLOWING,
  );
  expect(first).toBe(true);
  expect(await page.locator('[data-g="archive"]').count()).toBe(0);

  const nav = page.getByRole("navigation", { name: "Разделы" });
  // На /habits в панели подсвечено «Меню» (#332), даже если зашли с «Сегодня»
  expect(await nav.getByRole("link", { name: "Меню" }).getAttribute("aria-current")).toBe("page");
}, 45_000);

test("добавить привычку из списка", async () => {
  await page.locator('[data-g="active"] [data-slot="add"]').click();
  const ed = page.locator('[data-slot="habit-ed"]');
  await ed.waitFor();
  await sheetSettled(ed);
  expect(await ed.locator('[data-slot="kindsw"]').count()).toBe(0);
  await ed.getByPlaceholder("Название привычки").fill(NAME);
  await ed.getByRole("button", { name: "Сохранить", exact: true }).click();
  await ed.waitFor({ state: "detached", timeout: 15_000 });
  await row("active", NAME).waitFor();
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot("2-list-active");
}, 45_000);

test("«В архив» в шторке убирает привычку в архив", async () => {
  // Тап по строке — страница привычки (11.4), настройки — по «…»
  await row("active", NAME).locator('[data-slot="tbody"]').click();
  await page.waitForURL(/\/habits\/[^/]+$/);
  await page.locator("[data-habit-page]").waitFor();
  await page.getByRole("button", { name: "Настройки привычки" }).click();
  const ed = page.locator('[data-slot="habit-ed"]');
  await ed.waitFor();
  await sheetSettled(ed);
  const sw = ed.getByRole("switch", { name: /В архив/ });
  await sw.click();
  expect(await sw.getAttribute("aria-checked")).toBe("true");
  await ed.getByRole("button", { name: "Сохранить", exact: true }).click();
  await ed.waitFor({ state: "detached", timeout: 15_000 });
  await page.getByRole("button", { name: "Назад" }).click();
  await page.waitForURL(BASE + "/habits");

  await row("active", NAME).waitFor({ state: "detached" });
  const archive = page.locator('[data-g="archive"]');
  await archive.waitFor();
  expect(await archive.locator('[data-slot="count"]').textContent()).toBe("1");
  // Архив свёрнут, пока не открыть
  const toggle = archive.locator('[data-slot="part-toggle"]');
  expect(await toggle.getAttribute("aria-expanded")).toBe("false");
  expect(await row("archive", NAME).count()).toBe(0);
  await toggle.click();
  await row("archive", NAME).waitFor();
  expect(await row("archive", NAME).locator('[data-slot="meta"]').textContent()).toMatch(
    /^Закончена /,
  );
  expect(await page.getByRole("button", { name: `Вернуть «${NAME}» из архива` }).isVisible()).toBe(
    true,
  );
  await row("archive", NAME).scrollIntoViewIfNeeded();
  await shot("3-list-archive");

  // На «Сегодня» привычка видна по день архива включительно, завтра её уже нет
  await backToToday();
  await allHabits().waitFor(); // фильтр «Привычки» запомнен
  await selectTomorrow();
  expect(await todayCard(NAME).count()).toBe(0);
}, 60_000);

test("«Вернуть» возвращает привычку в список и на «Сегодня»", async () => {
  await openList();
  const archive = page.locator('[data-g="archive"]');
  await archive.locator('[data-slot="part-toggle"]').click();
  await page.getByRole("button", { name: `Вернуть «${NAME}» из архива` }).click();

  await row("active", NAME).waitFor();
  await archive.waitFor({ state: "detached" });
  expect(await row("active", NAME).locator('[data-slot="meta"]').textContent()).toBe("Каждый день");

  await backToToday();
  await allHabits().waitFor();
  await selectTomorrow();
  await todayCard(NAME).waitFor();
}, 60_000);

test("нет ошибок страницы", async () => {
  // Гидратация из sessionStorage фильтра — не считаем ошибкой (как в habits.webkit.test.ts).
  const real = errors.filter((e) => !e.includes("Hydration failed"));
  expect(real).toEqual([]);
});
