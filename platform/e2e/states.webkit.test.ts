// Loading, offline and failed save (#661): grey rows, "Could not load", the notice over shown
// records, and the strip of a sheet whose "Save" failed. No error codes anywhere.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Page } from "playwright";
import { copy } from "./support/copy";
import { type AppSession, E2E_URL, openApp } from "./support/session";

const SERVER = "**/_serverFn/**";
const TEXT = "Order the shelf brackets";

let session: AppSession;
let page: Page;

beforeAll(async () => {
  session = await openApp();
  page = session.page;
}, 60_000);

afterAll(async () => {
  await session?.close();
});

const tab = (name: string) =>
  page.getByRole("navigation", { name: copy.nav.label }).getByRole("link", { name }).click();
const noCodes = async () =>
  expect(await page.getByText(copy.states.errorCodePattern).count()).toBe(0);

test("a list that is late shows grey rows, one that fails says so", async () => {
  await page.goto(E2E_URL + "/menu");
  await page.waitForLoadState("networkidle");
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(SERVER, async (route) => {
    await held;
    await route.abort();
  });
  await tab(copy.nav.projects);
  await page.locator('[data-slot="skel-row"]').first().waitFor();
  release();
  await page.locator('[data-slot="load-error"]').waitFor();
  await noCodes();
  await page.unroute(SERVER);
  await page.getByRole("button", { name: copy.states.tryAgain }).click();
  await page.locator('[data-slot="load-error"]').waitFor({ state: "detached" });
}, 45_000);

test("a failed save keeps the sheet and the text", async () => {
  await page.goto(E2E_URL + "/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: copy.nav.quickAddButton, exact: true }).click();
  const field = page.getByLabel(copy.quickAdd.text, { exact: true });
  await field.fill(TEXT);
  await page.route(SERVER, (route) => route.abort());
  await page.getByRole("button", { name: copy.quickAdd.saveTaskPattern }).click();
  await page.getByText(copy.states.notSaved).waitFor();
  expect(await field.inputValue()).toBe(TEXT);
  await noCodes();
  await page.unroute(SERVER);
}, 45_000);

test("shown records without a connection: a notice, and nothing can be changed", async () => {
  await page.goto(E2E_URL + "/");
  await page.waitForLoadState("networkidle");
  await page.route(SERVER, (route) => route.abort());
  // Records go stale after 15 s and are asked for again when the window is looked at
  await page.waitForTimeout(15_500);
  await page.evaluate(() => window.dispatchEvent(new Event("visibilitychange")));
  await page.getByText(copy.states.offlineTitle).waitFor();
  const plus = page.getByRole("button", { name: copy.nav.quickAddButton, exact: true });
  expect(await plus.isDisabled()).toBe(true);
  await noCodes();
  await page.unroute(SERVER);
  await page.getByRole("button", { name: copy.states.tryAgain }).click();
  await page.getByText(copy.states.offlineTitle).waitFor({ state: "detached" });
}, 60_000);
