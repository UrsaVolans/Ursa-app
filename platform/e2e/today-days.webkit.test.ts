// P5.3 / #191: header and day strip on Today. WebKit, iPhone 390×844.
// Dots (#67), centering, and no edge clipping (#89). Data from db:seed (fictitious).
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type ConsoleMessage, type Page, webkit } from "playwright";
import { addDays, today } from "../src/lib/dates";
import { copy } from "./support/copy";
import { signIn } from "./support/session";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";

let browser: Browser;
let page: Page;
const errors: string[] = [];

beforeAll(async () => {
  browser = await webkit.launch();
  page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
    reducedMotion: "no-preference",
  });
  page.on("pageerror", (e) => errors.push(e.message));

  await signIn(page);
  await page.locator('[data-slot="days"] [data-slot="day"].today').waitFor();
  // Day circles arrive from the server immediately, while the strip centers only after hydration:
  // without waiting, the first test could look for an adjacent day in an uncentered strip (#308).
  await stripSettled();
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

const dayBtn = (d: string) => page.locator(`[data-slot="days"] [data-slot="day"][data-d="${d}"]`);

async function checkCentered(day: string) {
  await page.waitForFunction(
    (d) => {
      const strip = document.querySelector('[data-slot="days"]');
      const el = document.querySelector(`[data-slot="days"] [data-d="${d}"]`);
      if (!strip || !el) return false;
      const br = strip.getBoundingClientRect();
      const er = el.getBoundingClientRect();
      const want = strip.scrollLeft + (er.left + er.right) / 2 - (br.left + br.right) / 2;
      const max = Math.max(0, strip.scrollWidth - strip.clientWidth);
      const clamped = Math.min(max, Math.max(0, want));
      return Math.abs(strip.scrollLeft - clamped) < 1.5;
    },
    day,
    { timeout: 3000 },
  );
}

/** Outermost visible days fit completely inside the strip (#89). Wait for settling after scroll-snap. */
async function waitEdgesInside() {
  await page.waitForFunction(
    () => {
      const strip = document.querySelector('[data-slot="days"]')!;
      const br = strip.getBoundingClientRect();
      const days = [...strip.querySelectorAll('[data-slot="day"]')].filter((el) => {
        const r = el.getBoundingClientRect();
        // Exclude pulse scale: take only days that actually intersect the strip
        return r.width > 0 && r.right > br.left + 0.5 && r.left < br.right - 0.5;
      });
      if (days.length === 0) return false;
      const tol = 1.25;
      const first = days[0]!.getBoundingClientRect();
      const last = days[days.length - 1]!.getBoundingClientRect();
      return first.left >= br.left - tol && last.right <= br.right + tol;
    },
    undefined,
    { timeout: 3000 },
  );
}

/** Strip has settled: day pulse and indicator move finished, selected day is centered,
 *  outermost days are unclipped. Replaces fixed wait (#270): 500 ms could be too short on slow CI. */
async function stripSettled() {
  await page.waitForFunction(
    () => {
      const strip = document.querySelector('[data-slot="days"]');
      return (
        !!strip?.querySelector('[data-slot="day"].sel') &&
        strip.getAnimations({ subtree: true }).length === 0
      );
    },
    undefined,
    { timeout: 5000 },
  );
  const sel = await page.locator('[data-slot="days"] [data-slot="day"].sel').getAttribute("data-d");
  await checkCentered(sel!);
  await waitEdgesInside();
}

test("header: month, grouping, settings; ↶ hidden on today", async () => {
  const month = copy.dates.months[Number(today().slice(5, 7)) - 1];
  expect(await page.getByRole("heading", { level: 1 }).textContent()).toBe(month);
  expect(await page.getByRole("button", { name: copy.today.groupingButtonPattern }).count()).toBe(
    1,
  );
  expect(await page.getByRole("button", { name: copy.settings.openButton }).count()).toBe(1);
  expect(await page.getByRole("button", { name: copy.today.backToToday }).count()).toBe(0);
}, 30_000);

