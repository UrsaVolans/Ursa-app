// P5.10 / #198: project milestones (#96). WebKit, iPhone 390×844; all records are fictitious.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";
import { copy } from "./support/copy";
import { signIn } from "./support/session";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PROJECT = "Fictitious milestones project";
const MILESTONE_CANCELLED = "Cancelled fictitious stage";
const MILESTONE_ALPHA = "Fictitious milestone Alpha";
const MILESTONE_BETA = "Fictitious milestone Beta";
const MILESTONE_GAMMA = "Fictitious milestone Gamma";
const MILESTONE_DELTA = "Fictitious milestone Delta";
const HOLD_MS = 500;

let browser: Browser;
let page: Page;
let editor: import("playwright").Locator;

beforeAll(async () => {
  browser = await webkit.launch();
  page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
    reducedMotion: "no-preference",
  });
  await signIn(page);
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

async function addMilestone(title: string) {
  await editor.getByRole("button", { name: copy.projects.milestones.addStageButton }).click();
  const input = editor.getByRole("textbox", { name: copy.projects.milestones.stageNameLabel });
  await input.fill(title);
  await input.press("Enter");
  await editor.getByText(title, { exact: true }).waitFor();
}

test("add milestones: cancel, blank, three rows, and row metrics", async () => {
  await page.goto(BASE + "/projects");
  await page.waitForLoadState("networkidle");
  await page.getByRole("heading", { level: 1, name: copy.projects.title, exact: true }).waitFor();

  await page.getByRole("button", { name: copy.projects.addButton }).click();
  await page.getByPlaceholder(copy.projects.sheet.titlePlaceholder).fill(PROJECT);
  await page.getByRole("button", { name: copy.forms.save }).click();
  const projectCard = page.locator("[data-project-card]").filter({ hasText: PROJECT });
  await projectCard.waitFor();
  await projectCard.click();
  await page.getByRole("heading", { level: 1, name: PROJECT, exact: true }).waitFor();

  await page.getByRole("button", { name: copy.projects.milestones.addStagesButton }).click();
  editor = page.locator('[data-slot="milestone-editor"]');
  const drawer = page.locator('[data-slot="sheet"][data-state="open"]');
  await drawer
    .getByRole("heading", { level: 3, name: copy.projects.milestones.sectionTitle, exact: true })
    .waitFor({ state: "visible" });

  await editor.getByRole("button", { name: copy.projects.milestones.addStageButton }).click();
  const cancelledInput = editor.getByRole("textbox", {
    name: copy.projects.milestones.stageNameLabel,
  });
  await cancelledInput.fill(MILESTONE_CANCELLED);
  await cancelledInput.press("Escape");
  expect(await editor.locator("[data-milestone-id]").count()).toBe(0);

  await editor.getByRole("button", { name: copy.projects.milestones.addStageButton }).click();
  const emptyInput = editor.getByRole("textbox", { name: copy.projects.milestones.stageNameLabel });
  await emptyInput.fill("   ");
  await emptyInput.press("Enter");
  expect(await editor.locator("[data-milestone-id]").count()).toBe(0);

  await addMilestone(MILESTONE_ALPHA);
  await addMilestone(MILESTONE_BETA);
  await addMilestone(MILESTONE_GAMMA);

  const rows = editor.locator("[data-milestone-id]");
  expect(await rows.count()).toBe(3);
  const rowMetrics = await rows.first().evaluate((row) => {
    const box = (el: Element | null) => {
      const rect = el!.getBoundingClientRect();
      return { width: rect.width, height: rect.height };
    };
    const check = row.querySelector('[data-slot="milestone-check"]');
    const more = row.querySelector('[data-slot="round"]');
    const icon = more!.querySelector("svg")!;
    return {
      row: box(row),
      check: box(check),
      more: box(more),
      moreIcon: {
        radii: [...icon.querySelectorAll("circle")].map((circle) => circle.getAttribute("r")),
        fill: icon.getAttribute("fill"),
        stroke: icon.getAttribute("stroke"),
        strokeWidth: icon.getAttribute("stroke-width"),
        linecap: icon.getAttribute("stroke-linecap"),
      },
    };
  });
  expect(rowMetrics.row.height).toBe(40);
  expect(rowMetrics.check).toEqual({ width: 22, height: 22 });
  expect(rowMetrics.more).toEqual({ width: 30, height: 30 });
  expect(rowMetrics.moreIcon).toEqual({
    radii: ["1.4", "1.4", "1.4"],
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2",
    linecap: "round",
  });
  expect(
    await editor.getByRole("textbox", { name: copy.projects.milestones.stageNameLabel }).count(),
  ).toBe(0);
  const addStyle = await editor
    .getByRole("button", { name: copy.projects.milestones.addStageButton })
    .evaluate((button) => {
      const style = getComputedStyle(button);
      return {
        height: button.getBoundingClientRect().height,
        fontWeight: style.fontWeight,
        fontSize: style.fontSize,
      };
    });
  expect(addStyle.height).toBe(44);
  expect(addStyle.fontWeight).toBe("400");
  expect(addStyle.fontSize).toBe("14px");
}, 60_000);

