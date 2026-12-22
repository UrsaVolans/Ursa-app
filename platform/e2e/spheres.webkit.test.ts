// P5.2.1 (#218): mouse click opens sphere screen (#5), long press + drag reorders.
// Sphere screen (#5): header, ‹ › to adjacent spheres, edit in "…", vision, activity, projects by year.
// Run: bun run test:e2e (e2e/run.ts starts the app on the test database).
import { afterAll, beforeAll, expect, test } from "bun:test";
import postgres from "postgres";
import { type Browser, type Page, webkit } from "playwright";
import { addDays, diffDays, today, weekStart } from "../src/lib/dates";
import { currentYear } from "../src/lib/projects";
import { activityRange, activityText } from "../src/lib/sphere-activity";
import { copy } from "./support/copy";
import { signIn } from "./support/session";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
/** Slightly longer than HOLD_MS (420) in use-long-press-reorder */
const HOLD_MS = 500;
const VISION = "Fictitious sphere vision e2e";
const SPHERE_ACTIVITY_TITLE = "Fictitious sphere activity e2e";
const TASK_DONE = "Fictitious activity task e2e";
const TASK_20MIN = "Fictitious activity minutes e2e";
const TASK_10MIN = "Fictitious activity ten minutes e2e";
const SPHERE_A_TITLE = "Fictitious sphere A e2e";
const SPHERE_B_TITLE = "Fictitious sphere B e2e";
const BOTH = "Fictitious two-sphere project e2e";
const OLD = "Fictitious prior-year project e2e";
const FROM_PLUS = "Fictitious project from plus e2e";

let browser: Browser;
let page: Page;

beforeAll(async () => {
  browser = await webkit.launch();
  page = await browser.newPage({ viewport: { width: 390, height: 844 } });
});

afterAll(async () => {
  await browser?.close();
});

async function loginAndOpenSpheres() {
  await signIn(page);
  await page.goto(BASE + "/spheres");
  await page.waitForLoadState("networkidle");
  await page.getByRole("heading", { level: 1, name: copy.spheres.title, exact: true }).waitFor();
  await page.locator("[data-sphere-card]").first().waitFor();
}

test("mouse click on sphere card opens its screen, edit in …", async () => {
  await loginAndOpenSpheres();

  // Explicitly mouse: short click, without long press
  const card = page
    .locator("[data-sphere-card]")
    .filter({ hasText: copy.seed.spheres.career })
    .first();
  const box = await card.boundingBox();
  expect(box).toBeTruthy();
  await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);

  // Sphere screen (#5): title, muted "included" text, glowing icon
  await page.waitForURL(/\/spheres\/[^/]+$/);
  const screen = page.locator("[data-sphere-screen]");
  await screen
    .getByRole("heading", { level: 1, name: copy.seed.spheres.career, exact: true })
    .waitFor();
  expect(await screen.locator('[data-slot="sphinc"]').textContent()).toBe(
    copy.seed.spheres.careerIncludes,
  );
  expect(await screen.locator('[data-slot="glow"]').count()).toBe(1);

  // More menu opens the sphere edit sheet with this sphere's title
  await screen.getByRole("button", { name: copy.spheres.screen.settingsButton }).click();
  await page
    .getByRole("heading", { level: 3, name: copy.spheres.sheet.title, exact: true })
    .waitFor();
  expect(await page.locator(`input[value="${copy.seed.spheres.career}"]`).count()).toBe(1);
  await page.getByRole("button", { name: copy.common.close }).click();
  await page
    .getByRole("heading", { level: 3, name: copy.spheres.sheet.title, exact: true })
    .waitFor({
      state: "hidden",
    });

  // Back link — back to list
  await screen.getByRole("link", { name: copy.spheres.back }).click();
  await page.waitForURL(BASE + "/spheres");
  await page.getByRole("heading", { level: 1, name: copy.spheres.title, exact: true }).waitFor();
}, 45_000);

