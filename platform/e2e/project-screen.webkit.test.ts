// #658: project screen — head, "Project" tab, links and statuses. WebKit, iPhone 390×844.
// Data from db:seed (fictitious); every change to a seed record is taken back.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";
import { copy } from "./support/copy";
import { saveTask, signIn } from "./support/session";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const HOLD_MS = 500;
const DUMMY_TASK = "Dummy project gear e2e";
const LINK_URL = "https://example.org/pattern";
const screen = copy.projects.screen;
const links = copy.projects.links;

const SAVED_VISION = "Saved fictitious vision";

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
  await page.goto(BASE + "/projects");
  await page.waitForLoadState("networkidle");
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

const title = () => page.getByRole("heading", { level: 1, name: copy.seed.projects.garden });
const slot = () => page.locator('[data-slot="pjslot"]');
const status = () => page.locator('[data-slot="pj-status"]');
const tab = (name: string) =>
  page.getByRole("group", { name: screen.showGroup }).getByRole("button", { name, exact: true });
const rows = () => page.locator('[data-slot="pl-row"]');

async function menu(item: string) {
  await page.getByRole("button", { name: screen.moreButton, exact: true }).click();
  await page.getByRole("menuitem", { name: item, exact: true }).click();
}

async function pickStatus(key: "active" | "done" | "frozen") {
  await menu(screen.projectStatus);
  const sheet = page.locator('[data-slot="sheet"][data-state="open"]');
  await sheet.waitFor();
  await sheet.locator(`[data-status="${key}"]`).click();
  // Gone, not only closed: until then the page behind it is hidden from role locators
  await page.locator('[data-slot="sheet"]').waitFor({ state: "detached" });
}

/** Takes the next step off through the task sheet */
async function clearNextStep() {
  await slot().locator('[data-slot="twrap"]').click();
  const sheet = page.locator('[data-slot="sheet"][data-state="open"]');
  await sheet.waitFor();
  await sheet.getByRole("button", { name: copy.common.more, exact: true }).click();
  await page.getByRole("menuitem", { name: copy.taskSheet.menu.removeFromNextStep }).click();
  await saveTask(page);
  await slot().getByText(screen.chooseNextStep).waitFor();
}

test("head, path, tabs and the Project tab; Back returns to the list", async () => {
  await page.locator("[data-project-card]").filter({ hasText: copy.seed.projects.garden }).click();
  await page.waitForURL(/\/projects\/seed-project-garden/);
  await title().waitFor();

  // The page slides in; measure once it stands in its place
  await page.waitForFunction(
    () => document.querySelector('[data-slot="pj-cover"]')?.getBoundingClientRect().y === 78,
  );
  const cover = await page.locator('[data-slot="pj-cover"]').boundingBox();
  expect(cover!.x).toBe(20);
  expect(cover!.y).toBe(78);
  expect(cover!.width).toBe(350);
  expect(cover!.height).toBe(132);

  expect(await tab(copy.projects.tabs.project).getAttribute("aria-pressed")).toBe("true");
  expect(await tab(copy.projects.tabs.linksCount(1)).count()).toBe(1);
  expect(await status().count()).toBe(0);
  expect(await page.getByText(copy.seed.projects.gardenVision).count()).toBe(1);
  await slot().getByText(copy.seed.tasks.waterSeedlings).waitFor();

  await page.getByRole("button", { name: copy.projects.back, exact: true }).click();
  await page.waitForURL(BASE + "/projects");
  await page.locator("[data-project-card]").filter({ hasText: copy.seed.projects.garden }).click();
  await title().waitFor();
}, 45_000);

test("vision is edited in place: Escape drops, leaving the field saves", async () => {
  const vision = page.locator('[data-slot="pj-vision"]');
  const field = page.getByRole("textbox", { name: screen.visionField });

  await vision.click();
  await field.fill("Dropped fictitious vision");
  await field.press("Escape");
  await vision.getByText(copy.seed.projects.gardenVision).waitFor();

  await vision.click();
  await field.fill(SAVED_VISION);
  await field.blur();
  await vision.getByText(SAVED_VISION).waitFor();

  await vision.click();
  await field.fill(copy.seed.projects.gardenVision);
  await field.blur();
  await vision.getByText(copy.seed.projects.gardenVision).waitFor();
}, 45_000);

