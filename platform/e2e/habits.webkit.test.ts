// П5.12 / #200: привычки — шторка, карточки на «Сегодня», отметки, блок на проекте.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Locator, type Page, webkit } from "playwright";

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

// Шторка выезжает 0,32 с (sheet-in), а waitFor ждёт только её появления. WebKit пересчитывает
// сдвиг шторки между замерами даже внутри одного evaluate, поэтому расстояние между двумя
// элементами, снятое на ходу, гуляет на несколько px (#281). Меряем, когда шторка встала.
async function sheetSettled(ed: Locator) {
  await ed.evaluate((el) =>
    Promise.all((el.closest('[data-slot="sheet"]')?.getAnimations() ?? []).map((a) => a.finished)),
  );
}

test("создать привычку из «+» и увидеть карточку", async () => {
  const morning = page.locator('[data-slot="part"][data-g="morning"]');
  await morning.locator('[data-slot="part-new"]').first().click();
  await page.locator('[data-slot="task-ed"]').waitFor();
  await page.getByRole("button", { name: "Привычка", exact: true }).click();
  const ed = page.locator('[data-slot="habit-ed"]');
  await ed.waitFor();
  await ed.getByPlaceholder("Название привычки").fill("Выдуманная вода e2e");
  await ed.getByRole("button", { name: "Сохранить", exact: true }).click();
  await ed.waitFor({ state: "detached", timeout: 15_000 });
  const card = page
    .locator('[data-slot="card"].habit-card')
    .filter({ hasText: "Выдуманная вода e2e" });
  await card.waitFor();
  expect(await card.locator('[data-slot="hcount"]').textContent()).toMatch(/не сделано/);
  expect(await card.locator('[data-slot="hweek"] [data-slot="hday"]').count()).toBe(7);
}, 60_000);

test("отметка да/нет и фильтр Привычки", async () => {
  const card = page
    .locator('[data-slot="card"].habit-card')
    .filter({ hasText: "Выдуманная вода e2e" });
  await card.locator('[data-slot="hval"]').click();
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll('[data-slot="card"].habit-card')]
        .find((el) => el.textContent?.includes("Выдуманная вода e2e"))
        ?.classList.contains("is-done") === true,
  );
  expect(await card.locator('[data-slot="hcount"]').textContent()).toMatch(/сделано/);

  await page.getByRole("button", { name: "Привычки", exact: true }).click();
  expect(await page.locator('[data-slot="card"].habit-card').count()).toBeGreaterThan(0);
  expect(await page.locator('[data-slot="twrap"] [data-slot="ring"]').count()).toBe(0);
  await page.getByRole("button", { name: "Все", exact: true }).click();
}, 45_000);

test("привычка по времени: тап +15 и ручной ввод", async () => {
  await page.getByRole("button", { name: "Привычки", exact: true }).click();
  await page.locator('[data-slot="part"] [data-slot="part-new"]').first().click();
  const ed = page.locator('[data-slot="habit-ed"]');
  await ed.waitFor();
  await ed.getByPlaceholder("Название привычки").fill("Выдуманный дзен e2e");
  await ed.getByRole("radio", { name: "По времени", exact: true }).click();
  await ed.locator('[data-slot="hbnum"]').first().fill("30");
  await ed.getByRole("button", { name: "Сохранить", exact: true }).click();
  await ed.waitFor({ state: "detached", timeout: 15_000 });

  const card = page
    .locator('[data-slot="card"].habit-card')
    .filter({ hasText: "Выдуманный дзен e2e" });
  await card.waitFor();
  await card.locator('[data-slot="hval"]').click();
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll('[data-slot="card"].habit-card')]
        .find((el) => el.textContent?.includes("Выдуманный дзен e2e"))
        ?.querySelector('[data-slot="hcount"]')
        ?.textContent?.replace(/\s+/g, " ")
        .includes("15м из 30м") === true,
  );

  const val = card.locator('[data-slot="hval"]');
  await val.dispatchEvent("pointerdown", { button: 0, isPrimary: true, pointerType: "touch" });
  await page.waitForTimeout(900);
  await val.dispatchEvent("pointerup", { button: 0, isPrimary: true, pointerType: "touch" });
  const mark = page.locator('[data-slot="habit-mark"]');
  await mark.waitFor();
  await mark.locator('[data-slot="hbnum"]').fill("45");
  await mark.getByRole("button", { name: "Ввести итог", exact: true }).click();
  await page.waitForFunction(() =>
    [...document.querySelectorAll('[data-slot="hcount"]')].some((el) =>
      (el.textContent || "").replace(/\s+/g, " ").includes("45м из 30м"),
    ),
  );
  await page.keyboard.press("Escape");
  await mark.waitFor({ state: "detached" });
}, 60_000);

