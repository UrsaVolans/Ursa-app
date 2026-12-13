// П5.9 / #197: экран проекта — статусы, следующий шаг, дела. WebKit, iPhone 390×844.
// Данные — db:seed (выдуманные).
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";
const HOLD_MS = 500;

let browser: Browser;
let page: Page;

beforeAll(async () => {
  browser = await webkit.launch();
  page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
    reducedMotion: "no-preference",
  });

  await page.goto(BASE + "/");
  await page.waitForLoadState("networkidle");
  if (page.url().endsWith("/login")) {
    await page.getByPlaceholder("Пароль").fill(PASSWORD);
    await page.getByRole("button", { name: "Войти" }).click();
    await page.waitForURL(BASE + "/");
    await page.waitForLoadState("networkidle");
  }
  await page.goto(BASE + "/projects");
  await page.waitForLoadState("networkidle");
  await page.getByRole("heading", { level: 1, name: "Проекты", exact: true }).waitFor();
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

test("открыть проект из списка: обложка 180px, видение, следующий шаг", async () => {
  await page.locator("[data-project-card]").filter({ hasText: "Огород на балконе" }).click();
  await page.waitForURL(/\/projects\/seed-project-garden/);
  await page.getByRole("heading", { level: 2, name: "Огород на балконе" }).waitFor();

  const cover = page.locator('[data-slot="pjcover"]');
  const h = await cover.evaluate((el) => el.getBoundingClientRect().height);
  expect(Math.abs(h - 180)).toBeLessThan(1.5);

  expect(await page.getByText("Свежая зелень к лету").count()).toBe(1);
  expect(await page.locator('[data-slot="pjsec"][data-sec="habits"]').count()).toBe(1);
  expect(await page.getByText("Появятся вместе с привычками").count()).toBe(0);
  expect(await page.getByRole("button", { name: "Добавить задачу" }).count()).toBe(1);

  const slot = page.locator('[data-slot="pjslot"]');
  expect(
    await slot.locator('[data-slot="twrap"]').filter({ hasText: "Полить рассаду" }).count(),
  ).toBe(1);

  // Обложка и заголовок без обрезки по краям колонки
  const app = page.locator('[data-slot="app"]');
  const coverBox = await cover.boundingBox();
  const appBox = await app.boundingBox();
  expect(coverBox && appBox).toBeTruthy();
  expect(coverBox!.x).toBeGreaterThanOrEqual(appBox!.x - 1);
  expect(coverBox!.x + coverBox!.width).toBeLessThanOrEqual(appBox!.x + appBox!.width + 1);

  // «Назад» — белая (кнопка на ночном небе темы D), не синяя ссылка браузера
  const backColor = await page.getByRole("link", { name: "Назад" }).evaluate((el) => {
    return getComputedStyle(el).color;
  });
  expect(backColor).toBe("rgb(255, 255, 255)");

  // Дата в карточке — таблетка chip + точка в «дек.»
  const dateChip = page.locator('[data-slot="pjslot"] [data-slot="ib-date"]');
  expect(await dateChip.count()).toBe(1);
  expect(await dateChip.textContent()).toMatch(/\d+\s+дек\./);
  const chipStyle = await dateChip.evaluate((el) => {
    const s = getComputedStyle(el);
    return { bg: s.backgroundColor, fs: s.fontSize, radius: s.borderRadius };
  });
  // --chip в теме B: #e2e4e6; --fs-tiny: 11px; --r-xs: 10px
  expect(chipStyle.bg).toBe("rgb(226, 228, 230)");
  expect(chipStyle.fs).toBe("11px");
  expect(chipStyle.radius).toBe("10px");

  // Сферы: точка₁ → название → точки остальных (у сада две сферы)
  const sphOrder = await page
    .locator('[data-slot="pjsph"]')
    .evaluate((el) =>
      [...el.childNodes].map((n) =>
        n.nodeType === 1 ? "dot" : (n.textContent ?? "").trim() ? "text" : "ws",
      ),
    );
  expect(sphOrder.filter((x) => x !== "ws")).toEqual(["dot", "text", "dot"]);
}, 45_000);