test("mouse long press and drag reorder spheres and persist", async () => {
  await loginAndOpenSpheres();

  const titlesBefore = await page.locator("[data-sphere-card] b").allTextContents();
  expect(titlesBefore.length).toBeGreaterThanOrEqual(2);
  expect(titlesBefore[0]).toBe(copy.seed.spheres.family);
  expect(titlesBefore[1]).toBe(copy.seed.spheres.partner);

  const first = page.locator("[data-sphere-card]").nth(0);
  const second = page.locator("[data-sphere-card]").nth(1);
  const a = await first.boundingBox();
  const b = await second.boundingBox();
  expect(a && b).toBeTruthy();

  const x = a!.x + a!.width / 2;
  const y0 = a!.y + a!.height / 2;
  const y1 = b!.y + b!.height / 2;

  await page.mouse.move(x, y0);
  await page.mouse.down();
  await page.waitForTimeout(HOLD_MS);
  // Wait for drag class — otherwise movement could have canceled the timer
  await page.waitForFunction(
    () => document.querySelector("[data-sphere-card].is-drag") != null,
    undefined,
    { timeout: 3000 },
  );
  // Slow steps: fast move({ steps }) in WebKit after setPointerCapture often fails to move the card
  for (let i = 1; i <= 8; i++) {
    await page.mouse.move(x, y0 + ((y1 - y0) * i) / 8);
    await page.waitForTimeout(30);
  }
  // Wait for the rAF frame in useLongPressReorder that shifts the neighbor card and updates drag.to —
  // otherwise mouse.up() on slow WebKit cancels rAF before the new position is computed (#386)
  await page.waitForFunction(
    () => {
      const shifted = document.querySelectorAll<HTMLElement>("[data-sphere-card].is-shifting");
      return [...shifted].some((el) => el.style.transform !== "");
    },
    undefined,
    { timeout: 3000 },
  );
  await page.mouse.up();

  // Order in DOM after drop and optimistic save
  await page.waitForFunction(
    ({ partner, family }) => {
      const titles = [...document.querySelectorAll("[data-sphere-card] b")].map(
        (el) => el.textContent,
      );
      return titles[0] === partner && titles[1] === family;
    },
    { partner: copy.seed.spheres.partner, family: copy.seed.spheres.family },
    { timeout: 8000 },
  );

  // Queued save across all spheres must reach server before reload
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1500);
  await page.reload();
  await page.waitForLoadState("networkidle");
  await page.locator("[data-sphere-card]").first().waitFor();

  const titlesAfter = await page.locator("[data-sphere-card] b").allTextContents();
  expect(titlesAfter[0]).toBe(copy.seed.spheres.partner);
  expect(titlesAfter[1]).toBe(copy.seed.spheres.family);
}, 60_000);

test("‹ › on sphere screen step through spheres in order, Back returns straight to list", async () => {
  await loginAndOpenSpheres();
  const titles = await page.locator("[data-sphere-card] b").allTextContents();
  expect(titles.length).toBeGreaterThanOrEqual(3);

  const screen = page.locator("[data-sphere-screen]");
  const title = () => screen.getByRole("heading", { level: 1 });
  await page.locator("[data-sphere-card]").nth(1).locator("button").first().click();
  await page.waitForURL(/\/spheres\/[^/]+$/);
  await screen.getByRole("heading", { level: 1, name: titles[1], exact: true }).waitFor();

  await screen.getByRole("button", { name: copy.spheres.screen.nextSpherePattern }).click();
  await screen.getByRole("heading", { level: 1, name: titles[2], exact: true }).waitFor();
  await screen.getByRole("button", { name: copy.spheres.screen.prevSpherePattern }).click();
  await screen.getByRole("heading", { level: 1, name: titles[1], exact: true }).waitFor();
  await screen.getByRole("button", { name: copy.spheres.screen.prevSpherePattern }).click();
  await screen.getByRole("heading", { level: 1, name: titles[0], exact: true }).waitFor();
  expect(await title().textContent()).toBe(titles[0]);
  // First sphere has no "‹": button hidden (its space stays reserved)
  expect(
    await screen.getByRole("button", { name: copy.spheres.screen.prevSpherePattern }).count(),
  ).toBe(0);

  // Stepping does not stack history: back returns straight to list
  await screen.getByRole("link", { name: copy.spheres.back }).click();
  await page.waitForURL(BASE + "/spheres");
  await page.locator("[data-sphere-card]").first().waitFor();
}, 45_000);

