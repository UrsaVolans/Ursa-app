// P5.14 / #202: "Идея или баг" sheet. WebKit, iPhone 390 width.
// GitHub submission is not exercised here: test DB has no token and external requests are disallowed.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";

let browser: Browser;
let page: Page;
const errors: string[] = [];

beforeAll(async () => {
  browser = await webkit.launch();
  page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(BASE + "/");
  await page.waitForLoadState("networkidle");
  if (page.url().endsWith("/login")) {
    await page.getByPlaceholder("Пароль").fill(PASSWORD);
    await page.getByRole("button", { name: "Войти" }).click();
    await page.waitForURL(BASE + "/");
    await page.waitForLoadState("networkidle");
  }
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

test("feedback round button opens sheet; inputs and toggle match prototype", async () => {
  const launch = page.getByRole("button", { name: "Идея или баг" });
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
  await page.getByRole("heading", { level: 3, name: "Идея или баг" }).waitFor();

  const bug = page.getByRole("button", { name: "Баг" });
  const idea = page.getByRole("button", { name: "Идея" });
  expect(await bug.getAttribute("aria-pressed")).toBe("true");
  await idea.click();
  expect(await idea.getAttribute("aria-pressed")).toBe("true");
  expect(await bug.getAttribute("aria-pressed")).toBe("false");

  const title = page.getByLabel("Коротко");
  const text = page.getByLabel("Подробнее");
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
  expect(Math.abs(layout.sheet.top - 368)).toBeLessThan(2);
  expect(Math.abs(layout.sheet.height - 476)).toBeLessThan(2);
  expect(Math.abs(layout.segment.top - 469)).toBeLessThan(2);
  expect(Math.abs(layout.titleLabel.top - 518)).toBeLessThan(2);
  expect(Math.abs(layout.title.top - 538)).toBeLessThan(2);
  expect(Math.abs(layout.textLabel.top - 600)).toBeLessThan(2);
  expect(Math.abs(layout.text.top - 619)).toBeLessThan(2);
  expect(Math.abs(layout.send.top - 772)).toBeLessThan(2);

  await title.fill("Выдуманная идея");
  await text.fill("Подробное описание без личных данных");
  await page.getByRole("button", { name: "Закрыть" }).click();

  // Sheet closed, yet text is preserved — matching the prototype
  await launch.click();
  await page.getByRole("heading", { level: 3, name: "Идея или баг" }).waitFor();
  expect(await title.inputValue()).toBe("Выдуманная идея");
  expect(await text.inputValue()).toBe("Подробное описание без личных данных");

  // Empty "Коротко" is not submitted; focus returns to the input
  await title.fill("");
  await page.getByRole("button", { name: "Отправить" }).click();
  expect(await title.evaluate((el) => el === document.activeElement)).toBe(true);

  await page.getByRole("button", { name: "Закрыть" }).click();
  expect(errors).toEqual([]);
}, 45_000);
