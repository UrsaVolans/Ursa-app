// Variant 2: day-summary pull-down on Today. Stage 1 — by handle; Stage 2 — header fixed,
// list scrolls inside panel, pull-down drags by filter and list at top, open summary
// is remembered, no pull-to-refresh on Today. WebKit, iPhone 390×844.
// Touch gestures use synthetic touch events (in WebKit without iOS, new Touch() is unavailable):
// tests verify gesture routing (sheet vs. scroll); browser-native touch scrolling is not exercised here.
import { afterAll, beforeAll, beforeEach, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";
import { copy } from "./support/copy";
import { signIn } from "./support/session";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const HOLD_MS = 500;

let browser: Browser;
let page: Page;
const errors: string[] = [];
let firstTest = true;

/** Reset screen to a clean state so one failed test does not break subsequent ones (#386). */
async function resetToday() {
  await page.mouse.up().catch(() => {});
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    localStorage.setItem("lifeapp.summaryHint", "1");
    localStorage.removeItem("lifeapp.summaryOpen");
  });
  await page.goto(BASE + "/");
  await page.waitForLoadState("networkidle");
  await page.locator('[data-slot="parts"]').waitFor();
  await waitClosed();
}

beforeAll(async () => {
  browser = await webkit.launch();
  page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  page.on("pageerror", (e) => errors.push(e.message));
  await signIn(page);
  await page.locator('[data-slot="parts"]').waitFor();
}, 60_000);

beforeEach(async () => {
  // First test checks the first-run hint before summaryHint is written to localStorage
  if (firstTest) {
    firstTest = false;
    return;
  }
  await resetToday();
});

afterAll(async () => {
  await browser?.close();
});

const grip = () => page.locator('[data-slot="summary-grip"]');
const box = () => page.locator('[data-slot="summary-box"]');
const scroller = () => page.locator('[data-slot="today-scroll"]');
const height = async () => (await box().boundingBox())?.height ?? 0;

/** Summary is fully open: panel is shifted by the summary height and spring settled. */
const waitOpen = () =>
  page.waitForFunction(() => {
    const b = document.querySelector('[data-slot="summary-box"]') as HTMLElement;
    const inner = document.querySelector('[data-slot="summary-inner"]') as HTMLElement;
    const panel = document.querySelector('[data-slot="panel"]') as HTMLElement;
    return (
      b.offsetHeight > 0 &&
      Math.abs(b.offsetHeight - inner.offsetHeight) < 1 &&
      Math.abs(panel.getBoundingClientRect().top - b.getBoundingClientRect().bottom) < 1 &&
      !panel.hasAttribute("data-pulling")
    );
  });
/** Summary is closed: no gap, panel in place, spring settled. */
const waitClosed = () =>
  page.waitForFunction(() => {
    const b = document.querySelector('[data-slot="summary-box"]') as HTMLElement;
    const panel = document.querySelector('[data-slot="panel"]') as HTMLElement;
    // Without waiting for the spring to finish, it still oscillates near zero and briefly returns subpixels
    return (
      b.offsetHeight === 0 && panel.style.transform === "" && !panel.hasAttribute("data-pulling")
    );
  });

/** Touch drag from (x, y) by dy downward (negative = upward) in steps, like on a phone. */
async function swipe(x: number, y: number, dy: number, steps = 10) {
  await page.evaluate(
    ({ x, y, dy, steps }) => {
      const target = document.elementFromPoint(x, y)!;
      const fire = (type: string, cy: number, down: boolean) => {
        const t = { identifier: 7, target, clientX: x, clientY: cy, pageX: x, pageY: cy };
        const e = new Event(type, { bubbles: true, cancelable: true });
        Object.defineProperty(e, "touches", { value: down ? [t] : [] });
        Object.defineProperty(e, "targetTouches", { value: down ? [t] : [] });
        Object.defineProperty(e, "changedTouches", { value: [t] });
        target.dispatchEvent(e);
      };
      fire("touchstart", y, true);
      for (let i = 1; i <= steps; i++) fire("touchmove", y + (dy * i) / steps, true);
      fire("touchend", y + dy, false);
    },
    { x, y, dy, steps },
  );
}

test("first run: hint, pull-down closed", async () => {
  await page.getByText(copy.summary.hint).waitFor();
  // Hint peeks and closes the pull-down
  await waitClosed();
  expect(await grip().getAttribute("aria-expanded")).toBe("false");
}, 30_000);

