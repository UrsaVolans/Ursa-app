// Menu screen (#332): tiles; "soon" has no navigation; /habits highlights Menu.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Page } from "playwright";
import { copy } from "./support/copy";
import { type AppSession, E2E_URL, openApp } from "./support/session";

let session: AppSession;
let page: Page;

beforeAll(async () => {
  session = await openApp();
  page = session.page;
}, 60_000);

afterAll(async () => {
  await session?.close();
});

test("Menu tab: tiles and navigation to habits", async () => {
  const nav = page.getByRole("navigation", { name: copy.nav.label });
  await nav.getByRole("link", { name: copy.nav.menu }).click();
  await page.waitForURL(E2E_URL + "/menu");
  await page.getByRole("heading", { level: 1, name: copy.menu.title }).waitFor();
  await page.waitForLoadState("networkidle");

  expect(await page.locator("[data-menu-tile]").count()).toBe(6);
  expect(await page.locator("[data-menu-tile][data-soon]").count()).toBe(4);
  // No round buttons in the header — only the title (owner decision)
  expect(await page.locator('[data-slot="top"] [data-slot="round"]').count()).toBe(0);

  await page.getByRole("link", { name: copy.menu.habits }).click();
  await page.waitForURL(E2E_URL + "/habits");
  await page.getByRole("heading", { level: 1, name: copy.habits.allTitle }).waitFor();
  expect(await nav.getByRole("link", { name: copy.nav.menu }).getAttribute("aria-current")).toBe(
    "page",
  );

  // Back returns where we came from
  await page.getByRole("link", { name: copy.common.back }).click();
  await page.waitForURL(E2E_URL + "/menu");
}, 45_000);

test("Inbox opens sheet; soon tiles do nothing", async () => {
  await page.goto(E2E_URL + "/menu");
  await page.waitForURL(E2E_URL + "/menu");
  await page.waitForLoadState("networkidle");
  await page.getByRole("heading", { level: 1, name: copy.menu.title }).waitFor();

  await page.getByRole("button", { name: copy.menu.inbox }).click();
  await page.getByRole("dialog", { name: copy.inbox.title }).waitFor();
  await page.getByRole("button", { name: copy.common.close }).click();
  await page.getByRole("dialog", { name: copy.inbox.title }).waitFor({ state: "detached" });

  await page.locator('[data-menu-tile="diary"]').click();
  expect(page.url()).toEndWith("/menu");
  expect(await page.getByRole("heading", { level: 1, name: copy.diary.title }).count()).toBe(0);
}, 45_000);
