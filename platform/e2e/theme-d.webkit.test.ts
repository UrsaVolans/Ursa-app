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
  await chooseTheme("Тема D");
  await page.locator("html[data-skin=D]").waitFor();
  // Сохраняется в настройках: сервер сразу отдаёт страницу в теме D
  await page.waitForLoadState("networkidle");
  await page.reload();
  expect(await page.locator("html").getAttribute("data-skin")).toBe("D");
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
    const sky = getComputedStyle(
      document.querySelector('[data-slot="today-screen"] [data-slot="sky"]')!,
      "::before",
    );
    return {
      blur:
        s.backdropFilter || (s as unknown as { webkitBackdropFilter: string }).webkitBackdropFilter,
      radius: s.borderTopLeftRadius,
      cardBg: card ? getComputedStyle(card).backgroundColor : null,
      sky: sky.backgroundImage,
    };
  });
  expect(look.blur).toContain("blur");
  expect(look.radius).toBe("28px");
  expect(look.cardBg).toBe("rgba(0, 0, 0, 0)");
  expect(look.sky).toContain("frost-sky");
});

test("тема D: вариант «картинка на фоне» — небо на весь экран под стеклом", async () => {
  const look = () =>
    page.evaluate(() => ({
      back: getComputedStyle(document.querySelector('[data-slot="app"]')!, "::before")
        .backgroundImage,
      sky: getComputedStyle(
        document.querySelector('[data-slot="today-screen"] [data-slot="sky"]')!,
        "::before",
      ).display,
    }));
  const pick = async (value: string) => {
    await page.evaluate((v) => {
      localStorage.setItem("lifeapp.v.frostBack", v);
      window.dispatchEvent(new CustomEvent("ursa:variant"));
    }, value);
    await page.locator(`[data-slot="app"][data-back="${value}"]`).waitFor();
  };

  await pick("full");
  expect((await look()).back).toContain("frost-sky");
  expect((await look()).sky).toBe("none");

  await pick("top");
  expect((await look()).back).toBe("none");
  expect((await look()).sky).not.toBe("none");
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

test("тема B снова прежняя: без неба и панели-стекла", async () => {
  await chooseTheme("Тема B");
  await page.locator("html[data-skin=B]").waitFor();
  const blur = await page
    .locator('[data-slot="today-screen"] [data-slot="panel"]')
    .evaluate((el) => getComputedStyle(el).backdropFilter);
  expect(blur === "none" || blur === "").toBe(true);
});
