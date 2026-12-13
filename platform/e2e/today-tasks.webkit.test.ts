// П5.4 / #192: части дня, карточки, фильтр, итог. WebKit, iPhone 390×844.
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

test("части дня с делами из seed; добавить — только плюсиком в шапке (#145)", async () => {
  // Чужой e2e мог оставить другой режим в settings — возвращаем части дня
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
  // Строки «Добавить задачу» в частях дня нет, есть плюсик в шапке
  expect(await page.locator('[data-slot="parts"] [data-slot="add"]').count()).toBe(0);
  const plus = morning.locator('[data-slot="parthead"] [data-slot="part-new"]');
  expect(await plus.count()).toBe(1);
  expect(await plus.getAttribute("aria-label")).toBe("Добавить в «Утро»");
  // Плюсик — обычная круглая кнопка Round M 40 px, без пунктира
  expect((await plus.boundingBox())?.width).toBe(40);
  expect(await plus.evaluate((el) => getComputedStyle(el).borderStyle)).not.toBe("dashed");
}, 30_000);

test("сделанное зачёркнуто; заметка со ссылкой; итог за день", async () => {
  const done = page.locator('[data-slot="twrap"].done').filter({ hasText: "Оплатить счёт" });
  expect(await done.count()).toBe(1);
  expect(await page.getByRole("link", { name: "Example" }).count()).toBe(1);

  const total = page.locator('[data-slot="total"]');
  // Итог ≥ seed 45м; другие e2e в том же прогоне могут добавить минуты
  const big = (await total.locator('[data-slot="total-big"]').textContent()) || "";
  expect(big.length).toBeGreaterThan(0);
  expect(big).not.toBe(fmtMin(0));
  expect(await total.getByText("за день").count()).toBe(1);
}, 30_000);

test("фильтр Задачи / Привычки и отметка сделанным", async () => {
  await page.getByRole("button", { name: "Привычки" }).click();
  // Seed уже кладёт привычки — в фильтре «Привычки» видны карточки, итог дня скрыт.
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

test("ошибка второй правки откатывает только её — без ложного «уже поменяли» (#325)", async () => {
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

  // Первая запись этого дела идёт медленно и доходит, вторая (уже в очереди) падает по сети.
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
  // Вернулось то, что подтвердил сервер после первой правки.
  await waitDone(!start);
  await page.unroute("**/_serverFn/**");

  // Следующая правка уходит со свежим «изменено» — без тоста «уже поменяли».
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

test("нет ошибок страницы", () => {
  expect(errors).toEqual([]);
});

test("инфографика: у дела, что само переехало, — «перенесено 2×» (Variant 2)", async () => {
  await page.getByRole("button", { name: "Все" }).click();
  const call = page.locator('[data-slot="twrap"]').filter({ hasText: "Позвонить другу" });
  expect(await call.locator('[data-slot="tinfo"]').textContent()).toBe("перенесено 2×");
  // У дела без переносов подписи нет
  const water = page.locator('[data-slot="twrap"]').filter({ hasText: "Полить рассаду" });
  expect(await water.locator('[data-slot="tinfo"]').count()).toBe(0);
}, 30_000);