test("completed: status card, no star, next step or buttons; Restore brings them back", async () => {
  await pickStatus("done");
  await status().getByText(copy.projects.statuses.done).waitFor();
  expect(await slot().count()).toBe(0);
  expect(await page.locator('[data-slot="pj-tasks"]').count()).toBe(0);
  expect(await page.getByRole("button", { name: screen.addTask }).count()).toBe(0);
  expect(await page.getByRole("button", { name: screen.removeFromFocus }).count()).toBe(0);
  expect(await page.getByRole("button", { name: screen.addToFocus }).count()).toBe(0);

  await status().getByRole("button", { name: screen.restore }).click();
  await status().waitFor({ state: "detached" });
  await slot().waitFor();
}, 45_000);

test("frozen: status card with Resume, the rest stays", async () => {
  await pickStatus("frozen");
  await status().getByText(copy.projects.statuses.frozen).waitFor();
  expect(await slot().count()).toBe(1);
  expect(await page.getByRole("button", { name: screen.addTask }).count()).toBe(1);
  await status().getByRole("button", { name: screen.resume }).click();
  await status().waitFor({ state: "detached" });
}, 45_000);

test("links: wrong address, add, remove with Undo", async () => {
  await tab(copy.projects.tabs.linksCount(1)).click();
  await rows().first().waitFor();
  await page.getByRole("button", { name: links.newButton, exact: true }).click();
  const sheet = page.locator('[data-slot="sheet"][data-state="open"]');
  const address = sheet.getByLabel(links.address);
  await address.fill("ftp://example.org");
  await sheet.getByRole("button", { name: copy.forms.save }).click();
  await sheet.getByText(links.error).waitFor();

  await address.fill(LINK_URL);
  await sheet.getByRole("button", { name: copy.forms.save }).click();
  await sheet.waitFor({ state: "hidden" });
  await page.getByText(links.addedToast).waitFor();
  await rows().nth(1).waitFor();
  // Without a name the host is used
  expect(await rows().nth(1).locator("b").textContent()).toBe("example.org");

  await rows().nth(1).getByRole("button", { name: links.edit }).click();
  await sheet.getByRole("button", { name: links.remove }).click();
  await page.getByText(links.removedToast).waitFor();
  await rows().nth(1).waitFor({ state: "detached" });
  await page.getByRole("button", { name: copy.projects.notes.undo }).click();
  await rows().nth(1).waitFor();

  await rows().nth(1).getByRole("button", { name: links.edit }).click();
  await sheet.getByRole("button", { name: links.remove }).click();
  await rows().nth(1).waitFor({ state: "detached" });
  await tab(copy.projects.tabs.project).click();
}, 60_000);

test("a task made here without a date joins Tasks; done, it goes to History", async () => {
  await page.getByRole("button", { name: screen.addTask }).click();
  await page.getByLabel(copy.taskSheet.titleField, { exact: true }).fill(DUMMY_TASK);
  await saveTask(page);
  const card = page
    .locator('[data-slot="pj-tasks"] [data-slot="twrap"]')
    .filter({ hasText: DUMMY_TASK });
  await card.waitFor();
  await card.locator('[data-slot="ring"]').click();
  await page.waitForLoadState("networkidle");

  await tab(copy.projects.tabs.history).click();
  const work = page.getByRole("button", { name: copy.projects.history.doneLinePattern });
  await work.click();
  await page.locator('[data-slot="ph-fold"]').getByText(DUMMY_TASK).waitFor();
  await tab(copy.projects.tabs.project).click();
}, 60_000);

test("a task held and dragged into the empty slot becomes the next step", async () => {
  await clearNextStep();
  const card = page
    .locator('[data-slot="pj-tasks"] [data-slot="twrap"]')
    .filter({ hasText: copy.seed.tasks.waterSeedlings });
  await card.waitFor();
  const from = (await card.boundingBox())!;
  const to = (await slot().boundingBox())!;
  const x = from.x + from.width / 2;
  const y0 = from.y + from.height / 2;
  const y1 = to.y + to.height / 2;

  await page.mouse.move(x, y0);
  await page.mouse.down();
  await page.waitForTimeout(HOLD_MS);
  for (let i = 1; i <= 10; i++) {
    await page.mouse.move(x, y0 + ((y1 - y0) * i) / 10);
    await page.waitForTimeout(30);
  }
  await page.mouse.up();
  await slot().getByText(copy.seed.tasks.waterSeedlings).waitFor();
  expect(errors).toEqual([]);
}, 60_000);
