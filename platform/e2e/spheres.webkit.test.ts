// Spheres: the screen of a sphere, the menu with its moves and removal with "Undo", the form,
// Activity and the first run. All records are fictitious and removed afterwards.
// Run: bun run test:e2e (e2e/run.ts starts the app on the test database).
import { afterAll, beforeAll, expect, test } from "bun:test";
import postgres from "postgres";
import { type Browser, type Page, webkit } from "playwright";
import { addDays, today, weekday, weekStart } from "../src/lib/dates";
import { dayTitle } from "../src/lib/format";
import { currentYear } from "../src/lib/projects";
import { nextSphereColor } from "../src/lib/spheres";
import { copy } from "./support/copy";
import { signIn } from "./support/session";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const [A, B, C] = ["e2e-sph-a", "e2e-sph-b", "e2e-sph-c"];
const NAMES = {
  [A]: "Fictitious sphere A e2e",
  [B]: "Fictitious sphere B e2e",
  [C]: "Fictitious sphere C e2e",
};
const VISION = "Fictitious sphere vision e2e";
const OLD = "Fictitious prior-year project e2e";
const NEXT = "Fictitious next-year project e2e";
const CREATED = "Fictitious project from the sphere e2e";
const OWN = "Fictitious own area e2e";
const NEW_SPHERE = "Fictitious new sphere e2e";
const TASKS = ["e2e-sph-done", "e2e-sph-20", "e2e-sph-10", "e2e-sph-today"];
const cy = currentYear();

let browser: Browser;
let page: Page;
let db: postgres.Sql;
/** Spheres that were live before this file, and the first-run answer */
let seeded: string[] = [];
let setup = false;

const setSetup = (value: boolean) => db`insert into ursa.settings (id, spheres_setup)
  values ('main', ${value}) on conflict (id) do update set spheres_setup = ${value}`;

beforeAll(async () => {
  db = postgres(process.env.DATABASE_URL ?? "", { max: 1, onnotice: () => {} });
  seeded = (await db`select id from ursa.spheres where deleted_at is null`).map((r) => r.id);
  setup = !!(await db`select spheres_setup from ursa.settings where id = 'main'`)[0]?.spheres_setup;
  await db`insert into ursa.spheres (id, title, color, icon, "order")
    values (${A}, ${NAMES[A]!}, '#2FB8A6', 'leaf', 90),
           (${B}, ${NAMES[B]!}, '#8B6CF0', 'star', 91),
           (${C}, ${NAMES[C]!}, '#4CC38A', 'star', 92)`;
  await db`insert into ursa.projects (id, title, year, status, "order")
    values ('e2e-sph-old', ${OLD}, ${cy - 1}, 'active', 990),
           ('e2e-sph-next', ${NEXT}, ${cy + 1}, 'active', 991)`;
  await db`insert into ursa.project_spheres (project_id, sphere_id, position)
    values ('e2e-sph-old', ${A}, 0), ('e2e-sph-next', ${A}, 0)`;

  browser = await webkit.launch();
  page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await signIn(page);
});

afterAll(async () => {
  await page?.goto(BASE + "/menu").catch(() => {});
  await browser?.close();
  const mine = db`select id from ursa.spheres
    where id in ${db([A!, B!, C!])} or title in ${db([NEW_SPHERE, OWN])} or id not in ${db(seeded)}`;
  await db`delete from ursa.time_entries where task_id in ${db(TASKS)}`;
  await db`delete from ursa.task_spheres where task_id in ${db(TASKS)}`;
  await db`delete from ursa.tasks where id in ${db(TASKS)}`;
  await db`delete from ursa.project_spheres where sphere_id in (${mine})`;
  await db`delete from ursa.projects
    where id in ('e2e-sph-old', 'e2e-sph-next') or title = ${CREATED}`;
  // First run creates spheres with the titles of the classic areas: everything new goes
  await db`delete from ursa.spheres where id not in ${db(seeded)}`;
  await db`update ursa.spheres set deleted_at = null where id in ${db(seeded)}`;
  await setSetup(setup);
  await db.end();
});