test("mark milestone done and drag reorder", async () => {
  let rows = editor.locator("[data-milestone-id]");
  const betaRow = rows.filter({ hasText: MILESTONE_BETA });
  await betaRow.getByRole("checkbox").click();
  expect(await betaRow.textContent()).toMatch(copy.projects.milestones.shortMonthPattern);
  expect(
    await betaRow.locator('[data-slot="milestone-title"]').evaluate((el) => {
      return getComputedStyle(el).textDecorationLine;
    }),
  ).not.toContain("line-through");

  const gammaRow = rows.filter({ hasText: MILESTONE_GAMMA });
  const alphaRow = rows.filter({ hasText: MILESTONE_ALPHA });
  const gammaBox = await gammaRow.boundingBox();
  const alphaBox = await alphaRow.boundingBox();
  expect(gammaBox && alphaBox).toBeTruthy();
  const x = gammaBox!.x + gammaBox!.width / 2;
  const y0 = gammaBox!.y + gammaBox!.height / 2;
  const y1 = alphaBox!.y + alphaBox!.height / 2;
  await gammaRow.evaluate((row) => {
    row.addEventListener(
      "pointerdown",
      (event) => {
        const pointer = event as PointerEvent;
        row.setAttribute("data-test-pointer-id", String(pointer.pointerId));
        row.setAttribute(
          "data-test-captured-on-down",
          String(row.hasPointerCapture(pointer.pointerId)),
        );
      },
      { once: true },
    );
  });
  await page.mouse.move(x, y0);
  await page.mouse.down();
  expect(await gammaRow.getAttribute("data-test-captured-on-down")).toBe("false");
  await page.waitForTimeout(HOLD_MS);
  await page.waitForFunction(
    () => document.querySelector("[data-milestone-id].is-drag") !== null,
    undefined,
    { timeout: 3000 },
  );
  expect(
    await gammaRow.evaluate((row) =>
      row.hasPointerCapture(Number(row.getAttribute("data-test-pointer-id"))),
    ),
  ).toBe(true);
  for (let i = 1; i <= 8; i += 1) {
    await page.mouse.move(x, y0 + ((y1 - y0) * i) / 8);
    await page.waitForTimeout(30);
  }
  await page.mouse.up();
  await page.waitForFunction(
    (title) =>
      document.querySelector<HTMLElement>("[data-milestone-id]")?.textContent?.includes(title) ??
      false,
    MILESTONE_GAMMA,
    { timeout: 5000 },
  );
}, 60_000);

