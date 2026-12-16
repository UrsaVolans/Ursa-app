// P5.9 / #197: project screen — statuses, next step, tasks. WebKit, iPhone 390×844.
// Data from db:seed (fictitious).
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";
import { today } from "../src/lib/dates";
import { dayLabelShort } from "../src/lib/format";
import { copy } from "./support/copy";
import { signIn } from "./support/session";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const HOLD_MS = 500;
const DUMMY_TASK = "Dummy project gear e2e";

let browser: Browser;
let page: Page;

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
  await page.goto(BASE + "/projects");
  await page.waitForLoadState("networkidle");
  await page.getByRole("heading", { level: 1, name: copy.projects.title, exact: true }).waitFor();
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

test("open project from list: 180px cover, vision, next step", async () => {
  await page.locator("[data-project-card]").filter({ hasText: copy.seed.projects.garden }).click();
  await page.waitForURL(/\/projects\/seed-project-garden/);
  await page.getByRole("heading", { level: 2, name: copy.seed.projects.garden }).waitFor();

  const cover = page.locator('[data-slot="pjcover"]');
  const h = await cover.evaluate((el) => el.getBoundingClientRect().height);
  expect(Math.abs(h - 180)).toBeLessThan(1.5);

  expect(await page.getByText(copy.seed.projects.gardenVision).count()).toBe(1);
  expect(await page.locator('[data-slot="pjsec"][data-sec="habits"]').count()).toBe(1);
  expect(await page.getByText(copy.projects.screen.habitsStub).count()).toBe(0);
  expect(await page.getByRole("button", { name: copy.projects.screen.addTask }).count()).toBe(1);

  const slot = page.locator('[data-slot="pjslot"]');
  expect(
    await slot
      .locator('[data-slot="twrap"]')
      .filter({ hasText: copy.seed.tasks.waterSeedlings })
      .count(),
  ).toBe(1);

  // Cover and title have no clipping at column edges
  const app = page.locator('[data-slot="app"]');
  const coverBox = await cover.boundingBox();
  const appBox = await app.boundingBox();
  expect(coverBox && appBox).toBeTruthy();
  expect(coverBox!.x).toBeGreaterThanOrEqual(appBox!.x - 1);
  expect(coverBox!.x + coverBox!.width).toBeLessThanOrEqual(appBox!.x + appBox!.width + 1);

  // Back link is white (button on theme D night sky), not browser blue link
  const backColor = await page.getByRole("link", { name: copy.projects.back }).evaluate((el) => {
    return getComputedStyle(el).color;
  });
  expect(backColor).toBe("rgb(255, 255, 255)");

  // Date on card is a chip pill in short month format
  const dateChip = page.locator('[data-slot="pjslot"] [data-slot="ib-date"]');
  expect(await dateChip.count()).toBe(1);
  expect(await dateChip.textContent()).toBe(dayLabelShort(today()));
  const chipStyle = await dateChip.evaluate((el) => {
    const s = getComputedStyle(el);
    return { bg: s.backgroundColor, fs: s.fontSize, radius: s.borderRadius };
  });
  // --chip in Night Glass: rgba(255, 255, 255, 0.14); --fs-tiny: 11px; --r-xs: 10px
  expect(chipStyle.bg).toBe("rgba(255, 255, 255, 0.14)");
  expect(chipStyle.fs).toBe("11px");
  expect(chipStyle.radius).toBe("10px");

  // Spheres: dot₁ → title → dots for remaining spheres (garden has two spheres)
  const sphOrder = await page
    .locator('[data-slot="pjsph"]')
    .evaluate((el) =>
      [...el.childNodes].map((n) =>
        n.nodeType === 1 ? "dot" : (n.textContent ?? "").trim() ? "text" : "ws",
      ),
    );
  expect(sphOrder.filter((x) => x !== "ws")).toEqual(["dot", "text", "dot"]);
}, 45_000);

type StatusKey = "done" | "frozen" | "closed" | "cancelled";

