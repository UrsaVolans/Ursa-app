// П5.3 / #191: шапка и полоса дней на «Сегодня». WebKit, iPhone 390×844.
// Точки (#67), центр и без обрезки по краям (#89). Данные — db:seed (выдуманные).
import { afterAll, beforeAll, expect, test } from "bun:test";
import { type Browser, type ConsoleMessage, type Page, webkit } from "playwright";
import { addDays, today } from "../src/lib/dates";
import { MONTHS } from "../src/lib/format";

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
  await page.locator('[data-slot="days"] [data-slot="day"].today').waitFor();
  // Кружки дней приходят с сервера сразу, а по центру полоса встаёт только после гидратации:
  // без этого первый тест мог искать соседний день в неподвижной ленте с начала (#308).
  await stripSettled();
}, 60_000);

afterAll(async () => {
  await browser?.close();
});

const dayBtn = (d: string) => page.locator(`[data-slot="days"] [data-slot="day"][data-d="${d}"]`);

async function checkCentered(day: string) {
  await page.waitForFunction(
    (d) => {
      const strip = document.querySelector('[data-slot="days"]');
      const el = document.querySelector(`[data-slot="days"] [data-d="${d}"]`);
      if (!strip || !el) return false;
      const br = strip.getBoundingClientRect();
      const er = el.getBoundingClientRect();
      const want = strip.scrollLeft + (er.left + er.right) / 2 - (br.left + br.right) / 2;
      const max = Math.max(0, strip.scrollWidth - strip.clientWidth);
      const clamped = Math.min(max, Math.max(0, want));
      return Math.abs(strip.scrollLeft - clamped) < 1.5;
    },
    day,
    { timeout: 3000 },
  );
}

/** Крайние видимые дни целиком внутри полосы (#89). Ждём доводки после scroll-snap. */
async function waitEdgesInside() {
  await page.waitForFunction(
    () => {
      const strip = document.querySelector('[data-slot="days"]')!;
      const br = strip.getBoundingClientRect();
      const days = [...strip.querySelectorAll('[data-slot="day"]')].filter((el) => {
        const r = el.getBoundingClientRect();
        // Без масштаба пульса: берём только дни, которые реально пересекают полосу
        return r.width > 0 && r.right > br.left + 0.5 && r.left < br.right - 0.5;
      });
      if (days.length === 0) return false;
      const tol = 1.25;
      const first = days[0]!.getBoundingClientRect();
      const last = days[days.length - 1]!.getBoundingClientRect();
      return first.left >= br.left - tol && last.right <= br.right + tol;
    },
    undefined,
    { timeout: 3000 },
  );
}

/** Полоса встала: пульс дня и переезд полоски закончились, выбранный день — по центру,
 *  крайние дни целые. Вместо паузы на глаз (#270): на медленном CI 500 мс могло не хватить. */
async function stripSettled() {
  await page.waitForFunction(
    () => {
      const strip = document.querySelector('[data-slot="days"]');
      return (
        !!strip?.querySelector('[data-slot="day"].sel') &&
        strip.getAnimations({ subtree: true }).length === 0
      );
    },
    undefined,
    { timeout: 5000 },
  );
  const sel = await page.locator('[data-slot="days"] [data-slot="day"].sel').getAttribute("data-d");
  await checkCentered(sel!);
  await waitEdgesInside();
}

test("шапка: месяц, группировка, настройки; ↶ скрыта на сегодня", async () => {
  const month = MONTHS[Number(today().slice(5, 7)) - 1];
  expect(await page.getByRole("heading", { level: 1 }).textContent()).toBe(month);
  expect(await page.getByRole("button", { name: /^Группировка:/ }).count()).toBe(1);
  expect(await page.getByRole("button", { name: "Настройки" }).count()).toBe(1);
  expect(await page.getByRole("button", { name: "Сегодня" }).count()).toBe(0);
}, 30_000);

