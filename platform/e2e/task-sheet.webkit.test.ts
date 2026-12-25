// P5.5 / #193, #655: task sheet — every part opens in place, nothing is written before "Save".
import { afterAll, beforeAll, expect, test } from "bun:test";
import type { Page } from "playwright";
import { addDays, today } from "../src/lib/dates";
import { fmtMin } from "../src/lib/format";
import { copy } from "./support/copy";
import {
  type AppSession,
  closeInbox,
  newTask,
  openApp,
  pickDate,
  saveTask,
  sheetSettled,
  signIn,
  taskForm,
} from "./support/session";

const STAMP = Date.now().toString(36);
const NEW_TASK = `Dummy weeding task ${STAMP}`;
const NOTE_DRAFT = "dummy note";
const { taskSheet } = copy;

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

afterAll(async () => {
  await app?.close();
});

const ed = () => taskForm(page);
const button = (name: string | RegExp) =>
  ed().getByRole("button", typeof name === "string" ? { name, exact: true } : { name });
const field = (name: string) => ed().getByLabel(name, { exact: true });
const group = (name: string) => ed().getByRole("region", { name, exact: true });
const wrap = (title: string) =>
  page.locator('[data-slot="twrap"]').filter({ hasText: title }).first();

// Wait for the entire sheet rather than only the form: a tap while it slides away is covered below (#277).
const sheetClosed = () => page.locator('[data-slot="sheet"]').waitFor({ state: "detached" });

async function openCard(title: string) {
  await wrap(title).scrollIntoViewIfNeeded();
  await wrap(title).getByRole("button", { name: title, exact: true }).tap();
  await ed().waitFor({ timeout: 10_000 });
  await sheetSettled(ed());
}
async function cancel() {
  await button(copy.common.cancel).tap();
  await sheetClosed();
}

test("a task from Inbox gets its day; Repeat waits for a date", async () => {
  await newTask(page, NEW_TASK);
  await group(taskSheet.dateGroup).getByText(taskSheet.noDate).waitFor();
  await button(copy.common.more).tap();
  const repeat = page.getByRole("menuitem", { name: taskSheet.menu.repeat });
  expect(await repeat.textContent()).toContain(taskSheet.menu.repeatWithoutDate);
  expect(await repeat.getAttribute("aria-disabled")).toBe("true");
  await page.keyboard.press("Escape");
  await page.getByRole("menu").waitFor({ state: "detached" });

  await button(taskSheet.when.today).tap();
  await group(taskSheet.dateGroup).getByText(taskSheet.todayHeadingPattern).waitFor();
  await saveTask(page);
  await closeInbox(page);
  await wrap(NEW_TASK).waitFor();
}, 60_000);

test("Save waits for a title; text fields do not zoom the page", async () => {
  await openCard(NEW_TASK);
  const save = button(copy.common.save);
  await field(taskSheet.titleField).fill("  ");
  expect(await save.isDisabled()).toBe(true);
  await field(taskSheet.titleField).fill(NEW_TASK);
  expect(await save.isDisabled()).toBe(false);
  for (const name of [taskSheet.titleField, taskSheet.noteField]) {
    const size = await field(name).evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(size).toBeGreaterThanOrEqual(16);
  }
  await cancel();
}, 45_000);

test("a tap outside keeps the changes for the next opening; Cancel drops them", async () => {
  await openCard(NEW_TASK);
  await field(taskSheet.noteField).fill(NOTE_DRAFT);
  await page.touchscreen.tap(195, 20);
  await sheetClosed();
  await openCard(NEW_TASK);
  expect(await field(taskSheet.noteField).inputValue()).toBe(NOTE_DRAFT);
  await cancel();
  await openCard(NEW_TASK);
  expect(await field(taskSheet.noteField).inputValue()).toBe("");
  await cancel();
}, 45_000);

test("tap another task while the sheet is closing: the new sheet stays open (#277)", async () => {
  await openCard(copy.seed.tasks.waterSeedlings);
  // Gap when backdrop is gone while sheet is still sliding out is 0.07 s, and heavy rendering
  // either opens or coalesces it. Freeze the sheet near the end of closing (0.3 s of 0.32):
  // already at the bottom, still in DOM, so the tap reliably hits the gap.
  const freeze = await page.addStyleTag({
    content:
      '[data-slot="sheet"][data-state="closed"] { animation-delay: -0.3s; animation-play-state: paused; }',
  });
  await button(copy.common.cancel).tap();
  await page.locator('[data-slot="sheet"][data-state="closed"]').waitFor({ state: "attached" });
  await page.waitForTimeout(300); // the backdrop leaves in 0.25 s
  // Not by role: the page behind a closing sheet is still hidden from the accessibility tree
  await wrap(copy.seed.tasks.callFriend).locator('[data-slot="tt"]').tap();
  await page.waitForTimeout(600); // longer than sheet close animation
  const title = await page
    .locator('[data-slot="sheet"][data-state="open"]')
    .getByLabel(taskSheet.titleField, { exact: true })
    .inputValue();
  await freeze.evaluate((el) => (el as HTMLStyleElement).remove());
  expect(title).toBe(copy.seed.tasks.callFriend);
  await cancel();
}, 45_000);

test("hours and minutes open in place and are written on Save", async () => {
  await openCard(copy.seed.tasks.waterSeedlings);
  const spent = button(taskSheet.time.spentPattern);
  await spent.filter({ hasText: fmtMin(30) }).waitFor();
  await spent.tap();
  const minutes = field(taskSheet.time.minutes);
  expect(
    await minutes.evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
  ).toBeGreaterThanOrEqual(16);
  await minutes.fill("45");
  expect(await spent.textContent()).toContain(fmtMin(45));
  await saveTask(page);
  const time = wrap(copy.seed.tasks.waterSeedlings).locator('[data-slot="tm"]');
  await time.filter({ hasText: fmtMin(45) }).waitFor();
}, 45_000);