const PRESSED: Record<StatusKey, { bg: string; color: string }> = {
  // Night Glass --st-done-bg / --st-done
  done: { bg: "rgba(93, 224, 150, 0.15)", color: "rgb(93, 224, 150)" },
  // Night Glass --st-frozen-bg / --st-frozen
  frozen: { bg: "rgba(123, 178, 250, 0.15)", color: "rgb(123, 178, 250)" },
  // Night Glass --chip / --ink2 (#76)
  closed: { bg: "rgba(255, 255, 255, 0.14)", color: "rgba(232, 239, 255, 0.74)" },
  // Night Glass --st-cancelled-bg / --late
  cancelled: { bg: "rgba(255, 133, 122, 0.15)", color: "rgb(255, 133, 122)" },
};

async function pressedColors(key: StatusKey) {
  const want = PRESSED[key];
  await page.waitForFunction(
    ({ k, bg, color }) => {
      const node = document.querySelector(`[data-pjbtn="${k}"]`);
      if (!node || node.getAttribute("aria-pressed") !== "true") return false;
      const s = getComputedStyle(node);
      return s.backgroundColor === bg && s.color === color;
    },
    { k: key, bg: want.bg, color: want.color },
    { timeout: 5000 },
  );
  return want;
}

async function openGarden() {
  if (!page.url().includes("/projects/seed-project-garden")) {
    await page.goto(BASE + "/projects");
    await page.waitForLoadState("networkidle");
    await page
      .locator("[data-project-card]")
      .filter({ hasText: copy.seed.projects.garden })
      .click();
    await page.waitForURL(/\/projects\/seed-project-garden/);
  }
  await page.getByRole("heading", { level: 2, name: copy.seed.projects.garden }).waitFor();
  // Reset to active status if a previous test left another status
  for (const [cls, label] of [
    ["st-frozen", copy.projects.screen.actions.freeze],
    ["st-done", copy.projects.screen.actions.complete],
    ["st-closed", copy.projects.screen.actions.close],
    ["st-cancelled", copy.projects.screen.actions.cancel],
  ] as const) {
    if ((await page.locator('[data-slot="pjst"]').getAttribute("class"))?.includes(cls)) {
      await page.getByRole("button", { name: label }).click();
      await page.waitForFunction(
        (c) => !(document.querySelector('[data-slot="pjst"]')?.className.includes(c) ?? false),
        cls,
        { timeout: 5000 },
      );
    }
  }
}

test("status change without confirmation and back", async () => {
  await openGarden();

  await page.getByRole("button", { name: copy.projects.screen.actions.freeze }).click();
  await page.waitForFunction(
    () => document.querySelector('[data-slot="pjst"].st-frozen') != null,
    undefined,
    { timeout: 5000 },
  );
  expect(await page.locator('[data-slot="pjst"]').textContent()).toContain(
    copy.projects.statuses.frozen,
  );
  expect(await page.locator('[data-pjbtn="frozen"]').getAttribute("aria-pressed")).toBe("true");
  expect(await pressedColors("frozen")).toEqual(PRESSED.frozen);

  await page.getByRole("button", { name: copy.projects.screen.actions.freeze }).click();
  await page.waitForFunction(
    () => document.querySelector('[data-slot="pjst"].st-frozen') == null,
    undefined,
    { timeout: 5000 },
  );
  expect(await page.locator('[data-slot="pjst"]').textContent()).toContain(
    copy.projects.statuses.active,
  );

  await page.getByRole("button", { name: copy.projects.screen.actions.complete }).click();
  expect(
    await page.getByRole("button", { name: copy.projects.screen.actions.complete }).textContent(),
  ).toContain(copy.projects.statuses.done);
  expect(await pressedColors("done")).toEqual(PRESSED.done);
  await page.getByRole("button", { name: copy.projects.screen.actions.complete }).click();
  expect(
    await page.getByRole("button", { name: copy.projects.screen.actions.complete }).textContent(),
  ).toContain(copy.projects.screen.actions.completeLabel);

  await page.getByRole("button", { name: copy.projects.screen.actions.cancel }).click();
  expect(await pressedColors("cancelled")).toEqual(PRESSED.cancelled);
  await page.getByRole("button", { name: copy.projects.screen.actions.cancel }).click();
  expect(await page.locator('[data-slot="pjst"]').textContent()).toContain(
    copy.projects.statuses.active,
  );
}, 45_000);

