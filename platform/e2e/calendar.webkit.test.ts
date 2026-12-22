// #110: month calendar on Today. WebKit, iPhone 390×844. Data from db:seed (fictitious).
// Tap month — screen slides right, calendar slides in from left; tap day — switches to that day;
// calendar icon — switches to today; dot above future day with a task; Monday-first week;
// month feed: opens on the selected day's month without a jump, days render while scrolling.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";
import { addMonths, monthGrid } from "../src/lib/calendar";
import { addDays, monthOf, today, weekday } from "../src/lib/dates";
import { copy } from "./support/copy";
import { signIn } from "./support/session";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const SHOTS = process.env.E2E_SHOTS;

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
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

const monthName = (day: string) => copy.dates.months[Number(day.slice(5, 7)) - 1]!;
const calDay = (d: string) => page.locator(`[data-slot="cal"] [data-slot="day"][data-d="${d}"]`);
const monthBlock = (m: string) => page.locator(`[data-slot="cal-month"][data-month="${m}"]`);

/** Calendar has slid in completely: panel is in place, Today is past the right edge. */
async function waitOpened() {
  await page.locator('[data-slot="cal"][data-state="open"]').waitFor();
  await page.waitForFunction(
    () => {
      const cal = document.querySelector('[data-slot="cal"]');
      const main = document.querySelector('[data-slot="today-screen"]');
      if (!cal || !main) return false;
      return (
        Math.abs(cal.getBoundingClientRect().left) < 0.5 &&
        main.getBoundingClientRect().left >= window.innerWidth
      );
    },
    undefined,
    { timeout: 3000 },
  );
}

/** Calendar has slid out and been removed, Today is in place without transform. */
async function waitClosed() {
  await page.locator('[data-slot="cal"]').waitFor({ state: "detached", timeout: 3000 });
  await page.waitForFunction(() => {
    const main = document.querySelector('[data-slot="today-screen"]') as HTMLElement | null;
    return (
      !!main &&
      !main.hasAttribute("data-cal") &&
      !main.inert &&
      getComputedStyle(main).transform === "none"
    );
  });
}

/** Empty when the page fits the window; otherwise what sticks out, now and half a second later (#554). */
async function overflowReport(): Promise<string> {
  const look = () =>
    page.evaluate(() => {
      const root = document.documentElement;
      if (root.scrollWidth <= window.innerWidth) return "";
      const past = [...document.querySelectorAll<HTMLElement>("body *")]
        .map((el) => ({ el, right: Math.round(el.getBoundingClientRect().right) }))
        .filter(({ right }) => right > window.innerWidth + 1)
        .slice(0, 8)
        .map(({ el, right }) => `${el.tagName}.${el.dataset.slot ?? el.className}:${right}`);
      const clip = [root, document.body].map((el) => getComputedStyle(el).overflowX);
      return `scroll ${root.scrollWidth}/${root.clientWidth}, body ${document.body.scrollWidth}, window ${window.innerWidth}, clip ${clip.join("+")}, past the edge: ${past.join(" ")}`;
    });
  const now = await look();
  if (!now) return "";
  await page.waitForTimeout(500);
  return `${now} | later: ${(await look()) || "fits"}`;
}

/** Scroll the feed so the month sits at the top. */
const scrollToMonth = (m: string) =>
  monthBlock(m).evaluate((el: HTMLElement) => {
    el.parentElement!.scrollTop = el.offsetTop;
  });

type FirstFrame = { scrollTop: number; left: number };

/** Capture feed and panel positions on the very first frame after calendar appears — before adjustments. */
const watchFirstFrame = () =>
  page.evaluate(() => {
    const w = window as unknown as { __calFirst?: unknown };
    w.__calFirst = undefined;
    const obs = new MutationObserver(() => {
      const box = document.querySelector('[data-slot="cal-scroll"]');
      if (!box) return;
      obs.disconnect();
      requestAnimationFrame(() => {
        w.__calFirst = {
          scrollTop: box.scrollTop,
          left: document.querySelector('[data-slot="cal"]')!.getBoundingClientRect().left,
        };
      });
    });
    obs.observe(document.body, { childList: true });
  });

async function firstFrame(): Promise<FirstFrame> {
  const h = await page.waitForFunction(
    () => (window as unknown as { __calFirst?: FirstFrame }).__calFirst,
  );
  return (await h.jsonValue()) as FirstFrame;
}

const scrollTopNow = () => page.locator('[data-slot="cal-scroll"]').evaluate((el) => el.scrollTop);

/** Offset of month top relative to feed top (0 = month is at the top). */
const monthOffset = (m: string) =>
  page.evaluate((month) => {
    const box = document.querySelector('[data-slot="cal-scroll"]')!;
    const el = box.querySelector(`[data-month="${month}"]`)!;
    // clientTop is the thin glass border in theme D: measure feed inside it
    return el.getBoundingClientRect().top - box.getBoundingClientRect().top - box.clientTop;
  }, m);

