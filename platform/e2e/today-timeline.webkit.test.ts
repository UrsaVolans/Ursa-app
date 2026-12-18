// #473: Timeline mode on Today (chronological constellation flow). WebKit, iPhone 390×844.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";
import { copy } from "./support/copy";
import { signIn } from "./support/session";

let browser: Browser;
let page: Page;
const errors: string[] = [];

beforeAll(async () => {
  browser = await webkit.launch();
  page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
    reducedMotion: "no-preference",
  });
  page.on("pageerror", (e) => errors.push(e.message));

  await signIn(page);
  await page.locator('[data-slot="parts"]').waitFor();
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

async function setMode(name: RegExp | string) {
  await page.getByRole("button", { name: copy.today.groupingButtonPattern }).click();
  await page.getByRole("menuitemradio", { name }).click();
  await page.waitForTimeout(200);
}

test("timeline mode: renders constellation thread, Now star, and hides duplicate DayLogs", async () => {
  await setMode(copy.today.groupModes.timeline);

  const tl = page.locator('[data-slot="timeline"]');
  await tl.waitFor();
  expect(await page.locator('[data-slot="parts"]').count()).toBe(0);
  expect(await tl.locator('[data-slot="tl-thread"]').count()).toBe(1);

  const nowRow = tl.locator('[data-slot="tl-now"]');
  expect(await nowRow.count()).toBe(1);
  expect(await nowRow.locator('[data-slot="tl-now-label"]').textContent()).toMatch(
    /^Now · \d{2}:\d{2}$/,
  );

  // Day notes are interleaved inside the timeline rather than duplicated below
  expect(await page.locator('[data-slot="logs"]').count()).toBe(0);

  // At least one anchor or row is rendered from seed data
  const anchors = await tl.locator('[data-slot="tl-anchor"]').count();
  const rows = await tl.locator('[data-slot="tl-row"]').count();
  expect(anchors + rows).toBeGreaterThan(0);

  // Switching back to Parts restores normal groups
  await setMode(copy.today.groupModes.parts);
  expect(await page.locator('[data-slot="parts"]').getAttribute("data-mode")).toBe("parts");
  expect(await page.locator('[data-slot="timeline"]').count()).toBe(0);
  expect(errors).toEqual([]);
}, 45_000);
