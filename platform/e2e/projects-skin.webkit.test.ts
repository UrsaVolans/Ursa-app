// Projects visual layer of the Wave 1 themes (#540): sky artwork on Projects and the goals
// gauge in the pull-down, the Halo in Frosted Light and the Sextant in Celestial Atlas.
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
  await page.goto(E2E_URL + "/projects");
  await page.getByRole("heading", { name: copy.projects.title }).first().waitFor();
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
  expect(await shown('[data-slot="sky-art"][data-screen="projects"] > i', "art")).toEqual([
    "treeline",
  ]);
});

test("the goals tile shows totals beside the Halo", async () => {
  await page.getByRole("button", { name: copy.projects.showSummary }).click({ force: true });
  const gauge = page.locator('[data-slot="goals-gauge"]');
  await gauge.waitFor();
  expect(await gauge.getAttribute("aria-label")).toMatch(/on goals$|^No time/);
  expect(await page.locator('[data-slot="pd-totals"] b').count()).toBe(2);
  expect(await shown('[data-slot="goals-gauge"] > g', "gauge")).toEqual(["halo"]);
});

test("Celestial Atlas shows the swift and the Sextant instead", async () => {
  await page.getByRole("button", { name: copy.projects.hideSummary }).click({ force: true });
  await pickTheme(copy.settings.themeAtlas);
  await page.goto(E2E_URL + "/projects");
  await page.getByRole("heading", { name: copy.projects.title }).first().waitFor();
  expect(await shown('[data-slot="sky-art"][data-screen="projects"] > i', "art")).toEqual([
    "swift",
  ]);
  await page.getByRole("button", { name: copy.projects.showSummary }).click({ force: true });
  await page.locator('[data-slot="goals-gauge"]').waitFor();
  expect(await shown('[data-slot="goals-gauge"] > g', "gauge")).toEqual(["sextant"]);
  // Deadline and attention become ruled ledger rows: no frosted tile, small-caps labels (#551)
  const row = page.locator('[data-slot="sum-tile"][data-k="deadline"]');
  expect(await row.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgba(0, 0, 0, 0)");
  expect(await row.locator("h3").evaluate((el) => getComputedStyle(el).textTransform)).toBe(
    "uppercase",
  );
});
