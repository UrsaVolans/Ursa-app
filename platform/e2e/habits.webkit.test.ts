// Habit form and the rows of habits on Today (#657): fields, "In Today", marks of a day.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Locator, type Page, webkit } from "playwright";
import { today } from "../src/lib/dates";
import { copy } from "./support/copy";
import { newHabit, saveHabit, showToday, signIn } from "./support/session";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PILLS = "Dummy pills e2e";
const ZEN = "Dummy zen e2e";
const STEPS = "Dummy steps e2e";
const { form: F } = copy.habits;

let browser: Browser;
let page: Page;
const errors: string[] = [];

beforeAll(async () => {
  browser = await webkit.launch();
  page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  });
  page.on("pageerror", (e) => errors.push(e.message));

  await signIn(page);
  await page.locator('[data-slot="parts"]').waitFor();
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

const option = (form: Locator, group: string, name: string) =>
  form.getByRole("group", { name: group, exact: true }).getByRole("button", { name, exact: true });
const nameField = (form: Locator) => form.getByRole("textbox", { name: F.name, exact: true });
const saveButton = (form: Locator) =>
  form.getByRole("button", { name: copy.common.save, exact: true });
const habitRow = (title: string) =>
  page.locator('[data-slot="twrap"][data-habit]').filter({ hasText: title });

test("form: five questions on one screen, fields of 16 px and more", async () => {
  const form = await newHabit(page);
  expect(await saveButton(form).isDisabled()).toBe(true);
  expect(await option(form, F.track, F.yesno).getAttribute("aria-pressed")).toBe("true");
  expect(await option(form, F.part, copy.parts.any).getAttribute("aria-pressed")).toBe("true");

  // The whole form is visible while the card of icons is closed
  const preview = await form.locator('[data-slot="hf-today"]').boundingBox();
  expect(preview!.y + preview!.height).toBeLessThanOrEqual(844);

  // "In Today" follows the name at once
  await nameField(form).fill(PILLS);
  expect(await form.locator('[data-slot="hf-today"]').textContent()).toContain(PILLS);
  expect(await saveButton(form).isDisabled()).toBe(false);

  // Count: the number is suggested, and "Save" needs it
  await option(form, F.track, F.count).click();
  const goal = form.getByRole("textbox", { name: F.perDay, exact: true });
  expect(await goal.inputValue()).toBe("3");
  await goal.fill("");
  expect(await saveButton(form).isDisabled()).toBe(true);
  await goal.fill("6");
  await form.getByRole("textbox", { name: F.unit, exact: true }).fill("cups");
  await option(form, F.goal, F.atMost).click();
  const sizes = await form
    .locator("input")
    .evaluateAll((els) => els.map((el) => parseFloat(getComputedStyle(el).fontSize)));
  expect(sizes).toHaveLength(3);
  expect(sizes.every((s) => s >= 16)).toBe(true);
  const [dir, number, unit] = await form
    .locator('[data-slot="hf-goal"] > *')
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
  expect([number, unit]).toEqual([dir, dir]);

  // Days: one always stays
  const day = (n: number) => option(form, F.days, copy.dates.weekdaysLong[n]!);
  await form.getByText(copy.habits.plans.everyDay, { exact: true }).waitFor();
  await day(5).click();
  await day(6).click();
  await form.getByText(F.weekdays, { exact: true }).waitFor();
  await day(4).click();
  await form.getByText(F.fourDays, { exact: true }).waitFor();
  for (const n of [0, 1, 2, 3]) await day(n).click();
  expect(await form.locator('[data-slot="hf-days"] [aria-pressed="true"]').count()).toBe(1);

  await form.getByRole("button", { name: copy.common.cancel, exact: true }).click();
  await form.waitFor({ state: "detached" });
}, 60_000);

test("icon and color: the card opens under the name, all icons open in place", async () => {
  const form = await newHabit(page);
  const card = form.locator('[data-slot="hf-look"]');
  const toggle = form.getByRole("button", { name: F.icon, exact: true });
  expect(await card.count()).toBe(0);
  await toggle.click();
  await card.waitFor();
  expect(await card.locator('[data-slot="hf-icons"] button').count()).toBe(12);
  expect(await card.locator('[data-slot="hf-colors"] button').count()).toBe(10);
  const tint = () => form.evaluate((el) => getComputedStyle(el).getPropertyValue("--habit-raw"));
  const before = await tint();
  await card.getByRole("button", { name: F.color(5), exact: true }).click();
  expect(await tint()).not.toBe(before);
  await card.getByRole("button", { name: F.allIconsPattern }).click();
  expect(await card.locator('[data-slot="hf-icons"] button').count()).toBeGreaterThan(50);
  await toggle.click();
  await card.waitFor({ state: "detached" });
  await form.getByRole("button", { name: copy.common.cancel, exact: true }).click();
  await form.waitFor({ state: "detached" });
}, 45_000);