test("tap day: pulse, underline, center, ↶; no clipping at 390 px", async () => {
  const neighbor = await page.evaluate(() => {
    const strip = document.querySelector('[data-slot="days"]')!;
    const br = strip.getBoundingClientRect();
    const sel = strip.querySelector(".sel");
    const week = sel?.closest('[data-slot="week"]');
    const el = [...strip.querySelectorAll('[data-slot="day"]:not(.sel)')].find((day) => {
      const r = day.getBoundingClientRect();
      return (
        r.width > 0 &&
        r.left >= br.left &&
        r.right <= br.right &&
        (!week || day.closest('[data-slot="week"]') === week)
      );
    });
    return (el as HTMLElement | undefined)?.dataset.d;
  });
  expect(neighbor).toBeTruthy();

  const beforeBar = await page
    .locator('[data-slot="daybar"]')
    .evaluate((el) => getComputedStyle(el).transform);

  await dayBtn(neighbor!).tap();
  await page.waitForSelector(`[data-slot="days"] [data-d="${neighbor}"].sel`);
  expect(await dayBtn(neighbor!).evaluate((el) => el.classList.contains("dpulse"))).toBe(true);
  // The indicator starts inside requestAnimationFrame (useStripMotion): on slow WebKit, a fixed
  // 150 ms pause may not be enough before the first transition frame (#386)
  await page.waitForFunction(
    (prev) => {
      const bar = document.querySelector('[data-slot="daybar"]');
      return !!bar && getComputedStyle(bar).transform !== prev;
    },
    beforeBar,
    { timeout: 3000 },
  );
  expect(await page.getByRole("button", { name: copy.today.backToToday }).count()).toBe(1);

  await checkCentered(neighbor!);
  await waitEdgesInside();

  await page.getByRole("button", { name: copy.today.backToToday }).tap();
  await page.waitForSelector('[data-slot="days"] [data-slot="day"].today.sel');
  expect(await page.getByRole("button", { name: copy.today.backToToday }).count()).toBe(0);
  await checkCentered(today());
  await waitEdgesInside();
}, 30_000);

test("dot above tomorrow from seed (#67); no dot on today", async () => {
  const tomorrow = addDays(today(), 1);
  await dayBtn(tomorrow).waitFor({ state: "attached" });
  // Seed: seed-task-4 on tomorrow
  expect(await dayBtn(tomorrow).evaluate((el) => el.classList.contains("planned"))).toBe(true);
  expect(await page.locator('[data-slot="days"] [data-slot="day"].today.planned').count()).toBe(0);
  const dot = await dayBtn(tomorrow).evaluate((el) => {
    const cs = getComputedStyle(el, "::before");
    return { content: cs.content, w: cs.width, bg: cs.backgroundColor };
  });
  expect(dot.content).not.toBe("none");
  const vars = await page.evaluate(() => {
    const probe = document.createElement("i");
    probe.style.cssText =
      "position:absolute;width:var(--sp-3);height:var(--sp-3);background:var(--frost-on-sky-ink)";
    document.body.append(probe);
    const cs = getComputedStyle(probe);
    const out = { size: cs.width, color: cs.backgroundColor };
    probe.remove();
    return out;
  });
  expect(dot.w).toBe(vars.size);
  expect(dot.bg).toBe(vars.color);
}, 30_000);

test("scrolling to edge loads more days, tap without clipping", async () => {
  // Previous test ends with a tap: wait for strip to settle before scrolling
  // to the edge (#279, #270). Scrolling at the end of post-tap motion is covered by test #282 below.
  await stripSettled();
  const before = await page.evaluate(
    () => document.querySelectorAll('[data-slot="days"] [data-slot="week"]').length,
  );
  await page.locator('[data-slot="days"]').evaluate((el) => {
    el.scrollLeft = el.scrollWidth;
  });
  await page.waitForFunction(
    (n) => document.querySelectorAll('[data-slot="days"] [data-slot="week"]').length > n,
    before,
    { timeout: 3000 },
  );
  const edge = await page.evaluate(() => {
    const strip = document.querySelector('[data-slot="days"]')!;
    const br = strip.getBoundingClientRect();
    const el = [...strip.querySelectorAll('[data-slot="day"]:not(.sel)')].find((day) => {
      const r = day.getBoundingClientRect();
      return r.width > 0 && r.left >= br.left && r.right <= br.right;
    });
    return (el as HTMLElement | undefined)?.dataset.d;
  });
  expect(edge).toBeTruthy();
  await dayBtn(edge!).tap();
  await page.waitForSelector(`[data-slot="days"] [data-d="${edge}"].sel`);
  await checkCentered(edge!);
  await waitEdgesInside();
  expect(errors).toEqual([]);
}, 30_000);

