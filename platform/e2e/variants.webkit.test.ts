// Variant 2: on-device toggles for disputed design variants in Settings and task notes.
// WebKit, iPhone 390×844.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Page } from "playwright";
import { copy } from "./support/copy";
import { type AppSession, openApp, E2E_URL, openSettings } from "./support/session";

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
  await openSettings(page);
  await page.getByRole("button", { name: copy.settings.taskNotes }).click();
  const group = page.getByRole("radiogroup", { name: copy.variants.taskNotes.group });
  await group.getByRole("radio", { name: label }).click();
  expect(await group.getByRole("radio", { name: label }).getAttribute("aria-checked")).toBe("true");
  await page.getByRole("button", { name: copy.common.done, exact: true }).click();
  await page.goto(E2E_URL + "/");
  await page.locator('[data-slot="parts"]').waitFor();
}

test("by default the note is folded behind its button", async () => {
  expect(await wrap().getAttribute("data-note-mode")).toBe("icon");
  expect(await wrap().locator('[data-slot="tnote-btn"]').count()).toBe(1);
  expect(await wrap().locator('[data-slot="tnote-fold"][data-open]').count()).toBe(0);
}, 30_000);

test("two lines: the note stands under the caption without a button; the choice persists", async () => {
  await pickNotes(copy.variants.taskNotes.show);
  await page.waitForFunction(() =>
    document.querySelector('[data-slot="twrap"][data-note-mode="show"] [data-slot="tnote"]'),
  );
  expect(await wrap().locator('[data-slot="tnote-btn"]').count()).toBe(0);
  const text = wrap().locator('[data-slot="tbody"] [data-slot="tnote"]');
  expect(await text.count()).toBe(1);
  // A tap unfolds the rest of the note and does not open the task
  expect(await text.getAttribute("data-short")).toBe("");
  await text.click();
  await wrap().locator('[data-slot="tnote"]:not([data-short])').waitFor();
  expect(await page.locator('[role="dialog"]').count()).toBe(0);

  await page.reload();
  await page.locator('[data-slot="parts"]').waitFor();
  await page.waitForFunction(() => document.querySelector('[data-note-mode="show"]'));
}, 30_000);

test("Note / Hide in the caption unfolds the note in the row (#510)", async () => {
  await pickNotes(copy.variants.taskNotes.icon);
  const btn = wrap().getByRole("button", { name: copy.variants.taskNotes.showNote });
  await btn.waitFor();
  // Marker sits in the caption line, not in the right-hand column
  expect(await wrap().locator('[data-slot="meta"] [data-slot="tnote-btn"]').count()).toBe(1);
  const ring = wrap().locator('[data-slot="ring"]');
  const ringTop = (await ring.boundingBox())!.y;
  await btn.click();
  const fold = wrap().locator('[data-slot="tnote-fold"][data-open]');
  await fold.waitFor();
  await page.waitForTimeout(500);
  const body = fold.locator('[data-slot="tnote"]');
  expect(await body.textContent()).toContain(copy.seed.tasks.waterSeedlingsNoteSnippet);
  expect((await body.boundingBox())!.height).toBeGreaterThan(0);
  // The ring keeps its place (#513); a line on the left; the task sheet did not open
  expect(Math.abs((await ring.boundingBox())!.y - ringTop)).toBeLessThan(1);
  expect(await body.evaluate((el) => getComputedStyle(el).borderLeftWidth)).toBe("2px");
  expect(await page.locator('[role="dialog"]').count()).toBe(0);
  await wrap().getByRole("button", { name: copy.variants.taskNotes.hideNote }).click();
  await fold.waitFor({ state: "detached" });
  expect(errors).toEqual([]);
}, 40_000);
