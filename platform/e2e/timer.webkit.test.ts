// Variant 2: timer on tasks and time-based habits, floating pill on any screen.
// WebKit, iPhone 390×844. Time is fast-forwarded via localStorage — no need to wait minutes in a test.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";
import { fmtMin } from "../src/lib/format";
import { copy } from "./support/copy";
import { signIn } from "./support/session";

const KEY = "lifeapp.timer";

let browser: Browser;
let page: Page;
const errors: string[] = [];

beforeAll(async () => {
  browser = await webkit.launch();
  page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  page.on("pageerror", (e) => errors.push(e.message));
  await signIn(page);
  await page.locator('[data-slot="parts"]').waitFor();
}, 60_000);

afterAll(async () => {
  await page?.evaluate((k) => localStorage.removeItem(k), KEY);
  await browser?.close();
});

const pill = () => page.locator('[data-slot="timer-pill"]');
const callRow = () =>
  page.locator('[data-slot="twrap"]').filter({ hasText: copy.seed.tasks.callFriend });

test("▶ on task starts timer: compact row badge + floating pill across screens and reload", async () => {
  await callRow()
    .getByRole("button", { name: copy.timer.startButton(copy.seed.tasks.callFriend) })
    .click();
  await pill().waitFor();
  expect(await pill().textContent()).toContain(copy.seed.tasks.callFriend);
  expect(await pill().locator('[data-slot="timer-ring"]').count()).toBe(1);
  expect(await pill().getByRole("button", { name: copy.timer.completeTask }).count()).toBe(1);

  // Active row renders a compact badge (pause icon + clock); tapping it pauses and resumes (#521)
  const badge = callRow().locator('[data-slot="row-timer"]');
  expect(await badge.getAttribute("data-state")).toBe("running");
  expect(await badge.evaluate((el) => el.tagName)).toBe("BUTTON");
  expect(await badge.getAttribute("aria-label")).toStartWith("Pause timer");
  expect(await badge.locator('[data-slot="row-timer-icon"] svg').count()).toBe(1);
  expect(await badge.locator('[data-slot="row-timer-clock"]').count()).toBe(1);
  await badge.click();
  await page.waitForFunction(
    () =>
      document.querySelector('[data-slot="timer-pill"]')?.getAttribute("data-state") === "paused",
  );
  expect(await badge.getAttribute("data-state")).toBe("paused");
  expect(await badge.getAttribute("aria-label")).toStartWith("Resume timer");
  await badge.click();
  await page.waitForFunction(
    () =>
      document.querySelector('[data-slot="timer-pill"]')?.getAttribute("data-state") === "running",
  );
  // Task sheet did not open
  expect(await page.locator('[data-slot="sheet"]').count()).toBe(0);

  await page.getByRole("link", { name: copy.nav.projects }).click();
  await page.waitForURL(/\/projects/);
  await pill().waitFor();
  await page.reload();
  await pill().waitFor();
  await page.getByRole("link", { name: copy.nav.today }).click();
  await page.locator('[data-slot="parts"]').waitFor();
}, 40_000);

test("pause and stop; under 5 seconds is not recorded", async () => {
  await pill().getByRole("button", { name: copy.timer.pause }).click();
  expect(await pill().getAttribute("data-state")).toBe("paused");
  await pill().getByRole("button", { name: copy.timer.resume }).click();
  expect(await pill().getAttribute("data-state")).toBe("running");
  await pill().getByRole("button", { name: copy.timer.stopAndSave }).click();
  await pill().waitFor({ state: "detached" });
  await page.getByText(copy.timer.tooShortToast).waitFor();
}, 30_000);

