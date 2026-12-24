// Stages of a project: the list, one stage as a form, and the path on the project screen.
// WebKit, iPhone 390×844; all records are fictitious.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";
import { copy } from "./support/copy";
import { signIn } from "./support/session";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PROJECT = "Fictitious milestones project";
const ALPHA = "Fictitious milestone Alpha";
const BETA = "Fictitious milestone Beta";
const GAMMA = "Fictitious milestone Gamma";
const words = copy.projects.milestones;

let browser: Browser;
let page: Page;

beforeAll(async () => {
  browser = await webkit.launch();
  page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
    reducedMotion: "reduce",
  });
  await signIn(page);
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

const sheet = () => page.locator('[data-slot="sheet"][data-state="open"]').last();
const rows = () => sheet().locator('[data-slot="stage-list"] button[data-stage]');
const row = (title: string) => rows().filter({ hasText: title });
const button = (name: string) => sheet().getByRole("button", { name, exact: true });
const name = () => sheet().getByLabel(words.nameLabel, { exact: true });
const marks = () => page.locator('[data-slot="pj-marks"] button');
const states = () => marks().evaluateAll((els) => els.map((el) => el.getAttribute("data-state")));
const listShown = () => sheet().locator('[data-slot="stage-form"]').waitFor({ state: "detached" });

async function save() {
  await button(copy.common.save).click();
  await listShown();
}

async function addStage(title: string) {
  await button(words.newStageButton).click();
  await name().fill(title);
  await save();
  await row(title).waitFor();
}

async function closeSheet() {
  await button(copy.common.close).click();
  await page.locator('[data-slot="sheet"]').waitFor({ state: "detached" });
}

test("new stages stand last; Save needs a name; rows keep their size", async () => {
  await page.goto(BASE + "/projects");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: copy.projects.addButton }).click();
  await page.getByPlaceholder(copy.projects.sheet.titlePlaceholder).fill(PROJECT);
  await page.getByRole("button", { name: copy.projects.sheet.create }).click();
  await page.getByRole("heading", { level: 1, name: PROJECT, exact: true }).waitFor();

  await page.getByRole("button", { name: words.addStagesButton }).click();
  await sheet().getByRole("heading", { level: 3, name: words.sectionTitle }).waitFor();
  await button(words.newStageButton).click();
  expect(await button(copy.common.save).isDisabled()).toBe(true);
  await name().fill("Dropped fictitious stage");
  await button(copy.common.cancel).click();
  await listShown();
  expect(await rows().count()).toBe(0);

  await addStage(ALPHA);
  await addStage(BETA);
  await addStage(GAMMA);
  expect(await rows().locator("b").allTextContents()).toEqual([ALPHA, BETA, GAMMA]);
  const box = await rows().first().boundingBox();
  expect(box!.height).toBe(64);
  expect((await button(words.newStageButton).boundingBox())!.height).toBe(48);
  expect((await rows().first().locator("i").boundingBox())!.width).toBe(22);
}, 60_000);

test("finishing the current stage leaves none current; made current again it opens", async () => {
  await row(ALPHA).click();
  await button(words.makeCurrent).click();
  await save();
  await row(ALPHA).getByText(words.current, { exact: true }).waitFor();

  await row(ALPHA).click();
  await button(words.markFinished).click();
  await save();
  await row(ALPHA).getByText(words.finishedPattern).waitFor();
  expect(await sheet().getByText(words.current, { exact: true }).count()).toBe(0);

  await row(ALPHA).click();
  await button(words.reopen).click();
  await button(words.makeCurrent).click();
  await save();
  await row(ALPHA).getByText(words.current, { exact: true }).waitFor();
}, 60_000);

test("Cancel drops the draft; the arrows move the stage in the path", async () => {
  await row(BETA).click();
  await sheet()
    .getByRole("heading", { name: words.stageTitle(2) })
    .waitFor();
  await name().fill("Renamed fictitious stage");
  await button(words.markFinished).click();
  await button(words.moveUp).click();
  await button(copy.common.cancel).click();
  await listShown();
  expect(await rows().locator("b").allTextContents()).toEqual([ALPHA, BETA, GAMMA]);
  await row(BETA).getByText(words.open, { exact: true }).waitFor();

  await row(GAMMA).click();
  await sheet().getByText(words.position(3, 3)).waitFor();
  expect(await button(words.moveDown).isDisabled()).toBe(true);
  await button(words.moveUp).click();
  await button(words.moveUp).click();
  expect(await button(words.moveUp).isDisabled()).toBe(true);
  await save();
  await page.waitForFunction(
    (title) => document.querySelector('[data-slot="stage-list"] b')?.textContent === title,
    GAMMA,
  );
  await closeSheet();
  expect(await marks().locator("[data-name]").allTextContents()).toEqual([GAMMA, ALPHA, BETA]);
  expect(await states()).toEqual(["ahead", "current", "ahead"]);
}, 60_000);

test("delete asks first; a reached stage opens its day; many stages leave only marks", async () => {
  await page.getByRole("button", { name: words.editStagesButton, exact: true }).click();
  await row(BETA).click();
  await button(words.deleteButton).click();
  const confirm = page.getByRole("alertdialog");
  await confirm.getByRole("heading", { name: words.deleteTitle }).waitFor();
  await confirm.getByText(BETA, { exact: true }).waitFor();
  await confirm.getByRole("button", { name: words.deleteButton }).click();
  await row(BETA).waitFor({ state: "detached" });

  await row(ALPHA).click();
  await button(words.markFinished).click();
  await save();
  await closeSheet();
  expect(await states()).toEqual(["ahead", "reached"]);
  const reached = page.locator('[data-slot="pj-marks"] button[data-state="reached"]');
  await reached.click();
  await page
    .locator('[data-slot="ph-stage"]')
    .getByText(copy.projects.history.stageFinished(ALPHA))
    .waitFor();

  await page
    .getByRole("group", { name: copy.projects.screen.showGroup })
    .getByRole("button", { name: copy.projects.tabs.project, exact: true })
    .click();
  await page.getByRole("button", { name: words.editStagesButton, exact: true }).click();
  for (let i = 1; i <= 4; i += 1) await addStage(`Extra fictitious stage ${i}`);
  await sheet().getByText(words.count(1, 6)).waitFor();
  await closeSheet();

  const caption = page.locator('[data-slot="pj-caption"]');
  await page.locator('[data-slot="pj-path"][data-compact]').waitFor();
  // With marks only the first tap names the stage, the second opens its day
  await reached.click();
  await caption.getByText(ALPHA).waitFor();
  expect(await page.locator('[data-slot="ph-stage"]').count()).toBe(0);
  await reached.click();
  await page.locator('[data-slot="ph-stage"]').waitFor();
}, 60_000);
