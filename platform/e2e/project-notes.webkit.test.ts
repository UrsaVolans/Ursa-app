// #658: notes of a project and its History — the sheet, the pinned note, what stays while the
// history scrolls, the place of every tab. WebKit, iPhone 390×844; all records are fictitious.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";
import { copy } from "./support/copy";
import { sheetSettled, signIn } from "./support/session";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PROJECT = "Fictitious notes project";
const OBSIDIAN = "obsidian://open?file=Test%2FNote.md";
const FIRST = `First fictitious note ${OBSIDIAN}`;
const SECOND = "Second fictitious note";
/** Tall enough for the history to scroll */
const LONG = `Long fictitious note${"\nAnother fictitious line".repeat(40)}`;
const PHOTO = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAFklEQVR4nGN4/+IOSYhhVMOohuGrAQBsDrMf9OsywwAAAABJRU5ErkJggg==",
  "base64",
);
const notes = copy.projects.notes;
const history = copy.projects.history;
const tabs = copy.projects.tabs;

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
  await page.goto(BASE + "/projects");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: copy.projects.addButton }).click();
  await page.getByPlaceholder(copy.projects.sheet.titlePlaceholder).fill(PROJECT);
  await page.getByRole("button", { name: copy.forms.save }).click();
  await page.locator("[data-project-card]").filter({ hasText: PROJECT }).click();
  await page.getByRole("heading", { level: 1, name: PROJECT, exact: true }).waitFor();
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

const sheet = () => page.locator('[data-slot="sheet"][data-state="open"]');
const tab = (name: string) =>
  page
    .getByRole("group", { name: copy.projects.screen.showGroup })
    .getByRole("button", { name, exact: true });
const entry = (text: string) => page.locator('[data-slot="ph-note"]').filter({ hasText: text });
const pinned = () => page.locator('[data-slot="pj-card"][data-pinned]');
const scroller = () => page.locator('[data-slot="sec-scroll"]');
const scrollTop = () => scroller().evaluate((el) => Math.round(el.scrollTop));
const scrollTo = (top: number) => scroller().evaluate((el, y) => el.scrollTo(0, y), top);
const undo = () => page.getByRole("button", { name: notes.undo }).click();
const top = async (slot: string) =>
  Math.round((await page.locator(`[data-slot="${slot}"]`).first().boundingBox())!.y);

async function save() {
  await sheet().getByRole("button", { name: copy.forms.save }).click();
  await page.locator('[data-slot="sheet"]').waitFor({ state: "detached" });
}

async function newNote(text: string, options: { pin?: boolean; photo?: boolean } = {}) {
  await page.getByRole("button", { name: notes.newButton, exact: true }).first().click();
  const field = sheet().getByRole("textbox", { name: notes.textLabel });
  await field.waitFor();
  await sheetSettled(field);
  await field.fill(text);
  if (options.photo) {
    await sheet()
      .getByLabel(notes.addPhoto)
      .setInputFiles({ name: "fictitious-photo.png", mimeType: "image/png", buffer: PHOTO });
    await sheet().locator('[data-slot="pn-photos"] img').waitFor();
  }
  if (options.pin) await sheet().getByRole("button", { name: notes.pin }).click();
  await save();
}

test("empty history, then a note with a photo and a link", async () => {
  await tab(tabs.history).click();
  await page.getByText(history.emptyTitle).waitFor();

  await page.getByRole("button", { name: notes.newButton, exact: true }).first().click();
  expect(await sheet().getByRole("button", { name: copy.forms.save }).isDisabled()).toBe(true);
  await sheet().getByRole("button", { name: copy.common.cancel }).click();
  await page.locator('[data-slot="sheet"]').waitFor({ state: "detached" });

  await newNote(FIRST, { photo: true });
  await page.getByText(notes.savedToast).waitFor();
  await entry("First fictitious note").waitFor();
  expect(await entry("First fictitious note").locator("a").getAttribute("href")).toBe(OBSIDIAN);

  const photo = entry("First fictitious note").getByRole("button", { name: notes.photoButton });
  await photo.locator("img").waitFor();
  await photo.click();
  const viewer = page.getByRole("dialog", { name: notes.photoDialog });
  await viewer.waitFor();
  await page.keyboard.press("Escape");
  await viewer.waitFor({ state: "hidden" });
}, 60_000);

test("a pinned note replaces the pinned one; Undo brings it back", async () => {
  await tab(tabs.project).click();
  await newNote(SECOND, { pin: true });
  await page.getByText(notes.pinnedOnSaveToast).waitFor();
  await pinned().getByText(SECOND).waitFor();

  await tab(tabs.history).click();
  await entry("First fictitious note").getByRole("button", { name: history.pin }).click();
  await page.getByText(notes.pinnedToast, { exact: true }).waitFor();
  await entry("First fictitious note").getByRole("button", { name: history.unpin }).waitFor();
  await undo();
  await entry(SECOND).getByRole("button", { name: history.unpin }).waitFor();

  // The sheet of another note says what the pin would replace
  await entry("First fictitious note").getByRole("button", { name: history.edit }).click();
  await sheet().getByRole("button", { name: notes.pin }).click();
  await sheet().getByText(notes.replacesPattern).waitFor();
  await sheet().getByRole("button", { name: copy.common.cancel }).click();
  await page.locator('[data-slot="sheet"]').waitFor({ state: "detached" });

  await tab(tabs.project).click();
  await pinned().getByRole("button", { name: history.openInHistory }).click();
  await entry(SECOND).waitFor();
  expect(await tab(tabs.history).getAttribute("aria-pressed")).toBe("true");
}, 60_000);

test("a deleted note comes back with Undo, still pinned", async () => {
  await entry(SECOND).getByRole("button", { name: history.edit }).click();
  await sheet().getByRole("button", { name: notes.deleteButton }).click();
  await page.getByText(notes.deletedToast).waitFor();
  await entry(SECOND).waitFor({ state: "detached" });
  await undo();
  await entry(SECOND).getByRole("button", { name: history.unpin }).waitFor();
}, 60_000);

test("tabs, line and title stay while the history scrolls; every view keeps its place", async () => {
  await newNote(LONG);
  await entry("Long fictitious note").waitFor();
  await scrollTo(0);
  const heading = page.locator('[data-slot="pj-head-title"]');
  await page.waitForFunction(() => !document.querySelector('[data-slot="pj-head-title"][data-on]'));
  expect(await heading.getAttribute("data-on")).toBeNull();

  await scrollTo(600);
  await page.waitForFunction(() => document.querySelector('[data-slot="pj-head-title"][data-on]'));
  // The whole header: with margins the line would be cut off
  expect((await heading.boundingBox())?.height).toBe(44);
  expect(await top("pj-tabs")).toBe(72);
  expect(await top("ph-line")).toBe(110);

  await tab(tabs.links).click();
  await page.getByText(copy.projects.links.emptyTitle).waitFor();
  await tab(tabs.history).click();
  expect(await scrollTop()).toBe(600);

  await page.getByRole("button", { name: history.notesOnly }).click();
  await scrollTo(400);
  await page.getByRole("button", { name: history.showAll }).click();
  expect(await scrollTop()).toBe(600);
  await page.getByRole("button", { name: history.notesOnly }).click();
  expect(await scrollTop()).toBe(400);

  await page.getByRole("button", { name: history.latest }).click();
  await page.waitForFunction(() => {
    const day = document.querySelector('[data-slot="ph-day"]')!.getBoundingClientRect();
    return Math.round(day.y) === 154;
  });
  expect(errors).toEqual([]);
}, 60_000);
