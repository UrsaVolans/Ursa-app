// Variant 2: шторка со сводкой дня на «Сегодня». Этап 1 — за ручку; этап 2 — шапка на месте,
// список прокручивается в панели, шторка тянется за фильтр и за список у верха, открытая
// сводка запоминается, «потянуть, чтобы обновить» на «Сегодня» нет. WebKit, iPhone 390×844.
// Пальцем — синтетические touch-события (в WebKit без iOS нельзя new Touch()): проверяем,
// чей жест — шторки или прокрутки; саму прокрутку пальцем браузер в тесте не делает.
import { afterAll, beforeAll, beforeEach, expect, test } from "bun:test";
import { type Browser, type Page, webkit } from "playwright";

const BASE = process.env.E2E_URL ?? "http://127.0.0.1:3000";
const PASSWORD = process.env.URSA_PASSWORD ?? "";
const HOLD_MS = 500;

let browser: Browser;
let page: Page;
const errors: string[] = [];
let firstTest = true;

/** Сброс экрана к чистому состоянию: чтобы один упавший тест не ломал все следующие (#386). */
async function resetToday() {
  await page.mouse.up().catch(() => {});
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    localStorage.setItem("lifeapp.summaryHint", "1");
    localStorage.removeItem("lifeapp.summaryOpen");
  });
  await page.goto(BASE + "/");
  await page.waitForLoadState("networkidle");
  await page.locator('[data-slot="parts"]').waitFor();
  await waitClosed();
}

beforeAll(async () => {
  browser = await webkit.launch();
  page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(BASE + "/");
  await page.waitForLoadState("networkidle");
  if (page.url().endsWith("/login")) {
    await page.getByPlaceholder("Пароль").fill(PASSWORD);
    await page.getByRole("button", { name: "Войти" }).click();
    await page.waitForURL(BASE + "/");
    await page.waitForLoadState("networkidle");
  }
  await page.locator('[data-slot="parts"]').waitFor();
}, 60_000);

beforeEach(async () => {
  // Первый тест проверяет подсказку при первом запуске — до записи summaryHint в localStorage
  if (firstTest) {
    firstTest = false;
    return;
  }
  await resetToday();
});

afterAll(async () => {
  await browser?.close();
});

const grip = () => page.locator('[data-slot="summary-grip"]');
const box = () => page.locator('[data-slot="summary-box"]');
const scroller = () => page.locator('[data-slot="today-scroll"]');
const height = async () => (await box().boundingBox())?.height ?? 0;

/** Сводка раскрыта целиком: панель сдвинута на высоту сводки и пружина доехала (will-change снят). */
const waitOpen = () =>
  page.waitForFunction(() => {
    const b = document.querySelector('[data-slot="summary-box"]') as HTMLElement;
    const inner = document.querySelector('[data-slot="summary-inner"]') as HTMLElement;
    const panel = document.querySelector('[data-slot="panel"]') as HTMLElement;
    return (
      b.offsetHeight > 0 &&
      Math.abs(b.offsetHeight - inner.offsetHeight) < 1 &&
      Math.abs(panel.getBoundingClientRect().top - b.getBoundingClientRect().bottom) < 1 &&
      panel.style.willChange === ""
    );
  });
/** Сводка закрыта: щели нет, панель на месте, пружина доехала (will-change снят). */
const waitClosed = () =>
  page.waitForFunction(() => {
    const b = document.querySelector('[data-slot="summary-box"]') as HTMLElement;
    const panel = document.querySelector('[data-slot="panel"]') as HTMLElement;
    // Без will-change пружина ещё качается около нуля и на миг возвращает доли пикселя
    return b.offsetHeight === 0 && panel.style.transform === "" && panel.style.willChange === "";
  });

/** Жест пальцем от (x, y) на dy вниз (минус — вверх), шагами, как на телефоне. */
async function swipe(x: number, y: number, dy: number, steps = 10) {
  await page.evaluate(
    ({ x, y, dy, steps }) => {
      const target = document.elementFromPoint(x, y)!;
      const fire = (type: string, cy: number, down: boolean) => {
        const t = { identifier: 7, target, clientX: x, clientY: cy, pageX: x, pageY: cy };
        const e = new Event(type, { bubbles: true, cancelable: true });
        Object.defineProperty(e, "touches", { value: down ? [t] : [] });
        Object.defineProperty(e, "targetTouches", { value: down ? [t] : [] });
        Object.defineProperty(e, "changedTouches", { value: [t] });
        target.dispatchEvent(e);
      };
      fire("touchstart", y, true);
      for (let i = 1; i <= steps; i++) fire("touchmove", y + (dy * i) / steps, true);
      fire("touchend", y + dy, false);
    },
    { x, y, dy, steps },
  );
}

