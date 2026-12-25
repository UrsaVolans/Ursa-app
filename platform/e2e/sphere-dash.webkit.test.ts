// Spheres head and the full-screen Stars summary (#544, #568) on real weekly data.
// WebKit, iPhone 390×844.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";
import { copy } from "./support/copy";
import { waitPanel } from "./support/pulldown";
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
  await page.goto(BASE + "/spheres");
  await page.waitForLoadState("networkidle");
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

const dash = () => page.getByRole("region", { name: copy.spheres.dash.regionLabel });

/** The Stars summary is open and its stars have settled. */
async function openStars() {
  await page.getByRole("button", { name: copy.spheres.dash.showStars }).click();
  await waitPanel(page, true);
  await dash().locator('[data-slot="stars"][data-settled]').waitFor();
}

const period = () => page.getByRole("group", { name: copy.spheres.dash.periodGroup });

test("the period sits beside the title; tapping the range switches week and month", async () => {
  const title = (await page.locator('[data-main="spheres"] h1').boundingBox())!;
  const box = (await period().boundingBox())!;
  expect(box.x).toBeGreaterThan(title.x);
  expect(Math.abs(box.y + box.height / 2 - title.y - title.height / 2)).toBeLessThan(6);
  await page.locator('[data-slot="sphere-hairline"]').waitFor();
  expect(
    await period().getByRole("button", { name: copy.spheres.dash.nextWeek }).isDisabled(),
  ).toBe(true);
  await period().getByRole("button", { name: copy.spheres.dash.showMonthPattern }).click();
  await period().getByRole("button", { name: copy.spheres.dash.previousMonth }).waitFor();
  await period().getByRole("button", { name: copy.spheres.dash.showWeekPattern }).click();
  await period().getByRole("button", { name: copy.spheres.dash.previousWeek }).waitFor();
}, 30_000);

test("the handle opens a full-screen summary without tiles, and the page does not scroll", async () => {
  await openStars();
  // Only the handle stays, right above the bottom bar
  const gap = await page.evaluate(() => {
    const box = (slot: string) =>
      document.querySelector(`[data-slot="${slot}"]`)!.getBoundingClientRect();
    return Math.abs(box("summary-grip").bottom - box("navdock").top);
  });
  expect(gap).toBeLessThanOrEqual(3);
  expect(
    await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight),
  ).toBeLessThanOrEqual(0);
  expect(await dash().locator('[data-slot="segmented"]').count()).toBe(0);
  expect(await dash().locator('[data-slot="star"]').count()).toBeGreaterThan(0);
}, 30_000);

test("the brightest sphere is shown first; a tap on another star changes the detail", async () => {
  const detail = dash().locator('[data-slot="star-detail"]');
  expect(await detail.locator('[data-slot="star-days"]').textContent()).toMatch(
    copy.spheres.dash.activeDaysPattern,
  );
  expect(await detail.locator('[data-slot="star-marks"] > span').count()).toBe(7);
  const before = await detail.locator("h2").textContent();
  // Quiet stars rest near the centre and stay pickable
  await dash().locator('[data-slot="star"][data-quiet] [data-slot="star-core"]').first().click();
  expect(await detail.locator("h2").textContent()).not.toBe(before);
  expect(await detail.locator('[data-slot="star-days"]').textContent()).toBe(
    copy.spheres.dash.noDays,
  );
  expect(await dash().locator('[data-slot="star"][aria-pressed="true"]').count()).toBe(1);
}, 30_000);

test("a month shows one mark per day; the handle brings the list back", async () => {
  await period().getByRole("button", { name: copy.spheres.dash.showMonthPattern }).click();
  await dash().locator('[data-slot="star-marks"][data-kind="month"]').waitFor();
  expect(await dash().locator('[data-slot="star-marks"] > span').count()).toBeGreaterThan(27);
  await period().getByRole("button", { name: copy.spheres.dash.showWeekPattern }).click();
  await page.getByRole("button", { name: copy.spheres.dash.hideStars }).click();
  await page.getByRole("button", { name: copy.spheres.dash.showStars }).waitFor();
  await waitPanel(page, false);
  expect(await page.locator('[data-slot="sphere-more"]').count()).toBeGreaterThan(0);
  expect(await page.locator('[data-slot="slist-meta"]').count()).toBe(1);
  expect(await page.locator('[data-slot="sphere-context"]').first().textContent()).not.toContain(
    "0m ·",
  );
  expect(errors).toEqual([]);
}, 30_000);

test("feeling 0–10 rating adds warm glow and period note persists (#155, #545)", async () => {
  const stop = "8";
  const noteText = "Quiet and steady week";
  await openStars();
  // The scale is folded until it is asked for
  expect(await dash().locator('[data-slot="star-feel-row"]').count()).toBe(0);
  await dash().getByRole("button", { name: copy.spheres.dash.feelQuestion }).click();

  const feelBtn = dash()
    .locator('[data-slot="star-feel-row"] button')
    .filter({ hasText: new RegExp(`^${stop}$`) });
  // Saved values appear through the data layer, so wait for them instead of reading at once.
  const pressed = (on: boolean) =>
    dash()
      .locator(`[data-slot="star-feel-row"] button[aria-pressed="${on}"]`)
      .filter({ hasText: new RegExp(`^${stop}$`) })
      .waitFor();
  await feelBtn.click();
  await pressed(true);
  await dash().locator('[data-slot="star-warm"]').first().waitFor({ state: "attached" });

  await dash().locator('[data-slot="star-note"]').click();
  const input = dash().locator('[data-slot="star-note-input"]');
  await input.fill(noteText);
  await input.press("Enter");
  await dash().locator('[data-slot="star-note"]').getByText(noteText, { exact: true }).waitFor();

  // Clean up: clear feeling and note
  await feelBtn.click();
  await pressed(false);
  await dash().locator('[data-slot="star-note"]').click();
  await input.fill("");
  await input.press("Enter");
  await dash().locator('[data-slot="star-note"][data-empty]').waitFor();

  await page.getByRole("button", { name: copy.spheres.dash.hideStars }).click();
  expect(errors).toEqual([]);
}, 30_000);