test("stop records minutes to task (time for the day)", async () => {
  const tm = callRow().locator('[data-slot="tm"]');
  const before = (await tm.count()) ? await tm.textContent() : "";
  await callRow()
    .getByRole("button", { name: copy.timer.startButton(copy.seed.tasks.callFriend) })
    .click();
  await pill().waitFor();
  // As if the timer has been running for 2 minutes
  await page.evaluate((k) => {
    const s = JSON.parse(localStorage.getItem(k)!);
    s.accMs = 120_000;
    s.runningSince = null;
    localStorage.setItem(k, JSON.stringify(s));
  }, KEY);
  await page.reload();
  await pill().waitFor();
  expect(await pill().locator('[data-slot="timer-clock"]').textContent()).toBe("2:00");
  await pill().getByRole("button", { name: copy.timer.stopAndSave }).click();
  await page.getByText(copy.timer.recordedToast(copy.seed.tasks.callFriend, fmtMin(2))).waitFor();
  await page.waitForFunction(
    ([b, title]) => {
      const el = [...document.querySelectorAll('[data-slot="twrap"]')].find((w) =>
        w.textContent?.includes(title),
      );
      const t = el?.querySelector('[data-slot="tm"]')?.textContent ?? "";
      return t !== "" && t !== b;
    },
    [before ?? "", copy.seed.tasks.callFriend] as const,
  );
}, 40_000);

test("quick-complete (✓) on timer pill stops timer, marks task done, and updates the time spent in the day summary", async () => {
  const spentTile = '[data-slot="sum-tile"][data-k="time"]';
  const totalBefore = await page.locator(spentTile).textContent();
  await callRow()
    .getByRole("button", { name: copy.timer.startButton(copy.seed.tasks.callFriend) })
    .click();
  await pill().waitFor();
  // Fast-forward 3 minutes on the running timer
  await page.evaluate((k) => {
    const s = JSON.parse(localStorage.getItem(k)!);
    s.accMs = 180_000;
    s.runningSince = null;
    localStorage.setItem(k, JSON.stringify(s));
  }, KEY);
  await page.reload();
  await pill().waitFor();
  expect(await pill().locator('[data-slot="timer-clock"]').textContent()).toBe("3:00");

  await pill().getByRole("button", { name: copy.timer.completeTask }).click();
  await pill().waitFor({ state: "detached" });
  await page.getByText(copy.timer.completedToast(copy.seed.tasks.callFriend, fmtMin(3))).waitFor();

  // Task is marked done and the time spent in the day summary grew by 3 minutes
  await page.waitForFunction(
    (title) =>
      [...document.querySelectorAll('[data-slot="twrap"]')].some(
        (w) => w.textContent?.includes(title) && w.classList.contains("done"),
      ),
    copy.seed.tasks.callFriend,
  );
  await page.waitForFunction(
    ([sel, before]) => {
      const cur = document.querySelector(sel)?.textContent ?? "";
      return cur !== "" && cur !== before;
    },
    [spentTile, totalBefore ?? ""] as const,
  );
  // Restore task to open so seeded state stays clean
  await callRow().locator('[data-slot="ring"]').click();
  await page.waitForFunction(
    (title) =>
      [...document.querySelectorAll('[data-slot="twrap"]')].some(
        (w) => w.textContent?.includes(title) && !w.classList.contains("done"),
      ),
    copy.seed.tasks.callFriend,
  );
}, 40_000);

test("time-based habit: reaching goal saves mark and shows toast", async () => {
  const walk = page.locator('[data-slot="twrap"]').filter({ hasText: copy.seed.habits.walk });
  await walk.getByRole("button", { name: copy.timer.startButton(copy.seed.habits.walk) }).click();
  await pill().waitFor();
  expect(await pill().textContent()).toContain(copy.timer.leftToGoal);
  // Habits do not show task quick-complete button
  expect(await pill().getByRole("button", { name: copy.timer.completeTask }).count()).toBe(0);
  // As if the full time to goal has elapsed
  await page.evaluate((k) => {
    const s = JSON.parse(localStorage.getItem(k)!);
    s.accMs = s.leftMin * 60_000;
    localStorage.setItem(k, JSON.stringify(s));
  }, KEY);
  await page.reload();
  await page.getByText(copy.timer.goalReachedToast(copy.seed.habits.walk)).waitFor();
  await pill().waitFor({ state: "detached" });
  await page.waitForFunction(
    (title) =>
      [...document.querySelectorAll('[data-slot="twrap"]')].some(
        (w) => w.textContent?.includes(title) && w.classList.contains("done"),
      ),
    copy.seed.habits.walk,
  );
  expect(errors).toEqual([]);
}, 40_000);
