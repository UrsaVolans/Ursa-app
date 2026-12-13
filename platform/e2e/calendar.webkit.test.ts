// #110: календарь месяца на «Сегодня». WebKit, iPhone 390×844. Данные — db:seed (выдуманные).
// Тап по месяцу — экран уезжает вправо, календарь выезжает слева; тап по дню — этот день;
// значок календарика — сегодня; точка над будущим днём с делом; неделя с понедельника;
// месяцы лентой: открывается на месяце выбранного дня без скачка, дни рисуются по мере прокрутки.
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";
import { addMonths, monthGrid } from "../src/lib/calendar";
import { addDays, monthOf, today, weekday } from "../src/lib/dates";
import { MONTHS } from "../src/lib/format";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";
const SHOTS = process.env.E2E_SHOTS;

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
  await page.locator('[data-slot="days"] [data-slot="day"].today').waitFor();
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

const monthName = (day: string) => MONTHS[Number(day.slice(5, 7)) - 1]!;
const calDay = (d: string) => page.locator(`[data-slot="cal"] [data-slot="day"][data-d="${d}"]`);
const monthBlock = (m: string) => page.locator(`[data-slot="cal-month"][data-month="${m}"]`);

/** Календарь выехал целиком: панель на месте, «Сегодня» — за правым краем. */
async function waitOpened() {
  await page.locator('[data-slot="cal"][data-state="open"]').waitFor();
  await page.waitForFunction(
    () => {
      const cal = document.querySelector('[data-slot="cal"]');
      const main = document.querySelector('[data-slot="today-screen"]');
      if (!cal || !main) return false;
      return (
        Math.abs(cal.getBoundingClientRect().left) < 0.5 &&
        main.getBoundingClientRect().left >= window.innerWidth
      );
    },
    undefined,
    { timeout: 3000 },
  );
}

/** Календарь уехал и убран, «Сегодня» стоит на месте без transform. */
async function waitClosed() {
  await page.locator('[data-slot="cal"]').waitFor({ state: "detached", timeout: 3000 });
  await page.waitForFunction(() => {
    const main = document.querySelector('[data-slot="today-screen"]') as HTMLElement | null;
    return (
      !!main &&
      !main.hasAttribute("data-cal") &&
      !main.inert &&
      getComputedStyle(main).transform === "none"
    );
  });
}

/** Прокрутить ленту так, чтобы месяц оказался наверху. */
const scrollToMonth = (m: string) =>
  monthBlock(m).evaluate((el: HTMLElement) => {
    el.parentElement!.scrollTop = el.offsetTop;
  });

type FirstFrame = { scrollTop: number; left: number };

/** Запомнить, где лента и панель в первом же кадре после появления календаря — до доводок. */
const watchFirstFrame = () =>
  page.evaluate(() => {
    const w = window as unknown as { __calFirst?: unknown };
    w.__calFirst = undefined;
    const obs = new MutationObserver(() => {
      const box = document.querySelector('[data-slot="cal-scroll"]');
      if (!box) return;
      obs.disconnect();
      requestAnimationFrame(() => {
        w.__calFirst = {
          scrollTop: box.scrollTop,
          left: document.querySelector('[data-slot="cal"]')!.getBoundingClientRect().left,
        };
      });
    });
    obs.observe(document.body, { childList: true });
  });

async function firstFrame(): Promise<FirstFrame> {
  const h = await page.waitForFunction(
    () => (window as unknown as { __calFirst?: FirstFrame }).__calFirst,
  );
  return (await h.jsonValue()) as FirstFrame;
}

const scrollTopNow = () => page.locator('[data-slot="cal-scroll"]').evaluate((el) => el.scrollTop);

/** Сдвиг верха месяца от верха ленты (0 — месяц наверху). */
const monthOffset = (m: string) =>
  page.evaluate((month) => {
    const box = document.querySelector('[data-slot="cal-scroll"]')!;
    const el = box.querySelector(`[data-month="${month}"]`)!;
    return el.getBoundingClientRect().top - box.getBoundingClientRect().top;
  }, m);

