// "Project status", "Project settings" and "Continue into": the rules that are easy to lose.
// WebKit, iPhone 390×844; own fictitious records are removed at the end.
import { afterAll, beforeAll, expect, test } from "bun:test";
import postgres from "postgres";
import { currentYear } from "../src/lib/projects";
import { copy } from "./support/copy";
import { type AppSession, E2E_URL, openApp } from "./support/session";

const CY = currentYear();
const STAMP = Date.now().toString(36);
const KEPT = { id: `e2e-sheets-a-${STAMP}`, title: `Dummy pantry ${STAMP}` };
const THERE = { id: `e2e-sheets-b-${STAMP}`, title: `Dummy porch ${STAMP}` };
const STAGE = `e2e-sheets-s-${STAMP}`;
const LINK = { url: "https://example.com/pantry", title: "Fictitious pantry link" };
const NOTE = "obsidian://open?file=Fictitious";

let app: AppSession;
const db = postgres(process.env.DATABASE_URL ?? "", { max: 1, onnotice: () => {} });

const row = async (id: string) =>
  (
    await db`select title, status, closed_at, years, focus_years, links, obsidian_note,
      current_stage_id from ursa.projects where id = ${id}`
  )[0];

async function until<T>(read: () => Promise<T>, ok: (value: T) => boolean): Promise<T> {
  const end = Date.now() + 10_000;
  for (;;) {
    const value = await read();
    if (ok(value) || Date.now() > end) return value;
    await Bun.sleep(100);
  }
}

const sheet = () => app.page.locator('[data-slot="sheet"][data-state="open"]');
const gone = () => app.page.locator('[data-slot="sheet"]').waitFor({ state: "detached" });
const toast = (text: string) => app.page.getByText(text, { exact: true });
const undo = () =>
  app.page.getByRole("button", { name: copy.projects.status.undo, exact: true }).click();

async function menu(item: string) {
  await app.page.getByRole("button", { name: copy.common.more, exact: true }).click();
  await app.page.getByRole("menuitem", { name: item, exact: true }).click();
  await sheet().waitFor();
}

beforeAll(async () => {
  await db`insert into ursa.projects (id, title, year, years, "order", links, obsidian_note)
    values (${KEPT.id}, ${KEPT.title}, ${CY}, ${[CY]}, 96, ${db.json([LINK])}, ${NOTE})`;
  await db`insert into ursa.projects (id, title, year, years, "order")
    values (${THERE.id}, ${THERE.title}, ${CY}, ${[CY, CY + 1]}, 97)`;
  await db`insert into ursa.milestones (id, project_id, title, "order")
    values (${STAGE}, ${KEPT.id}, ${"Dummy shelf stage"}, 1)`;
  await db`update ursa.projects set current_stage_id = ${STAGE} where id = ${KEPT.id}`;
  app = await openApp();
}, 60_000);

afterAll(async () => {
  await app?.close();
  const ids = [KEPT.id, THERE.id];
  await db`update ursa.projects set current_stage_id = null where id in ${db(ids)}`;
  await db`delete from ursa.milestones where project_id in ${db(ids)}`;
  await db`delete from ursa.projects where id in ${db(ids)}`;
  await db.end();
});

test("status: the current one only closes; another is saved, with Undo", async () => {
  const { page } = app;
  await page.goto(`${E2E_URL}/projects/${KEPT.id}`);
  await page.waitForLoadState("networkidle");
  await menu(copy.projects.screen.projectStatus);
  await sheet().locator('[data-status="active"]').click();
  await gone();
  expect((await row(KEPT.id))?.status).toBe("active");

  await menu(copy.projects.screen.projectStatus);
  await sheet().locator('[data-status="done"]').click();
  await toast(copy.projects.status.marked(KEPT.title, copy.projects.statuses.done)).waitFor();
  await until(
    () => row(KEPT.id),
    (r) => r?.status === "done",
  );
  await undo();
  const back = await until(
    () => row(KEPT.id),
    (r) => r?.status === "active",
  );
  expect(back?.closed_at).toBeNull();
}, 30_000);

test("settings: Save needs a name and keeps links, stages and the note", async () => {
  const { page } = app;
  await menu(copy.projects.screen.projectSettings);
  const name = sheet().getByPlaceholder(copy.projects.sheet.titlePlaceholder);
  const save = sheet().getByRole("button", { name: copy.common.save, exact: true });
  await name.fill("  ");
  expect(await save.isDisabled()).toBe(true);
  await name.fill(`${KEPT.title} renamed`);
  await save.click();
  await gone();
  const saved = await until(
    () => row(KEPT.id),
    (r) => r?.title.endsWith("renamed"),
  );
  expect(saved?.links).toEqual([LINK]);
  expect(saved?.obsidian_note).toBe(NOTE);
  expect(saved?.current_stage_id).toBe(STAGE);
  await page.waitForTimeout(300);
}, 30_000);

test("continue into: what is on the board cannot be chosen; Undo takes it back", async () => {
  const { page } = app;
  const boards = copy.projects.boards;
  await page.goto(E2E_URL + "/projects");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: String(CY + 1), exact: true }).click();
  await page.getByRole("button", { name: boards.continueLink, exact: true }).click();

  const taken = sheet().getByRole("checkbox", { name: new RegExp(THERE.title) });
  expect(await taken.isDisabled()).toBe(true);
  expect(await taken.textContent()).toContain(boards.already(CY + 1));
  expect(await sheet().getByRole("button", { name: boards.select }).isDisabled()).toBe(true);
  await sheet()
    .getByRole("checkbox", { name: new RegExp(KEPT.title) })
    .click();
  await sheet()
    .getByRole("button", { name: boards.apply(1, CY + 1) })
    .click();
  await toast(boards.added(1, CY + 1)).waitFor();
  const added = await until(
    () => row(KEPT.id),
    (r) => r?.years?.length === 2,
  );
  expect(added?.years).toEqual([CY, CY + 1]);
  expect(added?.focus_years ?? []).toEqual([]);
  await undo();
  const back = await until(
    () => row(KEPT.id),
    (r) => r?.years?.length === 1,
  );
  expect(back?.years).toEqual([CY]);
}, 30_000);

test("a deleted project leaves its screen for the list", async () => {
  const { page } = app;
  await page.locator(`[data-project-card][data-id="${THERE.id}"]`).click();
  await page.waitForURL(`${E2E_URL}/projects/${THERE.id}`);
  await menu(copy.projects.screen.projectSettings);
  const remove = page.getByRole("button", { name: copy.projects.sheet.deleteProject, exact: true });
  await remove.click();
  await page.locator('[data-slot="sheet"]').nth(1).waitFor();
  await remove.last().click();
  await page.waitForURL(E2E_URL + "/projects");
  const left = await until(
    async () => (await db`select deleted_at from ursa.projects where id = ${THERE.id}`)[0],
    (r) => r?.deleted_at !== null,
  );
  expect(left?.deleted_at).not.toBeNull();
}, 30_000);
