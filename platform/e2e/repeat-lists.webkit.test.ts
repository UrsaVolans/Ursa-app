// #334 и #335: вне «Сегодня» (проект, «Входящие») у дела с повтором отмечается один раз, а не вся
// серия; время, добавленное из проекта, прибавляется к записанному. WebKit, 390 px, выдуманные данные.
// Свои дела в конце удаляются и минуты обнуляются — база общая для всех экранных тестов.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Locator, type Page, webkit } from "playwright";
import { addDays, today } from "../src/lib/dates";
import { dayLabelShort } from "../src/lib/format";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";
const PROJECT = "/projects/seed-project-garden";
const STAMP = Date.now().toString(36);
const IN_INBOX = `Выдуманная зарядка ${STAMP}`;
const IN_PROJECT = `Выдуманный полив ${STAMP}`;
const TIMED = `Выдуманная пересадка ${STAMP}`;

const T = today();
const D2 = addDays(T, -2);
const D1 = addDays(T, -1);
const TOM = addDays(T, 1);

let browser: Browser;
let page: Page;
const errors: string[] = [];

async function goHome() {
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

/** Экран проекта с чистой загрузки: минут прошлых дней в кэше нет. */
async function goProject() {
  await page.goto(BASE + PROJECT);
  await page.waitForLoadState("networkidle");
  await page.getByRole("heading", { level: 2, name: "Огород на балконе" }).waitFor();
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
  await goHome();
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

function cards(title: string): Locator {
  return page
    .locator('[data-slot="twrap"]')
    .filter({ has: page.getByRole("button", { name: title, exact: true }) });
}

const classes = (wrap: Locator) => wrap.evaluate((el) => [...el.classList]);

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

async function save() {
  await page.getByRole("button", { name: "Готово" }).tap();
  await sheetClosed();
  await page.waitForLoadState("networkidle");
}

/** Тап по кружку и ожидание, пока карточка отметится и запись дойдёт. */
async function tick(wrap: Locator) {
  await wrap.locator('[data-slot="ring"]').tap();
  await wrap.and(page.locator(".done")).waitFor();
  await page.waitForLoadState("networkidle");
}

/** Новое дело на «Сегодня»: в проекте сада или без проекта и сфер (тогда оно во «Входящих»). */
async function newTask(title: string, date: string, inGarden: boolean) {
  await page.locator('[data-slot="part"][data-g="morning"] [data-slot="part-new"]').first().tap();
  await page.locator('[data-slot="task-ed"]').waitFor();
  await page.getByPlaceholder("Что сделать?").fill(title);
  await page.locator('[data-slot="date-input"]').fill(date);
  if (inGarden) {
    await page.getByRole("button", { name: "Без проекта" }).tap();
    await page.getByRole("menuitemradio", { name: /Огород на балконе/ }).tap();
  }
  await save();
}

/** Дело с повтором «каждый день», начатое позавчера. */
async function newDaily(title: string, inGarden: boolean) {
  await newTask(title, D2, inGarden);
  await selectDay(D2);
  await openCard(title);
  await moreMenu("Повторять");
  await page.getByRole("radio", { name: "Каждый день" }).tap();
  await page.getByRole("button", { name: "Готово" }).tap();
  await page.getByRole("button", { name: "Повтор: Каждый день" }).waitFor();
  await save();
}

/** Сегодняшний раз отмечен, вчерашний и завтрашний — нет. */
async function onlyTodayDone(title: string) {
  await goHome();
  expect(await classes(cards(title))).toContain("done");
  await selectDay(D1);
  expect(await classes(cards(title))).not.toContain("done");
  await selectDay(TOM);
  expect(await classes(cards(title))).not.toContain("done");
}

const spentChip = (label: string) =>
  page.getByRole("button", { name: `Затрачено ${label}, ввести вручную` });

/** Обнулить минуты дела на выбранном дне и удалить его. */
async function removeTask(title: string) {
  await openCard(title);
  const minus = page.getByRole("button", { name: "−15м" });
  for (let i = 0; i < 4; i++) await minus.tap();
  await spentChip("0м").waitFor();
  await save();
  await openCard(title);
  await moreMenu("Удалить");
  await page.getByRole("alertdialog").getByRole("button", { name: "Удалить", exact: true }).tap();
  await sheetClosed();
  await page.waitForLoadState("networkidle");
}

test("«Входящие»: галочка отмечает сегодняшний раз, серия остаётся", async () => {
  await newDaily(IN_INBOX, false);
  await goHome();
  await page.locator('[data-slot="inbox-btn"]').tap();
  const inbox = page.locator('[data-slot="ib-list"]');
  await inbox.waitFor();
  const card = inbox
    .locator('[data-slot="twrap"]')
    .filter({ has: page.getByRole("button", { name: IN_INBOX, exact: true }) });
  // Дата на карточке — сегодняшний раз, а не начало серии.
  expect(await card.locator('[data-slot="ib-date"]').textContent()).toBe(dayLabelShort(T));
  await tick(card);
  expect(await card.count()).toBe(1);

  await onlyTodayDone(IN_INBOX);
  await selectDay(T);
  await removeTask(IN_INBOX);
}, 90_000);

test("проект: галочка отмечает сегодняшний раз, шторка пишет время в сегодня", async () => {
  await goHome();
  await newDaily(IN_PROJECT, true);
  await goProject();
  const card = cards(IN_PROJECT);
  expect(await card.locator('[data-slot="ib-date"]').textContent()).toBe(dayLabelShort(T));
  await tick(card);
  // Не уехало в «Завершено».
  expect(await card.count()).toBe(1);

  await openCard(IN_PROJECT);
  await page.getByRole("button", { name: "+15м" }).tap();
  await spentChip("15м").waitFor();
  await save();

  await onlyTodayDone(IN_PROJECT);
  await selectDay(T);
  expect(await cards(IN_PROJECT).locator('[data-slot="tm"]').textContent()).toBe("15м");
  await removeTask(IN_PROJECT);
}, 90_000);

test("проект: «+15м» прибавляется к записанным минутам, а не затирает их", async () => {
  await goHome();
  await newTask(TIMED, TOM, true);
  await selectDay(TOM);
  await openCard(TIMED);
  await page.getByRole("button", { name: "+15м" }).tap();
  await page.getByRole("button", { name: "+15м" }).tap();
  await save();

  await goProject();
  await openCard(TIMED);
  await spentChip("30м").waitFor();
  await page.getByRole("button", { name: "+15м" }).tap();
  await save();

  await goHome();
  await selectDay(TOM);
  expect(await cards(TIMED).locator('[data-slot="tm"]').textContent()).toBe("45м");
  await removeTask(TIMED);
  expect(errors).toEqual([]);
}, 90_000);
