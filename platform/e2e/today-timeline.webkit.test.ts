// #473: Timeline mode on Today (what happened above Now, what is open below it). WebKit, iPhone 390×844.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";
import { copy } from "./support/copy";
import { closeInbox, newTask, saveTask, setMode, signIn, taskForm } from "./support/session";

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

test("one thread: done rows above Now, open rows below it, Any time after the thread", async () => {
  await setMode(page, copy.today.groupModes.timeline);

  const tl = page.locator('[data-slot="timeline"]');
  await tl.waitFor();
  expect(await page.locator('[data-slot="parts"]').count()).toBe(0);
  expect(await tl.locator('[data-slot="tl-thread"]').count()).toBe(1);
  expect(await tl.locator('[data-slot="tl-now"]').innerText()).toMatch(/^Now\s+\d{2}:\d{2}$/);

  const y = async (text: string) => (await tl.getByText(text, { exact: true }).boundingBox())!.y;
  const now = (await tl.locator('[data-slot="tl-now"]').boundingBox())!.y;
  expect(await y(copy.seed.tasks.payBill)).toBeLessThan(now);
  expect(await y(copy.seed.tasks.callFriend)).toBeGreaterThan(now);
  expect(await tl.locator('[data-slot="tl-any"]').innerText()).toContain(copy.seed.habits.water);

  // Day notes stand in the stream, not in a block of their own; the filter is not offered here
  expect(await page.locator('[data-slot="daylogs"]').count()).toBe(0);
  expect(await page.locator('[data-slot="modes-filter"]').count()).toBe(0);
}, 45_000);

test("a row marked in Timeline stays where it stood", async () => {
  const row = page.locator('[data-slot="tl-open"]').filter({ hasText: copy.seed.tasks.callFriend });
  const before = (await row.boundingBox())!.y;
  await row.getByRole("button", { name: copy.habits.row.markDone }).click();
  await row.and(page.locator(".done")).waitFor();
  expect((await row.boundingBox())!.y).toBe(before);
  await row.getByRole("button", { name: copy.habits.row.clearMark }).click();
  await row.and(page.locator(":not(.done)")).waitFor();
  await page.waitForLoadState("networkidle");
}, 45_000);

test("the pill returns to Now when it is out of view", async () => {
  // A low window leaves the list something to scroll
  await page.setViewportSize({ width: 390, height: 560 });
  const pill = page.locator('[data-slot="tl-now-pill"]');
  const list = page.locator('[data-slot="panel-scroll"]');
  await list.evaluate((el) => (el.scrollTop = el.scrollHeight));
  await pill.waitFor();
  expect(await pill.textContent()).toMatch(copy.today.nowPill);
  await pill.click();
  await pill.waitFor({ state: "detached" });
  expect(await page.locator('[data-slot="tl-now"]').isVisible()).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
}, 45_000);

test("appointments: the time before the checkbox, in order; Timeline opens with the next in view (#665)", async () => {
  // The first and the last minute of a day (04:00 to 03:59): passed and still to come at any hour
  const stamp = Date.now().toString(36);
  const [late, early] = [`Dummy evening visit ${stamp}`, `Dummy early visit ${stamp}`];
  await setMode(page, copy.today.groupModes.parts);
  for (const [title, time] of [
    [late, "03:59"],
    [early, "04:00"],
  ] as const) {
    await newTask(page, title);
    await taskForm(page).getByLabel(copy.taskSheet.at, { exact: true }).fill(time);
    await saveTask(page);
    await closeInbox(page);
  }
  await setMode(page, copy.today.groupModes.timeline);
  await page.waitForLoadState("networkidle");
  // A low window leaves the list something to scroll; a new load forgets where the list was left
  await page.setViewportSize({ width: 390, height: 600 });
  await page.reload();
  const row = (title: string) => page.locator('[data-slot="tl-open"]').filter({ hasText: title });
  await row(late).waitFor();
  const box = async (l: ReturnType<typeof row>) => (await l.boundingBox())!;
  const now = await box(page.locator('[data-slot="tl-now"]'));
  const [first, next] = [await box(row(early)), await box(row(late))];
  // A passed appointment stays open below Now
  expect(first.y).toBeGreaterThan(now.y);
  expect(next.y).toBeGreaterThan(first.y);
  expect(await row(late).getAttribute("data-next")).toBe("");
  const time = await box(row(late).locator("time"));
  const ring = await box(row(late).locator('[data-slot="ring"]'));
  expect(time.x + time.width).toBeLessThanOrEqual(ring.x);
  const list = await box(page.locator('[data-slot="panel-scroll"]'));
  const dock = await box(page.locator('[data-slot="navdock"]'));
  expect(now.y).toBeGreaterThanOrEqual(list.y);
  expect(next.y + next.height).toBeLessThanOrEqual(dock.y);
  await page.setViewportSize({ width: 390, height: 844 });
}, 60_000);

test("switching back to the parts of the day", async () => {
  await setMode(page, copy.today.groupModes.parts);
  expect(await page.locator('[data-slot="parts"]').getAttribute("data-mode")).toBe("parts");
  expect(await page.locator('[data-slot="timeline"]').count()).toBe(0);
  expect(errors).toEqual([]);
}, 45_000);
