// P5.12 / #200: habits — sheet, cards on Today, marks, block on project screen.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Locator, type Page, webkit } from "playwright";
import { fmtMin } from "../src/lib/format";
import { copy } from "./support/copy";
import { signIn } from "./support/session";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const WATER_HABIT = "Dummy water e2e";
const ZEN_HABIT = "Dummy zen e2e";
const BALANCE_NAME = "Dummy pills e2e";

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
  await page.locator('[data-slot="parts"]').waitFor();
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

// Sheet slides in over 0.32 s (sheet-in), while waitFor only waits for visibility. WebKit recomputes
// sheet translation between measurements even within a single evaluate, so distances between two
// elements measured mid-flight drift by several px (#281). Measure after the sheet settles.
async function sheetSettled(ed: Locator) {
  await ed.evaluate((el) =>
    Promise.all((el.closest('[data-slot="sheet"]')?.getAnimations() ?? []).map((a) => a.finished)),
  );
}

test("create habit from + and see card", async () => {
  const morning = page.locator('[data-slot="part"][data-g="morning"]');
  await morning.locator('[data-slot="part-new"]').first().click();
  await page.locator('[data-slot="task-ed"]').waitFor();
  await page.getByRole("button", { name: copy.taskSheet.kinds.habit, exact: true }).click();
  const ed = page.locator('[data-slot="habit-ed"]');
  await ed.waitFor();
  await ed.getByPlaceholder(copy.habits.sheet.titlePlaceholder).fill(WATER_HABIT);
  await ed.getByRole("button", { name: copy.forms.save, exact: true }).click();
  await ed.waitFor({ state: "detached", timeout: 15_000 });
  const card = page.locator('[data-slot="card"].habit-card').filter({ hasText: WATER_HABIT });
  await card.waitFor();
  expect(await card.locator('[data-slot="hcount"]').textContent()).toMatch(
    copy.habits.card.notDonePattern,
  );
  expect(await card.locator('[data-slot="hweek"] [data-slot="hday"]').count()).toBe(7);
}, 60_000);

test("yes/no mark and Habits filter", async () => {
  const card = page.locator('[data-slot="card"].habit-card').filter({ hasText: WATER_HABIT });
  await card.locator('[data-slot="hval"]').click();
  await page.waitForFunction(
    (name) =>
      [...document.querySelectorAll('[data-slot="card"].habit-card')]
        .find((el) => el.textContent?.includes(name))
        ?.classList.contains("is-done") === true,
    WATER_HABIT,
  );
  expect(await card.locator('[data-slot="hcount"]').textContent()).toMatch(
    copy.habits.card.donePattern,
  );

  await page.getByRole("button", { name: copy.today.filter.habits, exact: true }).click();
  expect(await page.locator('[data-slot="card"].habit-card').count()).toBeGreaterThan(0);
  expect(await page.locator('[data-slot="twrap"] [data-slot="ring"]').count()).toBe(0);
  await page.getByRole("button", { name: copy.today.filter.all, exact: true }).click();
}, 45_000);

test("time-based habit: tap +15 and manual input", async () => {
  await page.getByRole("button", { name: copy.today.filter.habits, exact: true }).click();
  await page.locator('[data-slot="part"] [data-slot="part-new"]').first().click();
  const ed = page.locator('[data-slot="habit-ed"]');
  await ed.waitFor();
  await ed.getByPlaceholder(copy.habits.sheet.titlePlaceholder).fill(ZEN_HABIT);
  await ed.getByRole("radio", { name: copy.habits.kinds.time, exact: true }).click();
  await ed.locator('[data-slot="hbnum"]').first().fill("30");
  await ed.getByRole("button", { name: copy.forms.save, exact: true }).click();
  await ed.waitFor({ state: "detached", timeout: 15_000 });

  const card = page.locator('[data-slot="card"].habit-card').filter({ hasText: ZEN_HABIT });
  await card.waitFor();
  await card.locator('[data-slot="hval"]').click();
  await page.waitForFunction(
    ({ name, expected }) =>
      [...document.querySelectorAll('[data-slot="card"].habit-card')]
        .find((el) => el.textContent?.includes(name))
        ?.querySelector('[data-slot="hcount"]')
        ?.textContent?.replace(/\s+/g, " ")
        .includes(expected) === true,
    { name: ZEN_HABIT, expected: copy.habits.card.progress(fmtMin(15), fmtMin(30)) },
  );

  const val = card.locator('[data-slot="hval"]');
  await val.dispatchEvent("pointerdown", { button: 0, isPrimary: true, pointerType: "touch" });
  await page.waitForTimeout(900);
  await val.dispatchEvent("pointerup", { button: 0, isPrimary: true, pointerType: "touch" });
  const mark = page.locator('[data-slot="habit-mark"]');
  await mark.waitFor();
  await mark.locator('[data-slot="hbnum"]').fill("45");
  await mark.getByRole("button", { name: copy.habits.mark.setTotal, exact: true }).click();
  await page.waitForFunction(
    (expected) =>
      [...document.querySelectorAll('[data-slot="hcount"]')].some((el) =>
        (el.textContent || "").replace(/\s+/g, " ").includes(expected),
      ),
    copy.habits.card.progress(fmtMin(45), fmtMin(30)),
  );
  await page.keyboard.press("Escape");
  await mark.waitFor({ state: "detached" });
}, 60_000);