test("tap month: screen slides right, calendar opens on today's month without a jump", async () => {
  const now = today();
  const thisMonth = monthOf(now);
  await watchFirstFrame();
  const monthBtn = page.getByRole("button", { name: monthName(now), exact: true });
  expect(await monthBtn.getAttribute("aria-expanded")).toBe("false");
  await monthBtn.tap();

  const first = await firstFrame();
  // Slides in from the left, not from the bottom like a sheet
  expect(first.left).toBeLessThan(0);
  if (SHOTS) {
    await page.waitForTimeout(120);
    await page.screenshot({ path: `${SHOTS}/calendar-slide.png` });
  }

  await waitOpened();
  expect(await page.getByRole("dialog", { name: copy.calendar.dialogLabel }).count()).toBe(1);
  expect(await monthBtn.getAttribute("aria-expanded")).toBe("true");
  expect(await page.locator('[data-slot="sheet"]').count()).toBe(0);
  // Opened on selected day's month (today), month at top, and feed did not jump
  expect(Math.abs(await monthOffset(thisMonth))).toBeLessThan(1);
  expect(await scrollTopNow()).toBe(first.scrollTop);
  // Year is in the calendar header
  expect(await page.locator('[data-slot="cal"] h1').textContent()).toBe(now.slice(0, 4));
  // Off-screen Today does not widen the page: cannot pan horizontally (#339)
  expect(await overflowReport()).toBe("");
  // The app wrapper holds the width by itself, without the clip on html / body (#554)
  const rootClip = (value: string) =>
    page.evaluate((v) => {
      for (const el of [document.documentElement, document.body]) el.style.overflowX = v;
      // WebKit keeps the old page width until something is laid out again
      const app = document.querySelector<HTMLElement>('[data-slot="app"]')!;
      app.style.display = "none";
      void app.offsetWidth;
      app.style.display = "";
    }, value);
  await rootClip("visible");
  expect(await overflowReport()).toBe("");
  await rootClip("");

  // Today is highlighted like in the day strip: dark circle and selected underline
  const todayCircle = calDay(now);
  expect(await todayCircle.evaluate((el) => el.classList.contains("today"))).toBe(true);
  expect(await todayCircle.getAttribute("aria-pressed")).toBe("true");
  const bar = await todayCircle.evaluate((el) => getComputedStyle(el, "::after").content);
  expect(bar).not.toBe("none");
}, 30_000);

test("week starts on Monday: labels and day columns", async () => {
  const labels = await page.locator('[data-slot="cal-wd"] span').allTextContents();
  expect(labels).toEqual([...copy.dates.weekdaysShort]);

  const month = monthOf(today());
  const { days } = monthGrid(month);
  const cols = await page.evaluate(
    ({ m }) => {
      const heads = [...document.querySelectorAll('[data-slot="cal-wd"] span')].map((el) => {
        const r = el.getBoundingClientRect();
        return (r.left + r.right) / 2;
      });
      const out: Record<string, number> = {};
      for (const el of document.querySelectorAll(
        `[data-month="${m}"] [data-slot="day"]`,
      ) as NodeListOf<HTMLElement>) {
        const r = el.getBoundingClientRect();
        const mid = (r.left + r.right) / 2;
        out[el.dataset.d!] = heads.findIndex((x) => Math.abs(x - mid) < 1.5);
      }
      return out;
    },
    { m: month },
  );
  expect(Object.keys(cols)).toHaveLength(days.length);
  for (const d of days) expect(cols[d]).toBe(weekday(d));
}, 30_000);

test("dot above future day with task (seed: tomorrow); none on today or past days", async () => {
  const now = today();
  const tomorrow = addDays(now, 1);
  await monthBlock(monthOf(tomorrow)).scrollIntoViewIfNeeded();
  await calDay(tomorrow).waitFor();
  expect(await calDay(tomorrow).evaluate((el) => el.classList.contains("planned"))).toBe(true);
  const dot = await calDay(tomorrow).evaluate((el) => getComputedStyle(el, "::before").content);
  expect(dot).not.toBe("none");
  expect(await page.locator('[data-slot="cal"] .day.planned.today').count()).toBe(0);
  expect(await page.locator('[data-slot="cal"] .day.planned.past').count()).toBe(0);
  if (SHOTS) {
    await scrollToMonth(monthOf(now));
    await page.waitForTimeout(100);
    await page.screenshot({ path: `${SHOTS}/calendar-open.png` });
  }
}, 30_000);

