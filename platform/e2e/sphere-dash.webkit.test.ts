// Variant 2: Spheres pull-down — sphere stars on real weekly data.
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
  await page.evaluate(() => localStorage.setItem("lifeapp.spheresHint", "1"));
  await page.goto(BASE + "/spheres");
  await page.waitForLoadState("networkidle");
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

const dash = () => page.getByRole("region", { name: copy.spheres.dash.regionLabel });

test("closed horizon keeps week and month, and each sphere row has a chevron", async () => {
  await page.getByRole("button", { name: copy.spheres.dash.previousPeriod }).waitFor();
  const period = page.getByRole("group", { name: copy.spheres.dash.periodGroup });
  expect(
    await period.getByRole("button", { name: copy.spheres.dash.week }).getAttribute("aria-pressed"),
  ).toBe("true");
  await page.locator('[data-slot="sphere-hairline"]').waitFor();
  // No time pill next to the period switch (#507)
  expect(await page.locator('[data-slot="sphere-total"]').count()).toBe(0);
  expect(await page.locator('[data-slot="sphere-chevron"]').count()).toBeGreaterThan(0);
  await period.getByRole("button", { name: copy.spheres.dash.month }).click();
  expect(
    await period
      .getByRole("button", { name: copy.spheres.dash.month })
      .getAttribute("aria-pressed"),
  ).toBe("true");
  await period.getByRole("button", { name: copy.spheres.dash.week }).click();
}, 30_000);

test("handle opens stars only: one star per sphere, no wheel and no switch (#503)", async () => {
  await page.getByRole("button", { name: copy.spheres.dash.showStars }).click();
  await dash().waitFor();
  expect(await dash().locator('[data-slot="star"]').count()).toBeGreaterThan(0);
  expect(await dash().locator('[data-slot="wheel"]').count()).toBe(0);
  expect(await dash().locator('[data-slot="segmented"]').count()).toBe(0);
  await dash().getByText(copy.spheres.dash.brightestHeading).waitFor();
  await dash().getByText(copy.spheres.dash.quietestHeading).waitFor();
  // Tap an active star (quiet ones overlap at the center) — selected sphere label
  await dash()
    .locator('[data-slot="star"]:not([aria-label*=": 0 of"]) [data-slot="star-core"]')
    .first()
    .click();
  expect(await dash().locator('[data-slot="wheel-picked"]').textContent()).toMatch(
    copy.spheres.dash.ofSevenDaysPattern,
  );
  expect(errors).toEqual([]);
}, 30_000);
