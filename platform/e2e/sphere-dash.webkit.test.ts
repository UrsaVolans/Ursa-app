// Variant 2: Spheres pull-down — balance wheel and stars on real weekly data.
// WebKit, iPhone 390×844.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";
import { copy } from "./support/copy";
import { signIn } from "./support/session";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";

let browser: Browser;
let page: Page;
const errors: string[] = [];

beforeAll(async () => {
  browser = await webkit.launch();
  page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  page.on("pageerror", (e) => errors.push(e.message));
  await signIn(page);
  await page.evaluate(() => {
    localStorage.setItem("lifeapp.spheresHint", "1");
    localStorage.removeItem("lifeapp.v.spheresView");
  });
  await page.goto(BASE + "/spheres");
  await page.waitForLoadState("networkidle");
}, 60_000);

afterAll(async () => {
  await page?.evaluate(() => localStorage.removeItem("lifeapp.v.spheresView"));
  await browser?.close();
});

const dash = () => page.getByRole("region", { name: copy.spheres.dash.regionLabel });

test("handle opens wheel: one sector per sphere", async () => {
  await page.getByRole("button", { name: copy.spheres.dash.showWheel }).click();
  await dash().waitFor();
  expect(await dash().locator('[data-slot="wheel-hit"]').count()).toBeGreaterThan(0);
  await dash().getByText(copy.spheres.dash.strongestHeading).waitFor();
  // Tap sector — selected sphere label
  await dash().locator('[data-slot="wheel-hit"]').first().click();
  expect(await dash().locator('[data-slot="wheel-picked"]').textContent()).toMatch(
    copy.spheres.dash.ofSevenDaysPattern,
  );
}, 30_000);

test("Stars is second view, choice persists on device", async () => {
  const view = dash().getByRole("group", { name: copy.spheres.dash.viewGroup });
  await view.getByRole("button", { name: copy.spheres.dash.stars }).click();
  expect(await dash().locator('[data-slot="star"]').count()).toBeGreaterThan(0);
  expect(await dash().locator('[data-slot="wheel-hit"]').count()).toBe(0);
  expect(await page.evaluate(() => localStorage.getItem("lifeapp.v.spheresView"))).toBe("stars");
  // Same toggle in Settings (on Today); wheel is default, key is cleared
  await page.goto(BASE + "/");
  await page.waitForLoadState("networkidle");
  await page.locator('[data-slot="parts"]').waitFor();
  await page.getByRole("button", { name: copy.settings.openButton }).click();
  const group = page.getByRole("group", { name: copy.variants.spheresPulldown.group });
  expect(
    await group
      .getByRole("button", { name: copy.variants.spheresPulldown.stars })
      .getAttribute("aria-pressed"),
  ).toBe("true");
  await group.getByRole("button", { name: copy.variants.spheresPulldown.wheel }).click();
  expect(await page.evaluate(() => localStorage.getItem("lifeapp.v.spheresView"))).toBeNull();
  expect(errors).toEqual([]);
}, 30_000);
