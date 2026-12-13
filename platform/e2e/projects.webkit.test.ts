// П5.8 / #196: список проектов, полоса годов, месяцы без прыжка (#77), края (#89).
// WebKit, iPhone 390×844. Данные — db:seed (выдуманные).
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";
import { currentYear } from "../src/lib/projects";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";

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
  await page.locator('[data-slot="yrs"] button[aria-pressed="true"]').waitFor();
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

test("шапка, виды, активный проект из seed", async () => {
  expect(await page.getByRole("heading", { level: 1 }).textContent()).toBe("Проекты");
  expect(await page.getByRole("button", { name: "Крупные карточки" }).count()).toBe(1);
  expect(await page.getByRole("button", { name: "Сетка в две колонки" }).count()).toBe(1);
  expect(await page.getByRole("button", { name: "Добавить проект" }).count()).toBe(1);
  await page.locator("[data-project-card]").filter({ hasText: "Огород на балконе" }).waitFor();
}, 30_000);

test("на карточке те же время и число дел, что на экране проекта (#256)", async () => {
  const nums = page
    .locator("[data-project-card]")
    .filter({ hasText: "Огород на балконе" })
    .locator(".pnums em");
  // Минуты приезжают отдельным запросом: ждём, пока вместо «--» появится время.
  await nums.first().filter({ hasText: /\d/ }).waitFor();
  const [time, done] = await nums.allTextContents();

  await page.locator("[data-project-card]").filter({ hasText: "Огород на балконе" }).click();
  const stats = page.locator('[data-slot="pjstats"] b');
  await stats.first().filter({ hasText: /\d/ }).waitFor();
  expect((await stats.allTextContents()).slice(0, 2)).toEqual([time!, done!]);

  await page.goto(BASE + "/projects");
  await page.waitForLoadState("networkidle");
  await page.locator('[data-slot="yrs"] button[aria-pressed="true"]').waitFor();
}, 30_000);

test("переключатель вида: крупные ↔ сетка", async () => {
  await page.getByRole("button", { name: "Сетка в две колонки" }).click();
  expect(await page.locator('[data-slot="pgrid"] [data-project-card]').count()).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Крупные карточки" }).click();
  expect(await page.locator('[data-slot="plist"] [data-project-card]').count()).toBeGreaterThan(0);
}, 30_000);

test("полоса месяцев не прыгает при смене года (#77)", async () => {
  const cy = currentYear();
  const neighbor = cy === 2026 ? 2025 : cy - 1;

  const before = await page.locator('[data-slot="months"]').evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { top: r.top, height: r.height };
  });

  await page.locator(`[data-slot="yrs"] button[data-y="${neighbor}"]`).click();
  await page.waitForTimeout(500);

  const after = await page.locator('[data-slot="months"]').evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { top: r.top, height: r.height };
  });

  expect(Math.abs(after.top - before.top)).toBeLessThan(1.5);
  expect(Math.abs(after.height - before.height)).toBeLessThan(1.5);

  // Назад к текущему
  await page.getByRole("button", { name: "Текущий год" }).click();
  await page.waitForTimeout(400);
}, 30_000);

test("крайние видимые годы целиком внутри полосы (#89)", async () => {
  await page.waitForFunction(
    () => {
      const strip = document.querySelector('[data-slot="yrs"]')!;
      const br = strip.getBoundingClientRect();
      const years = [...strip.querySelectorAll("button")].filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.right > br.left + 0.5 && r.left < br.right - 0.5;
      });
      if (years.length === 0) return false;
      const tol = 1.25;
      const first = years[0]!.getBoundingClientRect();
      const last = years[years.length - 1]!.getBoundingClientRect();
      return first.left >= br.left - tol && last.right <= br.right + tol;
    },
    undefined,
    { timeout: 3000 },
  );
}, 30_000);

test("добавить проект открывает шторку «Новый проект»", async () => {
  await page.getByRole("button", { name: "Добавить проект" }).click();
  await page.getByRole("heading", { level: 3, name: "Новый проект", exact: true }).waitFor();
  expect(await page.getByPlaceholder("Название проекта").count()).toBe(1);
  await page.getByRole("button", { name: "Закрыть" }).click();
  await page.getByRole("heading", { level: 3, name: "Новый проект", exact: true }).waitFor({
    state: "hidden",
  });
}, 30_000);