test("feed: from earliest task month to +12, distant months render on scroll without a jump", async () => {
  const now = today();
  const last = addMonths(monthOf(now), 12);
  const months = await page
    .locator('[data-slot="cal-month"]')
    .evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.month!));
  expect(months.at(-1)).toBe(last);
  expect(months[0]! <= monthOf(now)).toBe(true);

  // Distant month is still a placeholder without buttons, yet already has full height
  const far = monthBlock(last);
  expect(await far.getAttribute("data-drawn")).toBeNull();
  expect(await far.locator('[data-slot="day"]').count()).toBe(0);
  const heightBefore = await far.evaluate((el) => el.getBoundingClientRect().height);

  // Scroll to the month before it: distant month's days finish rendering, nothing jumps
  const before = addMonths(last, -1);
  await scrollToMonth(before);
  await page.locator(`[data-slot="cal-month"][data-month="${last}"][data-drawn]`).waitFor();
  expect(await far.locator('[data-slot="day"]').count()).toBe(monthGrid(last).days.length);
  // Same height; grid columns can differ by subpixels (1/64 px in WebKit)
  const heightAfter = await far.evaluate((el) => el.getBoundingClientRect().height);
  expect(Math.abs(heightAfter - heightBefore)).toBeLessThan(0.5);
  expect(Math.abs(await monthOffset(before))).toBeLessThan(1);
  // Header year follows the month near the top edge
  await page.waitForFunction(
    (y) => document.querySelector('[data-slot="cal"] h1')?.textContent === y,
    before.slice(0, 4),
  );
}, 30_000);

test("tap day returns to that day", async () => {
  const now = today();
  const pick = `${addMonths(monthOf(now), 1)}-15`;
  await monthBlock(monthOf(pick)).scrollIntoViewIfNeeded();
  await calDay(pick).waitFor();
  await calDay(pick).tap();
  await waitClosed();

  await page.locator(`[data-slot="days"] [data-slot="day"][data-d="${pick}"].sel`).waitFor();
  expect(await page.getByRole("heading", { level: 1 }).textContent()).toBe(monthName(pick));
  expect(await page.getByRole("button", { name: copy.today.backToToday }).count()).toBe(1);
  if (SHOTS) {
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${SHOTS}/after-pick.png` });
  }
}, 30_000);

test("calendar opens on selected day's month; calendar icon switches to today", async () => {
  const now = today();
  const pick = `${addMonths(monthOf(now), 1)}-15`;
  await watchFirstFrame();
  await page.getByRole("button", { name: monthName(pick), exact: true }).tap();
  const first = await firstFrame();
  await waitOpened();
  // Month in the middle of the feed: already in place on the first frame, does not shift later
  expect(Math.abs(await monthOffset(monthOf(pick)))).toBeLessThan(1);
  expect(first.scrollTop).toBeGreaterThan(0);
  expect(await scrollTopNow()).toBe(first.scrollTop);
  expect(await calDay(pick).getAttribute("aria-pressed")).toBe("true");

  const cal = page.getByRole("dialog", { name: copy.calendar.dialogLabel });
  await cal.getByRole("button", { name: copy.today.backToToday }).tap();
  await waitClosed();
  await page.locator('[data-slot="days"] [data-slot="day"].today.sel').waitFor();
  expect(await page.getByRole("heading", { level: 1 }).textContent()).toBe(monthName(now));
  expect(await page.getByRole("button", { name: copy.today.backToToday }).count()).toBe(0);
}, 30_000);

test("with reduced motion, calendar opens and closes immediately", async () => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  try {
    await page.getByRole("button", { name: monthName(today()), exact: true }).tap();
    await page.locator('[data-slot="cal"][data-state="open"]').waitFor();
    expect(await page.locator('[data-slot="cal"][data-state="enter"]').count()).toBe(0);
    await page
      .getByRole("dialog", { name: copy.calendar.dialogLabel })
      .getByRole("button", { name: copy.today.backToToday })
      .tap();
    await waitClosed();
  } finally {
    await page.emulateMedia({ reducedMotion: "no-preference" });
  }
  expect(errors).toEqual([]);
}, 30_000);

test("calendar icon sits left of month and opens calendar", async () => {
  await page.goto(BASE + "/");
  await page.waitForLoadState("networkidle");
  const button = page.locator('[data-slot="month-btn"]');
  const icon = button.locator("svg");
  const iconBox = (await icon.boundingBox())!;
  const textLeft = await button.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el.lastChild!);
    return range.getBoundingClientRect().left;
  });
  expect(iconBox.x + iconBox.width).toBeLessThan(textLeft);
  await icon.tap();
  await waitOpened();
  await page
    .locator('[data-slot="cal"]')
    .getByRole("button", { name: copy.today.backToToday })
    .tap();
  await waitClosed();
}, 30_000);
