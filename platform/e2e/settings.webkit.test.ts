// P5.13 / #201: settings sheet. WebKit, iPhone 390 width. Erase is not tested here —
// it would wipe the shared test database; the download → erase → upload round-trip is in snapshot.test.ts.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Page } from "playwright";
import { copy } from "./support/copy";
import { type AppSession, openApp } from "./support/session";

let session: AppSession;
let page: Page;

beforeAll(async () => {
  session = await openApp();
  page = session.page;
}, 60_000);

afterAll(async () => {
  await session?.close();
});

test("gear opens settings: no theme picker, data summary, download", async () => {
  await page.getByRole("button", { name: copy.settings.openButton }).click();
  await page.getByRole("heading", { level: 3, name: copy.settings.title }).waitFor();

  // Theme A–D picker was retired in #441 (Night Glass is the sole active theme)
  expect(await page.getByRole("button", { name: copy.settings.retiredThemePattern }).count()).toBe(
    0,
  );
  await page.getByText(copy.settings.recordsPattern).waitFor();
  expect(await page.getByText(copy.settings.noBackupYet).isVisible()).toBe(true);

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: copy.settings.downloadAll }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^ursa-app-\d{4}-\d{2}-\d{2}\.json$/);
  const file = await download.path();
  const text = await Bun.file(file!).text();
  const dump = JSON.parse(text) as { app: string; data: { spheres: unknown[] } };
  expect(dump.app).toBe("Ursa App");
  expect(dump.data.spheres.length).toBeGreaterThan(0);

  await page.getByRole("button", { name: copy.common.close }).click();
}, 45_000);
