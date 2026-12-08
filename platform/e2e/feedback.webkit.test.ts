// П5.14 / #202: шторка «Идея или баг». WebKit, ширина iPhone 390.
// Отправку в GitHub здесь не трогаем: в тестовой базе нет токена, а внешние запросы запрещены.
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

test("круг «Идея или баг» открывает шторку; поля и переключатель как в прототипе", async () => {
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

  await title.fill("Выдуманная идея");
  await text.fill("Подробное описание без личных данных");
  await page.getByRole("button", { name: "Закрыть" }).click();

  // Шторка закрылась, но текст не потерян — как в прототипе
  await launch.click();
  await page.getByRole("heading", { level: 3, name: "Идея или баг" }).waitFor();
  expect(await title.inputValue()).toBe("Выдуманная идея");
  expect(await text.inputValue()).toBe("Подробное описание без личных данных");

  // Пустое «Коротко» не отправляется, фокус возвращается в поле
  await title.fill("");
  await page.getByRole("button", { name: "Отправить" }).click();
  expect(await title.evaluate((el) => el === document.activeElement)).toBe(true);

  await page.getByRole("button", { name: "Закрыть" }).click();
  expect(errors).toEqual([]);
}, 45_000);
