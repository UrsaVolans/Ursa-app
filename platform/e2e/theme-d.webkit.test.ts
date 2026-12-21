// Wave 1 themes (#532): Frosted Light (default, lighter mist glass, Window Light, Pearl Edge,
// Cloud Shadow) and Celestial Atlas (opaque ink-navy chart paper, brass gold, Georgia serif titles).
// WebKit, iPhone 390 width.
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

test("Frosted Light is the default theme with blue-hour status-bar chrome", async () => {
  expect(await page.locator("html").getAttribute("data-skin")).toBe("frosted");
  const bar = page.locator('meta[name="apple-mobile-web-app-status-bar-style"]');
  expect(await bar.getAttribute("content")).toBe("black-translucent");
  const color = page.locator('meta[name="theme-color"]');
  expect(await color.getAttribute("content")).toBe("#324B6D");
});

test("Frosted Light: lighter mist sky, full-width glass panel without side seams, borderless rows", async () => {
  const panel = page.locator('[data-slot="today-screen"] [data-slot="panel"]');
  await panel.locator('[data-slot="twrap"]').first().waitFor();
  const box = await panel.boundingBox();
  expect(box?.x).toBe(0);
  expect(box?.width).toBe(390);

  const look = await panel.evaluate((el) => {
    const s = getComputedStyle(el);
    const card = el.querySelector('[data-slot="twrap"] [data-slot="card"]');
    const title = el.querySelector('[data-slot="twrap"] [data-slot="tt"]');
    const sky = getComputedStyle(document.querySelector('[data-slot="app"]')!, "::before");
    const h1 = document.querySelector('[data-slot="sky"] h1');
    const scroll = document.querySelector('[data-slot="today-scroll"]');
    const wl = document.querySelector('[data-slot="window-light"]');
    return {
      blur:
        s.backdropFilter || (s as unknown as { webkitBackdropFilter: string }).webkitBackdropFilter,
      radius: s.borderTopLeftRadius,
      borderLeft: s.borderLeftWidth,
      borderRight: s.borderRightWidth,
      cardBg: card ? getComputedStyle(card).backgroundColor : null,
      rowSize: title ? getComputedStyle(title).fontSize : null,
      rowWeight: title ? getComputedStyle(title).fontWeight : null,
      h1Size: h1 ? getComputedStyle(h1).fontSize : null,
      h1Weight: h1 ? getComputedStyle(h1).fontWeight : null,
      sky: sky.backgroundImage,
      skyFilter: sky.filter,
      page: getComputedStyle(document.body).backgroundColor,
      scrollMask: scroll
        ? getComputedStyle(scroll).maskImage ||
          (getComputedStyle(scroll) as unknown as { webkitMaskImage: string }).webkitMaskImage
        : null,
      windowLightDisplay: wl ? getComputedStyle(wl).display : null,
    };
  });
  expect(look.blur).toContain("blur");
  expect(look.radius).toBe("28px");
  expect(look.borderLeft).toBe("0px");
  expect(look.borderRight).toBe("0px");
  expect(look.cardBg).toBe("rgba(0, 0, 0, 0)");
  expect(look.rowSize).toBe("14px");
  expect(look.rowWeight).toBe("500");
  expect(look.h1Size).toBe("24px");
  expect(look.h1Weight).toBe("700");
  expect(look.sky).toContain("frost-sky");
  expect(look.skyFilter).toContain("brightness");
  expect(look.scrollMask).toContain("linear-gradient");
  expect(look.windowLightDisplay).toBe("block");
  // Used by iPhone to tint the status bar (#324B6D)
  expect(look.page).toBe("rgb(50, 75, 109)");
});

