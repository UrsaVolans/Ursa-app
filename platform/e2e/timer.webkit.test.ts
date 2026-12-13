// Variant 2: таймер у дел и привычек по времени, плавающая пилюля на любом экране.
// WebKit, iPhone 390×844. Время «подкручиваем» через localStorage — ждать минуты в тесте незачем.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";
const KEY = "lifeapp.timer";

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
  await page?.evaluate((k) => localStorage.removeItem(k), KEY);
  await browser?.close();
});

const pill = () => page.locator('[data-slot="timer-pill"]');
const callRow = () => page.locator('[data-slot="twrap"]').filter({ hasText: "Позвонить другу" });

test("▶ у дела запускает таймер: пилюля на любом экране и после перезагрузки", async () => {
  await callRow().getByRole("button", { name: "Таймер: Позвонить другу" }).click();
  await pill().waitFor();
  expect(await pill().textContent()).toContain("Позвонить другу");
  expect(await callRow().locator('[data-slot="row-timer"]').getAttribute("data-state")).toBe(
    "running",
  );
  // Шторка дела не открылась
  expect(await page.locator('[data-slot="sheet"]').count()).toBe(0);

  await page.getByRole("link", { name: "Проекты" }).click();
  await page.waitForURL(/\/projects/);
  await pill().waitFor();
  await page.reload();
  await pill().waitFor();
  await page.getByRole("link", { name: "Сегодня" }).click();
  await page.locator('[data-slot="parts"]').waitFor();
}, 40_000);

test("пауза и стоп; меньше 5 секунд — не записано", async () => {
  await pill().getByRole("button", { name: "Пауза" }).click();
  expect(await pill().getAttribute("data-state")).toBe("paused");
  await pill().getByRole("button", { name: "Продолжить" }).click();
  expect(await pill().getAttribute("data-state")).toBe("running");
  await pill().getByRole("button", { name: "Стоп и записать" }).click();
  await pill().waitFor({ state: "detached" });
  await page.getByText("Меньше 5 секунд — не записано").waitFor();
}, 30_000);

test("стоп записывает минуты в дело (время за день)", async () => {
  const tm = callRow().locator('[data-slot="tm"]');
  const before = (await tm.count()) ? await tm.textContent() : "";
  await callRow().getByRole("button", { name: "Таймер: Позвонить другу" }).click();
  await pill().waitFor();
  // Будто таймер идёт уже 2 минуты
  await page.evaluate((k) => {
    const s = JSON.parse(localStorage.getItem(k)!);
    s.accMs = 120_000;
    s.runningSince = null;
    localStorage.setItem(k, JSON.stringify(s));
  }, KEY);
  await page.reload();
  await pill().waitFor();
  expect(await pill().locator('[data-slot="timer-clock"]').textContent()).toBe("2:00");
  await pill().getByRole("button", { name: "Стоп и записать" }).click();
  await page.getByText("Позвонить другу: записано +2м").waitFor();
  await page.waitForFunction((b) => {
    const el = [...document.querySelectorAll('[data-slot="twrap"]')].find((w) =>
      w.textContent?.includes("Позвонить другу"),
    );
    const t = el?.querySelector('[data-slot="tm"]')?.textContent ?? "";
    return t !== "" && t !== b;
  }, before ?? "");
}, 40_000);

test("привычка по времени: дошла до цели — запись в отметку и тост", async () => {
  const walk = page.locator('[data-slot="twrap"]').filter({ hasText: "Прогулка" });
  await walk.getByRole("button", { name: "Таймер: Прогулка" }).click();
  await pill().waitFor();
  expect(await pill().textContent()).toContain("осталось до цели");
  // Будто прошло всё время до цели
  await page.evaluate((k) => {
    const s = JSON.parse(localStorage.getItem(k)!);
    s.accMs = s.leftMin * 60_000;
    localStorage.setItem(k, JSON.stringify(s));
  }, KEY);
  await page.reload();
  await page.getByText("Прогулка: цель на сегодня набрана ✓").waitFor();
  await pill().waitFor({ state: "detached" });
  await page.waitForFunction(() =>
    [...document.querySelectorAll('[data-slot="twrap"]')].some(
      (w) => w.textContent?.includes("Прогулка") && w.classList.contains("done"),
    ),
  );
  expect(errors).toEqual([]);
}, 40_000);
