// P5.8 / #196: project list, year strip, months without jump (#77), edges (#89).
// WebKit, iPhone 390×844. Data from db:seed (fictitious).
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";
import { currentYear } from "../src/lib/projects";
import { copy } from "./support/copy";
import { signIn } from "./support/session";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const LONG_PROJECT_TITLE =
  "Dummy very long project title for checking single-line overflow clipping on phone";

let browser: Browser;
let page: Page;

beforeAll(async () => {
  browser = await webkit.launch();
  page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
    reducedMotion: "no-preference",
  });

  await signIn(page);
  await page.evaluate(() => localStorage.setItem("lifeapp.projectsHint", "1"));
  await page.goto(BASE + "/projects");
  await page.waitForLoadState("networkidle");
  await page.getByRole("heading", { level: 1, name: copy.projects.title, exact: true }).waitFor();
  await page.locator('[data-slot="yrs"] button[aria-pressed="true"]').waitFor();
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

test("header, views, active project from seed", async () => {
  expect(await page.getByRole("heading", { level: 1 }).textContent()).toBe(copy.projects.title);
  expect(await page.getByRole("button", { name: copy.projects.views.large }).count()).toBe(1);
  expect(await page.getByRole("button", { name: copy.projects.views.grid }).count()).toBe(1);
  expect(await page.getByRole("button", { name: copy.projects.addButton }).count()).toBe(1);
  await page
    .locator("[data-project-card]")
    .filter({ hasText: copy.seed.projects.garden })
    .waitFor();
  // Nothing wider than the screen: the page must not pan sideways (#499)
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBe(0);
}, 30_000);

test("card shows same time and task count as project screen (#256)", async () => {
  const nums = page
    .locator("[data-project-card]")
    .filter({ hasText: copy.seed.projects.garden })
    .locator(".pnums em");
  // Minutes arrive in a separate request: wait until time replaces "--".
  await nums.first().filter({ hasText: /\d/ }).waitFor();
  const [time, done] = await nums.allTextContents();

  await page.locator("[data-project-card]").filter({ hasText: copy.seed.projects.garden }).click();
  const stats = page.locator('[data-slot="pjstats"] b');
  await stats.first().filter({ hasText: /\d/ }).waitFor();
  expect((await stats.allTextContents()).slice(0, 2)).toEqual([time!, done!]);

  await page.goto(BASE + "/projects");
  await page.waitForLoadState("networkidle");
  await page.locator('[data-slot="yrs"] button[aria-pressed="true"]').waitFor();
}, 30_000);

test("view switcher: large ↔ grid", async () => {
  await page.getByRole("button", { name: copy.projects.views.grid }).click();
  expect(await page.locator('[data-slot="pgrid"] [data-project-card]').count()).toBeGreaterThan(0);
  await page.getByRole("button", { name: copy.projects.views.large }).click();
  expect(await page.locator('[data-slot="plist"] [data-project-card]').count()).toBeGreaterThan(0);
}, 30_000);

test("month strip does not jump when changing year (#77)", async () => {
  const cy = currentYear();
  const neighbor = cy === 2026 ? 2025 : cy - 1;

  const before = await page.locator('[data-slot="months"]').evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { top: r.top, height: r.height };
  });

  await page.locator(`[data-slot="yrs"] button[data-y="${neighbor}"]`).click();
  await page.waitForTimeout(500);

  const after = await page.locator('[data-slot="months"]').evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { top: r.top, height: r.height };
  });

  expect(Math.abs(after.top - before.top)).toBeLessThan(1.5);
  expect(Math.abs(after.height - before.height)).toBeLessThan(1.5);

  // Back to current year
  await page.getByRole("button", { name: copy.projects.currentYearButton }).click();
  await page.waitForTimeout(400);
}, 30_000);

test("outermost visible years fit completely inside the strip (#89)", async () => {
  await page.waitForFunction(
    () => {
      const strip = document.querySelector('[data-slot="yrs"]')!;
      const br = strip.getBoundingClientRect();
      const years = [...strip.querySelectorAll("button")].filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.right > br.left + 0.5 && r.left < br.right - 0.5;
      });
      if (years.length === 0) return false;
      const tol = 1.25;
      const first = years[0]!.getBoundingClientRect();
      const last = years[years.length - 1]!.getBoundingClientRect();
      return first.left >= br.left - tol && last.right <= br.right + tol;
    },
    undefined,
    { timeout: 3000 },
  );
}, 30_000);

test("add project opens New project sheet", async () => {
  await page.getByRole("button", { name: copy.projects.addButton }).click();
  await page
    .getByRole("heading", { level: 3, name: copy.projects.sheet.newTitle, exact: true })
    .waitFor();
  expect(await page.getByPlaceholder(copy.projects.sheet.titlePlaceholder).count()).toBe(1);
  await page.getByRole("button", { name: copy.common.close }).click();
  await page
    .getByRole("heading", { level: 3, name: copy.projects.sheet.newTitle, exact: true })
    .waitFor({
      state: "hidden",
    });
}, 30_000);