test("первый запуск: подсказка, шторка закрыта", async () => {
  await page.getByText("Потяни полоску вниз — там сводка дня").waitFor();
  // Подсказка приоткрывает и закрывает шторку
  await waitClosed();
  expect(await grip().getAttribute("aria-expanded")).toBe("false");
}, 30_000);

test("тап по ручке открывает сводку на настоящих данных; Escape закрывает", async () => {
  await page.getByRole("button", { name: "Показать сводку дня" }).click();
  const sum = page.getByRole("region", { name: "Сводка дня" });
  await waitOpen();
  expect(await grip().getAttribute("aria-expanded")).toBe("true");
  // «Дела»: N из M — столько же, сколько дел на «Сегодня»
  const total = await page.locator('[data-slot="twrap"]:not(:has([data-habit]))').count();
  const tiles = sum.locator('[data-slot="sum-tile"][data-k="tasks"] b');
  expect(await tiles.textContent()).toMatch(new RegExp(` из ${total}$`));
  expect(await sum.locator('[data-k="week"] [data-slot="sum-bars"] i').count()).toBe(7);
  expect(await sum.locator('[data-k="balance"]').count()).toBe(1);

  await grip().focus();
  await page.keyboard.press("Escape");
  await waitClosed();
}, 30_000);

test("тянуть ручку вниз — открывается, вверх — закрывается", async () => {
  const g = (await grip().boundingBox())!;
  const x = g.x + g.width / 2;
  const y = g.y + g.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) {
    await page.mouse.move(x, y + i * 30);
    await page.waitForTimeout(16);
  }
  expect(await height()).toBeGreaterThan(100);
  await page.mouse.up();
  await waitOpen();
  expect(await grip().getAttribute("aria-expanded")).toBe("true");

  // Ручка уехала вниз вместе с панелью
  const g2 = (await grip().boundingBox())!;
  expect(g2.y).toBeGreaterThan(g.y + 100);
  await page.mouse.move(x, g2.y + g2.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) {
    await page.mouse.move(x, g2.y - i * 40);
    await page.waitForTimeout(16);
  }
  expect(await height()).toBeLessThan(100);
  await page.mouse.up();
  await waitClosed();
}, 30_000);

test("шапка на месте: прокручивается список в панели, а не страница", async () => {
  const head = page.getByRole("heading", { level: 1 });
  const before = (await head.boundingBox())!.y;
  const room = await scroller().evaluate((el) => el.scrollHeight - el.clientHeight);
  expect(room).toBeGreaterThan(100);
  await scroller().evaluate((el) => (el.scrollTop = 200));
  await page.waitForTimeout(100);
  expect((await head.boundingBox())!.y).toBe(before);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect(
    await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight),
  ).toBeLessThanOrEqual(0);
  await scroller().evaluate((el) => (el.scrollTop = 0));
}, 30_000);

test("пальцем: со списка у верха — шторка, из середины списка — прокрутка, за фильтр — шторка", async () => {
  const card = (await page
    .locator('[data-slot="twrap"] [data-slot="card"]')
    .first()
    .boundingBox())!;
  const x = card.x + card.width / 2;

  // Список у самого верха: вниз — открывается
  await swipe(x, card.y + card.height / 2, 320);
  await waitOpen();
  // Открытая сводка: вверх по списку — закрывается (карточки уехали под нижнюю панель,
  // тянем за заголовок части дня — он тоже в списке). С запасом после первого шага pullClaim (-45 px)
  const head = (await page.locator('[data-slot="parthead"] h2').first().boundingBox())!;
  await swipe(head.x + head.width / 2, head.y + head.height / 2, -450);
  await waitClosed();

  // Список прокручен: тянуть вниз — это прокрутка, шторка не двигается
  await scroller().evaluate((el) => (el.scrollTop = 200));
  const mid = (await scroller().boundingBox())!;
  await swipe(x, mid.y + mid.height / 2, 200);
  await page.waitForTimeout(300);
  expect(await grip().getAttribute("aria-expanded")).toBe("false");
  expect(await height()).toBe(0);

  // За фильтр — шторка, даже когда список прокручен
  const f = (await page.locator('[data-slot="filters"]').boundingBox())!;
  await swipe(f.x + f.width / 2, f.y + f.height / 2, 320);
  await waitOpen();
  await page.getByRole("button", { name: "Скрыть сводку дня" }).click();
  await waitClosed();
  await scroller().evaluate((el) => (el.scrollTop = 0));
}, 30_000);