type StatusKey = "done" | "frozen" | "closed" | "cancelled";

const PRESSED: Record<StatusKey, { bg: string; color: string }> = {
  // #e5f5ea / #2f9e5b
  done: { bg: "rgb(229, 245, 234)", color: "rgb(47, 158, 91)" },
  // #e8f0fd / #3e7be0
  frozen: { bg: "rgb(232, 240, 253)", color: "rgb(62, 123, 224)" },
  // тема B: chip #e2e4e6 / ink2 #596069 (#76)
  closed: { bg: "rgb(226, 228, 230)", color: "rgb(89, 96, 105)" },
  // #fcebea / #c2453a
  cancelled: { bg: "rgb(252, 235, 234)", color: "rgb(194, 69, 58)" },
};

async function pressedColors(key: StatusKey) {
  const want = PRESSED[key];
  await page.waitForFunction(
    ({ k, bg, color }) => {
      const node = document.querySelector(`[data-pjbtn="${k}"]`);
      if (!node || node.getAttribute("aria-pressed") !== "true") return false;
      const s = getComputedStyle(node);
      return s.backgroundColor === bg && s.color === color;
    },
    { k: key, bg: want.bg, color: want.color },
    { timeout: 5000 },
  );
  return want;
}

async function openGarden() {
  if (!page.url().includes("/projects/seed-project-garden")) {
    await page.goto(BASE + "/projects");
    await page.waitForLoadState("networkidle");
    await page.locator("[data-project-card]").filter({ hasText: "Огород на балконе" }).click();
    await page.waitForURL(/\/projects\/seed-project-garden/);
  }
  await page.getByRole("heading", { level: 2, name: "Огород на балконе" }).waitFor();
  // Вернуть в «В процессе», если прошлый тест оставил другой статус
  for (const [cls, label] of [
    ["st-frozen", "Заморозить"],
    ["st-done", "Завершить проект"],
    ["st-closed", "Закрыть проект"],
    ["st-cancelled", "Отменить"],
  ] as const) {
    if ((await page.locator('[data-slot="pjst"]').getAttribute("class"))?.includes(cls)) {
      await page.getByRole("button", { name: label }).click();
      await page.waitForFunction(
        (c) => !(document.querySelector('[data-slot="pjst"]')?.className.includes(c) ?? false),
        cls,
        { timeout: 5000 },
      );
    }
  }
}

test("смена статуса без подтверждения и обратно", async () => {
  await openGarden();

  await page.getByRole("button", { name: "Заморозить" }).click();
  await page.waitForFunction(
    () => document.querySelector('[data-slot="pjst"].st-frozen') != null,
    undefined,
    { timeout: 5000 },
  );
  expect(await page.locator('[data-slot="pjst"]').textContent()).toContain("Заморожен");
  expect(await page.locator('[data-pjbtn="frozen"]').getAttribute("aria-pressed")).toBe("true");
  expect(await pressedColors("frozen")).toEqual(PRESSED.frozen);

  await page.getByRole("button", { name: "Заморозить" }).click();
  await page.waitForFunction(
    () => document.querySelector('[data-slot="pjst"].st-frozen') == null,
    undefined,
    { timeout: 5000 },
  );
  expect(await page.locator('[data-slot="pjst"]').textContent()).toContain("В процессе");

  await page.getByRole("button", { name: "Завершить проект" }).click();
  expect(await page.getByRole("button", { name: "Завершить проект" }).textContent()).toContain(
    "Завершён",
  );
  expect(await pressedColors("done")).toEqual(PRESSED.done);
  await page.getByRole("button", { name: "Завершить проект" }).click();
  expect(await page.getByRole("button", { name: "Завершить проект" }).textContent()).toContain(
    "Завершить",
  );

  await page.getByRole("button", { name: "Отменить" }).click();
  expect(await pressedColors("cancelled")).toEqual(PRESSED.cancelled);
  await page.getByRole("button", { name: "Отменить" }).click();
  expect(await page.locator('[data-slot="pjst"]').textContent()).toContain("В процессе");
}, 45_000);