test("тап по дню: пульс, полоска, центр, ↶; без обрезки на 390 px", async () => {
  const neighbor = await page.evaluate(() => {
    const strip = document.querySelector('[data-slot="days"]')!;
    const br = strip.getBoundingClientRect();
    const sel = strip.querySelector(".sel");
    const week = sel?.closest('[data-slot="week"]');
    const el = [...strip.querySelectorAll('[data-slot="day"]:not(.sel)')].find((day) => {
      const r = day.getBoundingClientRect();
      return (
        r.width > 0 &&
        r.left >= br.left &&
        r.right <= br.right &&
        (!week || day.closest('[data-slot="week"]') === week)
      );
    });
    return (el as HTMLElement | undefined)?.dataset.d;
  });
  expect(neighbor).toBeTruthy();

  const beforeBar = await page
    .locator('[data-slot="daybar"]')
    .evaluate((el) => getComputedStyle(el).transform);

  await dayBtn(neighbor!).tap();
  await page.waitForSelector(`[data-slot="days"] [data-d="${neighbor}"].sel`);
  expect(await dayBtn(neighbor!).evaluate((el) => el.classList.contains("dpulse"))).toBe(true);
  // Полоска стартует в requestAnimationFrame (useStripMotion): на медленном WebKit фиксированной
  // паузы 150 мс может не хватить до первого кадра перехода (#386)
  await page.waitForFunction(
    (prev) => {
      const bar = document.querySelector('[data-slot="daybar"]');
      return !!bar && getComputedStyle(bar).transform !== prev;
    },
    beforeBar,
    { timeout: 3000 },
  );
  expect(await page.getByRole("button", { name: "Сегодня" }).count()).toBe(1);

  await checkCentered(neighbor!);
  await waitEdgesInside();

  await page.getByRole("button", { name: "Сегодня" }).tap();
  await page.waitForSelector('[data-slot="days"] [data-slot="day"].today.sel');
  expect(await page.getByRole("button", { name: "Сегодня" }).count()).toBe(0);
  await checkCentered(today());
  await waitEdgesInside();
}, 30_000);

test("точка над завтрашним днём из сида (#67); сегодня без точки", async () => {
  const tomorrow = addDays(today(), 1);
  await dayBtn(tomorrow).waitFor({ state: "attached" });
  // Сид: seed-task-4 на завтра
  expect(await dayBtn(tomorrow).evaluate((el) => el.classList.contains("planned"))).toBe(true);
  expect(await page.locator('[data-slot="days"] [data-slot="day"].today.planned').count()).toBe(0);
  const dot = await dayBtn(tomorrow).evaluate((el) => {
    const cs = getComputedStyle(el, "::before");
    return { content: cs.content, w: cs.width, bg: cs.backgroundColor };
  });
  expect(dot.content).not.toBe("none");
  const vars = await page.evaluate(() => {
    const probe = document.createElement("i");
    probe.style.cssText =
      "position:absolute;width:var(--sp-3);height:var(--sp-3);background:var(--frost-on-sky-ink)";
    document.body.append(probe);
    const cs = getComputedStyle(probe);
    const out = { size: cs.width, color: cs.backgroundColor };
    probe.remove();
    return out;
  });
  expect(dot.w).toBe(vars.size);
  expect(dot.bg).toBe(vars.color);
}, 30_000);

