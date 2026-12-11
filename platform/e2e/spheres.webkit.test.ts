// П5.2.1 (#218): клик мышью открывает экран сферы (#5), долгое нажатие + перетаскивание меняет порядок.
// Экран сферы (#5): шапка, ‹ › к соседним сферам, правка в «…», видение.
// Запуск — bun run test:e2e (e2e/run.ts поднимает приложение на тестовой базе).
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";
/** Чуть дольше HOLD_MS (420) в use-long-press-reorder */
const HOLD_MS = 500;

let browser: Browser;
let page: Page;

beforeAll(async () => {
  browser = await webkit.launch();
  page = await browser.newPage({ viewport: { width: 390, height: 844 } });
});

afterAll(async () => {
  await browser?.close();
});

async function loginAndOpenSpheres() {
  await page.goto(BASE + "/");
  await page.waitForLoadState("networkidle");
  if (page.url().endsWith("/login")) {
    await page.getByPlaceholder("Пароль").fill(PASSWORD);
    await page.getByRole("button", { name: "Войти" }).click();
    await page.waitForURL(BASE + "/");
    await page.waitForLoadState("networkidle");
  }
  await page.goto(BASE + "/spheres");
  await page.waitForLoadState("networkidle");
  await page.getByRole("heading", { level: 1, name: "Сферы", exact: true }).waitFor();
  await page.locator("[data-sphere-card]").first().waitFor();
}

test("клик мышью по карточке сферы открывает её экран, правка — в «…»", async () => {
  await loginAndOpenSpheres();

  // Явно мышью: короткий click, без долгого нажатия
  const card = page.locator("[data-sphere-card]").filter({ hasText: "Карьера" }).first();
  const box = await card.boundingBox();
  expect(box).toBeTruthy();
  await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);

  // Экран сферы (#5): название, «что входит» серым, светящийся значок
  await page.waitForURL(/\/spheres\/[^/]+$/);
  const screen = page.locator("[data-sphere-screen]");
  await screen.getByRole("heading", { level: 1, name: "Карьера", exact: true }).waitFor();
  expect(await screen.locator('[data-slot="sphinc"]').textContent()).toBe(
    "работа, поиск работы, учёба для работы",
  );
  expect(await screen.locator('[data-slot="glow"]').count()).toBe(1);

  // «…» — шторка «Сфера» с названием этой сферы
  await screen.getByRole("button", { name: "Настройки сферы" }).click();
  await page.getByRole("heading", { level: 3, name: "Сфера", exact: true }).waitFor();
  expect(await page.locator('input[value="Карьера"]').count()).toBe(1);
  await page.getByRole("button", { name: "Закрыть" }).click();
  await page.getByRole("heading", { level: 3, name: "Сфера", exact: true }).waitFor({
    state: "hidden",
  });

  // «Назад» — в список
  await screen.getByRole("link", { name: "Назад" }).click();
  await page.waitForURL(BASE + "/spheres");
  await page.getByRole("heading", { level: 1, name: "Сферы", exact: true }).waitFor();
}, 45_000);

test("долгое нажатие мышью и перетаскивание меняют порядок и сохраняют его", async () => {
  await loginAndOpenSpheres();

  const titlesBefore = await page.locator("[data-sphere-card] b").allTextContents();
  expect(titlesBefore.length).toBeGreaterThanOrEqual(2);
  expect(titlesBefore[0]).toBe("Семья и друзья");
  expect(titlesBefore[1]).toBe("Партнёр");

  const first = page.locator("[data-sphere-card]").nth(0);
  const second = page.locator("[data-sphere-card]").nth(1);
  const a = await first.boundingBox();
  const b = await second.boundingBox();
  expect(a && b).toBeTruthy();

  const x = a!.x + a!.width / 2;
  const y0 = a!.y + a!.height / 2;
  const y1 = b!.y + b!.height / 2;

  await page.mouse.move(x, y0);
  await page.mouse.down();
  await page.waitForTimeout(HOLD_MS);
  // Ждём класс перетаска — иначе движение могло отменить таймер
  await page.waitForFunction(
    () => document.querySelector("[data-sphere-card].is-drag") != null,
    undefined,
    { timeout: 3000 },
  );
  // Медленные шаги: быстрый move({ steps }) в WebKit после setPointerCapture часто не двигает карточку
  for (let i = 1; i <= 8; i++) {
    await page.mouse.move(x, y0 + ((y1 - y0) * i) / 8);
    await page.waitForTimeout(30);
  }
  await page.mouse.up();

  // Порядок в DOM после отпускания и optimistic save
  await page.waitForFunction(
    () => {
      const titles = [...document.querySelectorAll("[data-sphere-card] b")].map(
        (el) => el.textContent,
      );
      return titles[0] === "Партнёр" && titles[1] === "Семья и друзья";
    },
    undefined,
    { timeout: 8000 },
  );

  // Очередь save по всем сферам должна дойти до сервера до перезагрузки
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1500);
  await page.reload();
  await page.waitForLoadState("networkidle");
  await page.locator("[data-sphere-card]").first().waitFor();

  const titlesAfter = await page.locator("[data-sphere-card] b").allTextContents();
  expect(titlesAfter[0]).toBe("Партнёр");
  expect(titlesAfter[1]).toBe("Семья и друзья");
}, 60_000);