test("Settings switches live between Frosted Light and Celestial Atlas", async () => {
  await page.getByRole("button", { name: copy.settings.openButton }).click();
  await page.getByRole("heading", { level: 3, name: copy.settings.title }).waitFor();

  await page.getByRole("button", { name: copy.settings.themeAtlas, exact: true }).click();
  expect(await page.locator("html").getAttribute("data-skin")).toBe("atlas");
  expect(await page.locator('meta[name="theme-color"]').getAttribute("content")).toBe("#101B2B");

  // Cloud shadow toggle updates data-cloud attribute immediately
  const cloudSwitch = page.getByRole("switch", { name: /Cloud shadow/ });
  expect(await cloudSwitch.getAttribute("aria-checked")).toBe("true");
  await cloudSwitch.click();
  expect(await page.locator("html").getAttribute("data-cloud")).toBe("off");
  await cloudSwitch.click();
  expect(await page.locator("html").getAttribute("data-cloud")).toBe("on");

  await page.getByRole("button", { name: copy.common.close }).click();

  const atlasLook = await page
    .locator('[data-slot="today-screen"] [data-slot="panel"]')
    .evaluate((el) => {
      const s = getComputedStyle(el);
      const h1 = document.querySelector('[data-slot="sky"] h1')!;
      const wl = document.querySelector('[data-slot="window-light"]')!;
      return {
        blur:
          s.backdropFilter ||
          (s as unknown as { webkitBackdropFilter: string }).webkitBackdropFilter,
        radius: s.borderTopLeftRadius,
        h1Font: getComputedStyle(h1).fontFamily,
        h1Weight: getComputedStyle(h1).fontWeight,
        page: getComputedStyle(document.body).backgroundColor,
        windowLightDisplay: getComputedStyle(wl).display,
      };
    });
  expect(atlasLook.blur).toBe("none");
  expect(atlasLook.radius).toBe("16px");
  expect(atlasLook.h1Font.toLowerCase()).toContain("georgia");
  expect(atlasLook.h1Weight).toBe("400");
  expect(atlasLook.page).toBe("rgb(16, 27, 43)");
  expect(atlasLook.windowLightDisplay).toBe("none");

  // Restore Frosted Light so subsequent tests see the default skin
  await page.getByRole("button", { name: copy.settings.openButton }).click();
  await page.getByRole("button", { name: copy.settings.themeFrosted, exact: true }).click();
  await page.getByRole("button", { name: copy.common.close }).click();
  expect(await page.locator("html").getAttribute("data-skin")).toBe("frosted");
});

test("Night Glass: Day summary pull-down tiles render as frosted sky tiles", async () => {
  await page.locator('[data-slot="summary-grip"]').click();
  const tile = page.locator('[data-slot="sum-tile"]').first();
  await tile.waitFor();
  const style = await tile.evaluate((el) => {
    const s = getComputedStyle(el);
    return {
      bg: s.backgroundImage,
      blur:
        s.backdropFilter || (s as unknown as { webkitBackdropFilter: string }).webkitBackdropFilter,
    };
  });
  expect(style.bg).toContain("linear-gradient");
  expect(style.blur).toContain("blur");
  // Close pull-down before subsequent navigation
  await page.locator('[data-slot="summary-grip"]').click();
});

test("Night Glass: Projects, Spheres, All habits, and Diary have sky and full-width glass panel", async () => {
  for (const path of ["/projects", "/spheres", "/habits", "/diary"]) {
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

test("Night Glass: Sign-in uses calmed sky and frosted glass card", async () => {
  const anon = await session.browser.newContext({ viewport: { width: 390, height: 844 } });
  try {
    const loginPage = await anon.newPage();
    await loginPage.goto(E2E_URL + "/login");
    await loginPage.waitForLoadState("networkidle");
    const card = loginPage.locator('[data-slot="auth-card"]');
    await card.waitFor();
    const look = await card.evaluate((el) => {
      const s = getComputedStyle(el);
      const sky = getComputedStyle(
        document.querySelector('[data-slot="auth-screen"]')!,
        "::before",
      );
      return {
        blur:
          s.backdropFilter ||
          (s as unknown as { webkitBackdropFilter: string }).webkitBackdropFilter,
        sky: sky.backgroundImage,
        skyFilter: sky.filter,
      };
    });
    expect(look.blur).toContain("blur");
    expect(look.sky).toContain("frost-sky");
    expect(look.skyFilter).toContain("brightness");
  } finally {
    await anon.close();
  }
});

test("Night Glass: section enters smoothly without opacity cutting off sky from glass", async () => {
  await page.goto(E2E_URL + "/");
  await page.waitForLoadState("networkidle");
  await page.locator('[data-slot="nav"] a[href="/spheres"]').click();
  const view = page.locator('[data-slot="view"][data-enter]');
  await view.locator('[data-slot="panel"]').waitFor();
  const name = (el: Element) => getComputedStyle(el).animationName;
  expect(await view.evaluate(name)).toBe("none");
  expect(await view.locator('[data-slot="panel"]').evaluate(name)).toBe("glass-enter");
  expect(await view.locator('[data-slot="sky"]').evaluate(name)).toBe("glass-enter");
  await page.goto(E2E_URL + "/");
  await page.waitForLoadState("networkidle");
});

test("Night Glass: desktop (> 440 px) floats the glass panel with rounded corners on all sides", async () => {
  await page.setViewportSize({ width: 900, height: 800 });
  const panel = page.locator('[data-slot="today-screen"] [data-slot="panel"]');
  const style = await panel.evaluate((el) => {
    const s = getComputedStyle(el);
    return {
      bottomRadius: s.borderBottomLeftRadius,
      borderLeft: s.borderLeftWidth,
      borderBottom: s.borderBottomWidth,
    };
  });
  expect(style.bottomRadius).toBe("28px");
  expect(style.borderLeft).toBe("1px");
  expect(style.borderBottom).toBe("1px");
  await page.setViewportSize({ width: 390, height: 844 });
});