test("tap handle opens summary with real data; Escape closes", async () => {
  await page.getByRole("button", { name: copy.summary.showButton }).click();
  const sum = page.getByRole("region", { name: copy.summary.regionLabel });
  await waitOpen();
  expect(await grip().getAttribute("aria-expanded")).toBe("true");
  // Only the photo of the day and the time by sphere, with no tiles (#537)
  expect(await sum.locator('[data-slot="sum-tile"]').count()).toBe(0);
  expect(await sum.locator('[data-slot="sum-photo"]').isVisible()).toBe(true);
  expect(await sum.locator('[data-slot="sum-total"]').textContent()).toMatch(/tracked$/);
  // The horizon divides them: photo above the shore, time on the water
  const at = await sum.evaluate((el) => {
    const box = (s: string) => el.querySelector(s)!.getBoundingClientRect();
    return {
      water: document.querySelector('[data-art="treeline"]')!.getBoundingClientRect().bottom,
      photo: box('[data-slot="sum-photo"]').bottom,
      total: box('[data-slot="sum-total"]').top,
    };
  });
  expect(at.photo).toBeLessThan(at.water);
  expect(Math.abs(at.total - at.water)).toBeLessThanOrEqual(2);

  await grip().focus();
  await page.keyboard.press("Escape");
  await waitClosed();
}, 30_000);

test("drag handle down opens, up closes", async () => {
  const g = (await grip().boundingBox())!;
  const x = g.x + g.width / 2;
  const y = g.y + g.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) {
    await page.mouse.move(x, y + i * 30);
    await page.waitForTimeout(16);
  }
  expect(await height()).toBeGreaterThan(100);
  // Glass must stay put while the sheet is moving: no fractional opacity, no will-change on the panel.
  const moving = await page.evaluate(() => {
    const inner = document.querySelector('[data-slot="summary-inner"]') as HTMLElement;
    const panel = document.querySelector('[data-slot="panel"]') as HTMLElement;
    const blur =
      getComputedStyle(panel).backdropFilter ||
      (getComputedStyle(panel) as CSSStyleDeclaration & { webkitBackdropFilter: string })
        .webkitBackdropFilter;
    return {
      opacity: getComputedStyle(inner).opacity,
      blur,
      willChange: panel.style.willChange,
    };
  });
  expect(moving.opacity).toBe("1");
  expect(moving.blur).not.toBe("none");
  expect(moving.willChange).toBe("");
  await page.mouse.up();
  await waitOpen();
  expect(await grip().getAttribute("aria-expanded")).toBe("true");

  // Handle moved down together with the panel
  const g2 = (await grip().boundingBox())!;
  expect(g2.y).toBeGreaterThan(g.y + 100);
  await page.mouse.move(x, g2.y + g2.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) {
    await page.mouse.move(x, g2.y - i * 40);
    await page.waitForTimeout(16);
  }
  expect(await height()).toBeLessThan(100);
  await page.mouse.up();
  await waitClosed();
}, 30_000);

test("header stays fixed: list scrolls inside panel, not page", async () => {
  const head = page.getByRole("heading", { level: 1 });
  const before = (await head.boundingBox())!.y;
  const room = await scroller().evaluate((el) => el.scrollHeight - el.clientHeight);
  expect(room).toBeGreaterThan(100);
  await scroller().evaluate((el) => (el.scrollTop = 200));
  await page.waitForTimeout(100);
  expect((await head.boundingBox())!.y).toBe(before);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect(
    await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight),
  ).toBeLessThanOrEqual(0);
  await scroller().evaluate((el) => (el.scrollTop = 0));
}, 30_000);

test("touch: list at top drags sheet, middle of list scrolls, filter drags sheet", async () => {
  const card = (await page
    .locator('[data-slot="twrap"] [data-slot="card"]')
    .first()
    .boundingBox())!;
  const x = card.x + card.width / 2;

  // List at top: drag down opens
  await swipe(x, card.y + card.height / 2, 320);
  await waitOpen();
  // Open summary: drag up on list closes (cards moved below bottom bar,
  // drag by part heading — it is also inside the list), with margin past the initial pullClaim step (-45 px)
  const head = (await page.locator('[data-slot="parthead"] h2').first().boundingBox())!;
  await swipe(head.x + head.width / 2, head.y + head.height / 2, -450);
  await waitClosed();

  // Scrolled list: drag down scrolls, pull-down does not move
  await scroller().evaluate((el) => (el.scrollTop = 200));
  const mid = (await scroller().boundingBox())!;
  await swipe(x, mid.y + mid.height / 2, 200);
  await page.waitForTimeout(300);
  expect(await grip().getAttribute("aria-expanded")).toBe("false");
  expect(await height()).toBe(0);

  // By the grouping row: drags pull-down even when list is scrolled
  const f = (await page.locator('[data-slot="modes"]').boundingBox())!;
  await swipe(f.x + f.width / 2, f.y + f.height / 2, 320);
  await waitOpen();
  await page.getByRole("button", { name: copy.summary.hideButton }).click();
  await waitClosed();
  await scroller().evaluate((el) => (el.scrollTop = 0));
}, 30_000);

test("no pull-to-refresh on Today", async () => {
  const head = (await page.getByRole("heading", { level: 1 }).boundingBox())!;
  await swipe(head.x + head.width / 2, head.y + head.height / 2, 200);
  await page.waitForTimeout(100);
  expect(await page.locator('[data-slot="ptr"]').getAttribute("data-on")).toBeNull();
}, 30_000);

