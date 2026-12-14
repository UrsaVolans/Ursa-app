// End-to-end shell test (P5.1) in WebKit (Playwright) at iPhone 390 px width.
// Run: bun run test:e2e (e2e/run.ts starts the app on the test database).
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
/** Wait for section: URL updates before it finishes rendering */
const shown = (title: string) =>
  page.getByRole("heading", { level: 1, name: title, exact: true }).waitFor();

test("Today opens after login", async () => {
  await page.goto(BASE + "/");
  expect(page.url()).toEndWith("/login");
  // Login page scripts must finish loading: navigating away mid-load is treated as an error by WebKit
  await page.waitForLoadState("networkidle");

  await page.getByPlaceholder("Пароль").fill(PASSWORD);
  await page.getByRole("button", { name: "Войти" }).click();
  await page.waitForURL(BASE + "/");
  await page.waitForLoadState("networkidle");

  expect(await h1()).toBe(MONTHS[Number(today().slice(5, 7)) - 1]);
  expect(await current()).toBe("Сегодня");
  expect(await page.getByRole("button", { name: "Идея или баг" }).count()).toBe(1);
  // First render has no enter animation (#86)
  expect(await page.locator('[data-slot="view"][data-enter]').count()).toBe(0);
  // Page does not overflow iPhone width: no horizontal scroll
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
}, 30_000);

test("all sections open from bottom bar", async () => {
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
    // Navigation uses enter animation
    expect(await page.locator('[data-slot="view"][data-enter]').count()).toBe(1);
  }
  expect(await page.getByRole("button", { name: "Добавить сферу" }).count()).toBe(0);
  await nav.getByRole("link", { name: "Сферы" }).click();
  await page.waitForURL(BASE + "/spheres");
  await shown("Сферы");
  // After seed — classic sphere cards and "Добавить сферу" button (P5.2)
  expect(await page.getByRole("button", { name: "Добавить сферу" }).count()).toBe(1);
  expect(await page.getByText("Семья и друзья", { exact: true }).count()).toBeGreaterThan(0);
}, 30_000);

test("project screen: Projects highlighted in bar, Back returns to list", async () => {
  await page.waitForLoadState("networkidle");
  await page.goto(BASE + "/projects/demo");
  await page.waitForLoadState("networkidle");
  expect(await current()).toBe("Проекты");
  await page.getByRole("link", { name: "Назад" }).click();
  await page.waitForURL(BASE + "/projects");
  await shown("Проекты");
}, 30_000);

test("open screen survives reload (#55)", async () => {
  await page.goto(BASE + "/menu");
  await page.waitForLoadState("networkidle");
  await page.reload();
  await page.waitForLoadState("networkidle");
  expect(await h1()).toBe("Меню");
  expect(await current()).toBe("Меню");
  expect(errors).toEqual([]);
}, 30_000);

test("diary stays accessible by URL (#332)", async () => {
  await page.goto(BASE + "/diary");
  await page.waitForLoadState("networkidle");
  expect(await h1()).toBe("Дневник");
  // Diary tab was removed — no section is highlighted
  expect(await page.locator('[data-slot="nav"] a[aria-current="page"]').count()).toBe(0);
}, 30_000);

/** Scroll down: when content is short, temporarily extend the page to verify scroll reset. */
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

test("bottom bar opens section at top (#253)", async () => {
  const nav = page.getByRole("navigation", { name: "Разделы" });
  const todayList = page.locator('[data-slot="today-scroll"]');

  // Today: page does not scroll; list scrolls inside the panel (summary pull-down).
  // Scroll list down → another section → Today again — list is at top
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

  // Projects: scroll down → leave → return — at top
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

  // Spheres: scroll down → leave → return — at top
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
