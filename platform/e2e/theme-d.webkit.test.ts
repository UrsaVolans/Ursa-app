// Theme D "Text on glass" (Variant 2): selection in settings, sky and glass panel on Today.
// WebKit, iPhone 390 width. Restores theme B at the end — shared test database.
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

async function chooseTheme(name: string) {
  await page.getByRole("button", { name: copy.settings.openButton }).click();
  await page.getByRole("button", { name }).click();
  await page.keyboard.press("Escape");
}

test("theme D: selectable in settings and persists after reload", async () => {
  // D is the default theme, so switch to A first and come back
  await chooseTheme(copy.settings.themeA);
  await page.locator("html[data-skin=A]").waitFor();
  await chooseTheme(copy.settings.themeD);
  await page.locator("html[data-skin=D]").waitFor();
  // Saved in settings: server immediately renders the page in theme D
  await page.waitForLoadState("networkidle");
  await page.reload();
  expect(await page.locator("html").getAttribute("data-skin")).toBe("D");
  // Sky under iPhone status-bar clock (#387)
  const bar = page.locator('meta[name="apple-mobile-web-app-status-bar-style"]');
  expect(await bar.getAttribute("content")).toBe("black-translucent");
});

test("theme D: sky above header, full-width glass panel, tasks as rows", async () => {
  const panel = page.locator('[data-slot="today-screen"] [data-slot="panel"]');
  await panel.locator('[data-slot="twrap"]').first().waitFor();
  const box = await panel.boundingBox();
  expect(box?.x).toBe(0);
  expect(box?.width).toBe(390);

  const look = await panel.evaluate((el) => {
    const s = getComputedStyle(el);
    const card = el.querySelector('[data-slot="twrap"] [data-slot="card"]');
    const sky = getComputedStyle(document.querySelector('[data-slot="app"]')!, "::before");
    return {
      blur:
        s.backdropFilter || (s as unknown as { webkitBackdropFilter: string }).webkitBackdropFilter,
      radius: s.borderTopLeftRadius,
      cardBg: card ? getComputedStyle(card).backgroundColor : null,
      sky: sky.backgroundImage,
      page: getComputedStyle(document.body).backgroundColor,
    };
  });
  expect(look.blur).toContain("blur");
  expect(look.radius).toBe("28px");
  expect(look.cardBg).toBe("rgba(0, 0, 0, 0)");
  expect(look.sky).toContain("frost-sky");
  // Used by iPhone to tint the status bar
  expect(look.page).toBe("rgb(29, 42, 110)");
});

test("theme D: Projects, Spheres, and All habits also have sky and glass panel", async () => {
  for (const path of ["/projects", "/spheres", "/habits"]) {
    await page.goto(E2E_URL + path);
    const panel = page.locator('[data-slot="panel"]');
    await panel.waitFor();
    const box = await panel.boundingBox();
    expect([path, box?.x, box?.width]).toEqual([path, 0, 390]);
    expect(await page.locator('[data-slot="sky"] h1').isVisible()).toBe(true);
  }
  await page.goto(E2E_URL + "/");
  await page.waitForLoadState("networkidle");
});

test("theme D: section enters smoothly without opacity cutting off sky from glass", async () => {
  await page.goto(E2E_URL + "/");
  await page.waitForLoadState("networkidle");
  await page.locator('[data-slot="nav"] a[href="/spheres"]').click();
  const view = page.locator('[data-slot="view"][data-enter]');
  await view.locator('[data-slot="panel"]').waitFor();
  const name = (el: Element) => getComputedStyle(el).animationName;
  expect(await view.evaluate(name)).toBe("none");
  expect(await view.locator('[data-slot="panel"]').evaluate(name)).toBe("glass-enter");
  expect(await view.locator('[data-slot="sky"]').evaluate(name)).toBe("glass-enter");
  // Next test opens Settings from Today
  await page.goto(E2E_URL + "/");
  await page.waitForLoadState("networkidle");
});

test("theme A: no sky or glass panel", async () => {
  await chooseTheme(copy.settings.themeA);
  await page.locator("html[data-skin=A]").waitFor();
  const blur = await page
    .locator('[data-slot="today-screen"] [data-slot="panel"]')
    .evaluate((el) => getComputedStyle(el).backdropFilter);
  expect(blur === "none" || blur === "").toBe(true);
  // Restore default theme for remaining checks
  await chooseTheme(copy.settings.themeD);
});