test("open summary state persists across visits", async () => {
  await page.getByRole("button", { name: copy.summary.showButton }).click();
  await waitOpen();
  await page.waitForLoadState("networkidle");
  await page.reload();
  await page.locator('[data-slot="parts"]').waitFor();
  await waitOpen();
  await page.locator('[data-slot="summary-grip"][aria-expanded="true"]').waitFor({ timeout: 5000 });

  await page.getByRole("button", { name: copy.summary.hideButton }).click();
  await waitClosed();
  await page.reload();
  await page.locator('[data-slot="parts"]').waitFor();
  await page.waitForTimeout(300);
  expect(await grip().getAttribute("aria-expanded")).toBe("false");
  expect(await height()).toBe(0);
}, 30_000);

test("dragging a task auto-scrolls the list near edges", async () => {
  const card = page.locator('[data-slot="twrap"] [data-slot="card"]').first();
  // Compare order by id: project and minutes on the card load after the title
  const firstId = () => page.locator('[data-slot="twrap"]').first().getAttribute("data-id");
  const before = await firstId();
  const b = (await card.boundingBox())!;
  const x = b.x + b.width / 2;
  const y0 = b.y + b.height / 2;
  const list = (await scroller().boundingBox())!;
  const dock = (await page.locator('[data-slot="navdock"]').boundingBox())!;

  await page.mouse.move(x, y0);
  await page.mouse.down();
  await page.waitForTimeout(HOLD_MS);
  await page.waitForFunction(() => document.querySelector('[data-slot="twrap"].is-drag') != null);

  // Near bottom edge (above bottom bar) — list scrolls down, task stays under the pointer
  await page.mouse.move(x, dock.y - 8, { steps: 8 });
  await page.waitForFunction(() => {
    const s = document.querySelector('[data-slot="today-scroll"]') as HTMLElement;
    return s.scrollTop + s.clientHeight >= s.scrollHeight - 1;
  });
  const dragged = (await page.locator('[data-slot="twrap"].is-drag').boundingBox())!;
  expect(Math.abs(dragged.y + dragged.height / 2 - (dock.y - 8))).toBeLessThan(40);

  // Near top edge — back up, then drop where picked up: nothing changes
  await page.mouse.move(x, list.y + 8, { steps: 8 });
  await page.waitForFunction(
    () => (document.querySelector('[data-slot="today-scroll"]') as HTMLElement).scrollTop === 0,
  );
  await page.mouse.move(x, y0, { steps: 4 });
  await page.mouse.up();
  await page.waitForFunction(() => document.querySelector('[data-slot="twrap"].is-drag') == null);
  expect(await firstId()).toBe(before);
}, 30_000);

test("open summary fits completely, cards not clipped", async () => {
  // iPhone 16 Pro excluding status bar and home indicator (874 − 62 − 34)
  await page.setViewportSize({ width: 402, height: 778 });
  await page.getByRole("button", { name: copy.summary.showButton }).click();
  await waitOpen();
  const cut = await page
    .locator('[data-slot="summary-inner"]')
    .evaluate((el) => el.scrollHeight - el.clientHeight);
  expect(cut).toBeLessThanOrEqual(0);
  await grip().focus();
  await page.keyboard.press("Escape");
  await waitClosed();
  await page.setViewportSize({ width: 390, height: 844 });
}, 30_000);

test("day state: pick mood and energy beside photo, persist across reload, and clear (#537)", async () => {
  const mood = "Calm";
  const energy = "7";
  await page.getByRole("button", { name: copy.summary.showButton }).click();
  await waitOpen();

  await page.locator('[data-slot="sum-state"]').click();
  const sheet = page.locator('[data-slot="daystate-sheet"]');
  await sheet.waitFor();
  await sheet.locator('[data-slot="daystate-moods"] button', { hasText: mood }).click();
  await sheet.locator('[data-slot="daystate-energy"] button', { hasText: energy }).first().click();
  await page.getByRole("button", { name: copy.common.close }).click();
  await sheet.waitFor({ state: "hidden" });

  expect(await page.locator('[data-slot="sum-mood"]').textContent()).toBe(mood);
  expect(await page.locator('[data-slot="sum-energy"]').textContent()).toContain("7 / 10");

  await page.reload();
  await page.waitForLoadState("networkidle");
  await waitOpen();
  expect(await page.locator('[data-slot="sum-mood"]').textContent()).toBe(mood);
  expect(await page.locator('[data-slot="sum-energy"]').textContent()).toContain("7 / 10");

  // Clear state again so seed stays clean
  await page.locator('[data-slot="sum-state"]').click();
  await sheet.waitFor();
  await sheet.locator('[data-slot="daystate-moods"] button', { hasText: mood }).click();
  await sheet.locator('[data-slot="daystate-energy"] button', { hasText: energy }).first().click();
  await page.getByRole("button", { name: copy.common.close }).click();
  await sheet.waitFor({ state: "hidden" });
  expect(await page.locator('[data-slot="sum-state"][data-empty]').count()).toBe(1);

  await grip().focus();
  await page.keyboard.press("Escape");
  await waitClosed();
}, 30_000);

test("no page errors", () => {
  expect(errors).toEqual([]);
});