test("‹ › на экране сферы листают сферы по порядку, «Назад» — сразу в список", async () => {
  await loginAndOpenSpheres();
  const titles = await page.locator("[data-sphere-card] b").allTextContents();
  expect(titles.length).toBeGreaterThanOrEqual(3);

  const screen = page.locator("[data-sphere-screen]");
  const title = () => screen.getByRole("heading", { level: 1 });
  await page.locator("[data-sphere-card]").nth(1).locator("button").first().click();
  await page.waitForURL(/\/spheres\/[^/]+$/);
  await screen.getByRole("heading", { level: 1, name: titles[1], exact: true }).waitFor();

  await screen.getByRole("button", { name: /^Следующая сфера/ }).click();
  await screen.getByRole("heading", { level: 1, name: titles[2], exact: true }).waitFor();
  await screen.getByRole("button", { name: /^Предыдущая сфера/ }).click();
  await screen.getByRole("heading", { level: 1, name: titles[1], exact: true }).waitFor();
  await screen.getByRole("button", { name: /^Предыдущая сфера/ }).click();
  await screen.getByRole("heading", { level: 1, name: titles[0], exact: true }).waitFor();
  expect(await title().textContent()).toBe(titles[0]);
  // У первой сферы «‹» нет: кнопка скрыта (место под неё остаётся)
  expect(await screen.getByRole("button", { name: /^Предыдущая сфера/ }).count()).toBe(0);

  // Листание не копит историю: «Назад» — в список
  await screen.getByRole("link", { name: "Назад" }).click();
  await page.waitForURL(BASE + "/spheres");
  await page.locator("[data-sphere-card]").first().waitFor();
}, 45_000);

test("видение сферы: «Добавить видение» → шторка → текст на экране", async () => {
  const VISION = "Выдуманное видение сферы e2e";
  await loginAndOpenSpheres();
  await page.locator("[data-sphere-card]").filter({ hasText: "Финансы" }).locator("button").click();
  await page.waitForURL(/\/spheres\/[^/]+$/);
  const screen = page.locator("[data-sphere-screen]");
  await screen.getByRole("heading", { level: 1, name: "Финансы", exact: true }).waitFor();

  await screen.getByRole("button", { name: "Добавить видение" }).click();
  await page.getByRole("heading", { level: 3, name: "Сфера", exact: true }).waitFor();
  const vision = page.getByLabel("Видение", { exact: true });
  await vision.fill(VISION);
  expect(
    await vision.evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
  ).toBeGreaterThanOrEqual(16);
  await page.getByRole("button", { name: "Сохранить", exact: true }).click();
  await page.getByRole("heading", { level: 3, name: "Сфера", exact: true }).waitFor({
    state: "hidden",
  });
  await screen.locator('[data-slot="pjvision"]').getByText(VISION, { exact: true }).waitFor();
  expect(await screen.getByRole("button", { name: "Добавить видение" }).count()).toBe(0);

  // После перезагрузки — на месте
  await page.reload();
  await page.waitForLoadState("networkidle");
  await screen.locator('[data-slot="pjvision"]').getByText(VISION, { exact: true }).waitFor();
}, 45_000);
