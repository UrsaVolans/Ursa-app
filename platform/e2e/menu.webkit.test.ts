// Menu screen (#332, #445): grouped module tiles over sky; "soon" tiles are recessed and inert;
// /habits highlights Menu.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Page } from "playwright";
import { copy } from "./support/copy";
import { type AppSession, E2E_URL, openApp, tokenColor } from "./support/session";

let session: AppSession;
let page: Page;

beforeAll(async () => {
  session = await openApp();
  page = session.page;
}, 60_000);

afterAll(async () => {
  await session?.close();
});

test("Menu tab: grouped tiles over sky, recessed soon tiles, and navigation to habits", async () => {
  const nav = page.getByRole("navigation", { name: copy.nav.label });
  await nav.getByRole("link", { name: copy.nav.menu }).click();
  await page.waitForURL(E2E_URL + "/menu");
  await page.getByRole("heading", { level: 1, name: copy.menu.title }).waitFor();
  await page.waitForLoadState("networkidle");

  // Tiles float directly over the starry sky without an outer glass panel
  expect(await page.locator('[data-slot="panel"]').count()).toBe(0);

  // 4 active + 7 upcoming modules across grouped sections; retired Diary tile is absent
  expect(await page.locator("[data-menu-tile]").count()).toBe(11);
  expect(await page.locator("[data-menu-tile][data-soon]").count()).toBe(7);
  expect(await page.locator('[data-menu-tile="diary"]').count()).toBe(0);

  const headings = await page.locator('[data-slot="menu-group-label"]').allTextContents();
  expect(headings).toEqual([
    copy.menu.groups.mindTime,
    copy.menu.groups.moneyStuff,
    copy.menu.groups.careCalm,
  ]);

  // The only round button in the header is the Settings gear (#536)
  const gear = page.locator('[data-slot="top"] [data-slot="round"]');
  expect(await gear.count()).toBe(1);
  expect(await gear.getAttribute("aria-label")).toBe(copy.settings.openButton);

  // Active tiles use bright white-frost sky glass; upcoming tiles recede with dashed border and no shadow
  const look = await page.evaluate(() => {
    const active = document.querySelector('[data-menu-tile="habits"]')!;
    const soon = document.querySelector('[data-menu-tile="ideas"]')!;
    const a = getComputedStyle(active);
    const s = getComputedStyle(soon);
    return {
      activeBg: a.backgroundImage,
      activeBlur:
        a.backdropFilter || (a as unknown as { webkitBackdropFilter: string }).webkitBackdropFilter,
      soonBorderStyle: s.borderTopStyle,
      soonShadow: s.boxShadow,
      soonBg: s.backgroundColor,
    };
  });
  expect(look.activeBg).toContain("linear-gradient");
  expect(look.activeBlur).toContain("blur");
  expect(look.soonBorderStyle).toBe("dashed");
  expect(look.soonShadow).toBe("none");
  expect(look.soonBg).toBe(await tokenColor(page, "--frost-tile-soon"));

  await page.getByRole("link", { name: copy.menu.habits }).click();
  await page.waitForURL(E2E_URL + "/habits");
  await page.getByRole("heading", { level: 1, name: copy.habits.allTitle }).waitFor();
  expect(await nav.getByRole("link", { name: copy.nav.menu }).getAttribute("aria-current")).toBe(
    "page",
  );

  // Back returns where we came from
  await page.getByRole("button", { name: copy.common.back, exact: true }).click();
  await page.waitForURL(E2E_URL + "/menu");
}, 45_000);

test("Inbox opens sheet; soon tiles are inert", async () => {
  await page.goto(E2E_URL + "/menu");
  await page.waitForURL(E2E_URL + "/menu");
  await page.waitForLoadState("networkidle");
  await page.getByRole("heading", { level: 1, name: copy.menu.title }).waitFor();

  await page.getByRole("button", { name: copy.menu.inbox }).click();
  await page.getByRole("dialog", { name: copy.inbox.title }).waitFor();
  await page.getByRole("button", { name: copy.common.close }).click();
  await page.getByRole("dialog", { name: copy.inbox.title }).waitFor({ state: "detached" });

  for (const id of [
    "ideas",
    "events",
    "shopping",
    "subscriptions",
    "medicine",
    "pets",
    "breathing",
  ]) {
    const tile = page.locator(`[data-menu-tile="${id}"]`);
    expect(await tile.getAttribute("aria-disabled")).toBe("true");
  }
  await page.locator('[data-menu-tile="ideas"]').click();
  expect(page.url()).toEndWith("/menu");
}, 45_000);
