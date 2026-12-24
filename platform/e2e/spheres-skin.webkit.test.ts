// Spheres visual layer of the Wave 1 themes (#543): the Stars constellation as a light veil in
// Frosted Light and an engraved chart in Celestial Atlas, and the sphere list icons.
// WebKit, iPhone 390 width.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Page } from "playwright";
import { copy } from "./support/copy";
import { waitPanel } from "./support/pulldown";
import { type AppSession, E2E_URL, openApp, pickTheme } from "./support/session";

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
  try {
    await pickTheme(page, copy.settings.themeFrosted);
  } finally {
    await session?.close();
  }
});

/** How many elements of a constellation layer are displayed; the layers of the other theme are not. */
async function shownCount(slot: string) {
  return page.evaluate(
    (s) =>
      [...document.querySelectorAll(`[data-slot="stars"] [data-slot="${s}"]`)].filter((el) => {
        const theme = el.closest("[data-theme-name]");
        return !theme || getComputedStyle(theme).display !== "none";
      }).length,
    slot,
  );
}

async function openStars() {
  await page.getByRole("button", { name: copy.spheres.dash.showStars }).click();
  await waitPanel(page, true);
  await page.locator('[data-slot="stars"][data-settled]').waitFor();
}

test("Frosted Light draws the light veil: one curve, no rings, rays or ticks", async () => {
  await openStars();
  expect(await shownCount("star-curve")).toBe(1);
  expect(await shownCount("star-veil")).toBe(1);
  for (const slot of ["star-ring", "star-guide", "star-ticks", "star-outline"])
    expect(await shownCount(slot)).toBe(0);
  // The selected star has a thin ring
  expect(await shownCount("star-sel")).toBe(1);
});

test("Frosted list icons have no box", async () => {
  const shadow = await page
    .locator('[data-sphere-card] [data-slot="sphere-icon"]')
    .first()
    .evaluate((el) => getComputedStyle(el).boxShadow);
  expect(shadow).toBe("none");
});

test("Celestial Atlas draws the engraved chart and seals in the list", async () => {
  await pickTheme(page, copy.settings.themeAtlas);
  await page.goto(E2E_URL + "/spheres");
  await page.waitForLoadState("networkidle");
  const radius = await page
    .locator('[data-sphere-card] [data-slot="sphere-icon"]')
    .first()
    .evaluate((el) => getComputedStyle(el).borderBottomLeftRadius);
  const other = await page
    .locator('[data-sphere-card] [data-slot="sphere-icon"]')
    .first()
    .evaluate((el) => getComputedStyle(el).borderTopLeftRadius);
  expect(radius).not.toBe(other);
  await openStars();
  expect(await shownCount("star-ticks")).toBe(2);
  expect(await shownCount("star-ring")).toBe(3);
  expect(await shownCount("star-outline")).toBe(1);
  for (const slot of ["star-curve", "star-veil", "star-cool"])
    expect(await shownCount(slot)).toBe(0);
});
