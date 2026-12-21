// Spheres visual layer of the Wave 1 themes (#543): the Stars constellation as a light veil in
// Frosted Light and an engraved chart in Celestial Atlas, and the sphere list icons.
// WebKit, iPhone 390 width.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Page } from "playwright";
import { copy } from "./support/copy";
import { type AppSession, E2E_URL, openApp } from "./support/session";

let session: AppSession;
let page: Page;

beforeAll(async () => {
  session = await openApp();
  page = session.page;
  await page.goto(E2E_URL + "/spheres");
  await page.waitForLoadState("networkidle");
}, 60_000);

afterAll(async () => {
  // The theme is stored in the database: restore Frosted Light for the test files that follow
  await pickTheme(copy.settings.themeFrosted).catch(() => {});
  await session?.close();
});

/** Opens Settings on Today and picks a theme. A tap before hydration is lost, so it retries. */
async function pickTheme(name: string) {
  await page.goto(E2E_URL + "/");
  const button = page.getByRole("button", { name, exact: true });
  for (let i = 0; i < 10 && !(await button.isVisible()); i++) {
    await page.getByRole("button", { name: copy.settings.openButton }).click();
    await button.waitFor({ timeout: 1000 }).catch(() => {});
  }
  await button.click();
  await page.keyboard.press("Escape");
}

/** How many elements of a constellation layer are displayed. */
async function shownCount(slot: string) {
  return page.evaluate(
    (s) =>
      [...document.querySelectorAll(`[data-slot="stars"] [data-slot="${s}"]`)].filter(
        (el) => getComputedStyle(el).display !== "none",
      ).length,
    slot,
  );
}

async function openStars() {
  await page.getByRole("button", { name: copy.spheres.dash.showStars }).click();
  await page.getByRole("region", { name: copy.spheres.dash.regionLabel }).waitFor();
  // Stars take taps once the entrance has settled
  await page.locator('[data-slot="stars"][data-settled]').waitFor();
}

test("Frosted Light draws the light veil: curves, no rings, rays or ticks", async () => {
  await openStars();
  expect(await shownCount("star-curve")).toBeGreaterThan(0);
  expect(await shownCount("star-veil")).toBeGreaterThan(0);
  expect(await shownCount("star-ring")).toBe(0);
  expect(await shownCount("star-guide")).toBe(0);
  expect(await shownCount("star-ticks")).toBe(0);
  expect(await shownCount("star-thread-line")).toBe(0);
  // The coloured direction dots stay
  expect(await shownCount("star-anchor")).toBeGreaterThan(0);
});

test("a picked star gets a neutral ring and no coloured wash", async () => {
  // Quiet stars overlap at the centre, so tap an active one
  await page
    .locator('[data-slot="star"]:not([aria-label*=": 0 of"]) [data-slot="star-core"]')
    .first()
    .click();
  await page.locator('[data-slot="star"][data-on]').waitFor({ state: "attached" });
  expect(await page.locator('[data-slot="star-sel"]').count()).toBe(1);
  expect(await page.locator('[data-slot="star-wash"]:visible').count()).toBe(0);
});

test("Frosted list icons have no box", async () => {
  const shadow = await page
    .locator('[data-sphere-card] [data-slot="glow"]')
    .first()
    .evaluate((el) => getComputedStyle(el).boxShadow);
  expect(shadow).toBe("none");
});

test("Celestial Atlas draws the engraved chart and seals in the list", async () => {
  await pickTheme(copy.settings.themeAtlas);
  await page.goto(E2E_URL + "/spheres");
  await page.waitForLoadState("networkidle");
  const radius = await page
    .locator('[data-sphere-card] [data-slot="glow"]')
    .first()
    .evaluate((el) => getComputedStyle(el).borderBottomLeftRadius);
  const other = await page
    .locator('[data-sphere-card] [data-slot="glow"]')
    .first()
    .evaluate((el) => getComputedStyle(el).borderTopLeftRadius);
  expect(radius).not.toBe(other);
  await openStars();
  expect(await shownCount("star-ticks")).toBe(1);
  expect(await shownCount("star-ring")).toBe(2);
  expect(await shownCount("star-thread-line")).toBeGreaterThan(0);
  expect(await shownCount("star-curve")).toBe(0);
  expect(await shownCount("star-veil")).toBe(0);
});
