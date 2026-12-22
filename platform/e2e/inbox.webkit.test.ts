// P5.7 / #195: Inbox button and sheet at iPhone 390 width.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";
import { copy } from "./support/copy";
import { signIn, tokenColor } from "./support/session";

const INBOX_DATED_TASK = "Dummy dated task in inbox";
const INBOX_TASK = "Dummy task from inbox";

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
  });
  page.on("pageerror", (e) => errors.push(e.message));

  await signIn(page);
  await page.locator('[data-slot="modes"]').waitFor();
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

test("inbox button in the header opens Inbox sheet", async () => {
  const btn = page.locator('[data-slot="inbox-btn"]');
  await btn.waitFor();
  expect(await btn.getAttribute("aria-label")).toContain(copy.inbox.title);
  await btn.tap();
  await page.getByRole("heading", { name: copy.inbox.title }).waitFor({ timeout: 10_000 });
  expect(await page.getByRole("button", { name: copy.inbox.addTask }).count()).toBe(1);
  expect(await page.getByRole("button", { name: copy.inbox.sortButton }).count()).toBe(1);
  // Seed: task without date or spheres — ideaLamp.
  await page.getByText(copy.seed.tasks.ideaLamp).first().waitFor();
}, 45_000);

test("inbox task date uses chip pill with dot", async () => {
  if ((await page.getByRole("heading", { name: copy.inbox.title }).count()) === 0) {
    await page.locator('[data-slot="inbox-btn"]').tap();
    await page.getByRole("heading", { name: copy.inbox.title }).waitFor();
  }
  await page.getByRole("button", { name: copy.inbox.addTask }).tap();
  await page.locator('[data-slot="task-ed"]').waitFor();
  await page.getByPlaceholder(copy.taskSheet.titlePlaceholder).fill(INBOX_DATED_TASK);
  // From inbox, date is empty ("someday") — set to Today, clear spheres.
  await page
    .locator('[data-slot="sheet"][data-state="open"]')
    .getByRole("button", { name: copy.taskSheet.when.today, exact: true })
    .tap();
  await page.getByRole("button", { name: copy.taskSheet.toInboxButton }).tap();
  await page.getByRole("button", { name: copy.common.done }).tap();
  await page.getByRole("heading", { name: copy.inbox.title }).waitFor({ timeout: 10_000 });
  const chip = page
    .locator('[data-slot="sheet"] [data-slot="twrap"]')
    .filter({ hasText: INBOX_DATED_TASK })
    .locator('[data-slot="ib-date"]');
  await chip.waitFor();
  expect(await chip.textContent()).toMatch(/^[A-Z][a-z]{2} \d+$/);
  const bg = await chip.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).toBe(await tokenColor(page, "--chip"));
}, 45_000);

test("add from inbox → task sheet without Task / Habit switch, returns to inbox", async () => {
  if ((await page.getByRole("heading", { name: copy.inbox.title }).count()) === 0) {
    await page.locator('[data-slot="inbox-btn"]').tap();
    await page.getByRole("heading", { name: copy.inbox.title }).waitFor();
  }
  await page.getByRole("button", { name: copy.inbox.addTask }).tap();
  await page.locator('[data-slot="task-ed"]').waitFor({ timeout: 10_000 });
  expect(
    await page.getByRole("button", { name: copy.taskSheet.kinds.task, pressed: true }).count(),
  ).toBe(0);
  await page.getByPlaceholder(copy.taskSheet.titlePlaceholder).fill(INBOX_TASK);
  await page.getByRole("button", { name: copy.common.done }).tap();
  await page.locator('[data-slot="task-ed"]').waitFor({ state: "detached" });
  await page.getByRole("heading", { name: copy.inbox.title }).waitFor({ timeout: 10_000 });
  await page.getByText(INBOX_TASK).first().waitFor();
}, 45_000);

test("deleting a task opened from inbox returns to inbox (#517)", async () => {
  const heading = page.getByRole("heading", { name: copy.inbox.title });
  if ((await heading.count()) === 0) {
    await page.locator('[data-slot="inbox-btn"]').tap();
    await heading.waitFor();
  }
  const ed = page.locator('[data-slot="task-ed"]');
  const openTask = async () => {
    await page.getByText(INBOX_TASK).first().tap();
    await ed.waitFor({ timeout: 10_000 });
    await ed.getByRole("button", { name: copy.common.more, exact: true }).tap();
    await page.getByRole("menuitem", { name: copy.forms.delete }).tap();
  };
  // Cancel: back to inbox, task still there.
  await openTask();
  await page.getByRole("alertdialog").getByRole("button", { name: copy.common.cancel }).tap();
  await heading.waitFor({ timeout: 10_000 });
  await page.getByText(INBOX_TASK).first().waitFor();
  // Confirm: back to inbox, task gone.
  await openTask();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: copy.forms.delete, exact: true })
    .tap();
  await heading.waitFor({ timeout: 10_000 });
  await page.getByText(INBOX_TASK).first().waitFor({ state: "detached" });
}, 45_000);

test("no page errors", () => {
  expect(errors).toEqual([]);
});