test("Include in balance (#151): defaults by type, disabled stays disabled after reload", async () => {
  // Habits filter remained active from the previous test: "+" opens the habit sheet directly.
  await page.locator('[data-slot="part"] [data-slot="part-new"]').first().click();
  const ed = page.locator('[data-slot="habit-ed"]');
  await ed.waitFor();
  await sheetSettled(ed);
  const sw = ed.getByRole("switch", { name: copy.habits.sheet.includeInBalancePattern });
  const dirBtn = (name: string) =>
    ed
      .getByRole("group", { name: copy.habits.sheet.directionGroup })
      .getByRole("button", { name, exact: true });
  expect(await sw.getAttribute("aria-checked")).toBe("true"); // "create" — enabled
  await dirBtn(copy.habits.dirs.quit).click();
  expect(await sw.getAttribute("aria-checked")).toBe("false"); // "quit" — disabled
  await dirBtn(copy.habits.dirs.build).click();
  expect(await sw.getAttribute("aria-checked")).toBe("true");
  await sw.click();
  expect(await sw.getAttribute("aria-checked")).toBe("false");
  await ed.getByPlaceholder(copy.habits.sheet.titlePlaceholder).fill(BALANCE_NAME);
  await ed.getByRole("button", { name: copy.forms.save, exact: true }).click();
  await ed.waitFor({ state: "detached", timeout: 15_000 });

  // Reload in the All filter (the Habits filter from sessionStorage diverges between SSR and client).
  await page.getByRole("button", { name: copy.today.filter.all, exact: true }).click();
  await page.reload();
  await page.waitForLoadState("networkidle");
  await page.locator('[data-slot="parts"]').waitFor();
  const card = page.locator('[data-slot="card"].habit-card').filter({
    has: page.locator('[data-slot="tt"]').getByText(BALANCE_NAME, { exact: true }),
  });
  await card.locator('[data-slot="tbody"]').click();
  await page.waitForURL(/\/habits\/[^/]+$/);
  const habitPage = page.locator("[data-habit-page]");
  await habitPage.waitFor();
  await habitPage.getByRole("button", { name: copy.habits.page.settingsButton }).click();
  await ed.waitFor();
  await sheetSettled(ed);
  expect(await sw.getAttribute("aria-checked")).toBe("false");
  await page.keyboard.press("Escape");
  await ed.waitFor({ state: "detached" });
}, 60_000);

test("habits block on project screen", async () => {
  await page.goto(BASE + "/projects");
  await page.waitForLoadState("networkidle");
  const first = page.locator("[data-project-card]").first();
  await first.waitFor();
  await first.click();
  await page.locator('[data-slot="pjsec"][data-sec="habits"]').waitFor();
  expect(await page.locator('[data-slot="soon"]').count()).toBe(0);
  const habitsSec = page.locator('[data-slot="pjsec"][data-sec="habits"]');
  expect(
    await habitsSec.getByRole("button", { name: copy.habits.addButton }).count(),
  ).toBeGreaterThan(0);
}, 45_000);

