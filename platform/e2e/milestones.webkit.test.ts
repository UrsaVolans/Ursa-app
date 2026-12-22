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
let section: import("playwright").Locator;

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
  await page.getByRole("heading", { level: 2, name: PROJECT, exact: true }).waitFor();

  section = page.locator("[data-milestone-section]");
  await section.getByRole("button", { name: copy.projects.milestones.addStagesButton }).click();
  editor = page.locator('[data-slot="milestone-editor"]');
  await page.waitForTimeout(400);
  const drawer = page.locator('[data-slot="sheet"][data-state="open"]');
  expect(await drawer.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await editor.getByText(copy.projects.milestones.sectionTitle, { exact: true }).waitFor({
    state: "visible",
  });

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
  expect(addStyle.height).toBe(48);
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
  const menuBox = await page.locator('[data-slot="menu"]').boundingBox();
  const rowBox = await betaAfterDrag.boundingBox();
  expect(menuBox).toBeTruthy();
  expect(rowBox).toBeTruthy();
  expect(menuBox!.width).toBe(220);
  expect(Math.abs(menuBox!.x - (rowBox!.x + rowBox!.width - menuBox!.width))).toBeLessThan(1);
  expect(Math.abs(menuBox!.y - rowBox!.y - 36)).toBeLessThan(1);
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
  // Night Glass typography scale (18 px h2, 13 px ui)
  expect(confirmBox!.height).toBeGreaterThan(220);
  expect(confirmBox!.height).toBeLessThan(245);
  await confirm.getByRole("button", { name: copy.forms.delete }).click();
  await editor.getByText(MILESTONE_ALPHA, { exact: true }).waitFor({ state: "hidden" });
}, 60_000);

test("timeline card, achievement toggle, and settings persistence", async () => {
  await page.getByRole("button", { name: copy.common.close }).click();
  await page.locator('[data-slot="sheet"][data-state="open"]').waitFor({ state: "hidden" });
  const ticks = section.locator('[data-slot="milestone-tick"]');
  expect(await ticks.count()).toBe(2);
  expect(await section.locator(".count").textContent()).toBe(
    copy.projects.milestones.progressCount(1, 2),
  );

  const completedTick = section.getByRole("button", { name: new RegExp(MILESTONE_DELTA) });
  await completedTick.click();
  const card = section.locator('[data-slot="milestone-card"]');
  await card.waitFor({ state: "visible" });
  expect(await card.textContent()).toContain(MILESTONE_DELTA);
  const cardBox = await card.boundingBox();
  const barBox = await section.locator('[data-slot="milestone-bar-wrap"]').boundingBox();
  expect(cardBox && barBox).toBeTruthy();
  expect(cardBox!.width).toBe(240);
  expect(cardBox!.x).toBeGreaterThanOrEqual(barBox!.x - 0.5);
  expect(cardBox!.x + cardBox!.width).toBeLessThanOrEqual(barBox!.x + barBox!.width + 0.5);

  const tickMetrics = await completedTick.boundingBox();
  expect(tickMetrics).toBeTruthy();
  expect(tickMetrics!.height).toBe(22);
  expect(await card.textContent()).toMatch(copy.projects.milestones.longMonthPattern);
  const completedColor = await completedTick.evaluate((el) => {
    const expected = document.createElement("div");
    expected.style.backgroundColor = (el as HTMLElement).style.getPropertyValue(
      "--milestone-color",
    );
    document.body.append(expected);
    const color = getComputedStyle(expected).backgroundColor;
    expected.remove();
    return { actual: getComputedStyle(el).backgroundColor, expected: color };
  });
  expect(completedColor.actual).toBe(completedColor.expected);

  await card.getByRole("button", { name: copy.projects.milestones.unmarkAchieved }).click();
  await section
    .locator(".count")
    .filter({ hasText: copy.projects.milestones.progressCount(0, 2) })
    .waitFor();
  await expectTickPressed(completedTick, "false");
  expect(await card.textContent()).not.toMatch(copy.projects.milestones.longMonthPattern);
  await card.getByRole("button", { name: copy.projects.milestones.markAchieved }).click();
  await expectTickPressed(completedTick, "true");
  expect(await card.textContent()).toMatch(copy.projects.milestones.longMonthPattern);
  await card.getByRole("button", { name: copy.projects.milestones.unmarkAchieved }).click();
  await section
    .locator(".count")
    .filter({ hasText: copy.projects.milestones.progressCount(0, 2) })
    .waitFor();
  await completedTick.click();
  await card.waitFor({ state: "hidden" });
  await completedTick.click();
  await card.waitFor({ state: "visible" });
  await page.getByRole("heading", { level: 2, name: PROJECT }).click();
  await card.waitFor({ state: "hidden" });

  await page.getByRole("button", { name: copy.common.more, exact: true }).click();
  await page.getByRole("menuitem", { name: copy.projects.screen.projectSettings }).click();
  await editor.getByText(MILESTONE_DELTA, { exact: true }).waitFor({ state: "visible" });
  await editor.getByText(MILESTONE_GAMMA, { exact: true }).waitFor({ state: "visible" });
}, 60_000);

async function expectTickPressed(tick: import("playwright").Locator, value: string) {
  const until = Date.now() + 5000;
  while (Date.now() < until) {
    if ((await tick.getAttribute("aria-pressed")) === value) return;
    await page.waitForTimeout(20);
  }
  expect(await tick.getAttribute("aria-pressed")).toBe(value);
}