test("scrolling to edge right after tapping a day loads more days (#282)", async () => {
  await stripSettled();
  const target = await page.evaluate(() => {
    const strip = document.querySelector('[data-slot="days"]')!;
    const br = strip.getBoundingClientRect();
    const el = [...strip.querySelectorAll('[data-slot="day"]:not(.sel)')].find((day) => {
      const r = day.getBoundingClientRect();
      return r.width > 0 && r.left >= br.left && r.right <= br.right;
    });
    return (el as HTMLElement | undefined)?.dataset.d;
  });
  expect(target).toBeTruthy();
  const before = await page.evaluate(
    () => document.querySelectorAll('[data-slot="days"] [data-slot="week"]').length,
  );
  // Tap, then ~0.4 s later scroll to edge: end of strip motion window (450 ms), where
  // centering used to cancel delayed loading. Wait one rAF after tap so smooth scrolling
  // to the day starts, then jump to the edge with behavior: "instant" to avoid racing on slow WebKit (#282, #386).
  await page.evaluate(async (d) => {
    const strip = document.querySelector('[data-slot="days"]')!;
    strip.querySelector<HTMLElement>(`[data-slot="day"][data-d="${d}"]`)!.click();
    await new Promise((r) => requestAnimationFrame(r));
    await new Promise((r) => setTimeout(r, 380));
    strip.scrollTo({ left: strip.scrollWidth, behavior: "instant" });
  }, target!);
  await page.waitForFunction(
    (n) => document.querySelectorAll('[data-slot="days"] [data-slot="week"]').length > n,
    before,
    { timeout: 3000 },
  );
  await page.waitForSelector(`[data-slot="days"] [data-d="${target}"].sel`);
  // The strip stays where it was scrolled and does not jump back to the selection (#500)
  await waitEdgesInside();
  expect(errors).toEqual([]);
}, 30_000);

test("keeps scrolling into the future without jumping back to the selected day (#500)", async () => {
  // The previous test leaves the strip where it was scrolled: wait only for motion to end
  await page.waitForFunction(
    () =>
      document.querySelector('[data-slot="days"]')!.getAnimations({ subtree: true }).length === 0,
  );
  const weeks = () =>
    page.evaluate(() => document.querySelectorAll('[data-slot="days"] [data-slot="week"]').length);
  const start = await weeks();
  for (let i = 0; i < 4; i++) {
    const before = await weeks();
    await page.locator('[data-slot="days"]').evaluate((el) => {
      el.scrollTo({ left: el.scrollWidth, behavior: "instant" });
    });
    await page.waitForFunction(
      (n) => document.querySelectorAll('[data-slot="days"] [data-slot="week"]').length > n,
      before,
      { timeout: 3000 },
    );
  }
  expect(await weeks()).toBeGreaterThanOrEqual(start + 4);
  await page.waitForTimeout(600);
  // Still at the far (future) end: the selected day is out of view, nothing pulled the strip back
  const state = await page.evaluate(() => {
    const strip = document.querySelector('[data-slot="days"]')!;
    const br = strip.getBoundingClientRect();
    const sel = strip.querySelector('[data-slot="day"].sel')!.getBoundingClientRect();
    return {
      selVisible: sel.right > br.left && sel.left < br.right,
      fromEnd: strip.scrollWidth - strip.clientWidth - strip.scrollLeft,
    };
  });
  expect(state.selVisible).toBe(false);
  expect(state.fromEnd).toBeLessThan(await page.evaluate(() => innerWidth));
  await waitEdgesInside();
  expect(errors).toEqual([]);
}, 30_000);

test("filter persists after reload without hydration warning", async () => {
  await page.goto(BASE + "/");
  await page.waitForLoadState("networkidle");
  const filters = page.getByRole("group", { name: copy.today.filter.groupLabel });
  await filters.getByRole("button", { name: copy.today.filter.tasks, exact: true }).click();

  const hydrationWarnings: string[] = [];
  const collectConsoleError = (message: ConsoleMessage) => {
    if (message.type() !== "error") return;
    if (/hydrat|didn't match/i.test(message.text())) hydrationWarnings.push(message.text());
  };
  page.on("console", collectConsoleError);
  try {
    await page.reload();
    await page.waitForLoadState("networkidle");

    const reloadedFilters = page.getByRole("group", { name: copy.today.filter.groupLabel });
    await reloadedFilters.waitFor();
    expect(
      await reloadedFilters
        .getByRole("button", { name: copy.today.filter.tasks, exact: true })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    expect(
      await reloadedFilters
        .getByRole("button", { name: copy.today.filter.all, exact: true })
        .getAttribute("aria-pressed"),
    ).toBe("false");
    expect(hydrationWarnings).toEqual([]);
  } finally {
    page.off("console", collectConsoleError);
  }
}, 30_000);