test("Date opens a month in place; a chosen day closes it and names the group", async () => {
  await openCard(NEW_TASK);
  const day = addDays(today(), 9);
  await pickDate(page, day);
  const heading = await group(taskSheet.dateGroup).locator("h4").textContent();
  expect(heading).toContain(`${Number(day.slice(8))} `);
  expect(await button(taskSheet.when.date).getAttribute("aria-pressed")).toBe("true");
  await button(taskSheet.when.tomorrow).tap();
  expect(await button(taskSheet.when.tomorrow).getAttribute("aria-pressed")).toBe("true");
  await cancel();
}, 45_000);

test("a time chooses the part of the day and gives an undated task today (#665)", async () => {
  const part = group(taskSheet.partGroup);
  const heading = part.locator("h4");
  const at = field(taskSheet.at);
  const visit = `Dummy visit ${STAMP}`;
  await newTask(page, visit);
  expect(
    await at.evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
  ).toBeGreaterThanOrEqual(16);
  await at.fill("14:30");
  expect(await heading.textContent()).toBe(`${copy.parts.day} · 14:30`);
  expect(await part.locator('button[aria-pressed="true"]').count()).toBe(0);
  await group(taskSheet.dateGroup).getByText(taskSheet.todayHeadingPattern).waitFor();
  // Without a date there is no time; the part stays
  await button(copy.common.more).tap();
  await page.getByRole("menuitem", { name: taskSheet.menu.moveToInboxPattern }).tap();
  await group(taskSheet.dateGroup).getByText(taskSheet.noDate).waitFor();
  await page.getByRole("menu").waitFor({ state: "detached" });
  expect(await at.inputValue()).toBe("");
  expect(await button(copy.parts.day).getAttribute("aria-pressed")).toBe("true");
  await at.fill("14:30");
  await saveTask(page);
  await closeInbox(page);
  const caption = wrap(visit).locator('[data-slot="meta"]');
  expect(await caption.textContent()).toContain("14:30");

  // Another part takes the place of the time; Cancel leaves the saved one
  await openCard(visit);
  expect(await at.inputValue()).toBe("14:30");
  await button(copy.parts.evening).tap();
  expect(await at.inputValue()).toBe("");
  expect(await heading.textContent()).toBe(taskSheet.partGroup);
  await cancel();
  expect(await caption.textContent()).toContain("14:30");
  await openCard(visit);
  await button(copy.parts.day).tap();
  await saveTask(page);
  await wrap(visit).filter({ hasNotText: "14:30" }).waitFor();
}, 60_000);

test("a project brings its spheres; the full list opens in place", async () => {
  await openCard(NEW_TASK);
  const project = group(taskSheet.project);
  const all = project.getByRole("button", { name: taskSheet.allPattern });
  if (await all.count()) await all.tap();
  const garden = project.getByRole("button", { name: copy.seed.projects.garden, exact: true });
  await garden.tap();
  expect(await garden.getAttribute("aria-pressed")).toBe("true");
  const spheres = group(taskSheet.spheres);
  expect(await spheres.locator('button[aria-pressed="true"]').count()).toBeGreaterThan(0);

  const chips = spheres.locator('[data-slot="ts-chips"] > button');
  const before = await chips.allTextContents();
  expect(before.length).toBeLessThanOrEqual(3);
  await spheres.getByRole("button", { name: taskSheet.allPattern }).tap();
  // The shown ones stay where they were
  expect((await chips.allTextContents()).slice(0, before.length)).toEqual(before);
  expect(await chips.count()).toBeGreaterThan(before.length);
  await spheres.getByRole("button", { name: taskSheet.less, exact: true }).tap();
  expect(await chips.allTextContents()).toEqual(before);
  await cancel();
}, 45_000);

test("Delete asks in the menu itself", async () => {
  await openCard(NEW_TASK);
  const ask = async () => {
    await button(copy.common.more).tap();
    await page.getByRole("menuitem", { name: copy.common.delete, exact: true }).tap();
    await page.getByText(taskSheet.menu.deleteQuestion(NEW_TASK)).waitFor();
  };
  await ask();
  await page.getByRole("menuitem", { name: copy.common.cancel, exact: true }).tap();
  await page.getByRole("menu").waitFor({ state: "detached" });
  expect(await ed().isVisible()).toBe(true);
  await ask();
  await page.getByRole("menuitem", { name: taskSheet.menu.deleteTask, exact: true }).tap();
  await sheetClosed();
  await wrap(NEW_TASK).waitFor({ state: "detached" });
}, 45_000);

test("new task of a project: focus does not jump from the note to the title (#273)", async () => {
  await signIn(page, { waitForPath: "/projects/seed-project-garden" });
  await page.getByRole("button", { name: copy.projects.screen.addTask }).tap();
  await ed().waitFor();
  await page.waitForTimeout(500); // the title has had its focus
  const note = field(taskSheet.noteField);
  await note.tap();
  await note.pressSequentially(NOTE_DRAFT, { delay: 40 });
  await page.waitForTimeout(500); // longer than initial focus delay
  expect(await note.evaluate((el) => el === document.activeElement)).toBe(true);
  expect(await note.inputValue()).toBe(NOTE_DRAFT);
  await cancel();
  expect(app.errors).toEqual([]);
}, 45_000);