test("на «Сегодня» нет «потянуть, чтобы обновить»", async () => {
  const head = (await page.getByRole("heading", { level: 1 }).boundingBox())!;
  await swipe(head.x + head.width / 2, head.y + head.height / 2, 200);
  await page.waitForTimeout(100);
  expect(await page.locator('[data-slot="ptr"]').getAttribute("data-on")).toBeNull();
}, 30_000);

test("открытая сводка запоминается между заходами", async () => {
  await page.getByRole("button", { name: "Показать сводку дня" }).click();
  await waitOpen();
  await page.waitForLoadState("networkidle");
  await page.reload();
  await page.locator('[data-slot="parts"]').waitFor();
  await waitOpen();
  await page.locator('[data-slot="summary-grip"][aria-expanded="true"]').waitFor({ timeout: 5000 });

  await page.getByRole("button", { name: "Скрыть сводку дня" }).click();
  await waitClosed();
  await page.reload();
  await page.locator('[data-slot="parts"]').waitFor();
  await page.waitForTimeout(300);
  expect(await grip().getAttribute("aria-expanded")).toBe("false");
  expect(await height()).toBe(0);
}, 30_000);

test("перетаскивание дела докручивает список у краёв", async () => {
  const card = page.locator('[data-slot="twrap"] [data-slot="card"]').first();
  // Порядок сверяем по id: проект и минуты в карточке догружаются позже названия
  const firstId = () => page.locator('[data-slot="twrap"]').first().getAttribute("data-id");
  const before = await firstId();
  const b = (await card.boundingBox())!;
  const x = b.x + b.width / 2;
  const y0 = b.y + b.height / 2;
  const list = (await scroller().boundingBox())!;
  const dock = (await page.locator('[data-slot="navdock"]').boundingBox())!;

  await page.mouse.move(x, y0);
  await page.mouse.down();
  await page.waitForTimeout(HOLD_MS);
  await page.waitForFunction(() => document.querySelector('[data-slot="twrap"].is-drag') != null);

  // К нижнему краю (над нижней панелью) — список едет вниз, дело остаётся под пальцем
  await page.mouse.move(x, dock.y - 8, { steps: 8 });
  await page.waitForFunction(() => {
    const s = document.querySelector('[data-slot="today-scroll"]') as HTMLElement;
    return s.scrollTop + s.clientHeight >= s.scrollHeight - 1;
  });
  const dragged = (await page.locator('[data-slot="twrap"].is-drag').boundingBox())!;
  expect(Math.abs(dragged.y + dragged.height / 2 - (dock.y - 8))).toBeLessThan(40);

  // К верхнему краю — обратно наверх, и отпустить там, где взяли: ничего не меняется
  await page.mouse.move(x, list.y + 8, { steps: 8 });
  await page.waitForFunction(
    () => (document.querySelector('[data-slot="today-scroll"]') as HTMLElement).scrollTop === 0,
  );
  await page.mouse.move(x, y0, { steps: 4 });
  await page.mouse.up();
  await page.waitForFunction(() => document.querySelector('[data-slot="twrap"].is-drag') == null);
  expect(await firstId()).toBe(before);
}, 30_000);

test("открытая сводка помещается целиком, карточки не обрезаны", async () => {
  // iPhone 16 Pro без статус-бара и полоски снизу (874 − 62 − 34)
  await page.setViewportSize({ width: 402, height: 778 });
  await page.getByRole("button", { name: "Показать сводку дня" }).click();
  await waitOpen();
  const cut = await page
    .locator('[data-slot="summary-inner"]')
    .evaluate((el) => el.scrollHeight - el.clientHeight);
  expect(cut).toBeLessThanOrEqual(0);
  await grip().focus();
  await page.keyboard.press("Escape");
  await waitClosed();
  await page.setViewportSize({ width: 390, height: 844 });
}, 30_000);

test("нет ошибок страницы", () => {
  expect(errors).toEqual([]);
});
