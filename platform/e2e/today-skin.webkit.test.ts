// Today visual layer of the Wave 1 themes (#538): sky artwork per theme, day strip with the
// weekday above the number, and the day-summary time dial. WebKit, iPhone 390 width.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Page } from "playwright";
import { copy } from "./support/copy";
import { type AppSession, openApp } from "./support/session";

let session: AppSession;
let page: Page;

beforeAll(async () => {
  session = await openApp();
  page = session.page;
}, 60_000);

afterAll(async () => {
  await session?.close();
});

/** Which artwork layers are displayed in the current theme. */
async function shownArt() {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('[data-slot="sky-art"] > i')]
      .filter((el) => getComputedStyle(el).display !== "none")
      .map((el) => el.dataset.art),
  );
}

test("Frosted Light shows the treeline and stems; the art never takes taps", async () => {
  expect(await shownArt()).toEqual(["treeline", "stems"]);
  const pe = await page
    .locator('[data-slot="sky-art"]')
    .evaluate((el) => getComputedStyle(el).pointerEvents);
  expect(pe).toBe("none");
});

test("Frosted landscape: trees stand on the waterline, the lake continues below (#555)", async () => {
  const at = await page.evaluate(() => {
    const land = document.querySelector<HTMLElement>('[data-slot="landscape"]')!;
    const trees = document.querySelector<HTMLElement>('[data-art="treeline"]')!;
    const cs = getComputedStyle(land);
    const unit = land.getBoundingClientRect().width / 390;
    return {
      display: cs.display,
      image: cs.backgroundImage,
      height: land.getBoundingClientRect().height,
      waterline: parseFloat(cs.backgroundPositionY) + 487 * unit,
      treesEnd: trees.getBoundingClientRect().bottom,
    };
  });
  expect(at.display).toBe("block");
  expect(at.image).toContain("frosted-landscape.webp");
  expect(at.height).toBe(844);
  expect(Math.abs(at.treesEnd - at.waterline)).toBeLessThan(1);
});

test("the landscape stays still while the calendar slides in (#555)", async () => {
  const box = () =>
    page.locator('[data-slot="landscape"]').evaluate((el) => {
      const { left, top, width, height } = el.getBoundingClientRect();
      return { left, top, width, height };
    });
  const before = await box();
  await page.locator('[data-slot="sky"] button[aria-expanded]').first().click();
  await page.locator('[data-slot="today-screen"][data-cal="open"]').waitFor({ state: "attached" });
  expect(await box()).toEqual(before);
  await page.reload();
  await page.waitForLoadState("networkidle");
});

test("day strip puts the weekday above the number", async () => {
  const order = await page.locator('[data-slot="sky"] .day.today').evaluate((el) => {
    const b = el.querySelector("b")!.getBoundingClientRect();
    const small = el.querySelector("small")!.getBoundingClientRect();
    return { numberTop: b.top, weekdayTop: small.top };
  });
  expect(order.weekdayTop).toBeLessThan(order.numberTop);
});

test("time dial shows the total and one legend row per sphere", async () => {
  const dial = page.locator('[data-slot="time-dial"]');
  await dial.waitFor({ state: "attached" });
  const label = await dial.locator('[data-slot="dial"]').getAttribute("aria-label");
  expect(label).toMatch(/tracked$/);
  const arcs = await dial.locator('[data-ring="arc"]').count();
  const rows = await dial.locator('[data-slot="dial-row"]').count();
  expect(rows).toBe(arcs);
});

test("Celestial Atlas shows the Bear and its stars instead", async () => {
  await page.getByRole("button", { name: copy.settings.openButton }).click();
  await page.getByRole("button", { name: copy.settings.themeAtlas, exact: true }).click();
  expect(await shownArt()).toEqual(["bear", "stars"]);
  expect(await page.locator('[data-slot="landscape"]').isVisible()).toBe(false);
  await page.getByRole("button", { name: copy.settings.themeFrosted, exact: true }).click();
  expect(await shownArt()).toEqual(["treeline", "stems"]);
});
