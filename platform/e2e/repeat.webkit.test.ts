// #84: повтор дела. «…» → «Повторять» → «Каждый день»; пропущенный раз гаснет и не переносится;
// отметка задним числом; правка меняет только будущие разы; один раз можно перенести на завтра.
// WebKit, 390 px, выдуманные данные. Дни — от настоящего «сегодня» (день с 4:00).
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Locator, type Page, webkit } from "playwright";
import { addDays, today } from "../src/lib/dates";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";
const STAMP = Date.now().toString(36);
const TITLE = `Выдуманные витамины ${STAMP}`;
const RENAMED = `Выдуманные витамины утром ${STAMP}`;

const T = today();
const D2 = addDays(T, -2);
const D1 = addDays(T, -1);
const TOM = addDays(T, 1);

let browser: Browser;
let page: Page;
const errors: string[] = [];

async function signIn() {
  await page.goto(BASE + "/");
  await page.waitForLoadState("networkidle");
  if (page.url().includes("/login")) {
    await page.getByPlaceholder("Пароль").fill(PASSWORD);
    await page.getByRole("button", { name: "Войти" }).click();
    await page.waitForURL(BASE + "/");
    await page.waitForLoadState("networkidle");
  }
  await page.locator('[data-slot="parts"]').waitFor();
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
  await signIn();
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

async function sheetClosed() {
  await page.locator('[data-slot="sheet"]').waitFor({ state: "detached" });
}

async function selectDay(day: string) {
  const btn = page.locator(`[data-slot="days"] [data-d="${day}"]`);
  await btn.scrollIntoViewIfNeeded();
  await btn.tap();
  await page.waitForSelector(`[data-slot="days"] [data-d="${day}"].sel`);
  await page.waitForLoadState("networkidle");
}

/** Карточки дела с этим названием на выбранном дне (точное совпадение названия). */
function cards(title: string): Locator {
  return page
    .locator('[data-slot="twrap"]')
    .filter({ has: page.getByRole("button", { name: title, exact: true }) });
}

async function openCard(title: string) {
  const wrap = cards(title).first();
  await wrap.scrollIntoViewIfNeeded();
  await wrap.getByRole("button", { name: title, exact: true }).tap();
  await page.locator('[data-slot="task-ed"]').waitFor({ timeout: 10_000 });
}

async function moreMenu(item: string) {
  await page
    .locator('[data-slot="task-ed"]')
    .getByRole("button", { name: "Ещё", exact: true })
    .tap();
  await page.getByRole("menuitem", { name: item }).tap();
}

const classes = (wrap: Locator) => wrap.evaluate((el) => [...el.classList]);

/** Снимок для PR: только с E2E_SHOTS=<папка>. */
async function shot(name: string) {
  if (process.env.E2E_SHOTS)
    await page.screenshot({ path: `${process.env.E2E_SHOTS}/${name}.png` });
}

test("дело становится повторяющимся: «…» → «Повторять» → «Каждый день»", async () => {
  const morning = page.locator('[data-slot="part"][data-g="morning"]');
  await morning.locator('[data-slot="part-new"]').first().tap();
  await page.locator('[data-slot="task-ed"]').waitFor();
  await page.getByPlaceholder("Что сделать?").fill(TITLE);
  await page.locator('[data-slot="date-input"]').fill(D2);
  await page.getByRole("button", { name: "Готово" }).tap();
  await sheetClosed();

  await selectDay(D2);
  await openCard(TITLE);
  await moreMenu("Повторять");
  await page.getByRole("heading", { name: "Повторять задачу" }).waitFor();
  await page.getByRole("radio", { name: "Каждый день" }).tap();
  expect(await page.getByRole("radio", { name: "Каждый день" }).getAttribute("aria-checked")).toBe(
    "true",
  );
  await shot("repeat-sheet");
  if (process.env.E2E_SHOTS) {
    await page.getByRole("radio", { name: "Настроить…" }).tap();
    await page.getByRole("button", { name: "Недели" }).tap();
    await shot("repeat-custom");
    await page.getByRole("radio", { name: "Каждый день" }).tap();
  }
  await page.getByRole("button", { name: "Готово" }).tap();
  // Обратно в шторке дела: вместо дат — подпись повтора.
  await page.getByRole("button", { name: "Повтор: Каждый день" }).waitFor();
  await shot("task-sheet-repeat");
  await page.getByRole("button", { name: "Готово" }).tap();
  await sheetClosed();

  await cards(TITLE).first().locator('[data-slot="trep"]').waitFor();
}, 60_000);

test("пропущенный раз гаснет без зачёркивания и не переносится; разы и сегодня, и завтра", async () => {
  // Новая вкладка — автоперенос прогоняется снова: дело с повтором он не трогает.
  await signIn();
  for (const day of [D2, D1]) {
    await selectDay(day);
    const wrap = cards(TITLE);
    expect(await wrap.count()).toBe(1);
    expect(await classes(wrap)).toContain("missed");
    expect(await classes(wrap)).not.toContain("done");
    const line = await wrap
      .locator('[data-slot="tt"]')
      .evaluate((el) => getComputedStyle(el).textDecorationLine);
    expect(line).toBe("none");
    if (day === D1) await shot("missed");
  }
  for (const day of [T, TOM]) {
    await selectDay(day);
    const wrap = cards(TITLE);
    expect(await wrap.count()).toBe(1);
    expect(await classes(wrap)).not.toContain("missed");
  }
}, 60_000);

test("отметка задним числом: тап по кружку погасшего раза — он сделан, другие нет", async () => {
  await selectDay(D1);
  await cards(TITLE).locator('[data-slot="ring"]').tap();
  await page.waitForFunction(
    (title) =>
      [...document.querySelectorAll('[data-slot="twrap"]')]
        .find((el) => el.textContent?.includes(title))
        ?.classList.contains("done"),
    TITLE,
  );
  await page.waitForLoadState("networkidle");

  await signIn();
  await selectDay(D1);
  expect(await classes(cards(TITLE))).toContain("done");
  await shot("done-back-dated");
  await selectDay(D2);
  expect(await classes(cards(TITLE))).toContain("missed");
  await selectDay(T);
  expect(await classes(cards(TITLE))).not.toContain("done");
}, 60_000);

test("правка меняет только будущие разы: прошлые и сделанные остаются как были", async () => {
  await selectDay(T);
  await openCard(TITLE);
  // Даты у серии не правятся — вместо них подпись повтора.
  expect(await page.locator('[data-slot="date-input"]').isVisible()).toBe(false);
  await page.getByPlaceholder("Что сделать?").fill(RENAMED);
  await page.getByRole("button", { name: "Готово" }).tap();
  await sheetClosed();
  await cards(RENAMED).first().waitFor();

  expect(await cards(TITLE).count()).toBe(0);
  await selectDay(TOM);
  expect(await cards(RENAMED).count()).toBe(1);
  expect(await cards(TITLE).count()).toBe(0);

  await selectDay(D1);
  expect(await cards(TITLE).count()).toBe(1);
  expect(await classes(cards(TITLE))).toContain("done");
  expect(await cards(RENAMED).count()).toBe(0);
  await selectDay(D2);
  expect(await classes(cards(TITLE))).toContain("missed");
}, 60_000);

test("один раз можно перенести на завтра: он уходит из сегодня, завтра — разовое дело", async () => {
  await selectDay(T);
  await openCard(RENAMED);
  await moreMenu("Перенести этот раз на завтра");
  await sheetClosed();
  await page.waitForLoadState("networkidle");
  expect(await cards(RENAMED).count()).toBe(0);

  await selectDay(TOM);
  // Раз серии и перенесённое разовое дело; значок повтора — только у серии.
  expect(await cards(RENAMED).count()).toBe(2);
  expect(await cards(RENAMED).locator('[data-slot="trep"]').count()).toBe(1);
  expect(errors).toEqual([]);
}, 60_000);
