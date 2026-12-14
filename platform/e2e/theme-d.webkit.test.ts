// Тема D «Текст на стекле» (Variant 2): выбор в настройках, небо и стеклянная панель на «Сегодня».
// WebKit, ширина iPhone 390. В конце тема возвращается к B — тестовая база общая.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";

let browser: Browser;
let page: Page;

beforeAll(async () => {
  browser = await webkit.launch();
  page = await browser.newPage({ viewport: { width: 390, height: 844 } });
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

async function chooseTheme(name: string) {
  await page.getByRole("button", { name: "Настройки" }).click();
  await page.getByRole("button", { name }).click();
  await page.keyboard.press("Escape");
}

test("тема D: выбирается в настройках и остаётся после перезагрузки", async () => {
  // D — тема по умолчанию, поэтому сначала уходим на A и возвращаемся
  await chooseTheme("Тема A");
  await page.locator("html[data-skin=A]").waitFor();
  await chooseTheme("Тема D");
  await page.locator("html[data-skin=D]").waitFor();
  // Сохраняется в настройках: сервер сразу отдаёт страницу в теме D
  await page.waitForLoadState("networkidle");
  await page.reload();
  expect(await page.locator("html").getAttribute("data-skin")).toBe("D");
  // Небо под часами на iPhone (#387)
  const bar = page.locator('meta[name="apple-mobile-web-app-status-bar-style"]');
  expect(await bar.getAttribute("content")).toBe("black-translucent");
});

test("тема D: небо над шапкой, панель — стекло во всю ширину, дела строками", async () => {
  const panel = page.locator('[data-slot="today-screen"] [data-slot="panel"]');
  await panel.locator('[data-slot="twrap"]').first().waitFor();
  const box = await panel.boundingBox();
  expect(box?.x).toBe(0);
  expect(box?.width).toBe(390);

  const look = await panel.evaluate((el) => {
    const s = getComputedStyle(el);
    const card = el.querySelector('[data-slot="twrap"] [data-slot="card"]');
    const sky = getComputedStyle(document.querySelector('[data-slot="app"]')!, "::before");
    return {
      blur:
        s.backdropFilter || (s as unknown as { webkitBackdropFilter: string }).webkitBackdropFilter,
      radius: s.borderTopLeftRadius,
      cardBg: card ? getComputedStyle(card).backgroundColor : null,
      sky: sky.backgroundImage,
      page: getComputedStyle(document.body).backgroundColor,
    };
  });
  expect(look.blur).toContain("blur");
  expect(look.radius).toBe("28px");
  expect(look.cardBg).toBe("rgba(0, 0, 0, 0)");
  expect(look.sky).toContain("frost-sky");
  // По нему iPhone красит строку с часами
  expect(look.page).toBe("rgb(29, 42, 110)");
});

test("тема D: «Проекты», «Сферы» и «Все привычки» — тоже небо и стеклянная панель", async () => {
  for (const path of ["/projects", "/spheres", "/habits"]) {
    await page.goto(BASE + path);
    const panel = page.locator('[data-slot="panel"]');
    await panel.waitFor();
    const box = await panel.boundingBox();
    expect([path, box?.x, box?.width]).toEqual([path, 0, 390]);
    expect(await page.locator('[data-slot="sky"] h1').isVisible()).toBe(true);
  }
  await page.goto(BASE + "/");
  await page.waitForLoadState("networkidle");
});

test("тема D: раздел появляется плавно, а прозрачность не отрезает стеклу небо", async () => {
  await page.goto(BASE + "/");
  await page.waitForLoadState("networkidle");
  await page.locator('[data-slot="nav"] a[href="/spheres"]').click();
  const view = page.locator('[data-slot="view"][data-enter]');
  await view.locator('[data-slot="panel"]').waitFor();
  const name = (el: Element) => getComputedStyle(el).animationName;
  expect(await view.evaluate(name)).toBe("none");
  expect(await view.locator('[data-slot="panel"]').evaluate(name)).toBe("glass-enter");
  expect(await view.locator('[data-slot="sky"]').evaluate(name)).toBe("glass-enter");
  // Следующий тест открывает «Настройки» с «Сегодня»
  await page.goto(BASE + "/");
  await page.waitForLoadState("networkidle");
});

test("тема A: без неба и панели-стекла", async () => {
  await chooseTheme("Тема A");
  await page.locator("html[data-skin=A]").waitFor();
  const blur = await page
    .locator('[data-slot="today-screen"] [data-slot="panel"]')
    .evaluate((el) => getComputedStyle(el).backdropFilter);
  expect(blur === "none" || blur === "").toBe(true);
  // Вернуть тему по умолчанию для остальных проверок
  await chooseTheme("Тема D");
});
