// #95: у сферы — весь набор значков проектов по тем же группам и новые значки из Lucide;
// выбор — та же шторка «Выбор иконки», что у проекта. WebKit, iPhone 390×844.
// Данные — db:seed (выдуманные); сфера теста — выдуманная.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Locator, type Page, webkit } from "playwright";
import { ICON_GROUPS } from "../src/components/icons/paths";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";
const NAME = "Выдуманная сфера значков e2e";
/** Первый путь значка stethoscope из Lucide (lucide.ts) */
const STETHOSCOPE_D = "M11 2v2";
// Этот путь — короткий штрих нулевой ширины: Playwright считает его невидимым, ждём «attached».

let browser: Browser;
let page: Page;
const errors: string[] = [];

/** Дождаться, пока шторка встанет: во время выезда WebKit может промахнуться тапом (как в #281). */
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

test("шторка сферы открывает «Выбор иконки»: группы проекта и новые значки", async () => {
  await page.getByRole("button", { name: "Добавить сферу" }).first().click();
  const sheet = newSphere();
  await sheet.waitFor();
  await settled(sheet.getByRole("button", { name: "Выбрать иконку" }));
  await sheet.getByRole("button", { name: "Выбрать иконку" }).click();
  const pick = picker();
  await pick.waitFor();
  await settled(pick.getByRole("button").first());

  // Все значки всех групп — у кнопок подпись группы, как в прототипе
  for (const [group, keys] of ICON_GROUPS) {
    expect(await pick.getByRole("button", { name: group, exact: true }).count()).toBe(keys.length);
  }
  // «Здоровье»: шесть значков прототипа и шесть новых
  expect(await pick.getByRole("button", { name: "Здоровье", exact: true }).count()).toBe(12);
}, 45_000);

test("новый значок из Lucide сохраняется у сферы и виден в списке после перезагрузки", async () => {
  const pick = picker();
  // Седьмой в «Здоровье» — первый из новых, stethoscope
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

test("нет ошибок страницы", () => {
  expect(errors).toEqual([]);
});
