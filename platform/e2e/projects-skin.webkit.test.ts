// Projects visual layer of the Wave 1 themes (#540): sky artwork on Projects and the goals
// gauge in the pull-down, the Halo in Frosted Light and the Sextant in Celestial Atlas.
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
  await page.goto(E2E_URL + "/projects");
  await page.getByRole("heading", { name: copy.projects.title }).first().waitFor();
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

/** Which artwork layers and gauge instruments are displayed in the current theme. */
async function shown(selector: string, key: string) {
  return page.evaluate(
    ([sel, k]) =>
      [...document.querySelectorAll<HTMLElement | SVGElement>(sel)]
        .filter((el) => getComputedStyle(el).display !== "none")
        .map((el) => el.dataset[k]),
    [selector, key] as const,
  );
}

test("Frosted Light shows the treeline on Projects", async () => {
  expect(await shown('[data-slot="sky-art"][data-screen="projects"] > [data-art]', "art")).toEqual([
    "treeline",
  ]);
  // The lake picture hangs on the same waterline as the shore (#558)
  const at = await page.evaluate(() => {
    const land = document.querySelector<HTMLElement>('[data-slot="landscape"]')!;
    const cs = getComputedStyle(land);
    const unit = land.getBoundingClientRect().width / 390;
    const shore = document.querySelector('[data-art="treeline"]')!.getBoundingClientRect();
    return {
      image: cs.backgroundImage,
      gap: shore.bottom - parseFloat(cs.backgroundPositionY) - 288 * unit,
    };
  });
  expect(at.image).toContain("frosted-lake-projects.webp");
  expect(Math.abs(at.gap)).toBeLessThan(1);
});

test("the summary shows totals beside the Halo, without tiles (#565)", async () => {
  await page.getByRole("button", { name: copy.projects.showSummary }).click();
  await waitPanel(page, true);
  const gauge = page.locator('[data-slot="goals-gauge"]');
  await gauge.waitFor();
  expect(await gauge.getAttribute("aria-label")).toMatch(/on goals$|^No time/);
  expect(await page.locator('[data-slot="pd-totals"] b').count()).toBe(2);
  expect(await shown('[data-slot="goals-gauge"] > svg', "gauge")).toEqual(["halo"]);
  expect(await page.locator('[data-slot="projects-dash"] [data-slot="sum-tile"]').count()).toBe(0);
});

test("Celestial Atlas shows the swift and the Sextant instead", async () => {
  await page.getByRole("button", { name: copy.projects.hideSummary }).click();
  await pickTheme(page, copy.settings.themeAtlas);
  await page.goto(E2E_URL + "/projects");
  await page.getByRole("heading", { name: copy.projects.title }).first().waitFor();
  await page.waitForLoadState("networkidle");
  expect(await shown('[data-slot="sky-art"][data-screen="projects"] > [data-art]', "art")).toEqual([
    "chart",
  ]);
  expect(
    await page.locator('[data-slot="sky-art"][data-screen="projects"] [data-art="swift"]').count(),
  ).toBe(1);
  await page.getByRole("button", { name: copy.projects.showSummary }).click();
  await waitPanel(page, true);
  await page.locator('[data-slot="goals-gauge"]').waitFor();
  expect(await shown('[data-slot="goals-gauge"] > svg', "gauge")).toEqual(["sextant"]);
  // Deadline and attention are ruled ledger rows with small-caps labels (#551)
  const row = page.locator('[data-slot="pd-row"][data-k="deadline"]');
  expect(await row.locator("h3").evaluate((el) => getComputedStyle(el).textTransform)).toBe(
    "uppercase",
  );
});