test("компактный вид карточек проектов включается вариантом и не ломает ряды", async () => {
  await page.goto(BASE + "/");
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => localStorage.removeItem("lifeapp.v.projectCards"));
  await page.reload();
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Настройки" }).click();
  const settings = page.locator('[data-slot="sheet"][data-state="open"]');
  const variant = settings.locator('[data-variant="projectCards"]');
  await variant.waitFor();
  expect(
    await variant
      .getByRole("button", { name: "Как сейчас", exact: true })
      .getAttribute("aria-pressed"),
  ).toBe("true");

  await settings.getByRole("button", { name: "Закрыть" }).click();
  await settings.waitFor({ state: "hidden" });
  await page.goto(BASE + "/projects");
  await page.waitForLoadState("networkidle");
  await page.getByRole("heading", { level: 1, name: "Проекты", exact: true }).waitFor();
  expect(await page.locator('[data-slot="pcard"].compact').count()).toBe(0);
  expect(await page.getByRole("group", { name: "Вид списка" }).count()).toBe(1);

  await page.goto(BASE + "/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Настройки" }).click();
  const settingsForCompact = page.locator('[data-slot="sheet"][data-state="open"]');
  const compactVariant = settingsForCompact.locator('[data-variant="projectCards"]');
  await compactVariant.waitFor();
  await compactVariant.getByRole("button", { name: "Компактные", exact: true }).click();
  await settingsForCompact.getByRole("button", { name: "Закрыть" }).click();
  await settingsForCompact.waitFor({ state: "hidden" });
  await page.goto(BASE + "/projects");
  await page.waitForLoadState("networkidle");
  expect(await page.getByRole("group", { name: "Вид списка" }).count()).toBe(0);

  const cards = page.locator('[data-slot="pcard"][data-card-variant="compact"]');
  await cards.first().waitFor();
  expect(await page.locator('[data-slot="pgrid"]').count()).toBe(0);
  const card = cards.filter({ hasText: "Огород на балконе" }).first();
  await card.waitFor();
  for (const slot of [
    "pcard-compact-top",
    "pcard-compact-middle",
    "pcard-compact-dates",
    "pcard-compact-ring",
  ]) {
    expect(await card.locator(`[data-slot="${slot}"]`).count()).toBe(1);
  }
  expect(await card.locator('[data-slot="pcard-compact-meta"]').textContent()).toContain(
    "осталось",
  );
  expect(await card.locator('[data-slot="pcard-compact-count"]').textContent()).toMatch(
    /\d+ \/ \d+/,
  );
  expect(await card.locator('[data-slot="pcard-compact-dates"]').textContent()).toContain("Старт:");
  const geometry = await card.evaluate((el) => {
    const title = el.querySelector('[data-slot="pcard-compact-title"]')!.getBoundingClientRect();
    const ring = el.querySelector('[data-slot="pcard-compact-ring"]')!.getBoundingClientRect();
    const count = el.querySelector('[data-slot="pcard-compact-count"]')!.getBoundingClientRect();
    return {
      width: el.getBoundingClientRect().width,
      titleRight: title.right,
      ringLeft: ring.left,
      countLeft: count.left,
      countRight: count.right,
      cardRight: el.getBoundingClientRect().right,
    };
  });
  // 348: у стеклянной панели темы D обводка по 1 px
  expect(geometry.width).toBe(348);
  expect(geometry.titleRight).toBeLessThan(geometry.ringLeft);
  expect(geometry.countRight).toBeLessThanOrEqual(geometry.cardRight);
  const longGeometry = await card.evaluate((el) => {
    const title = el.querySelector('[data-slot="pcard-compact-title"]')!;
    const original = title.textContent;
    title.textContent = "Очень длинное выдуманное название проекта для проверки ряда на телефоне";
    const titleBox = title.getBoundingClientRect();
    const ringBox = el.querySelector('[data-slot="pcard-compact-ring"]')!.getBoundingClientRect();
    const style = getComputedStyle(title);
    title.textContent = original;
    return {
      titleRight: titleBox.right,
      ringLeft: ringBox.left,
      whiteSpace: style.whiteSpace,
      overflow: style.overflow,
    };
  });
  expect(longGeometry.titleRight).toBeLessThan(longGeometry.ringLeft);
  expect(longGeometry.whiteSpace).toBe("nowrap");
  expect(longGeometry.overflow).toBe("hidden");
}, 30_000);