test("Closed (#76): icon, no deadline, Closed section in list, back to active", async () => {
  await openGarden();
  const pjst = page.locator('[data-slot="pjst"]');
  expect(await page.locator('[data-slot="pjdl"]').count()).toBe(1);

  const closeBtn = page.getByRole("button", {
    name: copy.projects.screen.actions.close,
    exact: true,
  });
  await closeBtn.click();
  await page.waitForFunction(
    () => document.querySelector('[data-slot="pjst"].st-closed') != null,
    undefined,
    { timeout: 5000 },
  );
  expect(await pjst.textContent()).toContain(copy.projects.statuses.closed);
  expect(await pressedColors("closed")).toEqual(PRESSED.closed);
  expect(await page.locator('[data-slot="pjdl"]').count()).toBe(0);
  // Icon is a half-filled circle: circle outline and filled half.
  expect(await closeBtn.locator('svg path[fill="currentColor"]').count()).toBe(1);

  await page.goto(BASE + "/projects");
  await page.waitForLoadState("networkidle");
  const heads = page.locator('[data-slot="psec"] h2');
  await heads.first().waitFor();
  const names = (await heads.allTextContents()).map((t) => t.replace(/\d+$/, ""));
  const closedSection = copy.projects.sections.closed.toUpperCase();
  expect(names).toContain(closedSection);
  // Closed section sits after Frozen and Completed, before Cancelled.
  const order = [
    copy.projects.sections.frozen.toUpperCase(),
    copy.projects.sections.done.toUpperCase(),
    closedSection,
    copy.projects.sections.cancelled.toUpperCase(),
  ];
  const seen = names.filter((n) => order.includes(n));
  expect(seen).toEqual(order.filter((n) => seen.includes(n)));

  const sec = page.locator('[data-slot="psec"]').filter({ has: page.getByText(closedSection) });
  await sec.locator(".parthead").click();
  const card = sec.locator("[data-project-card]").filter({ hasText: copy.seed.projects.garden });
  await card.waitFor();
  expect(await card.getAttribute("aria-label")).toBe(
    `${copy.seed.projects.garden}, ${copy.projects.statuses.closed.toLowerCase()}`,
  );

  await card.click();
  await page.waitForURL(/\/projects\/seed-project-garden/);
  await page.getByRole("heading", { level: 2, name: copy.seed.projects.garden }).waitFor();
  await closeBtn.click();
  await page.waitForFunction(
    () => document.querySelector('[data-slot="pjst"].st-closed') == null,
    undefined,
    { timeout: 5000 },
  );
  expect(await pjst.textContent()).toContain(copy.projects.statuses.active);
  expect(await page.locator('[data-slot="pjdl"]').count()).toBe(1);
}, 45_000);

async function sheetMore() {
  // exact: otherwise other buttons containing the "more" substring could also match (case-insensitive).
  return page
    .locator('[data-slot="sheet"][data-state="open"]')
    .getByRole("button", { name: copy.common.more, exact: true });
}

test("clear next step via … menu", async () => {
  const slot = page.locator('[data-slot="pjslot"]');
  await slot
    .locator('[data-slot="twrap"]')
    .filter({ hasText: copy.seed.tasks.waterSeedlings })
    .click();
  await page.locator('[data-slot="sheet"][data-state="open"]').waitFor();
  await (await sheetMore()).click();
  await page.getByRole("menuitem", { name: copy.taskSheet.menu.removeFromNextStep }).click();
  await page.locator('[data-slot="sheet"][data-state="open"]').waitFor({ state: "hidden" });
  await page.waitForFunction(
    (emptyText) => {
      const s = document.querySelector('[data-slot="pjslot"]');
      return !!s && !s.classList.contains("has") && (s.textContent ?? "").includes(emptyText);
    },
    copy.projects.screen.chooseNextStep,
    { timeout: 5000 },
  );
  // Setting the next step is tested in the drag test below.
}, 45_000);