test("inputs >= 16px and no page errors", async () => {
  // Without full reload — the Habits filter in sessionStorage causes hydration mismatch with SSR.
  const nav = page.getByRole("navigation", { name: copy.nav.label });
  await nav.getByRole("link", { name: copy.nav.today }).click();
  await page.waitForURL(BASE + "/");
  await page.locator('[data-slot="parts"]').waitFor();
  await page.getByRole("button", { name: copy.today.filter.all, exact: true }).click();
  await page.locator('[data-slot="part"][data-g="morning"] [data-slot="part-new"]').first().click();
  await page.locator('[data-slot="task-ed"]').waitFor();
  await page.getByRole("button", { name: copy.taskSheet.kinds.habit, exact: true }).click();
  const ed = page.locator('[data-slot="habit-ed"]');
  await ed.waitFor();
  await sheetSettled(ed);
  const sizes = await page.evaluate(() => {
    const inputs = [...document.querySelectorAll('[data-slot="habit-ed"] input')];
    return inputs.map((el) => parseFloat(getComputedStyle(el).fontSize));
  });
  expect(sizes.length).toBeGreaterThan(0);
  expect(sizes.every((s) => s >= 16)).toBe(true);

  // Prototype parity at 390px: Yes/No chip ~85.9, "How to track" label with mt --sp-3.
  const yesnoChip = ed.getByRole("radio", { name: copy.habits.kinds.yesno, exact: true });
  const chipBox = await yesnoChip.boundingBox();
  expect(chipBox?.width ?? 0).toBeGreaterThan(80);
  expect(chipBox?.width ?? 0).toBeLessThan(92);
  expect(await yesnoChip.evaluate((el) => getComputedStyle(el).paddingLeft)).toBe("16px");
  const how = ed.getByText(copy.habits.sheet.howToCount, { exact: true });
  expect(await how.evaluate((el) => getComputedStyle(el).marginTop)).toBe("6px");

  // Between type chips and weekdays label, only the label's mt (--sp-3 = 6), no mb on the chip block.
  const gapKindsToDays = await page.evaluate(
    ({ kindGroup, weekdaysLabel }) => {
      const sheet = document.querySelector('[data-slot="habit-ed"]');
      const kinds = sheet?.querySelector(`[aria-label="${kindGroup}"]`);
      const days = [...(sheet?.querySelectorAll("p") ?? [])].find((el) =>
        el.textContent?.includes(weekdaysLabel),
      );
      if (!kinds || !days) return -1;
      return days.getBoundingClientRect().top - kinds.getBoundingClientRect().bottom;
    },
    {
      kindGroup: copy.habits.sheet.kindGroup,
      weekdaysLabel: copy.habits.sheet.weekdaysLabel,
    },
  );
  expect(gapKindsToDays).toBeGreaterThanOrEqual(5);
  expect(gapKindsToDays).toBeLessThanOrEqual(7);

  await ed.getByRole("radio", { name: copy.habits.kinds.count, exact: true }).click();
  const hml = ed.locator('[data-slot="hml"]').first();
  await hml.waitFor();
  expect(await hml.evaluate((el) => getComputedStyle(el).fontSize)).toBe("13px");
  expect(
    await ed
      .locator('[data-slot="hm-row"] small')
      .first()
      .evaluate((el) => getComputedStyle(el).fontSize),
  ).toBe("11px"); // --fs-tiny, owner decision
  const hbnumH = await ed
    .locator('[data-slot="hbnum"]')
    .first()
    .evaluate((el) => el.getBoundingClientRect().height);
  expect(hbnumH).toBeLessThan(44); // no min-height: --btn-l (39.2 + 2 px crisp field border)

  // Count habit: ~16px between number and unit (gap + empty small.margin-right).
  await ed.getByRole("radio", { name: copy.habits.kinds.amount, exact: true }).click();
  const unitGap = await page.evaluate(() => {
    const row = document.querySelector('[data-slot="habit-ed"] [data-slot="hm-row"]');
    const num = row?.querySelector('[data-slot="hbnum"]');
    const unit = row?.querySelector('[data-slot="hbunit"]');
    if (!num || !unit) return -1;
    return unit.getBoundingClientRect().left - num.getBoundingClientRect().right;
  });
  expect(unitGap).toBeGreaterThanOrEqual(14);
  expect(unitGap).toBeLessThanOrEqual(18);

  await page.keyboard.press("Escape");
  // Hydration from filter sessionStorage is not treated as a habit behavior error.
  const real = errors.filter((e) => !e.includes("Hydration failed"));
  expect(real).toEqual([]);
}, 45_000);