test("rename milestone and delete with confirmation", async () => {
  let rows = editor.locator("[data-milestone-id]");
  const betaAfterDrag = rows.filter({ hasText: MILESTONE_BETA });
  await betaAfterDrag.getByRole("button", { name: copy.projects.milestones.stageActions }).click();
  const menu = page.locator('[data-slot="menu"]');
  await menu.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  const menuBox = await menu.boundingBox();
  const rowBox = await betaAfterDrag.boundingBox();
  expect(menuBox).toBeTruthy();
  expect(rowBox).toBeTruthy();
  expect(menuBox!.width).toBe(254);
  expect(Math.abs(menuBox!.x - (rowBox!.x + rowBox!.width - menuBox!.width))).toBeLessThan(1);
  // In the compact MilestoneSheet near the bottom of the viewport, Radix may flip the menu above the trigger.
  const opensBelow = Math.abs(menuBox!.y - rowBox!.y - 36) < 1;
  const opensAbove =
    menuBox!.y + menuBox!.height <= rowBox!.y + 8 &&
    rowBox!.y - (menuBox!.y + menuBox!.height) < 16;
  expect(opensBelow || opensAbove).toBe(true);
  await page.getByRole("menuitem", { name: copy.projects.milestones.rename }).click();
  const renameInput = editor.getByRole("textbox", {
    name: copy.projects.milestones.stageNameLabel,
  });
  await renameInput.fill(MILESTONE_DELTA);
  await renameInput.press("Enter");
  await editor.getByText(MILESTONE_DELTA, { exact: true }).waitFor();

  const alphaAfterRename = editor.locator("[data-milestone-id]").filter({
    hasText: MILESTONE_ALPHA,
  });
  await alphaAfterRename
    .getByRole("button", { name: copy.projects.milestones.stageActions })
    .click();
  await page.getByRole("menuitem", { name: copy.forms.delete }).click();
  const confirm = page.getByRole("alertdialog");
  await confirm
    .getByRole("heading", { name: copy.projects.milestones.deleteConfirmTitle(MILESTONE_ALPHA) })
    .waitFor({ state: "visible" });
  const confirmBox = await page.locator('[data-slot="sheet"][role="alertdialog"]').boundingBox();
  expect(confirmBox).toBeTruthy();
  expect(confirmBox!.width).toBe(390);
  // Drag zone 26, title 22, text 15, buttons 44
  expect(confirmBox!.height).toBeGreaterThan(200);
  expect(confirmBox!.height).toBeLessThan(235);
  await confirm.getByRole("button", { name: copy.forms.delete }).click();
  await editor.getByText(MILESTONE_ALPHA, { exact: true }).waitFor({ state: "hidden" });
}, 60_000);

test("path of stages: a reached one opens its day; many stages leave only marks", async () => {
  await page.getByRole("button", { name: copy.common.close }).click();
  await page.locator('[data-slot="sheet"][data-state="open"]').waitFor({ state: "hidden" });
  const marks = page.locator('[data-slot="pj-marks"] button');
  expect(await marks.count()).toBe(2);
  const reached = page.locator('[data-slot="pj-marks"] button[data-state="reached"]');
  expect(await reached.count()).toBe(1);

  await reached.click();
  await page
    .locator('[data-slot="ph-stage"]')
    .getByText(copy.projects.history.stageFinished(MILESTONE_DELTA))
    .waitFor();

  await page
    .getByRole("group", { name: copy.projects.screen.showGroup })
    .getByRole("button", { name: copy.projects.tabs.project, exact: true })
    .click();
  await page
    .getByRole("button", { name: copy.projects.milestones.editStagesButton, exact: true })
    .click();
  await editor.getByText(MILESTONE_GAMMA, { exact: true }).waitFor();
  for (let i = 1; i <= 4; i += 1) await addMilestone(`Extra fictitious stage ${i}`);
  await page.getByRole("button", { name: copy.common.close }).click();
  await page.locator('[data-slot="sheet"][data-state="open"]').waitFor({ state: "hidden" });

  const caption = page.locator('[data-slot="pj-caption"]');
  await page.locator('[data-slot="pj-path"][data-compact]').waitFor();
  // With marks only the first tap names the stage, the second opens its day
  await reached.click();
  await caption.getByText(MILESTONE_DELTA).waitFor();
  expect(await page.locator('[data-slot="ph-stage"]').count()).toBe(0);
  await reached.click();
  await page.locator('[data-slot="ph-stage"]').waitFor();
}, 60_000);
