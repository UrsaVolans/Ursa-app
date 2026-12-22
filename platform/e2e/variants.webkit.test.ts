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
  // Today is loaded afresh after each visit to Settings: the first-run peek must not move the cards
  await page.evaluate(() => localStorage.setItem("lifeapp.summaryHint", "1"));
}, 60_000);

afterAll(async () => {
  await page?.evaluate(() => localStorage.removeItem("lifeapp.v.taskNotes"));
  await session?.close();
});

const wrap = () =>
  page.locator('[data-slot="twrap"]').filter({ hasText: copy.seed.tasks.waterSeedlings });

async function pickNotes(label: string) {
  await openSettings(page);
  const group = page.getByRole("group", { name: copy.variants.taskNotes.group });
  await group.getByRole("button", { name: label }).click();
  expect(await group.getByRole("button", { name: label }).getAttribute("aria-pressed")).toBe(
    "true",
  );
  await page.getByRole("button", { name: copy.common.close }).click();
  await page.goto(E2E_URL + "/");
  await page.locator('[data-slot="parts"]').waitFor();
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

test("variant B: note marker in the caption unfolds the note in the card (#510)", async () => {
  await pickNotes(copy.variants.taskNotes.icon);
  const btn = wrap().getByRole("button", { name: copy.variants.taskNotes.showNote });
  await btn.waitFor();
  // Marker sits in the caption line, not in the right-hand column
  expect(await wrap().locator('[data-slot="meta"] [data-slot="tnote-btn"]').count()).toBe(1);
  expect(
    await wrap().locator('[data-slot="tnote-fold"][data-open], [data-slot="tnote"]').count(),
  ).toBe(0);
  const ring = wrap().locator('[data-slot="ring"]');
  const ringTop = (await ring.boundingBox())!.y;
  await btn.click();
  const fold = wrap().locator('[data-slot="tnote-fold"][data-open]');
  await fold.waitFor();
  await page.waitForTimeout(500);
  const body = fold.locator('[data-slot="tnote-in"]');
  expect(await body.textContent()).toContain(copy.seed.tasks.waterSeedlingsNoteSnippet);
  expect((await body.boundingBox())!.height).toBeGreaterThan(0);
  // The ring keeps its place (#513); no side line; the task sheet did not open
  expect(Math.abs((await ring.boundingBox())!.y - ringTop)).toBeLessThan(1);
  expect(await body.evaluate((el) => getComputedStyle(el).borderLeftWidth)).toBe("0px");
  expect(await page.locator('[role="dialog"]').count()).toBe(0);
  await wrap().getByRole("button", { name: copy.variants.taskNotes.hideNote }).click();
  await fold.waitFor({ state: "detached" });
  await pickNotes(copy.variants.taskNotes.tab);
  expect(errors).toEqual([]);
}, 40_000);