test("sphere vision: Add vision → sheet → text on screen", async () => {
  await loginAndOpenSpheres();
  await page
    .locator("[data-sphere-card]")
    .filter({ hasText: copy.seed.spheres.finance })
    .locator("button")
    .first()
    .click();
  await page.waitForURL(/\/spheres\/[^/]+$/);
  const screen = page.locator("[data-sphere-screen]");
  await screen
    .getByRole("heading", { level: 1, name: copy.seed.spheres.finance, exact: true })
    .waitFor();

  await screen.getByRole("button", { name: copy.spheres.screen.addVision }).click();
  await page
    .getByRole("heading", { level: 3, name: copy.spheres.sheet.title, exact: true })
    .waitFor();
  const vision = page.getByLabel(copy.spheres.sheet.visionLabel, { exact: true });
  await vision.fill(VISION);
  expect(
    await vision.evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
  ).toBeGreaterThanOrEqual(16);
  const saveDone = page.waitForResponse(
    (r) => r.url().includes("_serverFn") && r.request().method() === "POST" && r.ok(),
  );
  await page.getByRole("button", { name: copy.forms.save, exact: true }).click();
  await page
    .getByRole("heading", { level: 3, name: copy.spheres.sheet.title, exact: true })
    .waitFor({
      state: "hidden",
    });
  await screen.locator('[data-slot="pjvision"]').getByText(VISION, { exact: true }).waitFor();
  expect(await screen.getByRole("button", { name: copy.spheres.screen.addVision }).count()).toBe(0);

  // Wait for the save to reach the server so reload does not abort the request
  await saveDone;
  await page.waitForLoadState("networkidle");

  // Persists after reload
  await page.reload();
  await page.waitForLoadState("networkidle");
  await screen.locator('[data-slot="pjvision"]').getByText(VISION, { exact: true }).waitFor();
}, 45_000);