test("тап по месяцу: экран уезжает вправо, слева календарь на месяце сегодня, без скачка", async () => {
  const now = today();
  const thisMonth = monthOf(now);
  await watchFirstFrame();
  const monthBtn = page.getByRole("button", { name: monthName(now), exact: true });
  expect(await monthBtn.getAttribute("aria-expanded")).toBe("false");
  await monthBtn.tap();

  const first = await firstFrame();
  // Выезжает слева, а не снизу, как шторка
  expect(first.left).toBeLessThan(0);
  if (SHOTS) {
    await page.waitForTimeout(120);
    await page.screenshot({ path: `${SHOTS}/calendar-slide.png` });
  }

  await waitOpened();
  expect(await page.getByRole("dialog", { name: "Календарь" }).count()).toBe(1);
  expect(await monthBtn.getAttribute("aria-expanded")).toBe("true");
  expect(await page.locator('[data-slot="sheet"]').count()).toBe(0);
  // Открылся на месяце выбранного дня (сегодня), месяц наверху, и лента не дёрнулась
  expect(Math.abs(await monthOffset(thisMonth))).toBeLessThan(1);
  expect(await scrollTopNow()).toBe(first.scrollTop);
  // Год — в шапке календаря
  expect(await page.locator('[data-slot="cal"] h1').textContent()).toBe(now.slice(0, 4));
  // ВРЕМЕННО: диагностика для WebKit в CI
  console.log(
    "DIAG",
    await page.evaluate(() => {
      const W = innerWidth;
      const scr = document.querySelector('[data-slot="today-screen"]')!;
      const out: string[] = [];
      for (const e of document.querySelectorAll("body *")) {
        const r = e.getBoundingClientRect();
        if (r.right > W + 1 && r.width > 0 && !scr.contains(e))
          out.push(
            `${e.tagName} ${e.getAttribute("data-slot") ?? ""} ${Math.round(r.left)}-${Math.round(r.right)}`,
          );
      }
      const cs = (el: Element) => getComputedStyle(el).overflowX;
      return `sw=${document.documentElement.scrollWidth} bw=${document.body.scrollWidth} W=${W} html=${cs(document.documentElement)} body=${cs(document.body)} hint=${localStorage.getItem("lifeapp.summaryHint")} box=${(document.querySelector('[data-slot="summary-box"]') as HTMLElement)?.offsetHeight} | ${out.slice(0, 15).join(" ; ")}`;
    }),
  );
  // Уехавший вправо экран не делает страницу шире экрана: вбок не сдвинуть (#339)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );

  // Сегодня выделено, как в полосе: тёмный кружок и штрих выбранного
  const todayCircle = calDay(now);
  expect(await todayCircle.evaluate((el) => el.classList.contains("today"))).toBe(true);
  expect(await todayCircle.getAttribute("aria-pressed")).toBe("true");
  const bar = await todayCircle.evaluate((el) => getComputedStyle(el, "::after").content);
  expect(bar).not.toBe("none");
}, 30_000);

test("неделя начинается с понедельника: подписи и столбцы дней", async () => {
  const labels = await page.locator('[data-slot="cal-wd"] span').allTextContents();
  expect(labels).toEqual(["пн", "вт", "ср", "чт", "пт", "сб", "вс"]);

  const month = monthOf(today());
  const { days } = monthGrid(month);
  const cols = await page.evaluate(
    ({ m }) => {
      const heads = [...document.querySelectorAll('[data-slot="cal-wd"] span')].map((el) => {
        const r = el.getBoundingClientRect();
        return (r.left + r.right) / 2;
      });
      const out: Record<string, number> = {};
      for (const el of document.querySelectorAll(
        `[data-month="${m}"] [data-slot="day"]`,
      ) as NodeListOf<HTMLElement>) {
        const r = el.getBoundingClientRect();
        const mid = (r.left + r.right) / 2;
        out[el.dataset.d!] = heads.findIndex((x) => Math.abs(x - mid) < 1.5);
      }
      return out;
    },
    { m: month },
  );
  expect(Object.keys(cols)).toHaveLength(days.length);
  for (const d of days) expect(cols[d]).toBe(weekday(d));
}, 30_000);

test("точка над будущим днём с делом (сид: завтра); у сегодня и прошлых — нет", async () => {
  const now = today();
  const tomorrow = addDays(now, 1);
  await monthBlock(monthOf(tomorrow)).scrollIntoViewIfNeeded();
  await calDay(tomorrow).waitFor();
  expect(await calDay(tomorrow).evaluate((el) => el.classList.contains("planned"))).toBe(true);
  const dot = await calDay(tomorrow).evaluate((el) => getComputedStyle(el, "::before").content);
  expect(dot).not.toBe("none");
  expect(await page.locator('[data-slot="cal"] .day.planned.today').count()).toBe(0);
  expect(await page.locator('[data-slot="cal"] .day.planned.past').count()).toBe(0);
  if (SHOTS) {
    await scrollToMonth(monthOf(now));
    await page.waitForTimeout(100);
    await page.screenshot({ path: `${SHOTS}/calendar-open.png` });
  }
}, 30_000);

