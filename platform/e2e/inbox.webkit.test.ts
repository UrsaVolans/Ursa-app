// P5.7 / #195, #655: Inbox at iPhone 390 width: a row opens in place and is sent to today, finished
// or edited.
import { afterAll, beforeAll, expect, test } from "bun:test";
import type { Page } from "playwright";
import { addDays, today } from "../src/lib/dates";
import { copy } from "./support/copy";
import {
  type AppSession,
  closeInbox,
  inboxRow,
  openApp,
  openInbox,
  pickDate,
  quickTask,
  saveTask,
  taskForm,
} from "./support/session";

const STAMP = Date.now().toString(36);
const FIRST = `Dummy catch one ${STAMP}`;
const SECOND = `Dummy catch two ${STAMP}`;

let app: AppSession;
let page: Page;

const inbox = () => page.getByRole("dialog", { name: copy.inbox.title });
const foot = () => inbox().locator('[data-slot="ib-foot"]');
const act = (title: string, name: string) =>
  inboxRow(page, title).getByRole("button", { name, exact: true });
const openRow = (title: string) => inboxRow(page, title).locator('[data-slot="ib-title"]').click();

beforeAll(async () => {
  app = await openApp({ hasTouch: true, isMobile: true, waitForSelector: '[data-slot="parts"]' });
  page = app.page;
  await quickTask(page, FIRST);
  await quickTask(page, SECOND);
}, 60_000);

afterAll(async () => {
  await app?.close();
});

test("today's catch stands first and folds; the newest is on top", async () => {
  await openInbox(page);
  const added = inbox().getByRole("button", { name: copy.inbox.addedPattern });
  expect(await added.getAttribute("aria-expanded")).toBe("true");
  const titles = await inbox().locator('[data-slot="ib-title"] > span').allTextContents();
  expect(titles.indexOf(SECOND)).toBeLessThan(titles.indexOf(FIRST));
  // Seed: a task without a date or spheres
  await inbox().getByText(copy.seed.tasks.ideaLamp).waitFor();

  await added.click();
  await inboxRow(page, FIRST).waitFor({ state: "detached" });
  expect(await added.textContent()).toMatch(copy.inbox.showPattern);
  await added.click();
  await inboxRow(page, FIRST).waitFor();
}, 45_000);

test("one row is open at a time, with three actions", async () => {
  await openRow(FIRST);
  for (const name of [copy.inbox.toToday, copy.inbox.done, copy.inbox.edit]) {
    await act(FIRST, name).waitFor();
  }
  await openRow(SECOND);
  await act(SECOND, copy.inbox.edit).waitFor();
  await act(FIRST, copy.inbox.edit).waitFor({ state: "detached" });
}, 30_000);

test("+ Today keeps a task without a sphere in the list, with its date, and counts it", async () => {
  await act(SECOND, copy.inbox.toToday).click();
  await foot().getByText(copy.inbox.addedToToday(1)).waitFor();
  const row = inboxRow(page, SECOND);
  await row.locator("em").waitFor();
  expect(await row.locator("em").textContent()).toBe(copy.inbox.dateToday);
  // Already in today: the action is off
  await openRow(SECOND);
  expect(await act(SECOND, copy.inbox.toToday).isDisabled()).toBe(true);
}, 30_000);

test("Done takes the row away; Undo brings it back", async () => {
  await openRow(FIRST);
  await act(FIRST, copy.inbox.done).click();
  await inboxRow(page, FIRST).waitFor({ state: "detached" });
  await foot().getByText(copy.inbox.completed).waitFor();
  await foot().getByRole("button", { name: copy.inbox.undo, exact: true }).click();
  await inboxRow(page, FIRST).waitFor();
  expect(await foot().getByText(copy.inbox.completed).count()).toBe(0);
}, 30_000);

test("Edit opens the task over Inbox; Save and Delete return to it (#517)", async () => {
  await openRow(FIRST);
  await act(FIRST, copy.inbox.edit).click();
  await taskForm(page).waitFor();
  await pickDate(page, addDays(today(), 3));
  await taskForm(page).getByRole("button", { name: copy.common.cancel, exact: true }).click();
  await taskForm(page).waitFor({ state: "detached" });
  expect(await inboxRow(page, FIRST).locator("em").count()).toBe(0);

  await act(FIRST, copy.inbox.edit).click();
  await taskForm(page).getByLabel(copy.taskSheet.noteField, { exact: true }).fill("Dummy detail");
  await saveTask(page);
  expect(await inbox().isVisible()).toBe(true);

  await act(FIRST, copy.inbox.edit).click();
  await taskForm(page).getByRole("button", { name: copy.common.more, exact: true }).click();
  await page.getByRole("menuitem", { name: copy.common.delete, exact: true }).click();
  await page.getByRole("menuitem", { name: copy.taskSheet.menu.deleteTask, exact: true }).click();
  await taskForm(page).waitFor({ state: "detached" });
  await inboxRow(page, FIRST).waitFor({ state: "detached" });
  expect(await inbox().isVisible()).toBe(true);
}, 60_000);

test("the footer leads to Today; every opening starts anew", async () => {
  await inbox().getByRole("button", { name: copy.inbox.viewToday, exact: true }).click();
  await page.locator('[data-slot="sheet"]').waitFor({ state: "detached" });
  await page.locator('[data-slot="parts"]').getByText(SECOND).waitFor();
  await openInbox(page);
  expect(await foot().locator("p").textContent()).toBe("");
  expect(await inbox().locator('[data-slot="ib-row"][data-open]').count()).toBe(0);
  await closeInbox(page);
  expect(app.errors).toEqual([]);
}, 45_000);
