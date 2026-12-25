// P5.4 / #192, #654: parts of the day, rows of tasks, filter. WebKit, iPhone 390×844.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";
import { addDays, today } from "../src/lib/dates";
import { copy } from "./support/copy";
import { setMode, showToday, signIn } from "./support/session";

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
  await page.locator('[data-slot="parts"]').waitFor();
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

test("parts of the day with seeded tasks, without counters and plus buttons", async () => {
  // Another e2e test could have left a different mode in settings — restore day parts
  await setMode(page, copy.today.groupModes.parts);
  await page.locator('[data-slot="parts"][data-mode="parts"]').waitFor();

  expect(
    await page.getByRole("heading", { name: new RegExp(`^${copy.parts.morning}`, "i") }).count(),
  ).toBe(1);
  // Not "Day notes" and not "Day summary"
  expect(await page.getByRole("heading", { name: copy.parts.day, exact: true }).count()).toBe(1);
  expect(
    await page.getByRole("heading", { name: new RegExp(`^${copy.parts.evening}`, "i") }).count(),
  ).toBe(1);
  expect(await page.getByText(copy.seed.tasks.waterSeedlings).count()).toBeGreaterThan(0);

  // A heading is only a name: tasks are created from quick add and the Inbox
  const morning = page.locator('[data-slot="part"][data-g="morning"]');
  expect(await morning.locator('[data-slot="part-name"]').textContent()).toBe(copy.parts.morning);
  expect(await page.locator('[data-slot="parts"] [data-slot="add"]').count()).toBe(0);
}, 30_000);

test("row: a flat line at least 58 tall with a 44 px checkbox", async () => {
  const look = await page
    .locator('[data-slot="twrap"]')
    .filter({ hasText: copy.seed.tasks.waterSeedlings })
    .evaluate((el) => {
      const box = el.getBoundingClientRect();
      const ring = el.querySelector('[data-slot="ring"]')!.getBoundingClientRect();
      return {
        height: box.height,
        fill: getComputedStyle(el).backgroundColor,
        border: getComputedStyle(el).borderTopWidth,
        ring: [ring.width, ring.height],
        left: el.querySelector('[data-slot="tt"]')!.getBoundingClientRect().left,
      };
    });
  expect(look.height).toBeGreaterThanOrEqual(58);
  expect(look.fill).toBe("rgba(0, 0, 0, 0)");
  expect(look.border).toBe("0px");
  expect(look.left).toBe(52);
  expect(Math.min(...look.ring)).toBeGreaterThan(0);
}, 30_000);

test("a done task keeps its place and time, without the timer button; the note has its link", async () => {
  const done = page
    .locator('[data-slot="twrap"].done')
    .filter({ hasText: copy.seed.tasks.payBill });
  expect(await done.count()).toBe(1);
  expect(await done.locator('[data-slot="tm"]').count()).toBe(1);
  expect(await done.locator('[data-slot="row-timer"]').count()).toBe(0);
  await page
    .getByRole("button", { name: copy.variants.taskNotes.showNote, exact: true })
    .first()
    .click();
  expect(await page.getByRole("link", { name: copy.seed.links.example }).count()).toBe(1);

  // Time spent lives in the day-summary pull-down only (#505)
  expect(await page.locator('[data-slot="total"]').count()).toBe(0);
}, 30_000);

test("completion toggle", async () => {
  const title = copy.seed.tasks.waterSeedlings;
  const wrap = page.locator('[data-slot="twrap"]').filter({ hasText: title });
  await wrap.locator('[data-slot="ring"]').click();
  await page.waitForFunction(
    (t) =>
      [...document.querySelectorAll('[data-slot="twrap"]')].some(
        (el) => el.textContent?.includes(t) && el.classList.contains("done"),
      ),
    title,
  );
  await wrap.locator('[data-slot="ring"]').click();
  await page.waitForFunction(
    (t) =>
      [...document.querySelectorAll('[data-slot="twrap"]')].some(
        (el) => el.textContent?.includes(t) && !el.classList.contains("done"),
      ),
    title,
  );
  await page.waitForLoadState("networkidle");
}, 30_000);