test("лента: от месяца раннего дела до +12, дальние месяцы рисуются при прокрутке без скачка", async () => {
  const now = today();
  const last = addMonths(monthOf(now), 12);
  const months = await page
    .locator('[data-slot="cal-month"]')
    .evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.month!));
  expect(months.at(-1)).toBe(last);
  expect(months[0]! <= monthOf(now)).toBe(true);

  // Дальний месяц пока — заготовка без кнопок, но уже нужной высоты
  const far = monthBlock(last);
  expect(await far.getAttribute("data-drawn")).toBeNull();
  expect(await far.locator('[data-slot="day"]').count()).toBe(0);
  const heightBefore = await far.evaluate((el) => el.getBoundingClientRect().height);

  // Прокручиваем к месяцу перед ним: дни дальнего месяца дорисовываются, ничего не прыгает
  const before = addMonths(last, -1);
  await scrollToMonth(before);
  await page.locator(`[data-slot="cal-month"][data-month="${last}"][data-drawn]`).waitFor();
  expect(await far.locator('[data-slot="day"]').count()).toBe(monthGrid(last).days.length);
  // Та же высота; столбцы сетки могут отличаться на доли пикселя (1/64 px в WebKit)
  const heightAfter = await far.evaluate((el) => el.getBoundingClientRect().height);
  expect(Math.abs(heightAfter - heightBefore)).toBeLessThan(0.5);
  expect(Math.abs(await monthOffset(before))).toBeLessThan(1);
  // Год в шапке — по месяцу у верхнего края
  await page.waitForFunction(
    (y) => document.querySelector('[data-slot="cal"] h1')?.textContent === y,
    before.slice(0, 4),
  );
}, 30_000);

test("тап по дню возвращает на этот день", async () => {
  const now = today();
  const pick = `${addMonths(monthOf(now), 1)}-15`;
  await monthBlock(monthOf(pick)).scrollIntoViewIfNeeded();
  await calDay(pick).waitFor();
  await calDay(pick).tap();
  await waitClosed();

  await page.locator(`[data-slot="days"] [data-slot="day"][data-d="${pick}"].sel`).waitFor();
  expect(await page.getByRole("heading", { level: 1 }).textContent()).toBe(monthName(pick));
  expect(await page.getByRole("button", { name: "Сегодня" }).count()).toBe(1);
  if (SHOTS) {
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${SHOTS}/after-pick.png` });
  }
}, 30_000);

test("календарь открывается на месяце выбранного дня; значок календарика — на сегодня", async () => {
  const now = today();
  const pick = `${addMonths(monthOf(now), 1)}-15`;
  await watchFirstFrame();
  await page.getByRole("button", { name: monthName(pick), exact: true }).tap();
  const first = await firstFrame();
  await waitOpened();
  // Месяц в середине ленты: уже в первом кадре на месте, потом не сдвигается
  expect(Math.abs(await monthOffset(monthOf(pick)))).toBeLessThan(1);
  expect(first.scrollTop).toBeGreaterThan(0);
  expect(await scrollTopNow()).toBe(first.scrollTop);
  expect(await calDay(pick).getAttribute("aria-pressed")).toBe("true");

  const cal = page.getByRole("dialog", { name: "Календарь" });
  await cal.getByRole("button", { name: "Сегодня" }).tap();
  await waitClosed();
  await page.locator('[data-slot="days"] [data-slot="day"].today.sel').waitFor();
  expect(await page.getByRole("heading", { level: 1 }).textContent()).toBe(monthName(now));
  expect(await page.getByRole("button", { name: "Сегодня" }).count()).toBe(0);
}, 30_000);

test("при «уменьшить движение» календарь открывается и закрывается сразу", async () => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  try {
    await page.getByRole("button", { name: monthName(today()), exact: true }).tap();
    await page.locator('[data-slot="cal"][data-state="open"]').waitFor();
    expect(await page.locator('[data-slot="cal"][data-state="enter"]').count()).toBe(0);
    await page
      .getByRole("dialog", { name: "Календарь" })
      .getByRole("button", { name: "Сегодня" })
      .tap();
    await waitClosed();
  } finally {
    await page.emulateMedia({ reducedMotion: "no-preference" });
  }
  expect(errors).toEqual([]);
}, 30_000);
