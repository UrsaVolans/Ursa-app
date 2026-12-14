// 11.3 / #6: "Все привычки" and archive — button in "Привычки" filter, list, archive, and "Вернуть".
// WebKit, iPhone 390×844. Data from db:seed (fictitious). E2E_SHOTS=<folder> — screenshots.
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

/** Wait for sheet to settle: while sliding in, WebKit may miss taps (as in #281). */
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
  await page.waitForTimeout(400); // toast and section transition
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

const allHabits = () => page.getByRole("link", { name: "Все привычки" });
// Exact name: "Вода" without exact would also match "Выдуманная вода e2e" from habits.webkit.test.ts.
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

/** Select tomorrow in the day strip and wait for that day's cards (seeded habit "Вода" is daily). */
async function selectTomorrow() {
  const tomorrow = addDays(today(), 1);
  const btn = page.locator(`[data-slot="days"] [data-slot="day"][data-d="${tomorrow}"]`);
  await btn.tap();
  await page.waitForSelector(`[data-slot="days"] [data-d="${tomorrow}"].sel`);
  await todayCard("Вода").waitFor();
}

test("All habits button appears only in Habits filter", async () => {
  await page.getByRole("button", { name: "Все", exact: true }).click();
  expect(await allHabits().count()).toBe(0);

  await page.getByRole("button", { name: "Привычки", exact: true }).click();
  await allHabits().waitFor();
  // At the bottom: after all habit blocks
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

test("opens list: active habits, Menu highlighted in bottom bar", async () => {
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
  // "Добавить привычку" is first in the block; no archive yet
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
  // On /habits, "Меню" is highlighted in the bottom bar (#332) even when navigated from Today
  expect(await nav.getByRole("link", { name: "Меню" }).getAttribute("aria-current")).toBe("page");
}, 45_000);

test("add habit from list", async () => {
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

test("Archive in sheet moves habit to archive", async () => {
  // Tap row — habit page (11.4); settings — via "…"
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
  // Archive stays collapsed until opened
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

  // On Today, the habit remains visible through the archive day inclusive, then disappears tomorrow
  await backToToday();
  await allHabits().waitFor(); // "Привычки" filter is remembered
  await selectTomorrow();
  expect(await todayCard(NAME).count()).toBe(0);
}, 60_000);

test("Restore returns habit to list and Today", async () => {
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

test("no page errors", async () => {
  // Hydration mismatch from filter sessionStorage is not treated as an error (matching habits.webkit.test.ts).
  const real = errors.filter((e) => !e.includes("Hydration failed"));
  expect(real).toEqual([]);
});
