// #476: search over tasks, habits, projects and notes. WebKit, iPhone 390×844. Fictitious entries.
import { afterAll, beforeAll, expect, test } from "bun:test";
import type { Page } from "playwright";
import postgres from "postgres";
import { today } from "../src/lib/dates";
import { copy } from "./support/copy";
import { type AppSession, E2E_URL, openApp, taskForm } from "./support/session";

const db = postgres(process.env.DATABASE_URL ?? "", { max: 1, onnotice: () => {} });
const WORD = "Quokka";
let app: AppSession;
let page: Page;

const clear = async () => {
  await db`delete from ursa.project_notes where id like 'sr-%'`;
  await db`delete from ursa.tasks where id like 'sr-%'`;
  await db`delete from ursa.day_logs where id like 'sr-%'`;
  await db`delete from ursa.projects where id like 'sr-%'`;
};

beforeAll(async () => {
  await clear();
  await db`insert into ursa.projects (id, title) values ('sr-p', ${`${WORD} blanket`})`;
  await db`insert into ursa.project_notes (id, project_id, date, text)
    values ('sr-n', 'sr-p', ${today()}, ${`A dummy note about the ${WORD} pattern`})`;
  await db`insert into ursa.day_logs (id, day, time, text)
    values ('sr-l', ${today()}, '10:00', ${`Saw a ${WORD} in a dummy book`})`;
  for (let i = 0; i < 8; i++)
    await db`insert into ursa.tasks (id, title, note, status)
      values (${`sr-t${i}`}, ${`Dummy errand ${i}`}, ${`${WORD} yarn`}, ${i === 7 ? "done" : "open"})`;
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

const field = () => page.getByRole("searchbox", { name: copy.search.title });
const part = (kind: string) => page.locator(`[data-slot="search-part"][data-kind="${kind}"]`);
const hits = (kind: string) => part(kind).locator('[data-slot="search-hit"]');

test("Menu opens the search with the caret in the field; results stand by section", async () => {
  await page.goto(E2E_URL + "/menu");
  await page.waitForLoadState("networkidle");
  await page.getByRole("link", { name: copy.search.title, exact: true }).tap();
  await page.waitForURL(E2E_URL + "/search");
  await field().waitFor();
  expect(await field().evaluate((el) => el === document.activeElement)).toBe(true);
  await field().fill(WORD.toLowerCase());
  await part("tasks").waitFor();
  expect(await page.locator('[data-slot="search-part"] h2').allTextContents()).toEqual([
    copy.search.sections.tasks,
    copy.search.sections.projects,
    copy.search.sections.projectNotes,
    copy.search.sections.dayNotes,
  ]);
  expect(await hits("tasks").count()).toBe(5);
  await page.getByRole("button", { name: copy.search.showAll(8), exact: true }).tap();
  expect(await hits("tasks").count()).toBe(8);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
}, 45_000);

test("a task opens its sheet over the results", async () => {
  await hits("tasks").first().tap();
  await taskForm(page).waitFor();
  await page.getByRole("button", { name: copy.common.cancel, exact: true }).tap();
  await page.locator('[data-slot="sheet"]').waitFor({ state: "detached" });
  expect(await field().inputValue()).toBe(WORD.toLowerCase());
}, 30_000);

test("a project note opens History of its project; Back returns to the results", async () => {
  await hits("projectNotes").tap();
  await page.waitForURL(E2E_URL + "/projects/sr-p");
  await page
    .locator('[data-slot="pj-tabs"] button[aria-pressed="true"]')
    .getByText(copy.projects.tabs.history, { exact: true })
    .waitFor();
  await page.goBack();
  await page.waitForURL(E2E_URL + "/search");
  await part("tasks").waitFor();
  expect(await field().inputValue()).toBe(WORD.toLowerCase());
  expect(await hits("tasks").count()).toBe(8);
}, 30_000);

test("nothing found says so; the screen opened anew is empty", async () => {
  await field().fill("zzqx");
  await page.getByText(copy.search.nothing, { exact: true }).waitFor();
  await page.getByRole("button", { name: copy.search.clear, exact: true }).tap();
  expect(await field().inputValue()).toBe("");
  await page.getByRole("button", { name: copy.common.back, exact: true }).tap();
  await page.waitForURL(E2E_URL + "/menu");
  await page.getByRole("link", { name: copy.search.title, exact: true }).tap();
  await field().waitFor();
  expect(await field().inputValue()).toBe("");
  expect(app.errors).toEqual([]);
}, 30_000);
