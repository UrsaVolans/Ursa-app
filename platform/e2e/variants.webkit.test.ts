// Variant 2: переключатели спорных вариантов в «Настройках» (на устройстве) и заметки в делах.
// WebKit, iPhone 390×844.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";

let browser: Browser;
let page: Page;
const errors: string[] = [];

beforeAll(async () => {
  browser = await webkit.launch();
  page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(BASE + "/");
  await page.waitForLoadState("networkidle");
  if (page.url().endsWith("/login")) {
    await page.getByPlaceholder("Пароль").fill(PASSWORD);
    await page.getByRole("button", { name: "Войти" }).click();
    await page.waitForURL(BASE + "/");
    await page.waitForLoadState("networkidle");
  }
  await page.locator('[data-slot="parts"]').waitFor();
}, 60_000);

afterAll(async () => {
  await page?.evaluate(() => localStorage.removeItem("lifeapp.v.taskNotes"));
  await browser?.close();
});

const wrap = () => page.locator('[data-slot="twrap"]').filter({ hasText: "Полить рассаду" });

async function pickNotes(label: string) {
  await page.getByRole("button", { name: "Настройки" }).click();
  const group = page.getByRole("group", { name: "Заметки в делах" });
  await group.getByRole("button", { name: label }).click();
  expect(await group.getByRole("button", { name: label }).getAttribute("aria-pressed")).toBe(
    "true",
  );
  await page.getByRole("button", { name: "Закрыть" }).click();
}

test("по умолчанию — как сейчас: язычок заметки под карточкой", async () => {
  expect(await wrap().getAttribute("data-note-mode")).toBe("tab");
  expect(await wrap().locator('[data-slot="tnote"]').count()).toBe(1);
}, 30_000);

test("вариант А: заметка внутри дела, без язычка; выбор помнится после перезагрузки", async () => {
  await pickNotes("А · сразу");
  await page.waitForFunction(() =>
    document.querySelector('[data-slot="twrap"][data-note-mode="show"] [data-slot="tnote-in"]'),
  );
  expect(await wrap().locator('[data-slot="tnote"]').count()).toBe(0);
  expect(await wrap().locator('[data-slot="tbody"] [data-slot="tnote-in"]').count()).toBe(1);

  await page.reload();
  await page.locator('[data-slot="parts"]').waitFor();
  await page.waitForFunction(() => document.querySelector('[data-note-mode="show"]'));
}, 30_000);

test("вариант Б: значок у дела, заметка во всплывашке, шторка дела не открывается", async () => {
  await pickNotes("Б · значок");
  const btn = wrap().getByRole("button", { name: "Заметка" });
  await btn.waitFor();
  expect(await wrap().locator('[data-slot="tnote-in"], [data-slot="tnote"]').count()).toBe(0);
  await btn.click();
  const pop = page.locator('[data-slot="tnote-pop"]');
  await pop.waitFor();
  expect(await pop.textContent()).toContain("Сверить полив");
  // Шторка дела не открылась
  expect(await page.locator('[role="dialog"]:not([data-slot="tnote-pop"])').count()).toBe(0);
  await page.keyboard.press("Escape");
  await pop.waitFor({ state: "detached" });
  await pickNotes("Как сейчас");
  expect(errors).toEqual([]);
}, 40_000);