async function open(path: string) {
  await page.goto(BASE + path);
  await page.waitForLoadState("networkidle");
}
const openList = async () => {
  await open("/spheres");
  await page.locator("[data-sphere-card]").first().waitFor();
};
const titles = () => page.locator("[data-sphere-card] b").allTextContents();
const card = (title: string) => page.locator("[data-sphere-card]").filter({ hasText: title });
const screen = () => page.locator('[data-sec-page="sphere"]');
const heading = (name: string) => screen().getByRole("heading", { level: 1, name, exact: true });
const menuOf = async (title: string) => {
  await card(title)
    .getByRole("button", { name: copy.spheres.list.actionsButton(title) })
    .click();
  await page.getByRole("dialog", { name: title }).waitFor();
};
const item = (name: string) => page.getByRole("button", { name, exact: true });
const saved = async () => {
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1500);
};

test("a card opens the sphere screen; its menu has no moves; Back returns to the list", async () => {
  await openList();
  await card(NAMES[A]!).locator('[data-slot="sphere-open"]').click();
  await heading(NAMES[A]!).waitFor();
  await item(copy.spheres.screen.more).click();
  const menu = page.getByRole("dialog", { name: NAMES[A]! });
  await menu.waitFor();
  expect(await menu.getByRole("button", { name: copy.spheres.list.moveUp }).count()).toBe(0);
  expect(await menu.getByRole("button", { name: copy.spheres.list.remove }).count()).toBe(1);
  await menu.getByRole("button", { name: copy.common.close }).click();
  await menu.waitFor({ state: "detached" });
  await item(copy.spheres.back).click();
  await page.waitForURL(BASE + "/spheres");
}, 45_000);

test("Move up and Move down swap neighbors and stop at the ends", async () => {
  await openList();
  const before = await titles();
  await menuOf(before[0]!);
  expect(await item(copy.spheres.list.moveUp).isDisabled()).toBe(true);
  await page.keyboard.press("Escape");
  await menuOf(before.at(-1)!);
  expect(await item(copy.spheres.list.moveDown).isDisabled()).toBe(true);
  await item(copy.spheres.list.moveUp).click();
  const moved = [...before.slice(0, -2), before.at(-1)!, before.at(-2)!];
  await page.getByRole("dialog").waitFor({ state: "detached" });
  expect(await titles()).toEqual(moved);
  await saved();
  await openList();
  expect(await titles()).toEqual(moved);
  await menuOf(before.at(-1)!);
  await item(copy.spheres.list.moveDown).click();
  await page.getByRole("dialog").waitFor({ state: "detached" });
  expect(await titles()).toEqual(before);
  await saved();
}, 60_000);

test("removal asks nothing; Undo returns the sphere to its place with its projects", async () => {
  await openList();
  const before = await titles();
  await menuOf(NAMES[A]!);
  await item(copy.spheres.list.remove).click();
  await card(NAMES[A]!).waitFor({ state: "detached" });
  expect(await page.getByRole("alertdialog").count()).toBe(0);
  await page.getByText(copy.spheres.list.removed(NAMES[A]!)).waitFor();
  await item(copy.spheres.list.undo).click();
  await page.getByText(copy.spheres.list.restored).waitFor();
  await card(NAMES[A]!).waitFor();
  expect(await titles()).toEqual(before);
  await saved();
  const links = await db`select 1 from ursa.project_spheres where sphere_id = ${A!}`;
  expect(links.length).toBe(2);

  // From the sphere screen the list opens, and the toast still works there
  await card(NAMES[B]!).locator('[data-slot="sphere-open"]').click();
  await heading(NAMES[B]!).waitFor();
  await item(copy.spheres.screen.more).click();
  await item(copy.spheres.list.remove).click();
  await page.waitForURL(BASE + "/spheres");
  await item(copy.spheres.list.undo).click();
  await card(NAMES[B]!).waitFor();
  await saved();
}, 60_000);