test("«Закрыт» (#76): значок, без дедлайна, раздел «Закрыты» в списке, обратно в работу", async () => {
  await openGarden();
  const pjst = page.locator('[data-slot="pjst"]');
  expect(await page.locator('[data-slot="pjdl"]').count()).toBe(1);

  const closeBtn = page.getByRole("button", { name: "Закрыть проект", exact: true });
  await closeBtn.click();
  await page.waitForFunction(
    () => document.querySelector('[data-slot="pjst"].st-closed') != null,
    undefined,
    { timeout: 5000 },
  );
  expect(await pjst.textContent()).toContain("Закрыт");
  expect(await pressedColors("closed")).toEqual(PRESSED.closed);
  expect(await page.locator('[data-slot="pjdl"]').count()).toBe(0);
  // Значок — наполовину закрашенный кружок: обводка круга и закрашенная половина.
  expect(await closeBtn.locator('svg path[fill="currentColor"]').count()).toBe(1);

  await page.goto(BASE + "/projects");
  await page.waitForLoadState("networkidle");
  const heads = page.locator('[data-slot="psec"] h2');
  await heads.first().waitFor();
  const names = (await heads.allTextContents()).map((t) => t.replace(/\d+$/, ""));
  expect(names).toContain("ЗАКРЫТЫ");
  // Раздел «Закрыты» — после «Заморожены» и «Завершены», перед «Отменены».
  const order = ["ЗАМОРОЖЕНЫ", "ЗАВЕРШЕНЫ", "ЗАКРЫТЫ", "ОТМЕНЕНЫ"];
  const seen = names.filter((n) => order.includes(n));
  expect(seen).toEqual(order.filter((n) => seen.includes(n)));

  const sec = page.locator('[data-slot="psec"]').filter({ has: page.getByText("ЗАКРЫТЫ") });
  await sec.locator(".parthead").click();
  const card = sec.locator("[data-project-card]").filter({ hasText: "Огород на балконе" });
  await card.waitFor();
  expect(await card.getAttribute("aria-label")).toBe("Огород на балконе, закрыт");

  await card.click();
  await page.waitForURL(/\/projects\/seed-project-garden/);
  await page.getByRole("heading", { level: 2, name: "Огород на балконе" }).waitFor();
  await closeBtn.click();
  await page.waitForFunction(
    () => document.querySelector('[data-slot="pjst"].st-closed') == null,
    undefined,
    { timeout: 5000 },
  );
  expect(await pjst.textContent()).toContain("В процессе");
  expect(await page.locator('[data-slot="pjdl"]').count()).toBe(1);
}, 45_000);

async function sheetMore() {
  // exact: иначе «ещё…» у сфер тоже попадает (без учёта регистра).
  return page
    .locator('[data-slot="sheet"][data-state="open"]')
    .getByRole("button", { name: "Ещё", exact: true });
}

test("убрать следующий шаг через меню «…»", async () => {
  const slot = page.locator('[data-slot="pjslot"]');
  await slot.locator('[data-slot="twrap"]').filter({ hasText: "Полить рассаду" }).click();
  await page.locator('[data-slot="sheet"][data-state="open"]').waitFor();
  await (await sheetMore()).click();
  await page.getByRole("menuitem", { name: /Убрать из следующего шага/ }).click();
  await page.locator('[data-slot="sheet"][data-state="open"]').waitFor({ state: "hidden" });
  await page.waitForFunction(
    () => {
      const s = document.querySelector('[data-slot="pjslot"]');
      return !!s && !s.classList.contains("has") && (s.textContent ?? "").includes("Выбери");
    },
    undefined,
    { timeout: 5000 },
  );
  // «Сделать следующим шагом» — в тесте перетаскивания ниже.
}, 45_000);