test("compact project card view toggles via variant without breaking rows", async () => {
  await page.goto(BASE + "/");
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => localStorage.removeItem("lifeapp.v.projectCards"));
  await page.reload();
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: copy.settings.openButton }).click();
  const settings = page.locator('[data-slot="sheet"][data-state="open"]');
  const variant = settings.locator('[data-variant="projectCards"]');
  await variant.waitFor();
  expect(
    await variant
      .getByRole("button", { name: copy.variants.projectCards.tab, exact: true })
      .getAttribute("aria-pressed"),
  ).toBe("true");

  await settings.getByRole("button", { name: copy.common.close }).click();
  await settings.waitFor({ state: "hidden" });
  await page.goto(BASE + "/projects");
  await page.waitForLoadState("networkidle");
  await page.getByRole("heading", { level: 1, name: copy.projects.title, exact: true }).waitFor();
  expect(await page.locator('[data-slot="pcard"].compact').count()).toBe(0);
  expect(await page.getByRole("group", { name: copy.projects.views.groupLabel }).count()).toBe(1);

  await page.goto(BASE + "/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: copy.settings.openButton }).click();
  const settingsForCompact = page.locator('[data-slot="sheet"][data-state="open"]');
  const compactVariant = settingsForCompact.locator('[data-variant="projectCards"]');
  await compactVariant.waitFor();
  await compactVariant
    .getByRole("button", { name: copy.variants.projectCards.compact, exact: true })
    .click();
  await settingsForCompact.getByRole("button", { name: copy.common.close }).click();
  await settingsForCompact.waitFor({ state: "hidden" });
  await page.goto(BASE + "/projects");
  await page.waitForLoadState("networkidle");
  expect(await page.getByRole("group", { name: copy.projects.views.groupLabel }).count()).toBe(0);

  const cards = page.locator('[data-slot="pcard"][data-card-variant="compact"]');
  await cards.first().waitFor();
  expect(await page.locator('[data-slot="pgrid"]').count()).toBe(0);
  const card = cards.filter({ hasText: copy.seed.projects.garden }).first();
  await card.waitFor();
  for (const slot of [
    "pcard-compact-top",
    "pcard-compact-middle",
    "pcard-compact-dates",
    "pcard-compact-ring",
  ]) {
    expect(await card.locator(`[data-slot="${slot}"]`).count()).toBe(1);
  }
  expect(await card.locator('[data-slot="pcard-compact-meta"]').textContent()).toContain(
    copy.projects.card.remainingPrefix,
  );
  expect(await card.locator('[data-slot="pcard-compact-count"]').textContent()).toMatch(
    /\d+ \/ \d+/,
  );
  expect(await card.locator('[data-slot="pcard-compact-dates"]').textContent()).toContain(
    copy.projects.card.startPrefix,
  );
  const geometry = await card.evaluate((el) => {
    const title = el.querySelector('[data-slot="pcard-compact-title"]')!.getBoundingClientRect();
    const ring = el.querySelector('[data-slot="pcard-compact-ring"]')!.getBoundingClientRect();
    const count = el.querySelector('[data-slot="pcard-compact-count"]')!.getBoundingClientRect();
    return {
      width: el.getBoundingClientRect().width,
      titleRight: title.right,
      ringLeft: ring.left,
      countLeft: count.left,
      countRight: count.right,
      cardRight: el.getBoundingClientRect().right,
    };
  });
  // 350: Night Glass panel omits left/right borders on mobile viewports (<= 440 px)
  expect(geometry.width).toBe(350);
  expect(geometry.titleRight).toBeLessThan(geometry.ringLeft);
  expect(geometry.countRight).toBeLessThanOrEqual(geometry.cardRight);
  const longGeometry = await card.evaluate((el, longTitle) => {
    const title = el.querySelector('[data-slot="pcard-compact-title"]')!;
    const original = title.textContent;
    title.textContent = longTitle;
    const titleBox = title.getBoundingClientRect();
    const ringBox = el.querySelector('[data-slot="pcard-compact-ring"]')!.getBoundingClientRect();
    const style = getComputedStyle(title);
    title.textContent = original;
    return {
      titleRight: titleBox.right,
      ringLeft: ringBox.left,
      whiteSpace: style.whiteSpace,
      overflow: style.overflow,
    };
  }, LONG_PROJECT_TITLE);
  expect(longGeometry.titleRight).toBeLessThan(longGeometry.ringLeft);
  expect(longGeometry.whiteSpace).toBe("nowrap");
  expect(longGeometry.overflow).toBe("hidden");
}, 30_000);
