// Projects (#565, #567): years, summary, quiet Wave 1 list, starred In focus, folded shelves.
// WebKit, iPhone 390×844. Data from db:seed (fictitious).
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";
import postgres from "postgres";
import { currentYear } from "../src/lib/projects";
import { copy } from "./support/copy";
import { signIn } from "./support/session";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";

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
  await page.goto(BASE + "/projects");
  await page.waitForLoadState("networkidle");
  await page.getByRole("heading", { level: 1, name: copy.projects.title, exact: true }).waitFor();
  await page.locator('[data-slot="years"] button[aria-pressed="true"]').waitFor();
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

test("header has no view switcher, active project renders in 2-column cover gallery, shelves are folded", async () => {
  expect(await page.getByRole("heading", { level: 1 }).textContent()).toBe(copy.projects.title);
  expect(await page.locator('[data-slot="viewsw"]').count()).toBe(0);
  expect(await page.getByRole("button", { name: copy.projects.addButton }).count()).toBe(1);
  // In focus is hidden when nothing is starred
  expect(await page.locator('[data-slot="pfocus-sec"]').count()).toBe(0);

  const card = page
    .locator('[data-slot="pfocus-card"][data-project-card]')
    .filter({ hasText: copy.seed.projects.garden });
  await card.waitFor();
  expect(await card.locator('[data-slot="pfocus-ctx"]').textContent()).toContain("1 of 2");

  // Frozen shelf is folded with a count
  const frozen = page
    .locator('[data-slot="pshelf"]')
    .filter({ hasText: copy.projects.sections.frozen });
  await frozen.waitFor();
  expect(await frozen.getAttribute("aria-expanded")).toBe("false");

  // Nothing wider than the screen: the page must not pan sideways (#499)
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBe(0);
}, 30_000);

test("starring a project moves it to In focus and unstarring hides the section (#567, #583)", async () => {
  const card = page
    .locator('[data-slot="pfocus-card"][data-project-card]')
    .filter({ hasText: copy.seed.projects.garden });
  await card.click();
  await page.waitForURL(/\/projects\/seed-project-garden/);
  // The address changes before the list with its own star buttons leaves the screen
  await page.locator("[data-project-screen]").waitFor();
  await page.locator('[data-slot="pfocus-star"]').first().waitFor({ state: "detached" });

  await page.getByRole("button", { name: copy.projects.screen.addToFocus, exact: true }).click();
  await page.waitForTimeout(300);

  await page.goto(BASE + "/projects");
  await page.waitForLoadState("networkidle");
  const focusCard = page
    .locator('[data-slot="pfocus-sec"] [data-slot="pfocus-card"]')
    .filter({ hasText: copy.seed.projects.garden });
  await focusCard.waitFor();
  expect(await page.locator('[data-slot="pfocus-sec"] h2').textContent()).toBe("In focus");

  // Unstar it again so seed state stays clean for subsequent tests
  await focusCard.click();
  await page.waitForURL(/\/projects\/seed-project-garden/);
  // The address changes before the list with its own star buttons leaves the screen
  await page.locator("[data-project-screen]").waitFor();
  await page.locator('[data-slot="pfocus-star"]').first().waitFor({ state: "detached" });
  await page
    .getByRole("button", { name: copy.projects.screen.removeFromFocus, exact: true })
    .click();
  await page.waitForTimeout(300);

  await page.goto(BASE + "/projects");
  await page.waitForLoadState("networkidle");
  expect(await page.locator('[data-slot="pfocus-sec"]').count()).toBe(0);
  await page
    .locator('[data-slot="pactive-sec"] [data-slot="pfocus-card"][data-project-card]')
    .filter({ hasText: copy.seed.projects.garden })
    .waitFor();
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
  const title = "Unplanned shelf";
  const db = postgres(process.env.DATABASE_URL ?? "", { max: 1, onnotice: () => {} });
  try {
    // A project without a next step waits for attention
    await db`insert into ursa.projects (id, title, year, "order") values (${id}, ${title}, ${currentYear()}, 99)`;
    await page.reload();
    await page.waitForLoadState("networkidle");
    const unplannedCard = page
      .locator('[data-slot="pfocus-card"][data-project-card]')
      .filter({ hasText: title });
    await unplannedCard.waitFor();

    await page.getByRole("button", { name: copy.projects.showSummary }).click();
    const awaiting = page.locator('button[data-slot="pd-row"][data-k="awaiting"]');
    await awaiting.click();
    expect(await awaiting.getAttribute("aria-pressed")).toBe("true");
    const unplannedRow = page
      .locator('[data-slot="prow"][data-project-card]')
      .filter({ hasText: title });
    await unplannedRow.waitFor();
    expect(await unplannedRow.locator('[data-slot="prow-note"]').textContent()).toBe(
      "No next step",
    );
    await page.locator('[data-slot="pnotice"] button').click();
    expect(await awaiting.getAttribute("aria-pressed")).toBe("false");
    await unplannedRow.waitFor({ state: "detached" });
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
  expect(await page.getByRole("button", { name: copy.projects.sheet.create }).isDisabled()).toBe(
    true,
  );
  await page.locator('[data-slot="pf-coverbtn"]').click();
  const picker = page.locator('[data-slot="hf-look"]');
  await picker.locator('[data-slot="hf-all-icons"]').click();
  expect(await picker.locator('[data-slot="hf-icons"] button').count()).toBeGreaterThanOrEqual(264);
  const luggage = picker.getByRole("button", {
    name: copy.projects.sheet.luggageIcon,
    exact: true,
  });
  await luggage.click();
  expect(await luggage.getAttribute("aria-pressed")).toBe("true");
  await page.getByRole("button", { name: copy.common.cancel }).click();
  await page
    .getByRole("heading", { level: 3, name: copy.projects.sheet.newTitle, exact: true })
    .waitFor({
      state: "hidden",
    });
}, 30_000);
