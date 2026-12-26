// Menu (#332, #661): tiles of what works and a list of what is planned, directly on the sky;
// hidden items close up, and with everything hidden one card leads to Settings.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Page } from "playwright";
import { redChannel } from "./support/pixels";
import { copy } from "./support/copy";
import { type AppSession, E2E_URL, openApp } from "./support/session";

const HIDDEN_KEY = "ursa.menu-hidden";
const SOON = ["events", "shopping", "subscriptions", "medicine", "pets", "breathing"];
const ALL = ["habits", "inbox", "ideas", "notes", ...SOON];

let session: AppSession;
let page: Page;

beforeAll(async () => {
  session = await openApp();
  page = session.page;
}, 60_000);

afterAll(async () => {
  await page?.evaluate((key) => localStorage.removeItem(key), HIDDEN_KEY);
  await session?.close();
});

async function openMenu(hidden: string[] = []) {
  await page.evaluate(({ key, value }) => localStorage.setItem(key, value), {
    key: HIDDEN_KEY,
    value: JSON.stringify(hidden),
  });
  await page.goto(E2E_URL + "/menu");
  await page.waitForLoadState("networkidle");
  await page.getByRole("heading", { level: 1, name: copy.menu.title }).waitFor();
}

const tiles = () => page.locator('[data-slot="menu-grid"] > [data-menu-tile]');

test("Menu has no panel: four tiles, the planned list, and navigation to habits", async () => {
  const nav = page.getByRole("navigation", { name: copy.nav.label });
  await nav.getByRole("link", { name: copy.nav.menu }).click();
  await page.waitForURL(E2E_URL + "/menu");
  await page.getByRole("heading", { level: 1, name: copy.menu.title }).waitFor();
  await page.waitForLoadState("networkidle");
  await openMenu();

  expect(await page.locator('[data-slot="panel"]').count()).toBe(0);
  expect(await tiles().count()).toBe(4);
  expect(await page.locator("[data-menu-tile][data-soon]").count()).toBe(SOON.length);
  expect(await page.getByText(copy.menu.soonPattern).isVisible()).toBe(true);
  expect(await page.locator('[data-slot="menu-group-label"]').allTextContents()).toEqual([
    copy.menu.groups.mindTime,
    copy.menu.groups.moneyStuff,
    copy.menu.groups.careCalm,
  ]);
  const gear = page.locator('[data-slot="sky"] button[data-slot="round"]');
  expect(await gear.getAttribute("aria-label")).toBe(copy.settings.openButton);
  const box = (await tiles().first().boundingBox())!;
  expect([box.y, box.width, box.height]).toEqual([88, 170, 96]);

  await page.getByRole("link", { name: copy.menu.habits }).click();
  await page.waitForURL(E2E_URL + "/habits");
  await page.getByRole("heading", { level: 1, name: copy.habits.allTitle }).waitFor();
  expect(await nav.getByRole("link", { name: copy.nav.menu }).getAttribute("aria-current")).toBe(
    "page",
  );
  await page.getByRole("button", { name: copy.common.back, exact: true }).click();
  await page.waitForURL(E2E_URL + "/menu");
}, 45_000);

test("Inbox opens a sheet; planned items are not buttons", async () => {
  await openMenu();
  await page.getByRole("button", { name: copy.menu.inbox }).click();
  await page.getByRole("dialog", { name: copy.inbox.title }).waitFor();
  await page.getByRole("button", { name: copy.common.close }).click();
  await page.getByRole("dialog", { name: copy.inbox.title }).waitFor({ state: "detached" });

  expect(await page.locator("[data-soon]:is(a, button, [tabindex])").count()).toBe(0);
  await page.locator('[data-menu-tile="events"]').click();
  expect(page.url()).toEndWith("/menu");
}, 45_000);

test("hidden items close up; with all hidden one card opens Settings", async () => {
  await openMenu(["inbox", ...SOON]);
  expect(await tiles().count()).toBe(3);
  expect(await page.getByText(copy.menu.soonPattern).count()).toBe(0);
  expect(await page.locator('[data-slot="menu-group-label"]').count()).toBe(0);

  await openMenu(ALL);
  expect(await page.locator("[data-menu-tile]").count()).toBe(0);
  await page.getByText(copy.menu.allHidden).waitFor();
  await page.getByRole("button", { name: copy.menu.openSettings }).click();
  await page.getByRole("dialog", { name: copy.settings.title }).waitFor();
}, 45_000);

test("tiles blur the lake; the list fades only where there is something to scroll to (#678)", async () => {
  const look = () =>
    page.evaluate(() => {
      const list = document.querySelector<HTMLElement>('[data-slot="menu-sections"]')!;
      const css = (el: Element, pseudo?: string) =>
        getComputedStyle(el, pseudo) as CSSStyleDeclaration & {
          webkitMaskImage: string;
        };
      const tile = css(document.querySelector('[data-slot="tile-lake"]')!, "::before");
      const mask = css(list).maskImage || css(list).webkitMaskImage;
      return {
        blur: tile.filter,
        top: mask !== "none",
        bottom: css(list.parentElement!, "::after").opacity === "1",
      };
    });
  await openMenu(SOON);
  await page.waitForTimeout(300);
  expect(await look()).toEqual({ blur: "blur(17px) saturate(1.19)", top: false, bottom: false });

  await page.setViewportSize({ width: 390, height: 568 });
  await openMenu();
  await page.waitForTimeout(300);
  expect(await look()).toEqual({ blur: "blur(17px) saturate(1.19)", top: false, bottom: true });
  await page
    .locator('[data-slot="menu-sections"]')
    .evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await page.waitForTimeout(300);
  expect(await look()).toEqual({ blur: "blur(17px) saturate(1.19)", top: true, bottom: false });
  await page.setViewportSize({ width: 390, height: 844 });
}, 45_000);

test("Menu transmits a colour boundary and softens it in the rendered tile (#730)", async () => {
  await openMenu();
  const box = (await tiles().first().boundingBox())!;
  const clip = {
    x: Math.round(box.x + box.width / 2) - 48,
    y: Math.round(box.y) + 12,
    width: 96,
    height: 1,
  };
  // A sharp black/white edge under the tint. Test with and without the real filter.
  const edge = await page.addStyleTag({
    content:
      '[data-slot="tile-lake"]::before {background:linear-gradient(to right,black 50%,white 50%)!important}',
  });
  try {
    const soft = await redChannel(page, clip);
    const off = await page.addStyleTag({
      content: '[data-slot="tile-lake"]::before {filter:none!important}',
    });
    try {
      const sharp = await redChannel(page, clip);
      expect(soft[90]! - soft[5]!).toBeGreaterThan(50);
      expect(sharp[51]! - sharp[44]!).toBeGreaterThan(70);
      expect(soft[51]! - soft[44]!).toBeLessThan(45);
    } finally {
      await off.evaluate((el) => el.parentNode?.removeChild(el));
    }
  } finally {
    await edge.evaluate((el) => el.parentNode?.removeChild(el));
  }
});
