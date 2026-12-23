// P5.5 / #193: task sheet — create, edit, delete; date picker calendar (#94).
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";
import { fmtMin } from "../src/lib/format";
import { copy } from "./support/copy";
import { signIn } from "./support/session";

const NEW_TASK = "Dummy weeding task";
const NOTE_DRAFT = "dummy note";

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

// Wait for the entire sheet rather than only the form: form disappears immediately, backdrop after 0.25 s,
// and sheet itself after 0.32 s. Tapping in that gap is covered by a dedicated test (#277).
async function sheetClosed() {
  await page.locator('[data-slot="sheet"]').waitFor({ state: "detached" });
}

async function openCard(title: string) {
  const wrap = page.locator(`[data-slot="twrap"]`).filter({ hasText: title }).first();
  await wrap.scrollIntoViewIfNeeded();
  await wrap.getByRole("button", { name: title, exact: true }).tap();
  await page.locator('[data-slot="task-ed"]').waitFor({ timeout: 10_000 });
  return wrap;
}

test("create task from Add task", async () => {
  const morning = page.locator('[data-slot="part"][data-g="morning"]');
  await morning.locator('[data-slot="part-new"]').first().tap();
  await page.locator('[data-slot="task-ed"]').waitFor();
  expect(
    await page.getByRole("button", { name: copy.taskSheet.kinds.task, pressed: true }).count(),
  ).toBe(1);
  await page.getByPlaceholder(copy.taskSheet.titlePlaceholder).fill(NEW_TASK);
  await page.getByRole("button", { name: copy.common.done }).tap();
  await sheetClosed();
  await page.getByText(NEW_TASK).first().waitFor();
}, 45_000);

test("When: selected chip has same padding as others, title is not bold (#294)", async () => {
  await page.locator('[data-slot="part"][data-g="morning"] [data-slot="part-new"]').first().tap();
  const ed = page.locator('[data-slot="task-ed"]');
  await ed.waitFor();
  const m = await ed.evaluate((root, placeholder) => {
    const css = getComputedStyle(document.documentElement);
    const chips = root.querySelector('[data-slot="whenrow"]')!.children;
    const today = chips[0] as HTMLElement;
    const tomorrow = chips[1] as HTMLElement;
    return {
      pressed: today.getAttribute("aria-pressed"),
      pad: getComputedStyle(today).paddingLeft,
      sp5: css.getPropertyValue("--sp-5").trim(),
      gap: tomorrow.getBoundingClientRect().left - today.getBoundingClientRect().right,
      sp4: parseFloat(css.getPropertyValue("--sp-4")),
      title: getComputedStyle(root.querySelector(`[placeholder="${placeholder}"]`)!).fontWeight,
    };
  }, copy.taskSheet.titlePlaceholder);
  expect(m.pressed).toBe("true");
  // In prototype .chips .chip.icchip (padding --sp-5) overrides .icchip[aria-pressed] — Today chip is 106.9 px, not 118.9.
  expect(m.pad).toBe(m.sp5);
  expect(Math.abs(m.gap - m.sp4)).toBeLessThan(0.5);
  // In prototype .field { font: inherit } overrides .tt-in { font-weight: 600 }.
  expect(m.title).toBe("400");
  await page.keyboard.press("Escape");
  await sheetClosed();
}, 45_000);

test("tap Add task while previous sheet is closing: new sheet stays open (#277)", async () => {
  await openCard(copy.seed.tasks.waterSeedlings);
  // Gap when backdrop is gone while sheet is still sliding out is 0.07 s, and heavy rendering
  // either opens or coalesces it. Freeze the sheet near the end of closing (0.3 s of 0.32):
  // already at the bottom, still in DOM, so the tap reliably hits the gap.
  const freeze = await page.addStyleTag({
    content:
      '[data-slot="sheet"][data-state="closed"] { animation-delay: -0.3s; animation-play-state: paused; }',
  });
  await page.getByRole("button", { name: copy.common.done }).tap();
  await page.locator('[data-slot="task-ed"]').waitFor({ state: "detached" });
  const morning = page.locator('[data-slot="part"][data-g="morning"]');
  await morning.locator('[data-slot="part-new"]').first().tap();
  await page.waitForTimeout(600); // longer than sheet close animation
  const opened = await page.locator('[data-slot="task-ed"]').count();
  await freeze.evaluate((el) => (el as HTMLStyleElement).remove());
  expect(opened).toBe(1);
  await page.keyboard.press("Escape");
  await sheetClosed();
}, 45_000);