test("a new sphere takes the focus once and the first free color", async () => {
  await openList();
  const live = await db<{ id: string; color: string }[]>`
    select id, color, "order" from ursa.spheres where deleted_at is null order by "order"`;
  const want = nextSphereColor([...live]);
  await item(copy.spheres.addButton).click();
  const sheet = page.getByRole("dialog", { name: copy.spheres.sheet.newTitle });
  const name = sheet.getByLabel(copy.spheres.sheet.titleField, { exact: true });
  const context = sheet.getByLabel(copy.spheres.sheet.contextField, { exact: true });
  await name.and(page.locator(":focus")).waitFor();
  await context.click();
  await page.waitForTimeout(600);
  await page.keyboard.type("Fictitious context");
  expect(await context.inputValue()).toBe("Fictitious context");
  expect(await name.inputValue()).toBe("");
  await name.fill(NEW_SPHERE);
  await item(copy.forms.save).click();
  await sheet.waitFor({ state: "detached" });
  await card(NEW_SPHERE).waitFor();
  await saved();
  const [row] = await db`select color from ursa.spheres where title = ${NEW_SPHERE}`;
  expect(row!.color).toBe(want);
}, 60_000);

test("opened from the vision, the form stands in Vision", async () => {
  await openList();
  await card(NAMES[C]!).locator('[data-slot="sphere-open"]').click();
  await heading(NAMES[C]!).waitFor();
  await item(copy.spheres.screen.addVision).click();
  const vision = page.getByLabel(copy.spheres.sheet.visionLabel, { exact: true });
  await vision.and(page.locator(":focus")).waitFor();
  await page.keyboard.type(VISION);
  await item(copy.forms.save).click();
  await screen().locator('[data-slot="sph-vision"]').getByText(VISION).waitFor();
  await saved();
}, 45_000);

test("the chosen year goes to New project; Back from a project returns to the sphere", async () => {
  await openList();
  await card(NAMES[A]!).locator('[data-slot="sphere-open"]').click();
  await heading(NAMES[A]!).waitFor();
  const year = (y: number) => screen().locator(`[data-slot="years"] button[data-y="${y}"]`);
  await year(cy - 1).click();
  await screen().getByText(OLD, { exact: true }).click();
  await page.getByRole("heading", { level: 1, name: OLD, exact: true }).waitFor();
  await page.locator('[data-slot="pj-back"]').click();
  await heading(NAMES[A]!).waitFor();

  await year(cy + 1).click();
  await screen().getByText(NEXT, { exact: true }).waitFor();
  await item(copy.spheres.screen.newProject).click();
  await page.getByPlaceholder(copy.projects.sheet.titlePlaceholder).fill(CREATED);
  await item(copy.projects.sheet.create).click();
  await page.getByRole("heading", { level: 1, name: CREATED, exact: true }).waitFor();
  await saved();
  const [row] = await db`select p.year, ps.sphere_id from ursa.projects p
    join ursa.project_spheres ps on ps.project_id = p.id where p.title = ${CREATED}`;
  expect([row!.year, row!.sphere_id]).toEqual([cy + 1, A]);
}, 60_000);

