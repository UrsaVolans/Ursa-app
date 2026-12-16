// End-to-end shell test (P5.1) in WebKit (Playwright) at iPhone 390 px width.
// Run: bun run test:e2e (e2e/run.ts starts the app on the test database).
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";
import { MONTHS } from "../src/lib/format";
import { today } from "../src/lib/dates";
import { copy } from "./support/copy";
import { DEFAULT_VIEWPORT, E2E_URL, submitLoginForm } from "./support/session";

let browser: Browser;
let page: Page;
const errors: string[] = [];

beforeAll(async () => {
  browser = await webkit.launch();
  page = await browser.newPage({ viewport: DEFAULT_VIEWPORT });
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
  await page.goto(E2E_URL + "/");
  expect(page.url()).toEndWith("/login");
  // Login page scripts must finish loading: navigating away mid-load is treated as an error by WebKit
  await page.waitForLoadState("networkidle");

  await submitLoginForm(page);
  await page.waitForURL(E2E_URL + "/");
  await page.waitForLoadState("networkidle");

  expect(await h1()).toBe(MONTHS[Number(today().slice(5, 7)) - 1]);
  expect(await current()).toBe(copy.nav.today);
  expect(await page.getByRole("button", { name: copy.nav.quickAddButton }).count()).toBe(1);
  // First render has no enter animation (#86)
  expect(await page.locator('[data-slot="view"][data-enter]').count()).toBe(0);
  // Page does not overflow iPhone width: no horizontal scroll
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
}, 30_000);

test("all sections open from bottom bar", async () => {
  const nav = page.getByRole("navigation", { name: copy.nav.label });
  for (const [name, path, title] of [
    [copy.nav.projects, "/projects", copy.projects.title],
    [copy.nav.spheres, "/spheres", copy.spheres.title],
    [copy.nav.menu, "/menu", copy.menu.title],
  ] as const) {
    await nav.getByRole("link", { name }).click();
    await page.waitForURL(E2E_URL + path);
    await shown(title);
    expect(await current()).toBe(name);
    // Navigation uses enter animation
    expect(await page.locator('[data-slot="view"][data-enter]').count()).toBe(1);
  }
  expect(await page.getByRole("button", { name: copy.spheres.addButton }).count()).toBe(0);
  await nav.getByRole("link", { name: copy.nav.spheres }).click();
  await page.waitForURL(E2E_URL + "/spheres");
  await shown(copy.spheres.title);
  // After seed — classic sphere cards and "Add sphere" button (P5.2)
  expect(await page.getByRole("button", { name: copy.spheres.addButton }).count()).toBe(1);
  expect(await page.getByText(copy.seed.spheres.family, { exact: true }).count()).toBeGreaterThan(
    0,
  );
}, 30_000);

test("project screen: Projects highlighted in bar, Back returns to list", async () => {
  await page.waitForLoadState("networkidle");
  await page.goto(E2E_URL + "/projects/demo");
  await page.waitForLoadState("networkidle");
  expect(await current()).toBe(copy.nav.projects);
  await page.getByRole("link", { name: copy.projects.back }).click();
  await page.waitForURL(E2E_URL + "/projects");
  await shown(copy.projects.title);
}, 30_000);

test("open screen survives reload (#55)", async () => {
  await page.goto(E2E_URL + "/menu");
  await page.waitForLoadState("networkidle");
  await page.reload();
  await page.waitForLoadState("networkidle");
  expect(await h1()).toBe(copy.menu.title);
  expect(await current()).toBe(copy.nav.menu);
  expect(errors).toEqual([]);
}, 30_000);

test("diary stays accessible by URL (#332)", async () => {
  await page.goto(E2E_URL + "/diary");
  await page.waitForLoadState("networkidle");
  expect(await h1()).toBe(copy.diary.title);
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
  const nav = page.getByRole("navigation", { name: copy.nav.label });
  const todayList = page.locator('[data-slot="today-scroll"]');

  // Today: page does not scroll; list scrolls inside the panel (summary pull-down).
  // Scroll list down → another section → Today again — list is at top
  await nav.getByRole("link", { name: copy.nav.today }).click();
  await page.waitForURL(E2E_URL + "/");
  await shown(MONTHS[Number(today().slice(5, 7)) - 1]);
  await todayList.evaluate((el) => {
    const pad = document.createElement("div");
    pad.style.height = "2000px";
    el.appendChild(pad);
    el.scrollTop = 99999;
  });
  expect(await todayList.evaluate((el) => el.scrollTop)).toBeGreaterThan(100);
  await nav.getByRole("link", { name: copy.nav.projects }).click();
  await page.waitForURL(E2E_URL + "/projects");
  await shown(copy.projects.title);
  await nav.getByRole("link", { name: copy.nav.today }).click();
  await page.waitForURL(E2E_URL + "/");
  await shown(MONTHS[Number(today().slice(5, 7)) - 1]);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect(await todayList.evaluate((el) => el.scrollTop)).toBe(0);

  // Projects: scroll down → leave → return — at top
  await nav.getByRole("link", { name: copy.nav.projects }).click();
  await page.waitForURL(E2E_URL + "/projects");
  await shown(copy.projects.title);
  await scrollPageDown();
  await nav.getByRole("link", { name: copy.nav.spheres }).click();
  await page.waitForURL(E2E_URL + "/spheres");
  await shown(copy.spheres.title);
  await nav.getByRole("link", { name: copy.nav.projects }).click();
  await page.waitForURL(E2E_URL + "/projects");
  await shown(copy.projects.title);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  // Spheres: scroll down → leave → return — at top
  await nav.getByRole("link", { name: copy.nav.spheres }).click();
  await page.waitForURL(E2E_URL + "/spheres");
  await shown(copy.spheres.title);
  await scrollPageDown();
  await nav.getByRole("link", { name: copy.nav.today }).click();
  await page.waitForURL(E2E_URL + "/");
  await nav.getByRole("link", { name: copy.nav.spheres }).click();
  await page.waitForURL(E2E_URL + "/spheres");
  await shown(copy.spheres.title);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
}, 60_000);
