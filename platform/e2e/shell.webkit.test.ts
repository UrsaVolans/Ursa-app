// End-to-end shell test (P5.1) in WebKit (Playwright) at iPhone 390 px width.
// Run: bun run test:e2e (e2e/run.ts starts the app on the test database).
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";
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

  expect(await h1()).toBe(copy.today.title);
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
  // After seed — the list of spheres and one button for a new one
  expect(await page.getByRole("button", { name: copy.spheres.addButton }).count()).toBe(1);
  expect(await page.getByText(copy.seed.spheres.family, { exact: true }).count()).toBeGreaterThan(
    0,
  );
}, 30_000);

test("bottom bar: every label fits, the active one is underlined, the bar reaches the edges (#563)", async () => {
  // The underline moves for 0.2 s after navigation. Wait for its place, not for the absence of
  // animations: just before the transition begins there are none either (#696)
  await page.waitForFunction(() =>
    [...document.querySelectorAll('[data-slot="nav"] a')].every((a) => {
      const line = getComputedStyle(a.querySelector("span")!).borderBottomColor;
      return (line !== "rgba(0, 0, 0, 0)") === (a.getAttribute("aria-current") === "page");
    }),
  );
  const bar = await page.evaluate(() => {
    const box = (el: Element) => el.getBoundingClientRect();
    const dock = box(document.querySelector('[data-slot="navdock"]')!);
    const plus = box(document.querySelector('[data-slot="quick-launch"]')!);
    const labels = [...document.querySelectorAll('[data-slot="nav"] a')].map((a) => ({
      left: box(a.querySelector("span")!).left,
      right: box(a.querySelector("span")!).right,
      tap: box(a).height,
      lined: getComputedStyle(a.querySelector("span")!).borderBottomColor !== "rgba(0, 0, 0, 0)",
      active: a.getAttribute("aria-current") === "page",
    }));
    return { dock: [dock.left, dock.right, dock.bottom], plus: plus.left, labels };
  });
  expect(bar.dock).toEqual([0, 390, DEFAULT_VIEWPORT.height]);
  expect(bar.labels.length).toBe(4);
  for (const [i, l] of bar.labels.entries()) {
    expect(l.right).toBeLessThan(bar.labels[i + 1]?.left ?? bar.plus);
    expect(l.tap).toBeGreaterThanOrEqual(44);
    expect(l.lined).toBe(l.active);
  }
}, 30_000);

test("project screen: Projects highlighted in bar, Back returns to list", async () => {
  await page.waitForLoadState("networkidle");
  await page.goto(E2E_URL + "/projects/demo");
  await page.waitForLoadState("networkidle");
  expect(await current()).toBe(copy.nav.projects);
  await page.getByRole("button", { name: copy.projects.back, exact: true }).click();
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

test("the retired Diary has no screen (#684)", async () => {
  const response = await page.goto(E2E_URL + "/diary");
  expect(response?.status()).toBe(404);
  expect(await page.locator('[data-slot="view"]').count()).toBe(0);
  await page.goto(E2E_URL + "/");
  await page.waitForLoadState("networkidle");
  errors.length = 0; // the browser reports the 404 itself
}, 30_000);

/** The list of the open section scrolls inside its panel; the page itself does not (#253). */
const list = () => page.locator('[data-slot="panel-scroll"]');

/** Scroll the list down; a short one is made longer first. */
async function scrollListDown() {
  // Rows that arrive after the opening put the list back to its top
  await page.waitForLoadState("networkidle");
  await page.locator('[data-slot="panel-scroll"] button').first().waitFor();
  await list().evaluate((el) => {
    const pad = document.createElement("div");
    pad.style.height = "2000px";
    el.appendChild(pad);
  });
  await page.waitForFunction(async () => {
    const el = document.querySelector('[data-slot="panel-scroll"]');
    if (!el) return false;
    el.scrollTop = 99999;
    await new Promise((r) => setTimeout(r, 150));
    return el.isConnected && el.scrollTop > 100;
  });
}

test("bottom bar opens section at top (#253)", async () => {
  const nav = page.getByRole("navigation", { name: copy.nav.label });
  const go = async (section: "today" | "projects" | "spheres", path: string) => {
    await nav.getByRole("link", { name: copy.nav[section] }).click();
    await page.waitForURL(E2E_URL + path);
    await shown(copy[section].title);
  };
  const sections = [
    ["today", "/", "projects", "/projects"],
    ["projects", "/projects", "spheres", "/spheres"],
    ["spheres", "/spheres", "today", "/"],
  ] as const;
  for (const [section, path, other, otherPath] of sections) {
    await go(section, path);
    await scrollListDown();
    await go(other, otherPath);
    await go(section, path);
    expect(await list().evaluate((el) => el.scrollTop)).toBe(0);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  }
}, 60_000);
