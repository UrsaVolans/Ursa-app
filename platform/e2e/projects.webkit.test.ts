// P5.8 / #196: project list, years, summary.
// WebKit, iPhone 390×844. Data from db:seed (fictitious).
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";
import postgres from "postgres";
import { currentYear } from "../src/lib/projects";
import { copy } from "./support/copy";
import { signIn, openSettings } from "./support/session";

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
  await page.locator('[data-slot="years"] button[aria-pressed="true"]').waitFor();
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
  await page.locator('[data-slot="years"] button[aria-pressed="true"]').waitFor();
}, 30_000);

test("view switcher: large ↔ grid", async () => {
  await page.getByRole("button", { name: copy.projects.views.grid }).click();
  expect(await page.locator('[data-slot="pgrid"] [data-project-card]').count()).toBeGreaterThan(0);
  await page.getByRole("button", { name: copy.projects.views.large }).click();
  expect(await page.locator('[data-slot="plist"] [data-project-card]').count()).toBeGreaterThan(0);
}, 30_000);

test("years: neighbours around this year, a choice changes the list without moving it (#565)", async () => {
  const cy = currentYear();
  const years = page.locator('[data-slot="years"] button');
  const shown = (await years.allTextContents()).map(Number);
  expect(shown).toContain(cy - 1);
  expect(shown).toContain(cy + 1);
  const panelTop = () =>
    page.locator('[data-slot="panel"]').evaluate((el) => el.getBoundingClientRect().top);
  const before = await panelTop();
  await years.filter({ hasText: String(cy + 1) }).click();
  await page.getByText(copy.projects.emptyYear(cy + 1)).waitFor();
  expect(await panelTop()).toBe(before);
  await years.filter({ hasText: String(cy) }).click();
  await page
    .locator("[data-project-card]")
    .filter({ hasText: copy.seed.projects.garden })
    .waitFor();
}, 30_000);

test("summary: awaiting attention filters the list and lets it go", async () => {
  const id = "e2e-awaiting";
  const db = postgres(process.env.DATABASE_URL ?? "", { max: 1, onnotice: () => {} });
  try {
    // A project without a next step waits for attention
    await db`insert into ursa.projects (id, title, year, "order") values (${id}, 'Unplanned shelf', ${currentYear()}, 99)`;
    await page.reload();
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: copy.projects.showSummary }).click();
    const awaiting = page.locator('button[data-slot="pd-row"][data-k="awaiting"]');
    await awaiting.click();
    expect(await awaiting.getAttribute("aria-pressed")).toBe("true");
    await page.locator('[data-slot="pd-focus"]').click();
    expect(await awaiting.getAttribute("aria-pressed")).toBe("false");
    // The open summary does not make the page pan sideways
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBe(0);
  } finally {
    await db`delete from ursa.projects where id = ${id}`;
    await db.end();
    await page.reload();
    await page.waitForLoadState("networkidle");
  }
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
  await openSettings(page);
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
  await openSettings(page);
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