test("после прокрутки к краю дни догружаются, тап без обрезки", async () => {
  // Предыдущий тест кончается тапом: ждём, пока полоса встанет, и только потом прокручиваем
  // к краю (#279, #270). Прокрутку в конце «движения» после тапа проверяет тест #282 ниже.
  await stripSettled();
  const before = await page.evaluate(
    () => document.querySelectorAll('[data-slot="days"] [data-slot="week"]').length,
  );
  await page.locator('[data-slot="days"]').evaluate((el) => {
    el.scrollLeft = el.scrollWidth;
  });
  await page.waitForFunction(
    (n) => document.querySelectorAll('[data-slot="days"] [data-slot="week"]').length > n,
    before,
    { timeout: 3000 },
  );
  const edge = await page.evaluate(() => {
    const strip = document.querySelector('[data-slot="days"]')!;
    const br = strip.getBoundingClientRect();
    const el = [...strip.querySelectorAll('[data-slot="day"]:not(.sel)')].find((day) => {
      const r = day.getBoundingClientRect();
      return r.width > 0 && r.left >= br.left && r.right <= br.right;
    });
    return (el as HTMLElement | undefined)?.dataset.d;
  });
  expect(edge).toBeTruthy();
  await dayBtn(edge!).tap();
  await page.waitForSelector(`[data-slot="days"] [data-d="${edge}"].sel`);
  await checkCentered(edge!);
  await waitEdgesInside();
  expect(errors).toEqual([]);
}, 30_000);

test("прокрутка к краю сразу после тапа по дню догружает дни (#282)", async () => {
  await stripSettled();
  const target = await page.evaluate(() => {
    const strip = document.querySelector('[data-slot="days"]')!;
    const br = strip.getBoundingClientRect();
    const el = [...strip.querySelectorAll('[data-slot="day"]:not(.sel)')].find((day) => {
      const r = day.getBoundingClientRect();
      return r.width > 0 && r.left >= br.left && r.right <= br.right;
    });
    return (el as HTMLElement | undefined)?.dataset.d;
  });
  expect(target).toBeTruthy();
  const before = await page.evaluate(
    () => document.querySelectorAll('[data-slot="days"] [data-slot="week"]').length,
  );
  // Тап, а через 0,4 с — прокрутка к краю: конец окна «движения» полосы (450 мс), где
  // доводка до центра раньше отменяла отложенную догрузку. Ждём кадр rAF после тапа, чтобы
  // плавная прокрутка к дню точно успела начаться, а к краю прыгаем с behavior: "instant",
  // чтобы не спорить с ней на медленном WebKit (#282, #386).
  await page.evaluate(async (d) => {
    const strip = document.querySelector('[data-slot="days"]')!;
    strip.querySelector<HTMLElement>(`[data-slot="day"][data-d="${d}"]`)!.click();
    await new Promise((r) => requestAnimationFrame(r));
    await new Promise((r) => setTimeout(r, 380));
    strip.scrollTo({ left: strip.scrollWidth, behavior: "instant" });
  }, target!);
  await page.waitForFunction(
    (n) => document.querySelectorAll('[data-slot="days"] [data-slot="week"]').length > n,
    before,
    { timeout: 3000 },
  );
  await page.waitForSelector(`[data-slot="days"] [data-d="${target}"].sel`);
  await checkCentered(target!);
  await waitEdgesInside();
  expect(errors).toEqual([]);
}, 30_000);

test("после перезагрузки сохраняется фильтр без предупреждения гидратации", async () => {
  await page.goto(BASE + "/");
  await page.waitForLoadState("networkidle");
  const filters = page.getByRole("group", { name: "Фильтр дел и привычек" });
  await filters.getByRole("button", { name: "Задачи", exact: true }).click();

  const hydrationWarnings: string[] = [];
  const collectConsoleError = (message: ConsoleMessage) => {
    if (message.type() !== "error") return;
    if (/hydrat|didn't match/i.test(message.text())) hydrationWarnings.push(message.text());
  };
  page.on("console", collectConsoleError);
  try {
    await page.reload();
    await page.waitForLoadState("networkidle");

    const reloadedFilters = page.getByRole("group", { name: "Фильтр дел и привычек" });
    await reloadedFilters.waitFor();
    expect(
      await reloadedFilters
        .getByRole("button", { name: "Задачи", exact: true })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    expect(
      await reloadedFilters
        .getByRole("button", { name: "Все", exact: true })
        .getAttribute("aria-pressed"),
    ).toBe("false");
    expect(hydrationWarnings).toEqual([]);
  } finally {
    page.off("console", collectConsoleError);
  }
}, 30_000);
