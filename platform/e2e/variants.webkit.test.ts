// Variant 2: on-device toggles for disputed design variants in Settings and task notes.
// WebKit, iPhone 390×844.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Page } from "playwright";
import { copy } from "./support/copy";
import { type AppSession, openApp } from "./support/session";

let session: AppSession;
let page: Page;
let errors: string[];

beforeAll(async () => {
  session = await openApp({ hasTouch: true, waitForSelector: '[data-slot="parts"]' });
  page = session.page;
  errors = session.errors;
}, 60_000);

afterAll(async () => {
  await page?.evaluate(() => localStorage.removeItem("lifeapp.v.taskNotes"));
  await session?.close();
});

const wrap = () =>
  page.locator('[data-slot="twrap"]').filter({ hasText: copy.seed.tasks.waterSeedlings });

async function pickNotes(label: string) {
  await page.getByRole("button", { name: copy.settings.openButton }).click();
  const group = page.getByRole("group", { name: copy.variants.taskNotes.group });
  await group.getByRole("button", { name: label }).click();
  expect(await group.getByRole("button", { name: label }).getAttribute("aria-pressed")).toBe(
    "true",
  );
  await page.getByRole("button", { name: copy.common.close }).click();
}

test("default matches current: note tab under card", async () => {
  expect(await wrap().getAttribute("data-note-mode")).toBe("tab");
  expect(await wrap().locator('[data-slot="tnote"]').count()).toBe(1);
}, 30_000);

test("variant A: note inside task without tab; choice persists after reload", async () => {
  await pickNotes(copy.variants.taskNotes.show);
  await page.waitForFunction(() =>
    document.querySelector('[data-slot="twrap"][data-note-mode="show"] [data-slot="tnote-in"]'),
  );
  expect(await wrap().locator('[data-slot="tnote"]').count()).toBe(0);
  expect(await wrap().locator('[data-slot="tbody"] [data-slot="tnote-in"]').count()).toBe(1);

  await page.reload();
  await page.locator('[data-slot="parts"]').waitFor();
  await page.waitForFunction(() => document.querySelector('[data-note-mode="show"]'));
}, 30_000);

test("variant B: icon on task, note in popover, task sheet stays closed", async () => {
  await pickNotes(copy.variants.taskNotes.icon);
  const btn = wrap().getByRole("button", { name: copy.variants.taskNotes.noteButton });
  await btn.waitFor();
  expect(await wrap().locator('[data-slot="tnote-in"], [data-slot="tnote"]').count()).toBe(0);
  await btn.click();
  const pop = page.locator('[data-slot="tnote-pop"]');
  await pop.waitFor();
  expect(await pop.textContent()).toContain(copy.seed.tasks.waterSeedlingsNoteSnippet);
  // Task sheet did not open
  expect(await page.locator('[role="dialog"]:not([data-slot="tnote-pop"])').count()).toBe(0);
  await page.keyboard.press("Escape");
  await pop.waitFor({ state: "detached" });
  await pickNotes(copy.variants.taskNotes.tab);
  expect(errors).toEqual([]);
}, 40_000);
