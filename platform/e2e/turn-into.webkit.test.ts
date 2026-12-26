// #694: a task, a habit and a day note turn into each other. WebKit, iPhone 390×844.
import { afterAll, beforeAll, expect, test } from "bun:test";
import type { Page } from "playwright";
import postgres from "postgres";
import { copy } from "./support/copy";
import {
  type AppSession,
  closeInbox,
  habitForm,
  newNote,
  newTask,
  openApp,
  saveTask,
  sheetSettled,
  signIn,
  taskForm,
} from "./support/session";

const STAMP = Date.now().toString(36);
const NAME = `Dummy stretching ${STAMP}`;
const DETAILS = "dummy details";
const { kinds } = copy;

let app: AppSession;
let page: Page;

beforeAll(async () => {
  app = await openApp({
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
    waitForSelector: '[data-slot="parts"]',
  });
  page = app.page;
}, 60_000);

// The files run in any order: a habit in the archive or a task of today left here fails the others
afterAll(async () => {
  await app?.close();
  const db = postgres(process.env.DATABASE_URL ?? "", { max: 1, onnotice: () => {} });
  const tasks = db`select id from ursa.tasks where title = ${NAME}`;
  const habits = db`select id from ursa.habits where title = ${NAME}`;
  await db`delete from ursa.time_entries where task_id in (${tasks})`;
  await db`delete from ursa.task_spheres where task_id in (${tasks})`;
  await db`delete from ursa.tasks where title = ${NAME}`;
  await db`delete from ursa.habit_marks where habit_id in (${habits})`;
  await db`delete from ursa.habit_spheres where habit_id in (${habits})`;
  await db`delete from ursa.habits where title = ${NAME}`;
  await db`delete from ursa.day_logs where text like ${`${NAME}%`}`;
  await db.end();
});

const noteForm = () => page.locator('[data-slot="daylog-ed"]');
const kind = () => page.locator('[data-slot="kind"]');
const sheetClosed = () => page.locator('[data-slot="sheet"]').waitFor({ state: "detached" });
const taskRow = () => page.locator('[data-slot="twrap"]').filter({ hasText: NAME });
const noteRow = () => page.locator('[data-slot="daylog"]').filter({ hasText: NAME });
const press = (name: string) => page.getByRole("button", { name, exact: true }).tap();

async function turnTo(name: string) {
  await kind().tap();
  await page.getByRole("menuitemradio", { name, exact: true }).tap();
  await page.getByRole("menu").waitFor({ state: "detached" });
}
async function save() {
  await press(copy.common.save);
  await sheetClosed();
  await page.waitForLoadState("networkidle");
}
async function openTask() {
  await taskRow().getByRole("button", { name: NAME, exact: true }).tap();
  await taskForm(page).waitFor();
  await sheetSettled(taskForm(page));
}

test("a new entry has no switch", async () => {
  await newNote(page);
  expect(await kind().count()).toBe(0);
  await press(copy.common.cancel);
  await sheetClosed();
}, 45_000);

test("Cancel after a change of the kind leaves the task; choosing Task again brings its form", async () => {
  await newTask(page, NAME);
  await taskForm(page).getByLabel(copy.taskSheet.noteField, { exact: true }).fill(DETAILS);
  await taskForm(page).getByRole("button", { name: copy.taskSheet.when.today, exact: true }).tap();
  await saveTask(page);
  await closeInbox(page);
  await openTask();
  await turnTo(kinds.habit);
  await habitForm(page).waitFor();
  expect(await habitForm(page).getByRole("textbox").first().inputValue()).toBe(NAME);
  await page.getByText(kinds.losesText).waitFor();
  await turnTo(kinds.task);
  const details = taskForm(page).getByLabel(copy.taskSheet.noteField, { exact: true });
  expect(await details.inputValue()).toBe(DETAILS);
  await turnTo(kinds.note);
  expect(await noteForm().locator("textarea").inputValue()).toBe(`${NAME}\n${DETAILS}`);
  await press(copy.common.cancel);
  await sheetClosed();
  expect(await taskRow().count()).toBe(1);
  expect(await noteRow().count()).toBe(0);
}, 60_000);

test("task → note, Undo brings the task back", async () => {
  await openTask();
  await turnTo(kinds.note);
  await save();
  await page.getByText(kinds.turned(kinds.task, kinds.note), { exact: true }).waitFor();
  await noteRow().waitFor();
  expect(await taskRow().count()).toBe(0);
  await press(kinds.undo);
  await page.getByText(kinds.restored, { exact: true }).waitFor();
  await taskRow().waitFor();
  await noteRow().waitFor({ state: "detached" });
}, 60_000);

test("a running timer keeps the kind", async () => {
  await page.getByRole("button", { name: copy.timer.startButton(NAME), exact: true }).tap();
  await openTask();
  await kind().tap();
  const other = page.getByRole("menuitemradio", { disabled: true });
  await other.first().waitFor();
  expect(await other.count()).toBe(3);
  await page.keyboard.press("Escape");
  await page.getByRole("menu").waitFor({ state: "detached" });
  await press(copy.common.cancel);
  await sheetClosed();
  await page.getByRole("button", { name: copy.timer.stopAndSave, exact: true }).tap();
  await page.getByText(copy.timer.tooShortToast, { exact: true }).waitFor();
}, 60_000);

test("task → habit → task → note → task", async () => {
  await openTask();
  await turnTo(kinds.habit);
  await press(copy.common.save);
  await sheetClosed();
  const habit = page.locator('[data-slot="parts"]').getByText(NAME, { exact: true });
  await habit.waitFor();
  await page.waitForLoadState("networkidle");

  await signIn(page, { waitForPath: "/habits" });
  const row = page.locator('[data-slot="habit-row"]').filter({ hasText: NAME });
  await row.locator('[data-slot="habit-more"]').tap();
  await page.getByRole("menuitem").first().tap();
  await habitForm(page).waitFor();
  await sheetSettled(habitForm(page));
  await turnTo(kinds.task);
  await taskForm(page).getByText(copy.taskSheet.todayHeadingPattern).waitFor();
  await save();

  await signIn(page, { waitForPath: "/" });
  await taskRow().waitFor();
  expect(await page.getByText(NAME, { exact: true }).count()).toBe(1);
  await openTask();
  await turnTo(kinds.note);
  await save();
  await noteRow().tap();
  await noteForm().waitFor();
  await sheetSettled(noteForm());
  await turnTo(kinds.task);
  await save();
  await taskRow().waitFor();
  expect(await noteRow().count()).toBe(0);
  expect(app.errors).toEqual([]);
}, 90_000);
