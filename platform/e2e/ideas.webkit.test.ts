// #625: Idea catcher. WebKit, iPhone 390×844. Fictitious ideas.
import { afterAll, beforeAll, expect, test } from "bun:test";
import type { Page } from "playwright";
import postgres from "postgres";
import { addDays, today } from "../src/lib/dates";
import { dayMonth, dayMonthYear } from "../src/lib/format";
import { copy } from "./support/copy";
import { type AppSession, E2E_URL, openApp, sheetSettled, taskForm } from "./support/session";

const db = postgres(process.env.DATABASE_URL ?? "", { max: 1, onnotice: () => {} });
const now = today();
const OLD = addDays(now, -70);
const OLD_TITLE = "Dummy map of every lake";
const LONG = "Dummy reading corner";
const REST = "Lamp and a low shelf";
const GIFT = "Dummy gift: a pottery class";
const SECOND = "Dummy second";
let app: AppSession;
let page: Page;

const clear = async () => {
  await db`delete from ursa.ideas`;
  await db`delete from ursa.day_logs where text = ${SECOND}`;
  await db`delete from ursa.project_spheres where project_id in
    (select id from ursa.projects where title = ${GIFT})`;
  await db`delete from ursa.projects where title = ${GIFT}`;
  // Only the tasks these tests make: other files have fictitious tasks of the same first word
  await db`delete from ursa.tasks where title = ${LONG}`;
};
beforeAll(async () => {
  await clear();
  await db`insert into ursa.ideas (id, day, text) values
    ('id-old', ${OLD}, ${`${OLD_TITLE}\nOne colour for each`}),
    ('id-long', ${addDays(now, -1)}, ${`${LONG}\n${REST}`}),
    ('id-gift', ${addDays(now, -2)}, ${GIFT})`;
  app = await openApp({
    waitForPath: "/menu",
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  });
  page = app.page;
}, 60_000);
afterAll(async () => {
  await app?.close();
  await clear();
  await db.end();
});

const { ideas } = copy;
const press = (name: string | RegExp) =>
  page
    .getByRole("button", { name, exact: typeof name === "string" })
    .first()
    .tap();
const again = () => page.locator("[data-remember]");
const titles = () =>
  page
    .locator('[data-slot="notes-day"]:not([data-remember]) [data-idea-text] > b')
    .allTextContents();
const row = (title: string) => page.locator('[data-slot="ib-title"]').filter({ hasText: title });
const form = () => page.locator('[data-slot="idea-ed"]');
const closed = () => page.locator('[data-slot="sheet"]').waitFor({ state: "detached" });
const open = async () => {
  await page.goto(E2E_URL + "/ideas");
  await page.waitForLoadState("networkidle");
  await page.getByRole("heading", { level: 1, name: ideas.title }).waitFor();
};
const openIdea = async (title: string) => {
  await row(title).tap();
  await form().waitFor();
  await sheetSettled(form());
};
const waitTitles = async (want: string[]) => {
  for (let i = 0; i < 40 && (await titles()).join() !== want.join(); i++)
    await page.waitForTimeout(100);
  expect(await titles()).toEqual(want);
};

test("Menu opens the list; one old idea stands apart, Keep returns it to its month", async () => {
  await page.goto(E2E_URL + "/menu");
  await page.waitForLoadState("networkidle");
  await page.getByRole("link", { name: ideas.title }).tap();
  await page.waitForURL(E2E_URL + "/ideas");
  await again().getByText(OLD_TITLE).waitFor();
  const caught = OLD.slice(0, 4) === now.slice(0, 4) ? dayMonth(OLD) : dayMonthYear(OLD);
  expect(await again().locator("time").textContent()).toBe(caught);
  const recent = [LONG, GIFT];
  await waitTitles(recent);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

  await press(ideas.keep);
  await again().waitFor({ state: "detached" });
  await waitTitles([...recent, OLD_TITLE]);
  await page.waitForLoadState("networkidle");
  await open();
  expect(await again().count()).toBe(0);
}, 45_000);

test("a tap shows the whole idea; Save keeps a change, Cancel drops it", async () => {
  const field = () => form().getByLabel(ideas.text, { exact: true });
  await openIdea(LONG);
  expect(await field().inputValue()).toBe(`${LONG}\n${REST}`);
  await field().fill("Dummy dropped text");
  await press(copy.common.cancel);
  await closed();
  await openIdea(LONG);
  await field().fill(`${LONG}\n${REST}\nand a chair`);
  await press(copy.common.save);
  await closed();
  await row(`${REST} and a chair`).waitFor();
}, 45_000);