test("Activity: active days of a week, arrows, a tap on a month and on a day", async () => {
  const mon = addDays(weekStart(today()), -7);
  const [d1, d2, d3] = [mon, addDays(mon, 1), addDays(mon, 2)];
  // One finished task, 20 logged minutes, 10 logged minutes: two active days
  await db`insert into ursa.tasks (id, title, status, date)
    values (${TASKS[0]!}, 'Fictitious done e2e', 'done', ${d1}),
           (${TASKS[1]!}, 'Fictitious minutes e2e', 'cancelled', null),
           (${TASKS[2]!}, 'Fictitious ten minutes e2e', 'cancelled', null)`;
  await db`insert into ursa.task_spheres (task_id, sphere_id)
    values (${TASKS[0]!}, ${C!}), (${TASKS[1]!}, ${C!}), (${TASKS[2]!}, ${C!})`;
  await db`insert into ursa.time_entries (task_id, day, minutes)
    values (${TASKS[1]!}, ${d2}, 20), (${TASKS[2]!}, ${d3}, 10)`;

  await openList();
  await card(NAMES[C]!).locator('[data-slot="sphere-open"]').click();
  await heading(NAMES[C]!).waitFor();
  await item(copy.spheres.screen.tabs.activity).click();
  const act = screen().locator('[data-slot="act"]');
  const number = act.locator('[data-slot="act-number"]');
  await act.getByText(copy.spheres.activity.noDays).waitFor();
  expect(await item(copy.spheres.activity.next).isDisabled()).toBe(true);

  await item(copy.spheres.activity.previous).click();
  await number.getByText(copy.spheres.activity.passed(7)).waitFor();
  expect(await number.locator("b").textContent()).toBe("2");
  expect(await act.locator(`[data-day="${d3}"]`).getAttribute("data-state")).toBe("off");

  await db`insert into ursa.tasks (id, title, status, date)
    values (${TASKS[3]!}, 'Fictitious today e2e', 'done', ${today()})`;
  await db`insert into ursa.task_spheres (task_id, sphere_id) values (${TASKS[3]!}, ${C!})`;
  await openList();
  await card(NAMES[C]!).locator('[data-slot="sphere-open"]').click();
  await item(copy.spheres.screen.tabs.activity).click();
  await number.getByText(copy.spheres.activity.passed(weekday(today()) + 1)).waitFor();
  expect(await number.locator("b").textContent()).toBe("1");

  const periods = act.getByRole("group", { name: copy.spheres.activity.periodGroup });
  await periods.getByRole("button", { name: copy.spheres.activity.periods.year }).click();
  await act.locator(`[data-month="${today().slice(0, 7)}"]`).click();
  await act.locator('[data-slot="act-month"]').waitFor();

  await periods.getByRole("button", { name: copy.spheres.activity.periods.week }).click();
  await item(copy.spheres.activity.previous).click();
  await act.locator(`[data-day="${d1}"]`).click();
  await page.waitForURL(BASE + "/");
  await page.getByRole("heading", { level: 1, name: dayTitle(d1, today()) }).waitFor();
  await page.waitForLoadState("networkidle");
}, 60_000);

test("first run: spheres are made in the order of the chips, an own area once", async () => {
  await db`update ursa.spheres set deleted_at = now() where deleted_at is null`;
  await setSetup(false);
  await open("/spheres");
  await page.getByRole("heading", { name: copy.spheres.firstRun.heading }).waitFor();
  expect(await item(copy.spheres.firstRun.choose).isDisabled()).toBe(true);
  const chips = page.locator('[data-slot="fr-chips"] button');
  const picked = [await chips.nth(1).innerText(), await chips.nth(3).innerText()];
  await chips.nth(3).click();
  await chips.nth(1).click();
  const own = page.getByLabel(copy.spheres.firstRun.ownField, { exact: true });
  for (let i = 0; i < 2; i++) {
    await own.fill(OWN);
    await item(copy.spheres.firstRun.add).click();
  }
  await item(copy.spheres.firstRun.start(3)).click();
  await card(OWN).waitFor();
  expect(await titles()).toEqual([...picked, OWN]);
  await saved();
}, 60_000);

test("Skip for now and the last removal leave the quiet state", async () => {
  await db`update ursa.spheres set deleted_at = now() where deleted_at is null`;
  await setSetup(false);
  await open("/spheres");
  await item(copy.spheres.firstRun.skip).click();
  await page.getByRole("heading", { name: copy.spheres.firstRun.quiet }).waitFor();
  await saved();
  await open("/spheres");
  await page.getByRole("heading", { name: copy.spheres.firstRun.quiet }).waitFor();
  await item(copy.spheres.firstRun.chooseSpheres).click();
  await page.getByRole("heading", { name: copy.spheres.firstRun.heading }).waitFor();

  await db`update ursa.spheres set deleted_at = null where id = ${A!}`;
  await openList();
  await menuOf(NAMES[A]!);
  await item(copy.spheres.list.remove).click();
  await page.getByRole("heading", { name: copy.spheres.firstRun.quiet }).waitFor();
  await item(copy.spheres.list.undo).click();
  await card(NAMES[A]!).waitFor();
  await saved();
}, 60_000);
