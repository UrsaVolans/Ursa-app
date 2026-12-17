// #494: Quick-add round button beside the bottom bar. WebKit, iPhone 390 width.
// A task goes to the Inbox; a note goes to today's day notes.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Page } from "playwright";
import { copy } from "./support/copy";
import { type AppSession, openApp } from "./support/session";

const QUICK_TASK = "Fictitious quick task";
const QUICK_TASK_NOTE = "second line goes to the note";
const QUICK_NOTE = "Fictitious quick note";

let session: AppSession;
let page: Page;
let errors: string[];

beforeAll(async () => {
  session = await openApp();
  page = session.page;
  errors = session.errors;
}, 60_000);

afterAll(async () => {
  await session?.close();
});

const sheet = () => page.locator('[data-slot="sheet"][data-state="open"]');

test("round button is square, fits the screen, and opens the sheet with Task selected", async () => {
  const launch = page.getByRole("button", { name: copy.nav.quickAddButton });
  expect(await launch.isVisible()).toBe(true);
  const r = await page.evaluate(() => {
    const b = document.querySelector('[data-slot="quick-launch"]')!.getBoundingClientRect();
    return { left: b.left, right: b.right, width: b.width, height: b.height };
  });
  expect(Math.abs(r.width - r.height)).toBeLessThan(1);
  expect(r.left).toBeGreaterThanOrEqual(0);
  expect(r.right).toBeLessThanOrEqual(390);

  await launch.click();
  await page.getByRole("heading", { level: 3, name: copy.quickAdd.title }).waitFor();
  const task = sheet().getByRole("button", { name: copy.quickAdd.task, exact: true });
  expect(await task.getAttribute("aria-pressed")).toBe("true");
  const field = page.getByLabel(copy.quickAdd.taskText);
  expect(await field.evaluate((el) => getComputedStyle(el).fontSize)).toBe("16px");
  expect(await sheet().getByRole("button", { name: copy.quickAdd.add }).isDisabled()).toBe(true);
}, 30_000);

test("task goes to the Inbox with the first line as title", async () => {
  await page.getByLabel(copy.quickAdd.taskText).fill(`${QUICK_TASK}\n${QUICK_TASK_NOTE}`);
  await sheet().getByRole("button", { name: copy.quickAdd.add }).click();
  await page.getByText(copy.quickAdd.addedTask).waitFor();
  await page
    .getByRole("heading", { level: 3, name: copy.quickAdd.title })
    .waitFor({ state: "detached" });

  await page.locator('[data-slot="inbox-btn"]').click();
  await page.getByRole("heading", { name: copy.inbox.title }).waitFor();
  await sheet().getByText(QUICK_TASK, { exact: true }).waitFor();
  await page.getByRole("button", { name: copy.common.close }).click();
  await page.getByRole("heading", { name: copy.inbox.title }).waitFor({ state: "detached" });
}, 30_000);

test("note goes to today's day notes", async () => {
  await page.getByRole("button", { name: copy.nav.quickAddButton }).click();
  await page.getByRole("heading", { level: 3, name: copy.quickAdd.title }).waitFor();
  await sheet().getByRole("button", { name: copy.quickAdd.note, exact: true }).click();
  await page.getByLabel(copy.quickAdd.noteText).fill(QUICK_NOTE);
  await sheet().getByRole("button", { name: copy.quickAdd.add }).click();
  await page.getByText(copy.quickAdd.addedNote).waitFor();
  await page.getByText(copy.dayLogs.sectionTitle).first().waitFor();
  await page.getByText(QUICK_NOTE).first().waitFor();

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
  expect(errors).toEqual([]);
}, 30_000);
