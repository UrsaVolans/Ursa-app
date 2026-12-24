// Header and day strip on Today: whole weeks, dots of planned days (#67), no edge clipping (#89).
// WebKit, iPhone 390×844. Data from db:seed (fictitious).
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";
import { addDays, today } from "../src/lib/dates";
import { dayDateLine } from "~/lib/format";
import { copy } from "./support/copy";
import { showToday, signIn } from "./support/session";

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
  // Day circles arrive from the server immediately, while the strip takes its place only after hydration:
  // without waiting, the first test could look for an adjacent day in another week (#308).
  await stripSettled();
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

const dayBtn = (d: string) => page.locator(`[data-slot="days"] [data-slot="day"][data-d="${d}"]`);

/** The week of the day fills the strip from edge to edge. */
async function checkWeek(day: string) {
  await page.waitForFunction(
    (d) => {
      const strip = document.querySelector('[data-slot="days"]');
      const week = strip?.querySelector(`[data-d="${d}"]`)?.closest('[data-slot="week"]');
      if (!strip || !week) return false;
      const br = strip.getBoundingClientRect();
      const wr = week.getBoundingClientRect();
      return Math.abs(wr.left - br.left) < 1.5 && Math.abs(wr.right - br.right) < 1.5;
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
        // Take only days that actually intersect the strip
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

/** Strip has settled: no motion, the week of the selected day is in view, its days are unclipped.
 *  Replaces fixed wait (#270): 500 ms could be too short on slow CI. */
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
  await checkWeek(sel!);
  await waitEdgesInside();
}

test("header: title, date line, Inbox and one-tap groupings", async () => {
  expect(await page.getByRole("heading", { level: 1 }).textContent()).toBe(copy.today.title);
  expect(await page.locator('[data-slot="date-btn"]').textContent()).toBe(dayDateLine(today()));
  expect(await page.locator('[data-slot="inbox-btn"]').count()).toBe(1);
  const modes = page.getByRole("group", { name: copy.today.groupingsLabel }).getByRole("button");
  expect(await modes.count()).toBe(5);
  // Settings live in the Menu header (#536)
  expect(await page.getByRole("button", { name: copy.settings.openButton }).count()).toBe(0);
}, 30_000);

test("tap a day of the week: it is chosen in place, Today in the bottom bar brings today back", async () => {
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

  await dayBtn(neighbor!).tap();
  await page.waitForSelector(`[data-slot="days"] [data-d="${neighbor}"].sel`);
  await checkWeek(neighbor!);
  await waitEdgesInside();

  await showToday(page);
  await checkWeek(today());
  await waitEdgesInside();
}, 30_000);

test("dot above tomorrow from seed (#67); no dot on today", async () => {
  const tomorrow = addDays(today(), 1);
  await dayBtn(tomorrow).waitFor({ state: "attached" });
  // Seed: seed-task-4 on tomorrow
  expect(await dayBtn(tomorrow).evaluate((el) => el.classList.contains("planned"))).toBe(true);
  expect(await page.locator('[data-slot="days"] [data-slot="day"].today.planned').count()).toBe(0);
  const dot = await dayBtn(tomorrow).evaluate((el) => {
    const cs = getComputedStyle(el.querySelector("b")!, "::after");
    return { content: cs.content, w: cs.width, bg: cs.backgroundColor };
  });
  expect(dot.content).not.toBe("none");
  const vars = await page.evaluate(() => {
    const probe = document.createElement("i");
    probe.style.cssText = "position:absolute;width:var(--strip-dot);background:var(--strip-dot-bg)";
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
  // On a slow machine WebKit may still finish the glide of the tap and take the strip back from the
  // edge before the scroll event: ask again until the edge has loaded.
  await page.waitForFunction(
    (n) => {
      const strip = document.querySelector('[data-slot="days"]')!;
      if (strip.querySelectorAll('[data-slot="week"]').length > n) return true;
      strip.scrollTo({ left: strip.scrollWidth, behavior: "instant" });
      return false;
    },
    before,
    { timeout: 5000, polling: 250 },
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
  await checkWeek(edge!);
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
  expect(state.fromEnd).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
  await waitEdgesInside();
  expect(errors).toEqual([]);
}, 30_000);
