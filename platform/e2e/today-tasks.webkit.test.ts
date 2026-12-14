// P5.4 / #192: day parts, cards, filter, day total. WebKit, iPhone 390×844.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";
import { fmtMin } from "../src/lib/format";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";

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
    reducedMotion: "no-preference",
  });
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto(BASE + "/");
  await page.waitForLoadState("networkidle");
  await page.getByPlaceholder("Пароль").fill(PASSWORD);
  await page.getByRole("button", { name: "Войти" }).click();
  await page.waitForURL(BASE + "/");
  await page.waitForLoadState("networkidle");
  await page.locator('[data-slot="parts"]').waitFor();
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

test("day parts with seeded tasks; add only via header plus (#145)", async () => {
  // Another e2e test could have left a different mode in settings — restore day parts
  const mode = await page.locator('[data-slot="parts"]').getAttribute("data-mode");
  if (mode !== "parts") {
    await page.getByRole("button", { name: /Группировка:/ }).click();
    await page.getByRole("menuitemradio", { name: /Утро · день · вечер/ }).click();
    await page.waitForFunction(
      () => document.querySelector('[data-slot="parts"]')?.getAttribute("data-mode") === "parts",
    );
  }

  expect(await page.getByRole("heading", { name: /УТРО/ }).count()).toBe(1);
  expect(await page.getByRole("heading", { name: /ДЕНЬ/ }).count()).toBe(1);
  expect(await page.getByRole("heading", { name: /ВЕЧЕР/ }).count()).toBe(1);
  expect(await page.getByText("Полить рассаду").count()).toBeGreaterThan(0);

  const morning = page.locator('[data-slot="part"][data-g="morning"]');
  // No "Добавить задачу" row inside day parts; header has the plus button
  expect(await page.locator('[data-slot="parts"] [data-slot="add"]').count()).toBe(0);
  const plus = morning.locator('[data-slot="parthead"] [data-slot="part-new"]');
  expect(await plus.count()).toBe(1);
  expect(await plus.getAttribute("aria-label")).toBe("Добавить в «Утро»");
  // Plus is a standard Round M 40 px button, no dashed border
  expect((await plus.boundingBox())?.width).toBe(40);
  expect(await plus.evaluate((el) => getComputedStyle(el).borderStyle)).not.toBe("dashed");
}, 30_000);

test("done task is struck through; note with link; day total", async () => {
  const done = page.locator('[data-slot="twrap"].done').filter({ hasText: "Оплатить счёт" });
  expect(await done.count()).toBe(1);
  expect(await page.getByRole("link", { name: "Example" }).count()).toBe(1);

  const total = page.locator('[data-slot="total"]');
  // Total >= seeded 45m; other e2e tests in the same run may add minutes
  const big = (await total.locator('[data-slot="total-big"]').textContent()) || "";
  expect(big.length).toBeGreaterThan(0);
  expect(big).not.toBe(fmtMin(0));
  expect(await total.getByText("за день").count()).toBe(1);
}, 30_000);

test("Tasks / Habits filter and completion toggle", async () => {
  await page.getByRole("button", { name: "Привычки" }).click();
  // Seed already includes habits — in "Привычки" filter cards are visible and day total is hidden.
  expect(await page.locator('[data-slot="card"].habit-card').count()).toBeGreaterThan(0);
  expect(await page.locator('[data-slot="total"]').count()).toBe(0);

  await page.getByRole("button", { name: "Задачи" }).click();
  expect(await page.getByText("Полить рассаду").count()).toBeGreaterThan(0);

  const wrap = page.locator('[data-slot="twrap"]').filter({ hasText: "Полить рассаду" });
  await wrap.locator('[data-slot="ring"]').click();
  await page.waitForFunction(() =>
    [...document.querySelectorAll('[data-slot="twrap"]')].some(
      (el) => el.textContent?.includes("Полить рассаду") && el.classList.contains("done"),
    ),
  );
  await wrap.locator('[data-slot="ring"]').click();
  await page.waitForFunction(() =>
    [...document.querySelectorAll('[data-slot="twrap"]')].some(
      (el) => el.textContent?.includes("Полить рассаду") && !el.classList.contains("done"),
    ),
  );
}, 30_000);

test("failed second edit rolls back only itself — without false conflict (#325)", async () => {
  const title = "Полить рассаду";
  const wrap = page.locator('[data-slot="twrap"]').filter({ hasText: title });
  const isDone = () => wrap.first().evaluate((el) => el.classList.contains("done"));
  const waitDone = (done: boolean) =>
    page.waitForFunction(
      ([t, d]) =>
        [...document.querySelectorAll('[data-slot="twrap"]')].some(
          (el) => el.textContent?.includes(t as string) && el.classList.contains("done") === d,
        ),
      [title, done] as const,
    );
  const start = await isDone();

  // First write for this task is slow and succeeds; second (already queued) fails on the network.
  let n = 0;
  const firstDone = Promise.withResolvers<void>();
  await page.route("**/_serverFn/**", async (route) => {
    const body = route.request().postData() ?? "";
    if (route.request().method() !== "POST" || !body.includes(title)) return route.continue();
    n++;
    if (n === 1) {
      await new Promise((r) => setTimeout(r, 800));
      await route.continue();
      firstDone.resolve();
    } else if (n === 2) {
      await firstDone.promise;
      await route.abort("failed");
    } else {
      await route.continue();
    }
  });
  const errorToast = page.locator('[data-slot="toast"]').filter({ hasText: "Не получилось" });
  await wrap.locator('[data-slot="ring"]').click();
  await wrap.locator('[data-slot="ring"]').click();
  await errorToast.waitFor();
  // Rolled back to what the server confirmed after the first edit.
  await waitDone(!start);
  await page.unroute("**/_serverFn/**");

  // Next edit uses the fresh updatedAt — no "уже поменяли" toast.
  const saved = page.waitForResponse(
    (r) =>
      r.request().method() === "POST" &&
      r.url().includes("/_serverFn/") &&
      (r.request().postData() ?? "").includes(title),
  );
  await wrap.locator('[data-slot="ring"]').click();
  await saved;
  await waitDone(start);
  expect(
    await page.locator('[data-slot="toast"]').filter({ hasText: "уже поменяли" }).count(),
  ).toBe(0);
}, 30_000);

test("no page errors", () => {
  expect(errors).toEqual([]);
});

test("row info: auto-carried task shows carried over 2× (Variant 2)", async () => {
  await page.getByRole("button", { name: "Все" }).click();
  const call = page.locator('[data-slot="twrap"]').filter({ hasText: "Позвонить другу" });
  expect(await call.locator('[data-slot="tinfo"]').textContent()).toBe("перенесено 2×");
  // Task without carryovers has no caption
  const water = page.locator('[data-slot="twrap"]').filter({ hasText: "Полить рассаду" });
  expect(await water.locator('[data-slot="tinfo"]').count()).toBe(0);
}, 30_000);