test("add task to project without date → Someday", async () => {
  await page.getByRole("button", { name: copy.projects.screen.addTask }).click();
  await page.getByPlaceholder(copy.taskSheet.titlePlaceholder).waitFor();
  // Task / Habit switcher is only from "+" on Today (#80): here Habit has nowhere to open.
  expect(await page.locator('[data-slot="task-ed"] [data-slot="kindsw"]').count()).toBe(0);
  await page.getByPlaceholder(copy.taskSheet.titlePlaceholder).fill(DUMMY_TASK);
  await page.getByRole("button", { name: copy.common.done }).click();
  await page
    .locator('[data-sec="some"] [data-slot="twrap"]')
    .filter({ hasText: DUMMY_TASK })
    .waitFor({ timeout: 8000 });
}, 45_000);

test("collapse and expand Completed", async () => {
  // Mark fictitious task done so the block appears
  const card = page
    .locator('[data-sec="some"] [data-slot="twrap"]')
    .filter({ hasText: DUMMY_TASK });
  await card.locator('[data-slot="ring"]').click();
  await page.getByText(copy.projects.screen.completedSection).waitFor({ timeout: 5000 });

  const head = page
    .locator(".pjsec .parthead.tap")
    .filter({ hasText: copy.projects.screen.completedSection });
  expect(await page.locator(".pjsec").filter({ hasText: DUMMY_TASK }).count()).toBe(0);

  await head.click();
  await page
    .locator('[data-slot="twrap"]')
    .filter({ hasText: DUMMY_TASK })
    .waitFor({ timeout: 3000 });

  await head.click();
  await page
    .locator('[data-slot="twrap"]')
    .filter({ hasText: DUMMY_TASK })
    .waitFor({ state: "hidden", timeout: 3000 });
}, 45_000);

test("drag task into next step slot with mouse", async () => {
  // First clear current next step via menu, then drag the seeded task back
  const slotCard = page.locator('[data-slot="pjslot"] [data-slot="twrap"]');
  if ((await slotCard.count()) > 0) {
    await slotCard.first().click();
    await page.locator('[data-slot="sheet"][data-state="open"]').waitFor();
    await (await sheetMore()).click();
    await page.getByRole("menuitem", { name: copy.taskSheet.menu.removeFromNextStep }).click();
    await page.waitForTimeout(400);
  }

  const card = page
    .locator('[data-sec="dated"] [data-slot="twrap"], [data-sec="some"] [data-slot="twrap"]')
    .filter({ hasText: copy.seed.tasks.waterSeedlings })
    .first();
  await card.waitFor({ timeout: 5000 });
  const box = await card.locator('[data-slot="card"]').boundingBox();
  const slot = await page.locator('[data-slot="pjslot"]').boundingBox();
  expect(box && slot).toBeTruthy();

  const x = box!.x + box!.width / 2;
  const y0 = box!.y + box!.height / 2;
  const y1 = slot!.y + slot!.height / 2;

  await page.mouse.move(x, y0);
  await page.mouse.down();
  await page.waitForTimeout(HOLD_MS);
  await page.waitForFunction(
    () => document.querySelector('[data-slot="twrap"].is-drag') != null,
    undefined,
    { timeout: 3000 },
  );
  for (let i = 1; i <= 10; i++) {
    await page.mouse.move(x, y0 + ((y1 - y0) * i) / 10);
    await page.waitForTimeout(30);
  }
  await page.mouse.up();

  await page.waitForFunction(
    (title) => {
      const s = document.querySelector('[data-slot="pjslot"]');
      return !!s?.classList.contains("has") && (s.textContent ?? "").includes(title);
    },
    copy.seed.tasks.waterSeedlings,
    { timeout: 5000 },
  );
}, 60_000);