test("new sheet note: focus does not jump to title (#273)", async () => {
  const morning = page.locator('[data-slot="part"][data-g="morning"]');
  await morning.locator('[data-slot="part-new"]').first().tap();
  await page.locator('[data-slot="task-ed"]').waitFor();
  const note = page.getByPlaceholder(copy.taskSheet.notePlaceholder);
  await page.waitForTimeout(500); // initial focus in title already occurred
  await note.tap();
  await note.pressSequentially(NOTE_DRAFT, { delay: 40 });
  await page.waitForTimeout(500); // longer than initial focus delay
  expect(await note.evaluate((el) => el === document.activeElement)).toBe(true);
  expect(await note.inputValue()).toBe(NOTE_DRAFT);
  await page.keyboard.press("Escape");
  await sheetClosed();
}, 45_000);

test("adjust time via Hours/Minutes in sheet and save (study 116)", async () => {
  const wrap = await openCard(copy.seed.tasks.waterSeedlings);
  const spentBtn = page.getByRole("button", { name: copy.taskSheet.time.spentPattern });
  expect(await spentBtn.textContent()).toContain(fmtMin(30));
  expect(await page.getByRole("button", { name: copy.taskSheet.time.plus15 }).count()).toBe(0);
  await spentBtn.tap();
  await page.getByRole("spinbutton", { name: copy.taskSheet.time.minutes }).fill("45");
  expect(await spentBtn.textContent()).toContain(fmtMin(45));
  await page.getByRole("button", { name: copy.common.done }).tap();
  await sheetClosed();
  await page.waitForFunction(
    ([want, title]) =>
      [...document.querySelectorAll('[data-slot="twrap"]')]
        .find((el) => el.textContent?.includes(title))
        ?.querySelector('[data-slot="tm"]')?.textContent === want,
    [fmtMin(45), copy.seed.tasks.waterSeedlings] as const,
  );
  expect(await wrap.locator('[data-slot="tm"]').textContent()).toBe(fmtMin(45));
}, 45_000);

test("manual time input: spacing under h / min matches prototype (#295)", async () => {
  await openCard(copy.seed.tasks.waterSeedlings);
  await page.getByRole("button", { name: copy.taskSheet.time.spentPattern }).tap();
  const row = page.locator('[data-slot="ttime"]');
  await row.waitFor();
  const m = await row.evaluate((el) => {
    const s = getComputedStyle(el);
    return {
      padTop: s.paddingTop,
      padBottom: s.paddingBottom,
      marginBottom: s.marginBottom,
      sp2: getComputedStyle(document.documentElement).getPropertyValue("--sp-2").trim(),
      sp3: getComputedStyle(document.documentElement).getPropertyValue("--sp-3").trim(),
      gap: el.nextElementSibling!.getBoundingClientRect().top - el.getBoundingClientRect().bottom,
    };
  });
  // .hm in prototype: padding --sp-2 top, --sp-3 bottom, no outer margin — otherwise sheet is 4 px taller.
  expect(m.padTop).toBe(m.sp2);
  expect(m.padBottom).toBe(m.sp3);
  expect(m.marginBottom).toBe("0px");
  expect(Math.abs(m.gap)).toBeLessThan(0.5);
  await page.keyboard.press("Escape");
  await sheetClosed();
}, 45_000);

test("With date picker: input exists and showPicker is available (#94)", async () => {
  // Morning card — not an evening add button sitting under the bottom bar (review remark).
  await openCard(copy.seed.tasks.waterSeedlings);
  const input = page.locator('[data-slot="date-input"]');
  expect(await input.count()).toBe(1);
  const hasPicker = await input.evaluate(
    (el) => typeof (el as HTMLInputElement).showPicker === "function",
  );
  expect(hasPicker).toBe(true);
  await input.fill("2026-12-20");
  await page.waitForTimeout(150);
  expect(await page.locator('[data-slot="whenline"]').count()).toBe(1);
  await page.keyboard.press("Escape");
  await sheetClosed();
}, 45_000);

test("delete task from … menu", async () => {
  await openCard(NEW_TASK);
  await page
    .locator('[data-slot="task-ed"]')
    .getByRole("button", { name: copy.common.more, exact: true })
    .tap();
  await page.getByRole("menuitem", { name: copy.forms.delete }).tap();
  await page.getByRole("button", { name: copy.forms.delete, exact: true }).tap();
  await page.waitForFunction((title) => !document.body.innerText.includes(title), NEW_TASK);
}, 45_000);

test("no page errors", () => {
  expect(errors).toEqual([]);
});