test("добавить задачу в проект без даты → «Когда-нибудь»", async () => {
  await page.getByRole("button", { name: "Добавить задачу" }).click();
  await page.getByPlaceholder("Что сделать?").waitFor();
  // «Дело / Привычка» — только из «+» на «Сегодня» (#80): здесь «Привычке» некуда открыться.
  expect(await page.locator('[data-slot="task-ed"] [data-slot="kindsw"]').count()).toBe(0);
  await page.getByPlaceholder("Что сделать?").fill("Выдуманный инвентарь");
  await page.getByRole("button", { name: "Готово" }).click();
  await page
    .locator('[data-sec="some"] [data-slot="twrap"]')
    .filter({ hasText: "Выдуманный инвентарь" })
    .waitFor({ timeout: 8000 });
}, 45_000);

test("свернуть и развернуть «Завершено»", async () => {
  // Пометить выдуманное дело сделанным, чтобы появился блок
  const card = page
    .locator('[data-sec="some"] [data-slot="twrap"]')
    .filter({ hasText: "Выдуманный инвентарь" });
  await card.locator('[data-slot="ring"]').click();
  await page.getByText("ЗАВЕРШЕНО").waitFor({ timeout: 5000 });

  const head = page.locator(".pjsec .parthead.tap").filter({ hasText: "ЗАВЕРШЕНО" });
  expect(await page.locator(".pjsec").filter({ hasText: "Выдуманный инвентарь" }).count()).toBe(0);

  await head.click();
  await page
    .locator('[data-slot="twrap"]')
    .filter({ hasText: "Выдуманный инвентарь" })
    .waitFor({ timeout: 3000 });

  await head.click();
  await page
    .locator('[data-slot="twrap"]')
    .filter({ hasText: "Выдуманный инвентарь" })
    .waitFor({ state: "hidden", timeout: 3000 });
}, 45_000);

test("перетащить дело в слот следующего шага мышью", async () => {
  // Сначала убрать текущий next через меню, затем тащить «Полить» обратно
  const slotCard = page.locator('[data-slot="pjslot"] [data-slot="twrap"]');
  if ((await slotCard.count()) > 0) {
    await slotCard.first().click();
    await page.locator('[data-slot="sheet"][data-state="open"]').waitFor();
    await (await sheetMore()).click();
    await page.getByRole("menuitem", { name: /Убрать из следующего шага/ }).click();
    await page.waitForTimeout(400);
  }

  const card = page
    .locator('[data-sec="dated"] [data-slot="twrap"], [data-sec="some"] [data-slot="twrap"]')
    .filter({ hasText: "Полить рассаду" })
    .first();
  await card.waitFor({ timeout: 5000 });
  const box = await card.locator('[data-slot="card"]').boundingBox();
  const slot = await page.locator('[data-slot="pjslot"]').boundingBox();
  expect(box && slot).toBeTruthy();

  const x = box!.x + box!.width / 2;
  const y0 = box!.y + box!.height / 2;
  const y1 = slot!.y + slot!.height / 2;

  await page.mouse.move(x, y0);
  await page.mouse.down();
  await page.waitForTimeout(HOLD_MS);
  await page.waitForFunction(
    () => document.querySelector('[data-slot="twrap"].is-drag') != null,
    undefined,
    { timeout: 3000 },
  );
  for (let i = 1; i <= 10; i++) {
    await page.mouse.move(x, y0 + ((y1 - y0) * i) / 10);
    await page.waitForTimeout(30);
  }
  await page.mouse.up();

  await page.waitForFunction(
    () => {
      const s = document.querySelector('[data-slot="pjslot"]');
      return !!s?.classList.contains("has") && (s.textContent ?? "").includes("Полить рассаду");
    },
    undefined,
    { timeout: 5000 },
  );
}, 60_000);
