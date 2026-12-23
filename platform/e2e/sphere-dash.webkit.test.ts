// Spheres head and the full-screen Stars summary (#544, #568) on real weekly data.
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

const period = () => page.getByRole("group", { name: copy.spheres.dash.periodGroup });

test("the period sits beside the title; tapping the range switches week and month", async () => {
  const title = (await page.locator('[data-slot="top"] h1').boundingBox())!;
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
  await page.getByRole("button", { name: copy.spheres.dash.showStars }).click();
  await dash().waitFor();
  await page.locator('[data-slot="dash-box"][data-full]').waitFor();
  // The spring settles with the handle right above the bottom bar
  await page.waitForFunction(() => {
    const box = (slot: string) =>
      document.querySelector(`[data-slot="${slot}"]`)!.getBoundingClientRect();
    return Math.abs(box("summary-grip").bottom - box("navdock").top) <= 3;
  });
  expect(
    await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight),
  ).toBeLessThanOrEqual(0);
  expect(await dash().locator('[data-slot="segmented"]').count()).toBe(0);
  expect(await dash().locator('[data-slot="star"]').count()).toBeGreaterThan(0);
}, 30_000);

test("the brightest sphere is shown first; a tap on another star changes the detail", async () => {
  await page.locator('[data-slot="stars"][data-settled]').waitFor();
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
  await page.waitForFunction(
    () => document.querySelector('[data-slot="dash-box"]')!.getBoundingClientRect().height < 1,
  );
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
  await page.getByRole("button", { name: copy.spheres.dash.showStars }).click();
  await dash().waitFor();
  await page.locator('[data-slot="stars"][data-settled]').waitFor();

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

test("tapping the handle during the first-run peek wait keeps the sheet open (#561)", async () => {
  const cases = [
    { path: "/spheres", key: "lifeapp.spheresHint", box: '[data-slot="dash-box"]' },
    { path: "/projects", key: "lifeapp.projectsHint", box: '[data-slot="dash-box"]' },
    { path: "/", key: "lifeapp.summaryHint", box: '[data-slot="summary-box"]' },
  ] as const;

  for (const c of cases) {
    await page.evaluate((k) => {
      localStorage.removeItem(k);
      localStorage.removeItem("lifeapp.summaryOpen");
    }, c.key);
    await page.goto(BASE + c.path);
    await page.waitForLoadState("networkidle");
    // Wait until the peek hint has opened and is sitting in its 250 ms pause (~60 px)
    await page.waitForFunction(
      (sel) => {
        const el = document.querySelector(sel);
        return !!el && el.getBoundingClientRect().height >= 55;
      },
      c.box,
      { timeout: 5000 },
    );
    await page.waitForTimeout(60);
    await page.locator('[data-slot="summary-grip"]').click();
    // Wait past the 250 ms hint pause + close spring: the sheet must remain open
    await page.waitForTimeout(500);
    expect(await page.locator('[data-slot="summary-grip"]').getAttribute("aria-expanded")).toBe(
      "true",
    );
    const height = await page.locator(c.box).evaluate((el) => el.getBoundingClientRect().height);
    expect(height).toBeGreaterThan(100);
  }
  expect(errors).toEqual([]);
}, 30_000);
