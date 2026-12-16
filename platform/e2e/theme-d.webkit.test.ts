// Theme D "Night Glass" (#441): sole active theme, calmed sky, 5-tier frosted glass,
// sky tiles, refined typography scale, and desktop floating panel. WebKit, iPhone 390 width.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Page } from "playwright";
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

test("Night Glass is the sole active theme with dark sky status-bar chrome", async () => {
  expect(await page.locator("html").getAttribute("data-skin")).toBe("D");
  const bar = page.locator('meta[name="apple-mobile-web-app-status-bar-style"]');
  expect(await bar.getAttribute("content")).toBe("black-translucent");
  const color = page.locator('meta[name="theme-color"]');
  expect(await color.getAttribute("content")).toBe("#0A0D1A");
});

test("Night Glass: calmed sky, full-width glass panel without side seams, borderless rows", async () => {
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
  // Used by iPhone to tint the status bar (#0A0D1A)
  expect(look.page).toBe("rgb(10, 13, 26)");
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