test("yes/no: a new habit on Today, the square marks the day and clears it", async () => {
  const form = await newHabit(page);
  await nameField(form).fill(PILLS);
  await saveHabit(form);
  await showToday(page);
  const row = habitRow(PILLS);
  await row.waitFor();
  expect(await row.getAttribute("data-habit")).toBe("yesno");
  expect(await row.locator('[data-slot="week-dots"] i').count()).toBe(7);
  const dot = row.locator('[data-slot="week-dots"] i[data-today]');
  expect(await dot.getAttribute("data-day")).toBe(today());

  await row.getByRole("button", { name: copy.habits.row.markDone }).click();
  await row.and(page.locator(".met")).waitFor();
  expect(await dot.getAttribute("data-dot")).toBe("done");
  await row.getByRole("button", { name: copy.habits.row.clearMark }).click();
  await row.and(page.locator(":not(.met)")).waitFor();
  expect(await dot.getAttribute("data-dot")).not.toBe("done");
}, 60_000);

test("time: a tap on the value opens the day; the timer leaves when the goal is reached", async () => {
  const form = await newHabit(page);
  await nameField(form).fill(ZEN);
  await option(form, F.track, F.time).click();
  await form.getByRole("textbox", { name: F.minutes, exact: true }).fill("30");
  await saveHabit(form);
  await showToday(page);

  const row = habitRow(ZEN);
  await row.waitFor();
  const value = row.locator('[data-slot="habit-value"]');
  expect(await value.textContent()).toBe(copy.habits.row.minutes(0, 30));
  expect(await row.locator('[data-slot="row-timer"]').count()).toBe(1);

  await value.click();
  const sheet = page.locator('[data-slot="hday"]');
  await sheet.getByText(copy.habits.day.today, { exact: true }).waitFor();
  // One tap is five minutes; the exact amount is typed
  await sheet.getByRole("button", { name: copy.habits.day.more, exact: true }).click();
  await value.filter({ hasText: copy.habits.row.minutes(5, 30) }).waitFor();
  await sheet.getByRole("textbox", { name: copy.habits.day.amount }).fill("45");
  await sheet.getByRole("button", { name: copy.habits.day.done, exact: true }).click();
  await sheet.waitFor({ state: "detached" });
  await row.and(page.locator(".met")).waitFor();
  expect(await value.textContent()).toBe(copy.habits.row.minutes(45, 30));
  expect(await row.locator('[data-slot="row-timer"]').count()).toBe(0);
}, 60_000);

test("count: − and + by one, the dot of today follows, the goal takes the habit color", async () => {
  const form = await newHabit(page);
  await nameField(form).fill(STEPS);
  await option(form, F.track, F.count).click();
  await saveHabit(form);
  await showToday(page);

  const row = habitRow(STEPS);
  await row.waitFor();
  const value = row.locator('[data-slot="habit-value"]');
  const dot = row.locator('[data-slot="week-dots"] i[data-today]');
  const less = row.getByRole("button", { name: copy.habits.row.less });
  const more = row.getByRole("button", { name: copy.habits.row.more });
  const color = () => value.evaluate((el) => getComputedStyle(el).color);
  const shows = (text: string) => value.filter({ hasText: text }).waitFor();
  expect(await value.textContent()).toBe("0/3");
  expect(await less.isDisabled()).toBe(true);
  const idle = await color();

  await more.click();
  await shows("1/3");
  expect(await dot.getAttribute("data-dot")).toBe("part");
  expect(await less.isDisabled()).toBe(false);

  await more.click();
  await more.click();
  await row.and(page.locator(".met")).waitFor();
  expect(await value.textContent()).toBe("3/3");
  expect(await dot.getAttribute("data-dot")).toBe("done");
  expect(await color()).not.toBe(idle);

  await less.click();
  await shows("2/3");
  expect(await dot.getAttribute("data-dot")).toBe("part");
}, 60_000);

test("a habit made in a project belongs to it", async () => {
  await page.goto(BASE + "/projects");
  await page.waitForLoadState("networkidle");
  await page.locator("[data-project-card]").first().click();
  const section = page.locator('[data-slot="pjsec"][data-sec="habits"]');
  await section.waitFor();
  const project = (await page.locator('[data-slot="pjmeta"] h2').textContent()) ?? "";
  await section.getByRole("button", { name: copy.projects.screen.newHabitButton }).first().click();
  const form = page.locator('[data-slot="habit-form"]');
  await form.waitFor();
  expect(await form.locator('[data-slot="hf-project"]').textContent()).toContain(project);
  await form.getByRole("button", { name: copy.common.cancel, exact: true }).click();
  await form.waitFor({ state: "detached" });
}, 45_000);

test("no page errors", () => {
  expect(errors).toEqual([]);
});