test("sphere activity: day with task and day with 15+ min are active, 10 min without task is not", async () => {
  // Fictitious sphere and tasks for this week — directly in test DB (e2e/run.ts provides DATABASE_URL),
  // cleaned up at end of test so other tests are unaffected.
  const db = postgres(process.env.DATABASE_URL ?? "", { max: 1, onnotice: () => {} });
  const SPHERE = "e2e-sphere-activity";
  const tasks = ["e2e-act-done", "e2e-act-20", "e2e-act-10"];
  const mon = weekStart(today());
  const [d1, d2, d3] = [mon, addDays(mon, 1), addDays(mon, 2)];
  const weekSummary = activityText(2, 7);
  try {
    await db`insert into ursa.spheres (id, title, color, icon, "order")
      values (${SPHERE}, ${SPHERE_ACTIVITY_TITLE}, '#2FB8A6', 'star', 99)`;
    // Completed task on Monday; two canceled tasks have minutes only (20 and 10)
    await db`insert into ursa.tasks (id, title, status, date)
      values (${tasks[0]!}, ${TASK_DONE}, 'done', ${d1}),
             (${tasks[1]!}, ${TASK_20MIN}, 'cancelled', null),
             (${tasks[2]!}, ${TASK_10MIN}, 'cancelled', null)`;
    await db`insert into ursa.task_spheres (task_id, sphere_id)
      values (${tasks[0]!}, ${SPHERE}), (${tasks[1]!}, ${SPHERE}), (${tasks[2]!}, ${SPHERE})`;
    await db`insert into ursa.time_entries (task_id, day, minutes)
      values (${tasks[1]!}, ${d2}, 20), (${tasks[2]!}, ${d3}, 10)`;

    await loginAndOpenSpheres();
    await page.goto(BASE + "/spheres/" + SPHERE);
    await page.waitForLoadState("networkidle");
    const screen = page.locator("[data-sphere-screen]");
    const act = screen.locator('[data-slot="sphact"]');
    await act.waitFor();
    const num = act.locator('[data-slot="sphnum"]');
    await page.waitForFunction(
      (want) => document.querySelector('[data-slot="sphnum"]')?.getAttribute("aria-label") === want,
      weekSummary,
    );
    expect(await num.textContent()).toBe(weekSummary);

    // Bars: active days are Monday and Tuesday; Tuesday bar is taller than Wednesday
    const bar = (d: string) => act.locator(`[data-slot="actbars"] [data-day="${d}"]`);
    expect(await act.locator('[data-slot="actbars"] [data-day]').count()).toBe(7);
    expect(await bar(d1).getAttribute("data-active")).toBe("");
    expect(await bar(d2).getAttribute("data-active")).toBe("");
    expect(await bar(d3).getAttribute("data-active")).toBeNull();
    const h = (d: string) => bar(d).evaluate((el) => el.getBoundingClientRect().height);
    expect(await h(d2)).toBeGreaterThan(await h(d3));

    // Temporary view switcher: line and heat map
    const views = act.getByRole("group", { name: copy.spheres.activity.chartViewGroup });
    await views
      .getByRole("button", { name: copy.spheres.activity.views.line, exact: true })
      .click();
    await act.locator('[data-slot="actline"] polyline').waitFor({ state: "attached" });
    expect(await act.locator('[data-slot="actline"] [data-active]').count()).toBe(2);
    await views.getByRole("button", { name: copy.spheres.activity.views.map, exact: true }).click();
    await act.locator('[data-slot="actmap"]').waitFor();
    expect(await act.locator('[data-slot="actmap"] [data-active]').count()).toBe(2);

    // Month and year: active-day count across days in period
    const periods = act.getByRole("group", { name: copy.spheres.activity.periodGroup });
    for (const [label, period] of [
      [copy.spheres.activity.periods.month, "month"],
      [copy.spheres.activity.periods.year, "year"],
    ] as const) {
      await periods.getByRole("button", { name: label, exact: true }).click();
      const r = activityRange(period, today());
      const total = diffDays(r.from, r.to) + 1;
      const active = [d1, d2].filter((d) => d >= r.from && d <= r.to).length;
      await page.waitForFunction(
        (want) =>
          document.querySelector('[data-slot="sphnum"]')?.getAttribute("aria-label") === want,
        activityText(active, total),
      );
    }
  } finally {
    await db`delete from ursa.time_entries where task_id in ${db(tasks)}`;
    await db`delete from ursa.task_spheres where task_id in ${db(tasks)}`;
    await db`delete from ursa.tasks where id in ${db(tasks)}`;
    await db`delete from ursa.spheres where id = ${SPHERE}`;
    await db.end();
  }
}, 60_000);

