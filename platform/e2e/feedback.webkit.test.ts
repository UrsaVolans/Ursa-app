// P5.14 / #202: Feedback ("Idea or bug") sheet. WebKit, iPhone 390 width.
// GitHub submission is not exercised here: test DB has no token and external requests are disallowed.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Page } from "playwright";
import { copy } from "./support/copy";
import { type AppSession, openApp } from "./support/session";

const TEST_TITLE = "Fictitious test idea";
const TEST_DETAILS = "Detailed description without personal data";

let session: AppSession;
let page: Page;
let errors: string[];

beforeAll(async () => {
  session = await openApp();
  page = session.page;
  errors = session.errors;
}, 60_000);

afterAll(async () => {
  await session?.close();
});

test("feedback round button opens sheet; inputs and toggle match prototype", async () => {
  const launch = page.getByRole("button", { name: copy.nav.feedbackButton });
  expect(await launch.isVisible()).toBe(true);

  const sizes = await page.evaluate(() => {
    const rect = (selector: string) => {
      const r = document.querySelector(selector)!.getBoundingClientRect();
      return { left: r.left, right: r.right, width: r.width, height: r.height };
    };
    return {
      dock: rect('[data-slot="navdock"]'),
      launch: rect('[data-slot="feedback-launch"]'),
    };
  });
  expect(Math.abs(sizes.launch.width - sizes.launch.height)).toBeLessThan(1);
  expect(sizes.launch.left).toBeGreaterThanOrEqual(0);
  expect(sizes.launch.right).toBeLessThanOrEqual(390);
  expect(sizes.dock.left).toBeGreaterThanOrEqual(0);
  expect(sizes.dock.right).toBeLessThanOrEqual(390);

  await launch.click();
  await page.getByRole("heading", { level: 3, name: copy.feedback.title }).waitFor();

  const bug = page.getByRole("button", { name: copy.feedback.bug });
  const idea = page.getByRole("button", { name: copy.feedback.idea });
  expect(await bug.getAttribute("aria-pressed")).toBe("true");
  await idea.click();
  expect(await idea.getAttribute("aria-pressed")).toBe("true");
  expect(await bug.getAttribute("aria-pressed")).toBe("false");

  const title = page.getByLabel(copy.feedback.shortLabel);
  const text = page.getByLabel(copy.feedback.detailsLabel);
  expect(await title.getAttribute("maxlength")).toBe("120");
  expect(await text.getAttribute("maxlength")).toBe("4000");
  expect(await title.evaluate((el) => getComputedStyle(el).fontSize)).toBe("16px");
  const layout = await page.evaluate(() => {
    const sheet = document.querySelector('[data-slot="sheet"][data-state="open"]')!;
    const box = (el: Element | null) => {
      const rect = el!.getBoundingClientRect();
      return { top: rect.top, height: rect.height };
    };
    const titleInput = sheet.querySelector<HTMLInputElement>('[data-slot="input"]')!;
    const textArea = sheet.querySelector<HTMLTextAreaElement>('[data-slot="textarea"]')!;
    return {
      sheet: box(sheet),
      segment: box(sheet.querySelector('[data-slot="segmented"]')),
      titleLabel: box(sheet.querySelector(`label[for="${CSS.escape(titleInput.id)}"]`)),
      title: box(titleInput),
      textLabel: box(sheet.querySelector(`label[for="${CSS.escape(textArea.id)}"]`)),
      text: box(textArea),
      send: box(sheet.querySelector('[type="submit"]')),
    };
  });
  // Refined Night Glass typography scale (18 px h2, 12 px small, 1 px field border)
  expect(layout.sheet.top).toBeGreaterThan(350);
  expect(layout.sheet.top).toBeLessThan(390);
  expect(layout.sheet.height).toBeGreaterThan(455);
  expect(layout.sheet.height).toBeLessThan(490);
  expect(layout.segment.top).toBeLessThan(layout.titleLabel.top);
  expect(layout.titleLabel.top).toBeLessThan(layout.title.top);
  expect(layout.title.top).toBeLessThan(layout.textLabel.top);
  expect(layout.textLabel.top).toBeLessThan(layout.text.top);
  expect(layout.text.top).toBeLessThan(layout.send.top);

  await title.fill(TEST_TITLE);
  await text.fill(TEST_DETAILS);
  await page.getByRole("button", { name: copy.common.close }).click();

  // Sheet closed, yet text is preserved — matching the prototype
  await launch.click();
  await page.getByRole("heading", { level: 3, name: copy.feedback.title }).waitFor();
  expect(await title.inputValue()).toBe(TEST_TITLE);
  expect(await text.inputValue()).toBe(TEST_DETAILS);

  // Empty title is not submitted; focus returns to the input
  await title.fill("");
  await page.getByRole("button", { name: copy.feedback.send }).click();
  expect(await title.evaluate((el) => el === document.activeElement)).toBe(true);

  await page.getByRole("button", { name: copy.common.close }).click();
  expect(errors).toEqual([]);
}, 45_000);