test("failed second edit rolls back only itself — without false conflict (#325)", async () => {
  const title = copy.seed.tasks.waterSeedlings;
  const wrap = page.locator('[data-slot="twrap"]').filter({ hasText: title });
  const isDone = () => wrap.first().evaluate((el) => el.classList.contains("done"));
  const waitDone = (done: boolean) =>
    page.waitForFunction(
      ([t, d]) =>
        [...document.querySelectorAll('[data-slot="twrap"]')].some(
          (el) => el.textContent?.includes(t as string) && el.classList.contains("done") === d,
        ),
      [title, done] as const,
    );
  const start = await isDone();

  // First write for this task is slow and succeeds; second (already queued) fails on the network.
  let n = 0;
  const firstDone = Promise.withResolvers<void>();
  await page.route("**/_serverFn/**", async (route) => {
    const body = route.request().postData() ?? "";
    if (route.request().method() !== "POST" || !body.includes(title)) return route.continue();
    n++;
    if (n === 1) {
      await new Promise((r) => setTimeout(r, 800));
      await route.continue();
      firstDone.resolve();
    } else if (n === 2) {
      await firstDone.promise;
      await route.abort("failed");
    } else {
      await route.continue();
    }
  });
  const errorToast = page
    .locator('[data-slot="toast"]')
    .filter({ hasText: copy.errors.saveFailedPrefix });
  await wrap.locator('[data-slot="ring"]').click();
  await wrap.locator('[data-slot="ring"]').click();
  await errorToast.waitFor();
  // Rolled back to what the server confirmed after the first edit.
  await waitDone(!start);
  await page.unroute("**/_serverFn/**");

  // Next edit uses the fresh updatedAt — no conflict toast.
  const saved = page.waitForResponse(
    (r) =>
      r.request().method() === "POST" &&
      r.url().includes("/_serverFn/") &&
      (r.request().postData() ?? "").includes(title),
  );
  await wrap.locator('[data-slot="ring"]').click();
  await saved;
  await waitDone(start);
  expect(
    await page
      .locator('[data-slot="toast"]')
      .filter({ hasText: copy.errors.conflictSnippet })
      .count(),
  ).toBe(0);
}, 30_000);

test("a task moved from another day shows only its sphere, no mark and no count (#591)", async () => {
  const call = page.locator('[data-slot="twrap"]').filter({ hasText: copy.seed.tasks.callFriend });
  expect(await call.locator('[data-slot="meta"]').textContent()).toBe(copy.seed.spheres.family);
}, 30_000);

/** Chooses what the list shows: the last icon of the grouping row, the sheet "Show". */
async function pickFilter(name: string) {
  await page.locator('[data-slot="modes-filter"]').click();
  await page.getByRole("radio", { name, exact: true }).click();
  await page.locator('[data-slot="sheet"]').waitFor({ state: "detached" });
}

test("filter: only tasks, only habits, only the day notes", async () => {
  const tasks = page.locator('[data-slot="twrap"]:not([data-habit])');
  const habits = page.locator('[data-slot="twrap"][data-habit]');
  const notes = page.locator('[data-slot="daylogs"]');
  expect(await notes.count()).toBe(1);

  await pickFilter(copy.today.filters.habits);
  await tasks.first().waitFor({ state: "detached" });
  expect(await habits.count()).toBeGreaterThan(0);
  expect(await notes.count()).toBe(0);

  await pickFilter(copy.today.filters.notes);
  await page.locator('[data-slot="parts"]').waitFor({ state: "detached" });
  expect(await notes.count()).toBe(1);

  await pickFilter(copy.today.filters.tasks);
  await tasks.first().waitFor();
  expect(await habits.count()).toBe(0);
  expect(await notes.count()).toBe(0);
}, 30_000);

test("a day without rows says so (owner, 24 Dec)", async () => {
  // The seeded habits began 14 days ago
  await pickFilter(copy.today.filters.all);
  await page.locator('[data-slot="date-btn"]').click();
  await page.locator('[data-slot="cal"][data-state="open"]').waitFor();
  await page
    .locator(`[data-slot="cal"] [data-slot="day"][data-d="${addDays(today(), -20)}"]`)
    .click();
  await page.locator('[data-slot="cal"]').waitFor({ state: "detached" });
  await page.getByText(copy.today.emptyDay).waitFor();
  expect(await page.getByText(copy.today.emptyDayHint).count()).toBe(1);
  await showToday(page);
  await page.locator('[data-slot="twrap"][data-habit]').first().waitFor();
}, 30_000);

test("no page errors", () => {
  expect(errors).toEqual([]);
});
