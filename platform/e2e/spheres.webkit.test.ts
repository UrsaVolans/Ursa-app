// P5.2.1 (#218): mouse click opens sphere screen (#5), long press + drag reorders.
// Sphere screen (#5): header, ‹ › to adjacent spheres, edit in "…", vision, activity, projects by year.
// Run: bun run test:e2e (e2e/run.ts starts the app on the test database).
import { afterAll, beforeAll, expect, test } from "bun:test";
import postgres from "postgres";
import { type Browser, type Page, webkit } from "playwright";
import { addDays, diffDays, today, weekStart } from "../src/lib/dates";
import { currentYear } from "../src/lib/projects";
import { activityRange, activityText } from "../src/lib/sphere-activity";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";
/** Slightly longer than HOLD_MS (420) in use-long-press-reorder */
const HOLD_MS = 500;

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
  await page.goto(BASE + "/");
  await page.waitForLoadState("networkidle");
  if (page.url().endsWith("/login")) {
    await page.getByPlaceholder("Пароль").fill(PASSWORD);
    await page.getByRole("button", { name: "Войти" }).click();
    await page.waitForURL(BASE + "/");
    await page.waitForLoadState("networkidle");
  }
  await page.goto(BASE + "/spheres");
  await page.waitForLoadState("networkidle");
  await page.getByRole("heading", { level: 1, name: "Сферы", exact: true }).waitFor();
  await page.locator("[data-sphere-card]").first().waitFor();
}

test("mouse click on sphere card opens its screen, edit in …", async () => {
  await loginAndOpenSpheres();

  // Explicitly mouse: short click, without long press
  const card = page.locator("[data-sphere-card]").filter({ hasText: "Карьера" }).first();
  const box = await card.boundingBox();
  expect(box).toBeTruthy();
  await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);

  // Sphere screen (#5): title, muted "included" text, glowing icon
  await page.waitForURL(/\/spheres\/[^/]+$/);
  const screen = page.locator("[data-sphere-screen]");
  await screen.getByRole("heading", { level: 1, name: "Карьера", exact: true }).waitFor();
  expect(await screen.locator('[data-slot="sphinc"]').textContent()).toBe(
    "работа, поиск работы, учёба для работы",
  );
  expect(await screen.locator('[data-slot="glow"]').count()).toBe(1);

  // "…" — "Сфера" sheet with this sphere's title
  await screen.getByRole("button", { name: "Настройки сферы" }).click();
  await page.getByRole("heading", { level: 3, name: "Сфера", exact: true }).waitFor();
  expect(await page.locator('input[value="Карьера"]').count()).toBe(1);
  await page.getByRole("button", { name: "Закрыть" }).click();
  await page.getByRole("heading", { level: 3, name: "Сфера", exact: true }).waitFor({
    state: "hidden",
  });

  // "Назад" — back to list
  await screen.getByRole("link", { name: "Назад" }).click();
  await page.waitForURL(BASE + "/spheres");
  await page.getByRole("heading", { level: 1, name: "Сферы", exact: true }).waitFor();
}, 45_000);

test("mouse long press and drag reorder spheres and persist", async () => {
  await loginAndOpenSpheres();

  const titlesBefore = await page.locator("[data-sphere-card] b").allTextContents();
  expect(titlesBefore.length).toBeGreaterThanOrEqual(2);
  expect(titlesBefore[0]).toBe("Семья и друзья");
  expect(titlesBefore[1]).toBe("Партнёр");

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
    () => {
      const titles = [...document.querySelectorAll("[data-sphere-card] b")].map(
        (el) => el.textContent,
      );
      return titles[0] === "Партнёр" && titles[1] === "Семья и друзья";
    },
    undefined,
    { timeout: 8000 },
  );

  // Queued save across all spheres must reach server before reload
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1500);
  await page.reload();
  await page.waitForLoadState("networkidle");
  await page.locator("[data-sphere-card]").first().waitFor();

  const titlesAfter = await page.locator("[data-sphere-card] b").allTextContents();
  expect(titlesAfter[0]).toBe("Партнёр");
  expect(titlesAfter[1]).toBe("Семья и друзья");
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

  await screen.getByRole("button", { name: /^Следующая сфера/ }).click();
  await screen.getByRole("heading", { level: 1, name: titles[2], exact: true }).waitFor();
  await screen.getByRole("button", { name: /^Предыдущая сфера/ }).click();
  await screen.getByRole("heading", { level: 1, name: titles[1], exact: true }).waitFor();
  await screen.getByRole("button", { name: /^Предыдущая сфера/ }).click();
  await screen.getByRole("heading", { level: 1, name: titles[0], exact: true }).waitFor();
  expect(await title().textContent()).toBe(titles[0]);
  // First sphere has no "‹": button hidden (its space stays reserved)
  expect(await screen.getByRole("button", { name: /^Предыдущая сфера/ }).count()).toBe(0);

  // Stepping does not stack history: "Назад" returns straight to list
  await screen.getByRole("link", { name: "Назад" }).click();
  await page.waitForURL(BASE + "/spheres");
  await page.locator("[data-sphere-card]").first().waitFor();
}, 45_000);