test("→ Task saves the text on the screen to Inbox; Undo returns the idea; Grown leads to it", async () => {
  await openIdea(LONG);
  await form().getByLabel(ideas.text, { exact: true }).fill(`${LONG}\nMeasure the wall`);
  await form().getByRole("button", { name: ideas.toTask, exact: true }).tap();
  await closed();
  await page.getByText(copy.quickAdd.savedTask).waitFor();
  await press(ideas.grown(1));
  const [task] = await db`select title, note, date from ursa.tasks where title = ${LONG}`;
  expect(task).toMatchObject({ title: LONG, note: "Measure the wall", date: null });
  await press(copy.inbox.undo);
  await page.getByText(copy.kinds.restored).waitFor();
  await row(LONG).waitFor();
  expect(await page.getByRole("button", { name: /^Grown/ }).count()).toBe(0);

  await openIdea(LONG);
  await form().getByRole("button", { name: ideas.toTask, exact: true }).tap();
  await closed();
  await press(ideas.grown(1));
  await page.locator("[data-grown] button").tap();
  await taskForm(page).waitFor();
  await press(copy.common.cancel);
  await closed();

  // The task was deleted: the row still leads to the idea
  await db`update ursa.tasks set deleted_at = now() where title = ${LONG}`;
  await open();
  await press(ideas.grown(1));
  await page.locator("[data-grown] button").tap();
  await form().waitFor();
  await sheetSettled(form());
  await press(copy.common.cancel);
  await closed();
}, 60_000);

test("→ Project fills in New project; Cancel leaves the idea, Create moves it to Grown", async () => {
  const project = page.getByRole("dialog").filter({ hasText: copy.projects.sheet.newTitle });
  const name = () => project.getByPlaceholder(copy.projects.sheet.titlePlaceholder);
  const onProject = async () => {
    await page.waitForURL(/\/projects\/.+/);
    await page.locator(`[data-slot="pj-cover"]`).waitFor();
    await page.waitForLoadState("networkidle");
  };
  await openIdea(GIFT);
  await form().getByRole("button", { name: ideas.toProject, exact: true }).tap();
  await name().waitFor();
  expect(await name().inputValue()).toBe(GIFT);
  await press(copy.common.cancel);
  await closed();
  await openIdea(GIFT);
  await form().getByRole("button", { name: ideas.toProject, exact: true }).tap();
  await name().waitFor();
  await press("Create");
  await onProject();
  await closed();
  await open();
  await press(ideas.grown(2));
  await page.getByText(ideas.leadsToProject, { exact: true }).tap();
  await onProject();
}, 60_000);

test("+ saves one idea per line, the first on top; the search finds them", async () => {
  await open();
  await press(copy.nav.quickAddButton);
  await page.getByLabel(copy.quickAdd.text, { exact: true }).fill("Dummy first\nDummy second");
  await page.getByRole("switch", { name: copy.quickAdd.split }).tap();
  await press(copy.quickAdd.saveIdeasPattern(2));
  await page.getByText(copy.quickAdd.savedIdeas(2)).waitFor();
  await closed();
  await waitTitles(["Dummy first", "Dummy second", OLD_TITLE]);

  await page.getByRole("link", { name: copy.search.title, exact: true }).tap();
  await page.getByRole("searchbox", { name: copy.search.title }).fill("second dummy");
  await page.locator('[data-slot="search-part"][data-kind="ideas"] button').tap();
  await form().waitFor();
  await sheetSettled(form());
  await press(copy.common.cancel);
  await closed();
}, 60_000);

test("an idea turns into a note and a note into an idea", async () => {
  await open();
  const kind = async (from: string, to: string) => {
    await page.locator('[data-slot="kind"]').tap();
    await page.getByRole("menuitemradio", { name: to, exact: true }).tap();
    await page.getByRole("menu").waitFor({ state: "detached" });
    await press(copy.common.save);
    await closed();
    await page.getByText(copy.kinds.turned(from, to)).waitFor();
  };
  await openIdea(SECOND);
  await kind(copy.kinds.idea, copy.kinds.note);
  await press(ideas.grown(3));
  await page.locator("[data-grown]").filter({ hasText: SECOND }).locator("button").tap();
  const note = page.locator('[data-slot="daylog-ed"]');
  await note.waitFor();
  await sheetSettled(note);
  await kind(copy.kinds.note, copy.kinds.idea);
  await waitTitles(["Dummy second", "Dummy first", OLD_TITLE]);
}, 60_000);

test("Delete has Undo; without ideas the screen invites to catch one", async () => {
  await openIdea("Dummy first");
  await press(ideas.deleteButton);
  await closed();
  await page.getByText(ideas.deleted).waitFor();
  await waitTitles(["Dummy second", OLD_TITLE]);
  await press(copy.inbox.undo);
  await waitTitles(["Dummy first", "Dummy second", OLD_TITLE]);
  await page.waitForLoadState("networkidle");
  await db`delete from ursa.ideas`;
  await open();
  await page.getByText(ideas.empty, { exact: true }).waitFor();
  expect(app.errors).toEqual([]);
}, 45_000);