test("«Учитывать в балансе» (#151): по типу привычки, выключенное — и после перезагрузки", async () => {
  const BALANCE_NAME = "Выдуманные таблетки e2e";
  // Фильтр «Привычки» остался от прошлого теста: «+» сразу открывает шторку привычки.
  await page.locator('[data-slot="part"] [data-slot="part-new"]').first().click();
  const ed = page.locator('[data-slot="habit-ed"]');
  await ed.waitFor();
  await sheetSettled(ed);
  const sw = ed.getByRole("switch", { name: /^Учитывать в балансе/ });
  const dirBtn = (name: string) =>
    ed.getByRole("group", { name: "Направление" }).getByRole("button", { name, exact: true });
  expect(await sw.getAttribute("aria-checked")).toBe("true"); // «создать» — включено
  await dirBtn("Бросить").click();
  expect(await sw.getAttribute("aria-checked")).toBe("false"); // «бросить» — выключено
  await dirBtn("Создать").click();
  expect(await sw.getAttribute("aria-checked")).toBe("true");
  await sw.click();
  expect(await sw.getAttribute("aria-checked")).toBe("false");
  await ed.getByPlaceholder("Название привычки").fill(BALANCE_NAME);
  await ed.getByRole("button", { name: "Сохранить", exact: true }).click();
  await ed.waitFor({ state: "detached", timeout: 15_000 });

  // Перезагрузка — в фильтре «Все» (у «Привычек» из sessionStorage SSR расходится с клиентом).
  await page.getByRole("button", { name: "Все", exact: true }).click();
  await page.reload();
  await page.waitForLoadState("networkidle");
  await page.locator('[data-slot="parts"]').waitFor();
  const card = page.locator('[data-slot="card"].habit-card').filter({
    has: page.locator('[data-slot="tt"]').getByText(BALANCE_NAME, { exact: true }),
  });
  await card.locator('[data-slot="tbody"]').click();
  await page.waitForURL(/\/habits\/[^/]+$/);
  const habitPage = page.locator("[data-habit-page]");
  await habitPage.waitFor();
  await habitPage.getByRole("button", { name: "Настройки привычки" }).click();
  await ed.waitFor();
  await sheetSettled(ed);
  expect(await sw.getAttribute("aria-checked")).toBe("false");
  await page.keyboard.press("Escape");
  await ed.waitFor({ state: "detached" });
}, 60_000);

test("блок привычек на экране проекта", async () => {
  await page.goto(BASE + "/projects");
  await page.waitForLoadState("networkidle");
  const first = page.locator("[data-project-card]").first();
  await first.waitFor();
  await first.click();
  await page.locator('[data-slot="pjsec"][data-sec="habits"]').waitFor();
  expect(await page.locator('[data-slot="soon"]').count()).toBe(0);
  const habitsSec = page.locator('[data-slot="pjsec"][data-sec="habits"]');
  expect(
    await habitsSec.getByRole("button", { name: "Добавить привычку" }).count(),
  ).toBeGreaterThan(0);
}, 45_000);