test("sphere vision: Add vision → sheet → text on screen", async () => {
  const VISION = "Выдуманное видение сферы e2e";
  await loginAndOpenSpheres();
  await page.locator("[data-sphere-card]").filter({ hasText: "Финансы" }).locator("button").click();
  await page.waitForURL(/\/spheres\/[^/]+$/);
  const screen = page.locator("[data-sphere-screen]");
  await screen.getByRole("heading", { level: 1, name: "Финансы", exact: true }).waitFor();

  await screen.getByRole("button", { name: "Добавить видение" }).click();
  await page.getByRole("heading", { level: 3, name: "Сфера", exact: true }).waitFor();
  const vision = page.getByLabel("Видение", { exact: true });
  await vision.fill(VISION);
  expect(
    await vision.evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
  ).toBeGreaterThanOrEqual(16);
  const saveDone = page.waitForResponse(
    (r) => r.url().includes("_serverFn") && r.request().method() === "POST" && r.ok(),
  );
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await page.getByRole("heading", { level: 3, name: "Сфера", exact: true }).waitFor({
    state: "hidden",
  });
  await screen.locator('[data-slot="pjvision"]').getByText(VISION, { exact: true }).waitFor();
  expect(await screen.getByRole("button", { name: "Добавить видение" }).count()).toBe(0);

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
  try {
    await db`insert into ursa.spheres (id, title, color, icon, "order")
      values (${SPHERE}, 'Выдуманная сфера активности e2e', '#2FB8A6', 'star', 99)`;
    // Completed task on Monday; two canceled tasks have minutes only (20 and 10)
    await db`insert into ursa.tasks (id, title, status, date)
      values (${tasks[0]!}, 'Выдуманное дело e2e', 'done', ${d1}),
             (${tasks[1]!}, 'Выдуманные минуты e2e', 'cancelled', null),
             (${tasks[2]!}, 'Выдуманные десять минут e2e', 'cancelled', null)`;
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
      () =>
        document.querySelector('[data-slot="sphnum"]')?.getAttribute("aria-label") ===
        "2 из 7 дней",
    );
    expect(await num.textContent()).toBe("2 из 7 дней");

    // Bars: active days are Monday and Tuesday; Tuesday bar is taller than Wednesday
    const bar = (d: string) => act.locator(`[data-slot="actbars"] [data-day="${d}"]`);
    expect(await act.locator('[data-slot="actbars"] [data-day]').count()).toBe(7);
    expect(await bar(d1).getAttribute("data-active")).toBe("");
    expect(await bar(d2).getAttribute("data-active")).toBe("");
    expect(await bar(d3).getAttribute("data-active")).toBeNull();
    const h = (d: string) => bar(d).evaluate((el) => el.getBoundingClientRect().height);
    expect(await h(d2)).toBeGreaterThan(await h(d3));

    // Temporary view switcher: line and heat map
    const views = act.getByRole("group", { name: "Вид графика" });
    await views.getByRole("button", { name: "Линия", exact: true }).click();
    await act.locator('[data-slot="actline"] polyline').waitFor({ state: "attached" });
    expect(await act.locator('[data-slot="actline"] [data-active]').count()).toBe(2);
    await views.getByRole("button", { name: "Карта", exact: true }).click();
    await act.locator('[data-slot="actmap"]').waitFor();
    expect(await act.locator('[data-slot="actmap"] [data-active]').count()).toBe(2);

    // Month and year: "N из M" across days in period
    const periods = act.getByRole("group", { name: "Период активности" });
    for (const [label, period] of [
      ["Месяц", "month"],
      ["Год", "year"],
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
  const BOTH = "Выдуманный проект двух сфер e2e";
  const OLD = "Выдуманный прошлогодний проект e2e";
  const FROM_PLUS = "Выдуманный проект из плюса e2e";
  try {
    await db`insert into ursa.spheres (id, title, color, icon, "order")
      values (${A}, 'Выдуманная сфера А e2e', '#2FB8A6', 'star', 97),
             (${B}, 'Выдуманная сфера Б e2e', '#8B6CF0', 'star', 98)`;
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
    await sec.getByRole("button", { name: "Текущий год" }).click();
    await card(BOTH).waitFor();

    // "Добавить проект": sphere A is preselected in sheet; new project appears on sphere A screen
    await sec.getByRole("button", { name: "Добавить проект" }).click();
    await page.getByRole("heading", { level: 3, name: "Новый проект", exact: true }).waitFor();
    const chipA = page.locator('[data-slot="chip"]', { hasText: "Выдуманная сфера А e2e" });
    expect(await chipA.getAttribute("aria-pressed")).toBe("true");
    expect(
      await page
        .locator('[data-slot="chip"]', { hasText: "Выдуманная сфера Б e2e" })
        .getAttribute("aria-pressed"),
    ).toBe("false");
    await page.getByPlaceholder("Название проекта").fill(FROM_PLUS);
    const saveDone = page.waitForResponse(
      (r) => r.url().includes("_serverFn") && r.request().method() === "POST" && r.ok(),
    );
    await page.getByRole("button", { name: "Сохранить" }).click();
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
    // Leave sphere screen: live UI may still be writing project_spheres after "Сохранить".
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
