// #494, #655: Quick-add round button beside the bottom bar. WebKit, iPhone 390 width.
// One field; the button decides: a task goes to Inbox, a note to today's day notes.
import { afterAll, beforeAll, expect, test } from "bun:test";
import type { Page } from "playwright";
import { copy } from "./support/copy";
import { type AppSession, closeInbox, inboxRow, openApp, openInbox } from "./support/session";

const STAMP = Date.now().toString(36);
const QUICK_TASK = `Fictitious quick task ${STAMP}`;
const QUICK_TASK_NOTE = "second line goes to the description";
const LINES = [`Fictitious line one ${STAMP}`, `Fictitious line two ${STAMP}`];
const QUICK_NOTE = "Fictitious quick note";

let app: AppSession;
let page: Page;

beforeAll(async () => {
  app = await openApp();
  page = app.page;
}, 60_000);

afterAll(async () => {
  await app?.close();
});

const sheet = () => page.getByRole("dialog", { name: copy.quickAdd.title });
const field = () => sheet().getByLabel(copy.quickAdd.text, { exact: true });
const task = () => sheet().getByRole("button", { name: copy.quickAdd.saveTaskPattern });
const note = () => sheet().getByRole("button", { name: copy.quickAdd.saveNotePattern });
const split = () => sheet().getByRole("switch", { name: copy.quickAdd.split });

async function openSheet() {
  await page.getByRole("button", { name: copy.nav.quickAddButton, exact: true }).click();
  await sheet().waitFor();
}
const gone = () => page.locator('[data-slot="sheet"]').waitFor({ state: "detached" });

test("round button is square, fits the screen, and opens one empty field", async () => {
  const r = await page.evaluate(() => {
    const b = document.querySelector('[data-slot="quick-launch"]')!.getBoundingClientRect();
    return { left: b.left, right: b.right, width: b.width, height: b.height };
  });
  expect(Math.abs(r.width - r.height)).toBeLessThan(1);
  expect(r.left).toBeGreaterThanOrEqual(0);
  expect(r.right).toBeLessThanOrEqual(390);

  await openSheet();
  expect(
    await field().evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
  ).toBeGreaterThanOrEqual(16);
  expect(await task().isDisabled()).toBe(true);
  expect(await note().isDisabled()).toBe(true);
  expect(await split().count()).toBe(0);
}, 30_000);

test("closing keeps the text; the first line becomes the title of a task in Inbox", async () => {
  const text = `${QUICK_TASK}\n${QUICK_TASK_NOTE}`;
  await field().fill(text);
  await page.keyboard.press("Escape");
  await gone();
  await openSheet();
  expect(await field().inputValue()).toBe(text);

  await task().click();
  await page.getByText(copy.quickAdd.savedTask).waitFor();
  await gone();
  await openInbox(page);
  await inboxRow(page, QUICK_TASK).waitFor();
  expect(await inboxRow(page, QUICK_TASK_NOTE).count()).toBe(0);
  await closeInbox(page);
}, 30_000);

test("the switch makes one task of every line", async () => {
  await openSheet();
  expect(await field().inputValue()).toBe("");
  await field().fill(LINES.join("\n\n"));
  expect(await split().getAttribute("aria-checked")).toBe("false");
  await split().click();
  await sheet()
    .getByRole("button", { name: copy.quickAdd.saveTasksPattern(2) })
    .click();
  await page.getByText(copy.quickAdd.savedTasks(2)).waitFor();
  await gone();
  await openInbox(page);
  for (const line of LINES) await inboxRow(page, line).waitFor();
  await closeInbox(page);
}, 30_000);

test("note goes to today's day notes", async () => {
  await openSheet();
  await field().fill(QUICK_NOTE);
  await note().click();
  await page.getByText(copy.quickAdd.savedNote).waitFor();
  await gone();

  // Clean up: day-logs tests expect today without notes, and test files run in random order.
  const noteRow = page.locator('[data-slot="daylog"]').filter({ hasText: QUICK_NOTE });
  await noteRow.first().click();
  const ed = page.locator('[data-slot="daylog-ed"]');
  await ed.waitFor();
  await ed.evaluate((el) =>
    Promise.all((el.closest('[data-slot="sheet"]')?.getAnimations() ?? []).map((a) => a.finished)),
  );
  await ed.getByRole("button", { name: copy.common.more, exact: true }).click();
  await page.getByRole("menuitem", { name: copy.forms.delete }).click();
  await noteRow.first().waitFor({ state: "detached" });
  expect(app.errors).toEqual([]);
}, 30_000);
