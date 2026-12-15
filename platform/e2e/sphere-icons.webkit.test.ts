// #95: spheres share the full project icon set in the same groups plus new Lucide icons;
// picker uses the same "Выбор иконки" sheet as projects. WebKit, iPhone 390×844.
// Data from db:seed (fictitious); test sphere is fictitious.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Locator, type Page, webkit } from "playwright";
import { ICON_GROUPS } from "../src/components/icons/paths";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";
const NAME = "Выдуманная сфера значков e2e";
/** First path of stethoscope icon from Lucide (lucide.ts) */
const STETHOSCOPE_D = "M11 2v2";
// This path is a short zero-width stroke: Playwright considers it hidden, wait for "attached".

let browser: Browser;
let page: Page;
const errors: string[] = [];

/** Wait for sheet to settle: while sliding in, WebKit may miss taps (as in #281). */
async function settled(el: Locator) {
  await el.evaluate((node) =>
    Promise.all(
      (node.closest('[data-slot="sheet"]')?.getAnimations() ?? []).map((a) => a.finished),
    ),
  );
}

beforeAll(async () => {
  browser = await webkit.launch();
  page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
  });
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto(BASE + "/");
  await page.waitForLoadState("networkidle");
  await page.getByPlaceholder("Пароль").fill(PASSWORD);
  await page.getByRole("button", { name: "Войти" }).click();
  await page.waitForURL(BASE + "/");
  await page.waitForLoadState("networkidle");
  await page.goto(BASE + "/spheres");
  await page.waitForLoadState("networkidle");
  await page.locator("[data-sphere-card]").first().waitFor();
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

const newSphere = () => page.getByRole("dialog", { name: "Новая сфера" });
const picker = () => page.getByRole("dialog", { name: "Выбор иконки" });

test("sphere sheet opens Icon picker: project groups and new icons", async () => {
  await page.getByRole("button", { name: "Добавить сферу" }).first().click();
  const sheet = newSphere();
  await sheet.waitFor();
  await settled(sheet.getByRole("button", { name: "Выбрать иконку" }));
  await sheet.getByRole("button", { name: "Выбрать иконку" }).click();
  const pick = picker();
  await pick.waitFor();
  await settled(pick.getByRole("button").first());

  // All icons from all groups — buttons carry group label, matching prototype
  for (const [group, keys] of ICON_GROUPS) {
    expect(await pick.getByRole("button", { name: group, exact: true }).count()).toBe(keys.length);
  }
  // "Здоровье": six prototype icons and six new ones
  expect(await pick.getByRole("button", { name: "Здоровье", exact: true }).count()).toBe(12);
}, 45_000);

test("new Lucide icon saves on sphere and appears in list after reload", async () => {
  const pick = picker();
  // Seventh in "Здоровье" — first of the new icons, stethoscope
  await pick.getByRole("button", { name: "Здоровье", exact: true }).nth(6).click();
  await pick.waitFor({ state: "detached" });

  const sheet = newSphere();
  const btn = sheet.getByRole("button", { name: "Выбрать иконку" });
  expect(await btn.locator("svg path").first().getAttribute("d")).toBe(STETHOSCOPE_D);

  await sheet.getByRole("textbox", { name: "Название сферы" }).fill(NAME);
  await sheet.getByRole("button", { name: "Сохранить", exact: true }).click();
  await sheet.waitFor({ state: "detached", timeout: 15_000 });

  const glowPath = () =>
    page
      .locator("[data-sphere-card]")
      .filter({ hasText: NAME })
      .locator('[data-slot="glow"] svg path')
      .first();
  await glowPath().waitFor({ state: "attached" });
  expect(await glowPath().getAttribute("d")).toBe(STETHOSCOPE_D);

  await page.waitForLoadState("networkidle");
  await page.reload();
  await page.waitForLoadState("networkidle");
  await glowPath().waitFor({ state: "attached" });
  expect(await glowPath().getAttribute("d")).toBe(STETHOSCOPE_D);
}, 45_000);

test("no page errors", () => {
  expect(errors).toEqual([]);
});
