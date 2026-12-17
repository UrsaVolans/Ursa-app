// P5.6 / #194: groupings and mouse drag-and-drop. WebKit, iPhone 390×844.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";
import { copy } from "./support/copy";
import { signIn } from "./support/session";

const HOLD_MS = 500;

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

test("mode menu: spheres, projects, Now and Later", async () => {
  await setMode(copy.today.groupModes.spheres);
  expect(await page.locator('[data-slot="parts"]').getAttribute("data-mode")).toBe("spheres");
  expect(
    await page.getByRole("heading", { name: new RegExp(`^${copy.today.noSphere}`, "i") }).count(),
  ).toBe(1);
  expect(
    await page
      .getByRole("heading", {
        name: new RegExp(`^(${copy.seed.spheres.health}|${copy.seed.spheres.home})`, "i"),
      })
      .count(),
  ).toBeGreaterThan(0);

  await setMode(copy.today.groupModes.projects);
  expect(await page.locator('[data-slot="parts"]').getAttribute("data-mode")).toBe("projects");
  expect(
    await page.getByRole("heading", { name: new RegExp(`^${copy.today.noProject}`, "i") }).count(),
  ).toBe(1);

  await setMode(copy.today.groupModes.now);
  expect(await page.locator('[data-slot="parts"]').getAttribute("data-mode")).toBe("now");
  expect(
    await page.getByRole("heading", { name: new RegExp(`^${copy.today.nowHeading}`, "i") }).count(),
  ).toBe(1);
  expect(
    await page
      .getByRole("heading", { name: new RegExp(`^${copy.today.laterHeading}`, "i") })
      .count(),
  ).toBe(1);
  expect(await page.getByText(copy.today.nowEmptyTasksHint).count()).toBe(1);

  // Night Glass: "Now" sits in a single subtle glass container while "Later" stays flat
  const nowLook = await page.locator('[data-slot="part"][data-g="now"]').evaluate((el) => {
    const s = getComputedStyle(el);
    return {
      bg: s.backgroundColor,
      border: s.borderTopWidth,
      radius: s.borderTopLeftRadius,
      blur:
        s.backdropFilter || (s as unknown as { webkitBackdropFilter: string }).webkitBackdropFilter,
    };
  });
  const laterLook = await page.locator('[data-slot="part"][data-g="later"]').evaluate((el) => {
    const s = getComputedStyle(el);
    return { bg: s.backgroundColor, border: s.borderTopWidth };
  });
  expect(nowLook.bg).toBe("rgba(255, 255, 255, 0.09)");
  expect(nowLook.border).toBe("1px");
  expect(nowLook.radius).toBe("24px");
  expect(nowLook.blur).toBe("none");
  expect(laterLook.bg).toBe("rgba(0, 0, 0, 0)");
  expect(laterLook.border).toBe("0px");

  // Large thin display day total remains intact at bottom of Today
  const totalLook = await page.locator('[data-slot="total-big"]').evaluate((el) => {
    const s = getComputedStyle(el);
    return { size: s.fontSize, weight: s.fontWeight };
  });
  expect(totalLook.size).toBe("44px");
  expect(totalLook.weight).toBe("300");

  await setMode(copy.today.groupModes.parts);
  expect(await page.locator('[data-slot="parts"]').getAttribute("data-mode")).toBe("parts");

  // Outside Now / Later every group gets the same glass box, so neighbours stay apart (#501)
  const partLooks = await page
    .locator('[data-slot="part"][data-g]')
    .evaluateAll((els) => els.map((el) => getComputedStyle(el).backgroundColor));
  expect(partLooks.length).toBeGreaterThan(1);
  expect(partLooks.every((bg) => bg === "rgba(255, 255, 255, 0.09)")).toBe(true);
}, 45_000);

test("mouse drag from Later to Now persists", async () => {
  await setMode(copy.today.groupModes.now);
  await page.getByRole("button", { name: copy.today.filter.tasks }).click();

  const later = page.locator('[data-slot="part"][data-g="later"]');
  const now = page.locator('[data-slot="part"][data-g="now"]');
  const card = later
    .locator('[data-slot="twrap"]')
    .filter({ hasText: copy.seed.tasks.waterSeedlings });
  expect(await card.count()).toBe(1);
  expect(await now.locator('[data-slot="twrap"]').count()).toBe(0);

  const box = await card.locator('[data-slot="card"]').boundingBox();
  const target = await now.boundingBox();
  expect(box && target).toBeTruthy();

  const x = box!.x + box!.width / 2;
  const y0 = box!.y + box!.height / 2;
  const y1 = target!.y + Math.min(48, target!.height / 2);

  await page.mouse.move(x, y0);
  await page.mouse.down();
  await page.waitForTimeout(HOLD_MS);
  await page.waitForFunction(
    () => document.querySelector('[data-slot="twrap"].is-drag') != null,
    undefined,
    { timeout: 3000 },
  );
  for (let i = 1; i <= 10; i++) {
    await page.mouse.move(x, y0 + ((y1 - y0) * i) / 10);
    await page.waitForTimeout(30);
  }
  await page.mouse.up();

  await page.waitForFunction(
    (title) => {
      const n = document.querySelector('[data-slot="part"][data-g="now"]');
      return !!n?.textContent?.includes(title);
    },
    copy.seed.tasks.waterSeedlings,
    { timeout: 8000 },
  );

  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(800);
  await page.reload();
  await page.waitForLoadState("networkidle");
  await page.locator('[data-slot="parts"]').waitFor();
  // "now" mode for today persists — task is in "Now"
  await setMode(copy.today.groupModes.now);
  expect(
    await page
      .locator('[data-slot="part"][data-g="now"]')
      .getByText(copy.seed.tasks.waterSeedlings)
      .count(),
  ).toBe(1);

  // Restore day parts: otherwise subsequent e2e tests (today-tasks) see "Now/Later" from settings
  await setMode(copy.today.groupModes.parts);
  expect(await page.locator('[data-slot="parts"]').getAttribute("data-mode")).toBe("parts");
}, 60_000);

test("no page errors", () => {
  expect(errors).toEqual([]);
});