test("поля ввода ≥16px и нет ошибок страницы", async () => {
  // Без полной перезагрузки — sessionStorage фильтра «Привычки» даёт hydration mismatch с SSR.
  const nav = page.getByRole("navigation", { name: "Разделы" });
  await nav.getByRole("link", { name: "Сегодня" }).click();
  await page.waitForURL(BASE + "/");
  await page.locator('[data-slot="parts"]').waitFor();
  await page.getByRole("button", { name: "Все", exact: true }).click();
  await page.locator('[data-slot="part"][data-g="morning"] [data-slot="part-new"]').first().click();
  await page.locator('[data-slot="task-ed"]').waitFor();
  await page.getByRole("button", { name: "Привычка", exact: true }).click();
  const ed = page.locator('[data-slot="habit-ed"]');
  await ed.waitFor();
  await sheetSettled(ed);
  const sizes = await page.evaluate(() => {
    const inputs = [...document.querySelectorAll('[data-slot="habit-ed"] input')];
    return inputs.map((el) => parseFloat(getComputedStyle(el).fontSize));
  });
  expect(sizes.length).toBeGreaterThan(0);
  expect(sizes.every((s) => s >= 16)).toBe(true);

  // Сверка с прототипом на 390px: чип «Да / нет» ~85.9, подпись «Как считать» с mt --sp-3.
  const yesnoChip = ed.getByRole("radio", { name: "Да / нет", exact: true });
  const chipBox = await yesnoChip.boundingBox();
  expect(chipBox?.width ?? 0).toBeGreaterThan(80);
  expect(chipBox?.width ?? 0).toBeLessThan(92);
  expect(await yesnoChip.evaluate((el) => getComputedStyle(el).paddingLeft)).toBe("16px");
  const how = ed.getByText("Как считать", { exact: true });
  expect(await how.evaluate((el) => getComputedStyle(el).marginTop)).toBe("6px");

  // Между чипами типа и «Дни недели» только mt подписи (--sp-3 = 6), без mb у блока чипов.
  const gapKindsToDays = await page.evaluate(() => {
    const sheet = document.querySelector('[data-slot="habit-ed"]');
    const kinds = sheet?.querySelector('[aria-label="Тип привычки"]');
    const days = [...(sheet?.querySelectorAll("p") ?? [])].find((el) =>
      el.textContent?.includes("Дни недели"),
    );
    if (!kinds || !days) return -1;
    return days.getBoundingClientRect().top - kinds.getBoundingClientRect().bottom;
  });
  expect(gapKindsToDays).toBeGreaterThanOrEqual(5);
  expect(gapKindsToDays).toBeLessThanOrEqual(7);

  await ed.getByRole("radio", { name: "По разам", exact: true }).click();
  const hml = ed.locator('[data-slot="hml"]').first();
  await hml.waitFor();
  expect(await hml.evaluate((el) => getComputedStyle(el).fontSize)).toBe("14px");
  expect(
    await ed
      .locator('[data-slot="hm-row"] small')
      .first()
      .evaluate((el) => getComputedStyle(el).fontSize),
  ).toBe("11px"); // --fs-tiny, owner decision
  const hbnumH = await ed
    .locator('[data-slot="hbnum"]')
    .first()
    .evaluate((el) => el.getBoundingClientRect().height);
  expect(hbnumH).toBeLessThan(40); // без min-height: --btn-m (прототип ~39.2)

  // «По количеству»: между числом и единицей ~16px (gap + пустой small.margin-right).
  await ed.getByRole("radio", { name: "По количеству", exact: true }).click();
  const unitGap = await page.evaluate(() => {
    const row = document.querySelector('[data-slot="habit-ed"] [data-slot="hm-row"]');
    const num = row?.querySelector('[data-slot="hbnum"]');
    const unit = row?.querySelector('[data-slot="hbunit"]');
    if (!num || !unit) return -1;
    return unit.getBoundingClientRect().left - num.getBoundingClientRect().right;
  });
  expect(unitGap).toBeGreaterThanOrEqual(14);
  expect(unitGap).toBeLessThanOrEqual(18);

  await page.keyboard.press("Escape");
  // Гидратация из sessionStorage фильтра — не считаем ошибкой поведения привычек.
  const real = errors.filter((e) => !e.includes("Hydration failed"));
  expect(real).toEqual([]);
}, 45_000);