test("sphere projects: by year, shared project appears in both, Add project preselects sphere", async () => {
  const db = postgres(process.env.DATABASE_URL ?? "", { max: 1, onnotice: () => {} });
  const [A, B] = ["e2e-sphere-proj-a", "e2e-sphere-proj-b"];
  const cy = currentYear();
  try {
    await db`insert into ursa.spheres (id, title, color, icon, "order")
      values (${A}, ${SPHERE_A_TITLE}, '#2FB8A6', 'star', 97),
             (${B}, ${SPHERE_B_TITLE}, '#8B6CF0', 'star', 98)`;
    await db`insert into ursa.projects (id, title, year, status, "order")
      values ('e2e-proj-both', ${BOTH}, ${cy}, 'active', 990),
             ('e2e-proj-old', ${OLD}, ${cy - 1}, 'active', 991)`;
    await db`insert into ursa.project_spheres (project_id, sphere_id, position)
      values ('e2e-proj-both', ${A}, 0), ('e2e-proj-both', ${B}, 1), ('e2e-proj-old', ${A}, 0)`;

    await loginAndOpenSpheres();
    const cards = page.locator('[data-sphere-screen] [data-sec="projects"] [data-project-card]');
    const card = (title: string) => cards.filter({ hasText: title });

    // Sphere B: shared project is visible here too; last year's (only in A) is absent
    await page.goto(BASE + "/spheres/" + B);
    await page.waitForLoadState("networkidle");
    await card(BOTH).waitFor();
    expect(await cards.count()).toBe(1);

    // Sphere A: shared project in this year; last year's on the year strip
    await page.goto(BASE + "/spheres/" + A);
    await page.waitForLoadState("networkidle");
    await card(BOTH).waitFor();
    expect(await card(OLD).count()).toBe(0);
    const sec = page.locator('[data-sec="projects"]');
    await sec.locator(`[data-slot="yrs"] button[data-y="${cy - 1}"]`).click();
    await card(OLD).waitFor();
    expect(await card(BOTH).count()).toBe(0);
    await sec.getByRole("button", { name: copy.projects.currentYearButton }).click();
    await card(BOTH).waitFor();

    // Add project: sphere A is preselected in sheet; new project appears on sphere A screen
    await sec.getByRole("button", { name: copy.projects.addButton }).click();
    await page
      .getByRole("heading", { level: 3, name: copy.projects.sheet.newTitle, exact: true })
      .waitFor();
    const chipA = page.locator('[data-slot="chip"]', { hasText: SPHERE_A_TITLE });
    expect(await chipA.getAttribute("aria-pressed")).toBe("true");
    expect(
      await page
        .locator('[data-slot="chip"]', { hasText: SPHERE_B_TITLE })
        .getAttribute("aria-pressed"),
    ).toBe("false");
    await page.getByPlaceholder(copy.projects.sheet.titlePlaceholder).fill(FROM_PLUS);
    const saveDone = page.waitForResponse(
      (r) => r.url().includes("_serverFn") && r.request().method() === "POST" && r.ok(),
    );
    await page.getByRole("button", { name: copy.forms.save }).click();
    await card(FROM_PLUS).waitFor();
    await saveDone;
    await page.waitForLoadState("networkidle");

    const saved = await db<{ sphere_id: string }[]>`select ps.sphere_id from ursa.project_spheres ps
      join ursa.projects p on p.id = ps.project_id where p.title = ${FROM_PLUS}`;
    expect(saved.map((r) => r.sphere_id)).toEqual([A]);

    // New project is absent from sphere B
    await page.goto(BASE + "/spheres/" + B);
    await page.waitForLoadState("networkidle");
    await card(BOTH).waitFor();
    expect(await card(FROM_PLUS).count()).toBe(0);
  } finally {
    // Leave sphere screen: live UI may still be writing project_spheres after save.
    // Otherwise deleting the sphere hits FK if the link arrived after selecting by project_id (#369).
    try {
      await page.goto(BASE + "/spheres");
      await page.waitForLoadState("networkidle");
    } catch {
      // page already closed or server stopped — DB cleanup is still needed
    }
    // First links by sphere (catches UI project and late write), then projects and spheres.
    await db`delete from ursa.project_spheres where sphere_id in ${db([A, B])}`;
    await db`delete from ursa.projects
      where id in ('e2e-proj-both', 'e2e-proj-old') or title = ${FROM_PLUS}`;
    await db`delete from ursa.project_spheres where sphere_id in ${db([A, B])}`;
    await db`delete from ursa.spheres where id in ${db([A, B])}`;
    await db.end();
  }
}, 60_000);
