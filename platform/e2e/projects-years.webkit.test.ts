// Multi-year projects, stages in New project, and gallery ordering (#617).
// WebKit, iPhone 390×844; own fictitious records are removed at the end.
import { afterAll, beforeAll, expect, test } from "bun:test";
import postgres from "postgres";
import { currentYear } from "../src/lib/projects";
import { copy } from "./support/copy";
import { type AppSession, E2E_URL, newTask, openApp } from "./support/session";

const CY = currentYear();
const STAMP = Date.now().toString(36);
const CONTINUED = { id: `e2e-years-${STAMP}`, title: `Dummy orchard ${STAMP}` };
const CREATED = `Dummy greenhouse ${STAMP}`;

let app: AppSession;
const db = postgres(process.env.DATABASE_URL ?? "", { max: 1, onnotice: () => {} });

const row = async (title: string) =>
  (
    await db`select id, year, years, focus_years, "order" from ursa.projects where title = ${title}`
  )[0];

async function until<T>(read: () => Promise<T>, ok: (value: T) => boolean): Promise<T> {
  const end = Date.now() + 10_000;
  for (;;) {
    const value = await read();
    if (ok(value) || Date.now() > end) return value;
    await Bun.sleep(100);
  }
}

async function goProjects() {
  // Let the answer to the last save arrive: WebKit reports requests aborted by navigation as page errors
  await app.page.waitForTimeout(300);
  await app.page.goto(E2E_URL + "/projects");
  await app.page.waitForLoadState("networkidle");
}

beforeAll(async () => {
  await db`insert into ursa.projects (id, title, year, years, focus_years, starred, "order")
    values (${CONTINUED.id}, ${CONTINUED.title}, ${CY - 1}, ${[CY - 1, CY]}, ${[CY - 1]}, true, 98)`;
  app = await openApp();
}, 60_000);

afterAll(async () => {
  await app?.close();
  const ids = (await db`select id from ursa.projects where title like ${"%" + STAMP}`).map(
    (r) => r.id,
  );
  await db`delete from ursa.tasks where title like ${"%" + STAMP}`;
  await db`delete from ursa.milestones where project_id in ${db(ids)}`;
  await db`delete from ursa.projects where id in ${db(ids)}`;
  await db.end();
});

test("a continued project is offered in the task sheet of its later year", async () => {
  const project = (await newTask(app.page, `Dummy task ${STAMP}`)).getByRole("region", {
    name: copy.taskSheet.project,
    exact: true,
  });
  const all = project.getByRole("button", { name: copy.taskSheet.allPattern });
  if (await all.count()) await all.click();
  await project.getByRole("button", { name: CONTINUED.title, exact: true }).waitFor();
  // The day carry-over may still be saving: leave the page only after it
  await app.page.waitForTimeout(1000);
}, 30_000);

test("settings move only the latest year; the project screen toggles this year's Focus", async () => {
  const { page } = app;
  await page.goto(`${E2E_URL}/projects/${CONTINUED.id}`);
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: copy.projects.screen.addToFocus, exact: true }).click();
  const starred = await until(
    () => row(CONTINUED.title),
    (r) => r?.focus_years?.length === 2,
  );
  expect(starred?.focus_years).toEqual([CY - 1, CY]);

  await page.getByRole("button", { name: copy.common.more, exact: true }).click();
  await page.getByRole("menuitem", { name: copy.projects.screen.projectSettings }).click();
  await page.getByText(copy.projects.sheet.alsoIn(String(CY - 1))).waitFor();
  await page.getByRole("button", { name: copy.projects.settings.year(CY), exact: true }).click();
  await page
    .getByRole("group", { name: copy.projects.settings.yearList })
    .getByRole("button", { name: String(CY + 1), exact: true })
    .click();
  await page.getByRole("button", { name: copy.common.save, exact: true }).click();
  const moved = await until(
    () => row(CONTINUED.title),
    (r) => r?.years?.includes(CY + 1),
  );
  expect(moved?.years).toEqual([CY - 1, CY + 1]);
  expect(moved?.focus_years).toEqual([CY - 1, CY + 1]);
}, 30_000);

test("New project: stages typed under + Add stages become the Path", async () => {
  const { page } = app;
  await goProjects();
  await page.getByRole("button", { name: copy.projects.addButton }).click();
  const name = page.getByPlaceholder(copy.projects.sheet.titlePlaceholder);
  // The form gives the name the focus once, shortly after it opens
  await page.waitForFunction(
    (label) => document.activeElement?.getAttribute("placeholder") === label,
    copy.projects.sheet.titlePlaceholder,
  );
  await name.fill(CREATED);
  await page.getByRole("button", { name: copy.projects.sheet.addStages }).click();
  const stage = page.getByRole("textbox", { name: copy.projects.sheet.stageName });
  // Typed at the speed of a person: the focus stays in the field of the stage
  await stage.pressSequentially("Dummy frame", { delay: 80 });
  expect(await stage.inputValue()).toBe("Dummy frame");
  expect(await name.inputValue()).toBe(CREATED);
  await stage.press("Enter");
  await stage.fill("Dummy glass"); // Not added explicitly: saved all the same
  await page.getByRole("button", { name: copy.projects.sheet.create, exact: true }).click();
  await page.getByRole("heading", { level: 1, name: CREATED, exact: true }).waitFor();
  const stages = await until(
    () => db`select m.title from ursa.milestones m join ursa.projects p on p.id = m.project_id
      where p.title = ${CREATED} order by m."order"`,
    (rows) => rows.length === 2,
  );
  expect(stages.map((s) => s.title)).toEqual(["Dummy frame", "Dummy glass"]);
  // The new project opens with its first stage as current
  const current = await until(
    () => db`select m.title from ursa.projects p join ursa.milestones m on m.id = p.current_stage_id
      where p.title = ${CREATED}`,
    (rows) => rows.length === 1,
  );
  expect(current[0]?.title).toBe("Dummy frame");
}, 30_000);

test("long press drags a gallery card to another place, and the order is saved", async () => {
  const { page } = app;
  await goProjects();
  const cards = page.locator('[data-slot="pactive-sec"] [data-slot="pfocus-wrap"]');
  const card = cards.filter({ hasText: CREATED });
  await card.scrollIntoViewIfNeeded();
  const from = (await card.boundingBox())!;
  const to = (await cards.first().boundingBox())!;
  await page.mouse.move(from.x + 40, from.y + 40);
  await page.mouse.down();
  await page.locator('[data-slot="pfocus-wrap"].is-drag').waitFor();
  await page.mouse.move(to.x + 40, to.y + 40, { steps: 8 });
  await page.waitForTimeout(100);
  await page.mouse.up();
  const first = await until(
    () => cards.first().textContent(),
    (text) => !!text?.includes(CREATED),
  );
  expect(first).toContain(CREATED);
  // Every moved project is saved on its own: reload only when the whole order has arrived
  await until(
    async () =>
      db`select title, "order" from ursa.projects where deleted_at is null order by "order"`,
    (rows) => rows.every((r, i) => r.order === i + 1),
  );
  await page.waitForTimeout(300);
  await page.reload();
  await cards.first().filter({ hasText: CREATED }).waitFor();
  expect(app.errors).toEqual([]);
}, 30_000);
